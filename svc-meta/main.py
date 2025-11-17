"""
Metadata API Service - FastAPI application
Handles products, shelves, planograms, and pricing metadata
"""
import os
import json
import csv
import io
from typing import List, Optional
from datetime import date
from fastapi import FastAPI, HTTPException, UploadFile, File, Query, Depends
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from models import (
    Product, ProductCreate, ProductUpdate,
    Shelf, ShelfCreate,
    Planogram, PlanogramCreate,
    StorePlanogramMap, StorePlanogramMapCreate, StorePlanogramQuery,
    Pricing, PricingCreate,
    BulkUploadResult,
    CategoryEnum
)
from database import get_db, init_db, Database

# Initialize FastAPI app
app = FastAPI(
    title="Retail Shelf Intelligence - Metadata API",
    description="Data-driven metadata service for retail shelf management",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup_event():
    """Initialize database on startup"""
    print("🚀 Starting Metadata API Service...")
    init_db()
    print("✅ Database initialized")


@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "service": "svc-meta",
        "version": "1.0.0",
        "status": "healthy"
    }


@app.get("/health")
async def health():
    """Health check endpoint"""
    return {"status": "healthy", "service": "svc-meta"}


# ============================================================================
# PRODUCTS ENDPOINTS
# ============================================================================

@app.get("/meta/products", response_model=List[Product])
async def get_products(
    sku_id: Optional[str] = Query(None),
    category: Optional[CategoryEnum] = Query(None),
    brand: Optional[str] = Query(None),
    is_top_sku: Optional[bool] = Query(None),
    db: Database = Depends(get_db)
):
    """Get products with optional filters"""
    query = "SELECT * FROM products WHERE 1=1"
    params = []

    if sku_id:
        query += f" AND sku_id = %s"
        params.append(sku_id)
    if category:
        query += f" AND category = %s"
        params.append(category.value)
    if brand:
        query += f" AND brand = %s"
        params.append(brand)
    if is_top_sku is not None:
        query += f" AND is_top_sku = %s"
        params.append(is_top_sku)

    query += " ORDER BY sku_id"

    results = db.execute_query(query, tuple(params) if params else None)
    return results


@app.post("/meta/products", response_model=Product, status_code=201)
async def create_product(product: ProductCreate, db: Database = Depends(get_db)):
    """Create a new product"""
    query = """
        INSERT INTO products (sku_id, name, brand, category, pack_size, barcode, is_top_sku)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        ON CONFLICT (sku_id) DO UPDATE SET
            name = EXCLUDED.name,
            brand = EXCLUDED.brand,
            category = EXCLUDED.category,
            pack_size = EXCLUDED.pack_size,
            barcode = EXCLUDED.barcode,
            is_top_sku = EXCLUDED.is_top_sku
        RETURNING *
    """
    result = db.execute_insert(query, (
        product.sku_id, product.name, product.brand, product.category.value,
        product.pack_size, product.barcode, product.is_top_sku
    ))
    return result


@app.put("/meta/products/{sku_id}", response_model=Product)
async def update_product(
    sku_id: str,
    product: ProductUpdate,
    db: Database = Depends(get_db)
):
    """Update an existing product"""
    # Build dynamic update query
    updates = []
    params = []

    if product.name is not None:
        updates.append("name = %s")
        params.append(product.name)
    if product.brand is not None:
        updates.append("brand = %s")
        params.append(product.brand)
    if product.category is not None:
        updates.append("category = %s")
        params.append(product.category.value)
    if product.pack_size is not None:
        updates.append("pack_size = %s")
        params.append(product.pack_size)
    if product.barcode is not None:
        updates.append("barcode = %s")
        params.append(product.barcode)
    if product.is_top_sku is not None:
        updates.append("is_top_sku = %s")
        params.append(product.is_top_sku)

    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update")

    params.append(sku_id)
    query = f"""
        UPDATE products SET {', '.join(updates)}
        WHERE sku_id = %s
        RETURNING *
    """

    result = db.execute_insert(query, tuple(params))
    if not result:
        raise HTTPException(status_code=404, detail="Product not found")
    return result


@app.delete("/meta/products/{sku_id}")
async def delete_product(sku_id: str, db: Database = Depends(get_db)):
    """Delete a product"""
    query = "DELETE FROM products WHERE sku_id = %s"
    count = db.execute_update(query, (sku_id,))
    if count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"message": "Product deleted", "sku_id": sku_id}


