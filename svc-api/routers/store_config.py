"""
Store Configuration Router
Handles store-level configuration: shelves, planograms, products, pricing
Store Managers and Regional Managers only
"""
import json
from typing import Optional, List
from fastapi import APIRouter, HTTPException, Query, Depends, Body
from pydantic import BaseModel
from database import Database, get_db
from auth import CurrentUser, get_current_user, verify_store_access

router = APIRouter(prefix="/api/store-config", tags=["store-config"])


# ============================================================================
# PYDANTIC MODELS
# ============================================================================

class ShelfCreate(BaseModel):
    shelf_id: str
    category: str
    aisle: Optional[str] = None
    rows: int
    columns: int
    width_cm: Optional[int] = None
    height_cm: Optional[int] = None

class ProductCreate(BaseModel):
    sku_id: str
    name: str
    brand: str
    category: str
    pack_size: Optional[str] = None
    barcode: Optional[str] = None
    is_top_sku: bool = False

class PricingCreate(BaseModel):
    sku_id: str
    price: float
    currency: str = "SGD"
    effective_from: str
    effective_to: Optional[str] = None


# ============================================================================
# SHELVES CONFIGURATION
# ============================================================================

@router.get("/{store_id}/shelves")
async def get_store_shelves(
    store_id: str,
    category: Optional[str] = Query(None),
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Get shelf configuration for a store

    Requires: store_manager or regional_manager role
    """
    try:
        # Verify role
        if current_user.role not in ['store_manager', 'regional_manager']:
            raise HTTPException(status_code=403, detail="Store Manager or Regional Manager role required")

        # Verify store access
        await verify_store_access(store_id, current_user)

        # Build query
        where_clauses = []
        params = []

        if category:
            where_clauses.append("category = ?")
            params.append(category)

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        query = f"""
            SELECT *
            FROM shelves
            WHERE 1=1 {where_str}
            ORDER BY category, shelf_id
        """

        shelves = db.execute_query(query, tuple(params) if params else None)

        return {
            "store_id": store_id,
            "shelves": shelves,
            "total": len(shelves)
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Get shelves error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch shelves: {str(e)}")


@router.post("/{store_id}/shelves", status_code=201)
async def create_shelf(
    store_id: str,
    shelf_data: ShelfCreate,
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Create a new shelf configuration

    Requires: store_manager or regional_manager role
    """
    try:
        # Verify role
        if current_user.role not in ['store_manager', 'regional_manager']:
            raise HTTPException(status_code=403, detail="Store Manager or Regional Manager role required")

        # Verify store access
        await verify_store_access(store_id, current_user)

        # Insert shelf
        query = """
            INSERT INTO shelves (shelf_id, category, aisle, rows, columns, width_cm, height_cm)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """

        with db.get_cursor() as cursor:
            cursor.execute(query, (
                shelf_data.shelf_id,
                shelf_data.category,
                shelf_data.aisle,
                shelf_data.rows,
                shelf_data.columns,
                shelf_data.width_cm,
                shelf_data.height_cm
            ))

        return {
            "shelf_id": shelf_data.shelf_id,
            "message": "Shelf created successfully"
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Create shelf error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to create shelf: {str(e)}")


@router.delete("/{store_id}/shelves/{shelf_id}")
async def delete_shelf(
    store_id: str,
    shelf_id: str,
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Delete a shelf configuration

    Requires: store_manager or regional_manager role
    """
    try:
        # Verify role
        if current_user.role not in ['store_manager', 'regional_manager']:
            raise HTTPException(status_code=403, detail="Store Manager or Regional Manager role required")

        # Verify store access
        await verify_store_access(store_id, current_user)

        query = "DELETE FROM shelves WHERE shelf_id = ?"
        affected = db.execute_update(query, (shelf_id,))

        if affected == 0:
            raise HTTPException(status_code=404, detail="Shelf not found")

        return {"message": "Shelf deleted successfully"}

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Delete shelf error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to delete shelf: {str(e)}")


# ============================================================================
# PLANOGRAMS CONFIGURATION
# ============================================================================

@router.get("/{store_id}/planograms")
async def get_store_planograms(
    store_id: str,
    category: Optional[str] = Query(None),
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Get planograms assigned to a store

    Requires: store_manager or regional_manager role
    """
    try:
        # Verify role
        if current_user.role not in ['store_manager', 'regional_manager']:
            raise HTTPException(status_code=403, detail="Store Manager or Regional Manager role required")

        # Verify store access
        await verify_store_access(store_id, current_user)

        # Build query
        where_clauses = ["spm.store_id = ?"]
        params = [store_id]

        if category:
            where_clauses.append("spm.category = ?")
            params.append(category)

        where_str = " AND ".join(where_clauses)

        query = f"""
            SELECT
                p.planogram_id,
                p.shelf_id,
                p.rows,
                p.columns,
                spm.category,
                spm.effective_from,
                spm.effective_to,
                spm.created_at
            FROM store_planogram_map spm
            JOIN planograms p ON spm.planogram_id = p.planogram_id
            WHERE {where_str}
            AND (spm.effective_to IS NULL OR spm.effective_to >= DATE('now'))
            ORDER BY spm.category, spm.effective_from DESC
        """

        planograms = db.execute_query(query, tuple(params))

        return {
            "store_id": store_id,
            "planograms": planograms,
            "total": len(planograms)
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Get planograms error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch planograms: {str(e)}")


# ============================================================================
# PRODUCTS CONFIGURATION
# ============================================================================

@router.get("/{store_id}/products")
async def get_store_products(
    store_id: str,
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Get products configured for a store

    Requires: store_manager or regional_manager role
    """
    try:
        # Verify role
        if current_user.role not in ['store_manager', 'regional_manager']:
            raise HTTPException(status_code=403, detail="Store Manager or Regional Manager role required")

        # Verify store access
        await verify_store_access(store_id, current_user)

        # Build query
        where_clauses = []
        params = []

        if category:
            where_clauses.append("category = ?")
            params.append(category)

        if search:
            where_clauses.append("(name LIKE ? OR brand LIKE ? OR sku_id LIKE ?)")
            search_term = f"%{search}%"
            params.extend([search_term, search_term, search_term])

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        query = f"""
            SELECT *
            FROM products
            WHERE 1=1 {where_str}
            ORDER BY category, brand, name
        """

        products = db.execute_query(query, tuple(params) if params else None)

        # Convert is_top_sku to boolean
        for product in products:
            product['is_top_sku'] = bool(product['is_top_sku'])

        return {
            "store_id": store_id,
            "products": products,
            "total": len(products)
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Get products error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch products: {str(e)}")


@router.post("/{store_id}/products", status_code=201)
async def create_product(
    store_id: str,
    product_data: ProductCreate,
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Create a new product

    Requires: store_manager or regional_manager role
    """
    try:
        # Verify role
        if current_user.role not in ['store_manager', 'regional_manager']:
            raise HTTPException(status_code=403, detail="Store Manager or Regional Manager role required")

        # Verify store access
        await verify_store_access(store_id, current_user)

        # Insert product
        query = """
            INSERT INTO products (sku_id, name, brand, category, pack_size, barcode, is_top_sku)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """

        with db.get_cursor() as cursor:
            cursor.execute(query, (
                product_data.sku_id,
                product_data.name,
                product_data.brand,
                product_data.category,
                product_data.pack_size,
                product_data.barcode,
                1 if product_data.is_top_sku else 0
            ))

        return {
            "sku_id": product_data.sku_id,
            "message": "Product created successfully"
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Create product error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to create product: {str(e)}")


@router.delete("/{store_id}/products/{sku_id}")
async def delete_product(
    store_id: str,
    sku_id: str,
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Delete a product

    Requires: store_manager or regional_manager role
    """
    try:
        # Verify role
        if current_user.role not in ['store_manager', 'regional_manager']:
            raise HTTPException(status_code=403, detail="Store Manager or Regional Manager role required")

        # Verify store access
        await verify_store_access(store_id, current_user)

        query = "DELETE FROM products WHERE sku_id = ?"
        affected = db.execute_update(query, (sku_id,))

        if affected == 0:
            raise HTTPException(status_code=404, detail="Product not found")

        return {"message": "Product deleted successfully"}

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Delete product error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to delete product: {str(e)}")


# ============================================================================
# PRICING CONFIGURATION
# ============================================================================

@router.get("/{store_id}/pricing")
async def get_store_pricing(
    store_id: str,
    sku_id: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Get pricing configuration for a store

    Requires: store_manager or regional_manager role
    """
    try:
        # Verify role
        if current_user.role not in ['store_manager', 'regional_manager']:
            raise HTTPException(status_code=403, detail="Store Manager or Regional Manager role required")

        # Verify store access
        await verify_store_access(store_id, current_user)

        # Build query
        where_clauses = []
        params = []

        if sku_id:
            where_clauses.append("pr.sku_id = ?")
            params.append(sku_id)

        if category:
            where_clauses.append("p.category = ?")
            params.append(category)

        # Only show current/future prices
        where_clauses.append("(pr.effective_to IS NULL OR pr.effective_to >= DATE('now'))")

        where_str = " AND ".join(where_clauses)

        query = f"""
            SELECT
                pr.sku_id,
                p.name as product_name,
                p.brand,
                p.category,
                pr.price,
                pr.currency,
                pr.effective_from,
                pr.effective_to,
                pr.created_at
            FROM pricing pr
            JOIN products p ON pr.sku_id = p.sku_id
            WHERE {where_str}
            ORDER BY p.category, p.brand, p.name, pr.effective_from DESC
        """

        pricing = db.execute_query(query, tuple(params))

        return {
            "store_id": store_id,
            "pricing": pricing,
            "total": len(pricing)
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Get pricing error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch pricing: {str(e)}")


@router.post("/{store_id}/pricing", status_code=201)
async def create_pricing(
    store_id: str,
    pricing_data: PricingCreate,
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Create a new pricing record

    Requires: store_manager or regional_manager role
    """
    try:
        # Verify role
        if current_user.role not in ['store_manager', 'regional_manager']:
            raise HTTPException(status_code=403, detail="Store Manager or Regional Manager role required")

        # Verify store access
        await verify_store_access(store_id, current_user)

        # Insert pricing
        query = """
            INSERT INTO pricing (sku_id, price, currency, effective_from, effective_to)
            VALUES (?, ?, ?, ?, ?)
        """

        with db.get_cursor() as cursor:
            cursor.execute(query, (
                pricing_data.sku_id,
                pricing_data.price,
                pricing_data.currency,
                pricing_data.effective_from,
                pricing_data.effective_to
            ))

        return {
            "sku_id": pricing_data.sku_id,
            "message": "Pricing created successfully"
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Create pricing error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to create pricing: {str(e)}")


@router.delete("/{store_id}/pricing/{sku_id}/{effective_from}")
async def delete_pricing(
    store_id: str,
    sku_id: str,
    effective_from: str,
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Delete a pricing record

    Requires: store_manager or regional_manager role
    """
    try:
        # Verify role
        if current_user.role not in ['store_manager', 'regional_manager']:
            raise HTTPException(status_code=403, detail="Store Manager or Regional Manager role required")

        # Verify store access
        await verify_store_access(store_id, current_user)

        query = "DELETE FROM pricing WHERE sku_id = ? AND effective_from = ?"
        affected = db.execute_update(query, (sku_id, effective_from))

        if affected == 0:
            raise HTTPException(status_code=404, detail="Pricing record not found")

        return {"message": "Pricing deleted successfully"}

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Delete pricing error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to delete pricing: {str(e)}")