@app.post("/meta/products/bulk", response_model=BulkUploadResult)
async def bulk_upload_products(file: UploadFile = File(...), db: Database = Depends(get_db)):
    """Bulk upload products from CSV file"""
    result = BulkUploadResult()

    try:
        content = await file.read()
        content_str = content.decode('utf-8')
        csv_reader = csv.DictReader(io.StringIO(content_str))

        for row in csv_reader:
            result.total += 1
            try:
                # Validate required fields
                if not all(k in row for k in ['sku_id', 'name', 'brand', 'category']):
                    result.skipped += 1
                    result.errors.append(f"Row {result.total}: Missing required fields")
                    continue

                # Validate category
                if row['category'] not in [c.value for c in CategoryEnum]:
                    result.skipped += 1
                    result.errors.append(f"Row {result.total}: Invalid category '{row['category']}'")
                    continue

                # Upsert product
                query = """
                    INSERT INTO products (sku_id, name, brand, category, pack_size, barcode, is_top_sku)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (sku_id) DO UPDATE SET
                        name = EXCLUDED.name,
                        brand = EXCLUDED.brand,
                        category = EXCLUDED.category,
                        pack_size = EXCLUDED.pack_size,
                        barcode = EXCLUDED.barcode,
                        is_top_sku = EXCLUDED.is_top_sku
                    RETURNING (xmax = 0) AS inserted
                """

                is_top_sku = row.get('is_top_sku', 'false').lower() in ['true', '1', 'yes']
                res = db.execute_insert(query, (
                    row['sku_id'], row['name'], row['brand'], row['category'],
                    row.get('pack_size'), row.get('barcode'), is_top_sku
                ))

                if res and res.get('inserted'):
                    result.inserted += 1
                else:
                    result.updated += 1

            except Exception as e:
                result.skipped += 1
                result.errors.append(f"Row {result.total}: {str(e)}")

    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process file: {str(e)}")

    return result


# ============================================================================
# SHELVES ENDPOINTS
# ============================================================================

@app.get("/meta/shelves", response_model=List[Shelf])
async def get_shelves(
    shelf_id: Optional[str] = Query(None),
    category: Optional[CategoryEnum] = Query(None),
    db: Database = Depends(get_db)
):
    """Get shelves with optional filters"""
    query = "SELECT * FROM shelves WHERE 1=1"
    params = []

    if shelf_id:
        query += " AND shelf_id = %s"
        params.append(shelf_id)
    if category:
        query += " AND category = %s"
        params.append(category.value)

    query += " ORDER BY shelf_id"

    results = db.execute_query(query, tuple(params) if params else None)
    return results


@app.post("/meta/shelves", response_model=Shelf, status_code=201)
async def create_shelf(shelf: ShelfCreate, db: Database = Depends(get_db)):
    """Create a new shelf"""
    query = """
        INSERT INTO shelves (shelf_id, category, aisle, rows, columns, width_cm, height_cm)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        RETURNING *
    """
    result = db.execute_insert(query, (
        shelf.shelf_id, shelf.category.value, shelf.aisle,
        shelf.rows, shelf.columns, shelf.width_cm, shelf.height_cm
    ))
    return result


# ============================================================================
# PLANOGRAMS ENDPOINTS
# ============================================================================

@app.get("/meta/planograms/{planogram_id}", response_model=Planogram)
async def get_planogram(planogram_id: str, db: Database = Depends(get_db)):
    """Get planogram by ID"""
    query = "SELECT * FROM planograms WHERE planogram_id = %s"
    result = db.execute_one(query, (planogram_id,))

    if not result:
        raise HTTPException(status_code=404, detail="Planogram not found")

    # Parse JSONB slots
    result['slots'] = json.loads(result['slots']) if isinstance(result['slots'], str) else result['slots']
    return result


@app.get("/meta/planograms", response_model=List[Planogram])
async def get_planograms(
    shelf_id: Optional[str] = Query(None),
    db: Database = Depends(get_db)
):
    """Get planograms with optional filters"""
    query = "SELECT * FROM planograms WHERE 1=1"
    params = []

    if shelf_id:
        query += " AND shelf_id = %s"
        params.append(shelf_id)

    query += " ORDER BY planogram_id"

    results = db.execute_query(query, tuple(params) if params else None)

    # Parse JSONB slots for all results
    for result in results:
        result['slots'] = json.loads(result['slots']) if isinstance(result['slots'], str) else result['slots']

    return results


@app.post("/meta/planograms", response_model=Planogram, status_code=201)
async def create_planogram(planogram: PlanogramCreate, db: Database = Depends(get_db)):
    """Create a new planogram"""
    # Verify shelf exists
    shelf_query = "SELECT shelf_id FROM shelves WHERE shelf_id = %s"
    shelf = db.execute_one(shelf_query, (planogram.shelf_id,))
    if not shelf:
        raise HTTPException(status_code=404, detail=f"Shelf '{planogram.shelf_id}' not found")

    # Convert slots to JSON
    slots_json = json.dumps([slot.model_dump() for slot in planogram.slots])

    query = """
        INSERT INTO planograms (planogram_id, shelf_id, rows, columns, slots)
        VALUES (%s, %s, %s, %s, %s::jsonb)
        ON CONFLICT (planogram_id) DO UPDATE SET
            shelf_id = EXCLUDED.shelf_id,
            rows = EXCLUDED.rows,
            columns = EXCLUDED.columns,
            slots = EXCLUDED.slots
        RETURNING *
    """
    result = db.execute_insert(query, (
        planogram.planogram_id, planogram.shelf_id,
        planogram.rows, planogram.columns, slots_json
    ))

    # Parse JSONB slots
    result['slots'] = json.loads(result['slots']) if isinstance(result['slots'], str) else result['slots']
    return result


# ============================================================================
# STORE PLANOGRAM MAP ENDPOINTS
# ============================================================================

@app.get("/meta/store-planogram", response_model=StorePlanogramQuery)
async def get_store_planogram(
    store_id: str = Query(...),
    category: CategoryEnum = Query(...),
    effective_date: Optional[date] = Query(None),
    db: Database = Depends(get_db)
):
    """Get planogram for a store and category"""
    if effective_date is None:
        effective_date = date.today()

    query = """
        SELECT store_id, category, planogram_id, effective_from, effective_to
        FROM store_planogram_map
        WHERE store_id = %s
          AND category = %s
          AND effective_from <= %s
          AND (effective_to IS NULL OR effective_to >= %s)
        ORDER BY effective_from DESC
        LIMIT 1
    """

    result = db.execute_one(query, (store_id, category.value, effective_date, effective_date))

    if not result:
        raise HTTPException(
            status_code=404,
            detail=f"No planogram found for store '{store_id}', category '{category.value}'"
        )

    return result


@app.post("/meta/store-planogram", response_model=StorePlanogramMap, status_code=201)
async def create_store_planogram_map(
    mapping: StorePlanogramMapCreate,
    db: Database = Depends(get_db)
):
    """Create store to planogram mapping"""
    # Verify planogram exists
    pog_query = "SELECT planogram_id FROM planograms WHERE planogram_id = %s"
    pog = db.execute_one(pog_query, (mapping.planogram_id,))
    if not pog:
        raise HTTPException(status_code=404, detail=f"Planogram '{mapping.planogram_id}' not found")

    query = """
        INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from, effective_to)
        VALUES (%s, %s, %s, %s, %s)
        RETURNING *
    """
    result = db.execute_insert(query, (
        mapping.store_id, mapping.category.value, mapping.planogram_id,
        mapping.effective_from, mapping.effective_to
    ))
    return result


@app.get("/meta/store-categories", response_model=List[str])
async def get_store_categories(
    store_id: str = Query(..., description="Store ID to get categories for"),
    effective_date: Optional[date] = Query(None),
    db: Database = Depends(get_db)
):
    """Get all categories available for a specific store"""
    if effective_date is None:
        effective_date = date.today()

    query = """
        SELECT DISTINCT category
        FROM store_planogram_map
        WHERE store_id = %s
          AND effective_from <= %s
          AND (effective_to IS NULL OR effective_to >= %s)
        ORDER BY category
    """

    results = db.execute_query(query, (store_id, effective_date, effective_date))
    categories = [row['category'] for row in results]

    return categories


# ============================================================================
# PRICING ENDPOINTS
# ============================================================================

@app.get("/meta/pricing", response_model=List[Pricing])
async def get_pricing(
    sku_id: Optional[str] = Query(None),
    effective_date: Optional[date] = Query(None),
    db: Database = Depends(get_db)
):
    """Get pricing with optional filters"""
    if effective_date is None:
        effective_date = date.today()

    query = """
        SELECT * FROM pricing
        WHERE 1=1
    """
    params = []

    if sku_id:
        query += " AND sku_id = %s"
        params.append(sku_id)

    query += " AND effective_from <= %s"
    params.append(effective_date)

    query += " AND (effective_to IS NULL OR effective_to >= %s)"
    params.append(effective_date)

    query += " ORDER BY sku_id, effective_from DESC"

    results = db.execute_query(query, tuple(params))
    return results


@app.post("/meta/pricing", response_model=Pricing, status_code=201)
async def create_pricing(pricing: PricingCreate, db: Database = Depends(get_db)):
    """Create pricing entry"""
    query = """
        INSERT INTO pricing (sku_id, price, currency, effective_from, effective_to)
        VALUES (%s, %s, %s, %s, %s)
        RETURNING *
    """
    result = db.execute_insert(query, (
        pricing.sku_id, pricing.price, pricing.currency.value,
        pricing.effective_from, pricing.effective_to
    ))
    return result


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("API_PORT", "8001"))
    host = os.getenv("API_HOST", "0.0.0.0")
    uvicorn.run(app, host=host, port=port)
