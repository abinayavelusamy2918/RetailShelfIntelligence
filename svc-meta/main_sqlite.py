"""
Metadata API Service - FastAPI application (SQLite version)
Handles products, shelves, planograms, and pricing metadata
"""
import os
import json
import csv
import io
from typing import List, Optional
from datetime import date, datetime
from fastapi import FastAPI, HTTPException, UploadFile, File, Query, Depends, Form
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from models import (
    Product, ProductCreate, ProductUpdate,
    Shelf, ShelfCreate,
    Planogram, PlanogramCreate,
    StorePlanogramMap, StorePlanogramMapCreate, StorePlanogramQuery,
    Pricing, PricingCreate,
    BulkUploadResult,
    CategoryEnum,
    User, LoginRequest, LoginResponse, RefreshTokenRequest, TokenData
)
from database_sqlite import get_db, init_db, Database
from auth_utils import verify_password, create_access_token, create_refresh_token, decode_token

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
    print("🚀 Starting Metadata API Service (SQLite)...")
    init_db()
    print("✅ Database initialized")


@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "service": "svc-meta",
        "version": "1.0.0",
        "database": "sqlite",
        "status": "healthy"
    }


@app.get("/health")
async def health():
    """Health check endpoint"""
    return {"status": "healthy", "service": "svc-meta", "database": "sqlite"}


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
        query += f" AND sku_id = ?"
        params.append(sku_id)
    if category:
        query += f" AND category = ?"
        params.append(category.value)
    if brand:
        query += f" AND brand = ?"
        params.append(brand)
    if is_top_sku is not None:
        query += f" AND is_top_sku = ?"
        params.append(1 if is_top_sku else 0)

    query += " ORDER BY sku_id"

    results = db.execute_query(query, tuple(params) if params else None)
    # Convert is_top_sku from int to bool
    for r in results:
        r['is_top_sku'] = bool(r['is_top_sku'])
    return results


@app.post("/meta/products", response_model=Product, status_code=201)
async def create_product(product: ProductCreate, db: Database = Depends(get_db)):
    """Create a new product"""
    query = """
        INSERT INTO products (sku_id, name, brand, category, pack_size, barcode, is_top_sku)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(sku_id) DO UPDATE SET
            name = excluded.name,
            brand = excluded.brand,
            category = excluded.category,
            pack_size = excluded.pack_size,
            barcode = excluded.barcode,
            is_top_sku = excluded.is_top_sku
    """
    with db.get_cursor() as cursor:
        cursor.execute(query, (
            product.sku_id, product.name, product.brand, product.category.value,
            product.pack_size, product.barcode, 1 if product.is_top_sku else 0
        ))
        cursor.execute("SELECT * FROM products WHERE sku_id = ?", (product.sku_id,))
        result = dict(cursor.fetchone())
        result['is_top_sku'] = bool(result['is_top_sku'])
        return result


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
                if not all(k in row for k in ['sku_id', 'name', 'brand', 'category']):
                    result.skipped += 1
                    result.errors.append(f"Row {result.total}: Missing required fields")
                    continue

                if row['category'] not in [c.value for c in CategoryEnum]:
                    result.skipped += 1
                    result.errors.append(f"Row {result.total}: Invalid category '{row['category']}'")
                    continue

                is_top_sku = row.get('is_top_sku', 'false').lower() in ['true', '1', 'yes']

                with db.get_cursor() as cursor:
                    cursor.execute("SELECT sku_id FROM products WHERE sku_id = ?", (row['sku_id'],))
                    exists = cursor.fetchone() is not None

                    cursor.execute("""
                        INSERT OR REPLACE INTO products (sku_id, name, brand, category, pack_size, barcode, is_top_sku)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                    """, (
                        row['sku_id'], row['name'], row['brand'], row['category'],
                        row.get('pack_size'), row.get('barcode'), 1 if is_top_sku else 0
                    ))

                    if exists:
                        result.updated += 1
                    else:
                        result.inserted += 1

            except Exception as e:
                result.skipped += 1
                result.errors.append(f"Row {result.total}: {str(e)}")

    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process file: {str(e)}")

    return result


# ============================================================================
# SHELVES ENDPOINTS
# ============================================================================

@app.post("/meta/shelves", response_model=Shelf, status_code=201)
async def create_shelf(shelf: ShelfCreate, db: Database = Depends(get_db)):
    """Create a new shelf"""
    query = """
        INSERT INTO shelves (shelf_id, category, aisle, rows, columns, width_cm, height_cm)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """
    with db.get_cursor() as cursor:
        cursor.execute(query, (
            shelf.shelf_id, shelf.category.value, shelf.aisle,
            shelf.rows, shelf.columns, shelf.width_cm, shelf.height_cm
        ))
        cursor.execute("SELECT * FROM shelves WHERE shelf_id = ?", (shelf.shelf_id,))
        return dict(cursor.fetchone())


# ============================================================================
# PLANOGRAMS ENDPOINTS
# ============================================================================

@app.get("/meta/planograms/{planogram_id}", response_model=Planogram)
async def get_planogram(planogram_id: str, db: Database = Depends(get_db)):
    """Get planogram by ID"""
    query = "SELECT * FROM planograms WHERE planogram_id = ?"
    result = db.execute_one(query, (planogram_id,))

    if not result:
        raise HTTPException(status_code=404, detail="Planogram not found")

    result['slots'] = json.loads(result['slots'])
    return result


@app.post("/meta/planograms", response_model=Planogram, status_code=201)
async def create_planogram(planogram: PlanogramCreate, db: Database = Depends(get_db)):
    """Create a new planogram"""
    shelf_query = "SELECT shelf_id FROM shelves WHERE shelf_id = ?"
    shelf = db.execute_one(shelf_query, (planogram.shelf_id,))
    if not shelf:
        raise HTTPException(status_code=404, detail=f"Shelf '{planogram.shelf_id}' not found")

    slots_json = json.dumps([slot.model_dump() for slot in planogram.slots])

    query = """
        INSERT OR REPLACE INTO planograms (planogram_id, shelf_id, rows, columns, slots)
        VALUES (?, ?, ?, ?, ?)
    """
    with db.get_cursor() as cursor:
        cursor.execute(query, (
            planogram.planogram_id, planogram.shelf_id,
            planogram.rows, planogram.columns, slots_json
        ))
        cursor.execute("SELECT * FROM planograms WHERE planogram_id = ?", (planogram.planogram_id,))
        result = dict(cursor.fetchone())
        result['slots'] = json.loads(result['slots'])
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
        WHERE store_id = ?
          AND category = ?
          AND effective_from <= ?
          AND (effective_to IS NULL OR effective_to >= ?)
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
    pog_query = "SELECT planogram_id FROM planograms WHERE planogram_id = ?"
    pog = db.execute_one(pog_query, (mapping.planogram_id,))
    if not pog:
        raise HTTPException(status_code=404, detail=f"Planogram '{mapping.planogram_id}' not found")

    query = """
        INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from, effective_to)
        VALUES (?, ?, ?, ?, ?)
    """
    with db.get_cursor() as cursor:
        cursor.execute(query, (
            mapping.store_id, mapping.category.value, mapping.planogram_id,
            mapping.effective_from, mapping.effective_to
        ))
        cursor.execute("""
            SELECT * FROM store_planogram_map
            WHERE store_id = ? AND category = ? AND effective_from = ?
        """, (mapping.store_id, mapping.category.value, mapping.effective_from))
        return dict(cursor.fetchone())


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
        WHERE store_id = ?
          AND effective_from <= ?
          AND (effective_to IS NULL OR effective_to >= ?)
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
        query += " AND sku_id = ?"
        params.append(sku_id)

    query += " AND effective_from <= ?"
    params.append(effective_date)

    query += " AND (effective_to IS NULL OR effective_to >= ?)"
    params.append(effective_date)

    query += " ORDER BY sku_id, effective_from DESC"

    results = db.execute_query(query, tuple(params))
    return results


@app.post("/meta/pricing", response_model=Pricing, status_code=201)
async def create_pricing(pricing: PricingCreate, db: Database = Depends(get_db)):
    """Create pricing entry"""
    query = """
        INSERT INTO pricing (sku_id, price, currency, effective_from, effective_to)
        VALUES (?, ?, ?, ?, ?)
    """
    with db.get_cursor() as cursor:
        cursor.execute(query, (
            pricing.sku_id, pricing.price, pricing.currency.value,
            pricing.effective_from, pricing.effective_to
        ))
        cursor.execute("""
            SELECT * FROM pricing WHERE sku_id = ? AND effective_from = ?
        """, (pricing.sku_id, pricing.effective_from))
        return dict(cursor.fetchone())


# ============================================================================
# AUTHENTICATION ENDPOINTS
# ============================================================================

@app.post("/auth/login", response_model=LoginResponse)
async def login(request: LoginRequest, db: Database = Depends(get_db)):
    """
    Authenticate user and return JWT tokens

    Body parameters:
    - email: User email
    - password: User password

    Returns:
    - access_token: JWT access token (1 hour)
    - refresh_token: JWT refresh token (7 days)
    - user: User information
    """
    try:
        # Query user from database
        with db.get_cursor() as cursor:
            cursor.execute("""
                SELECT user_id, email, password_hash, name, role, store_ids, is_active, created_at, updated_at
                FROM users
                WHERE email = ? AND is_active = 1
            """, (request.email,))

            user_row = cursor.fetchone()

            if not user_row:
                raise HTTPException(status_code=401, detail="Invalid email or password")

            # Verify password
            if not verify_password(request.password, user_row['password_hash']):
                raise HTTPException(status_code=401, detail="Invalid email or password")

            # Parse store_ids from JSON
            store_ids = json.loads(user_row['store_ids']) if user_row['store_ids'] else []

            # Create user object
            user = User(
                user_id=user_row['user_id'],
                email=user_row['email'],
                name=user_row['name'],
                role=user_row['role'],
                store_ids=store_ids,
                is_active=bool(user_row['is_active']),
                created_at=user_row['created_at'],
                updated_at=user_row['updated_at']
            )

            # Create JWT tokens
            token_data = {
                'user_id': user.user_id,
                'email': user.email,
                'role': user.role,
                'store_ids': user.store_ids
            }

            access_token = create_access_token(token_data)
            refresh_token = create_refresh_token({'user_id': user.user_id})

            print(f"✅ User logged in: {user.email} ({user.role})")

            return LoginResponse(
                access_token=access_token,
                refresh_token=refresh_token,
                token_type="bearer",
                user=user
            )

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Login error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Login failed: {str(e)}")


@app.post("/auth/refresh")
async def refresh_token(request: RefreshTokenRequest, db: Database = Depends(get_db)):
    """
    Refresh access token using refresh token

    Body parameters:
    - refresh_token: JWT refresh token

    Returns:
    - access_token: New JWT access token
    - token_type: "bearer"
    """
    try:
        # Decode refresh token
        payload = decode_token(request.refresh_token)

        if payload.get('type') != 'refresh':
            raise HTTPException(status_code=401, detail="Invalid token type")

        user_id = payload.get('user_id')
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")

        # Get user from database
        with db.get_cursor() as cursor:
            cursor.execute("""
                SELECT user_id, email, role, store_ids, is_active
                FROM users
                WHERE user_id = ? AND is_active = 1
            """, (user_id,))

            user_row = cursor.fetchone()

            if not user_row:
                raise HTTPException(status_code=401, detail="User not found")

            # Parse store_ids
            store_ids = json.loads(user_row['store_ids']) if user_row['store_ids'] else []

            # Create new access token
            token_data = {
                'user_id': user_row['user_id'],
                'email': user_row['email'],
                'role': user_row['role'],
                'store_ids': store_ids
            }

            new_access_token = create_access_token(token_data)

            return {
                'access_token': new_access_token,
                'token_type': 'bearer'
            }

    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Token refresh error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Token refresh failed: {str(e)}")


@app.get("/auth/me", response_model=User)
async def get_current_user(authorization: str = Query(None, alias="Authorization"), db: Database = Depends(get_db)):
    """
    Get current user information from JWT token

    Headers:
    - Authorization: Bearer <access_token>

    Returns:
    - User information
    """
    try:
        if not authorization or not authorization.startswith('Bearer '):
            raise HTTPException(status_code=401, detail="Missing or invalid authorization header")

        # Extract token
        token = authorization.split(' ')[1]

        # Decode token
        payload = decode_token(token)

        if payload.get('type') != 'access':
            raise HTTPException(status_code=401, detail="Invalid token type")

        user_id = payload.get('user_id')
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")

        # Get user from database
        with db.get_cursor() as cursor:
            cursor.execute("""
                SELECT user_id, email, name, role, store_ids, is_active, created_at, updated_at
                FROM users
                WHERE user_id = ? AND is_active = 1
            """, (user_id,))

            user_row = cursor.fetchone()

            if not user_row:
                raise HTTPException(status_code=401, detail="User not found")

            # Parse store_ids
            store_ids = json.loads(user_row['store_ids']) if user_row['store_ids'] else []

            return User(
                user_id=user_row['user_id'],
                email=user_row['email'],
                name=user_row['name'],
                role=user_row['role'],
                store_ids=store_ids,
                is_active=bool(user_row['is_active']),
                created_at=user_row['created_at'],
                updated_at=user_row['updated_at']
            )

    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Get current user error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to get user: {str(e)}")


# ============================================================================
# STORES ENDPOINTS
# ============================================================================

@app.get("/api/stores")
async def get_stores(
    region: Optional[str] = Query(None),
    is_active: Optional[bool] = Query(None, alias="is_active"),
    db: Database = Depends(get_db)
):
    """
    Get all stores with optional filters

    Query parameters:
    - region: Filter by region (optional)
    - is_active: Filter by active status (optional)

    Returns:
    - stores: List of store objects
    """
    try:
        where_clauses = []
        params = []

        if region:
            where_clauses.append("region = ?")
            params.append(region)

        if is_active is not None:
            where_clauses.append("is_active = ?")
            params.append(1 if is_active else 0)

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        query = f"""
            SELECT store_id, store_name, location, region, is_active, created_at, updated_at
            FROM stores
            WHERE 1=1 {where_str}
            ORDER BY store_name
        """

        stores = db.execute_query(query, tuple(params) if params else None)

        # Convert is_active from int to bool for each store
        for store in stores:
            store['is_active'] = bool(store['is_active'])
            # Format for mobile app compatibility
            store['id'] = store['store_id']
            store['name'] = store['store_name']

        return {
            "stores": stores,
            "total": len(stores)
        }

    except Exception as e:
        print(f"❌ Get stores error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch stores: {str(e)}")


# ============================================================================
# SCANS ENDPOINTS
# ============================================================================

@app.get("/scans")
async def get_scans(
    store_id: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    from_date: Optional[str] = Query(None, alias="from"),
    to_date: Optional[str] = Query(None, alias="to"),
    quality_status: Optional[str] = Query(None),
    limit: int = Query(50, le=200),
    offset: int = Query(0),
    db: Database = Depends(get_db)
):
    """
    Get scans with optional filters

    Query parameters:
    - store_id: Filter by store
    - category: Filter by category
    - from: Start date (YYYY-MM-DD)
    - to: End date (YYYY-MM-DD)
    - quality_status: Filter by quality status
    - limit: Max results (default 50, max 200)
    - offset: Pagination offset
    """
    try:
        where_clauses = []
        params = []

        if store_id:
            where_clauses.append("store_id = ?")
            params.append(store_id)

        if category:
            where_clauses.append("category = ?")
            params.append(category)

        if from_date:
            where_clauses.append("DATE(timestamp) >= ?")
            params.append(from_date)

        if to_date:
            where_clauses.append("DATE(timestamp) <= ?")
            params.append(to_date)

        if quality_status:
            where_clauses.append("quality_status = ?")
            params.append(quality_status)

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        # Get total count
        count_query = f"SELECT COUNT(*) as total FROM scans WHERE 1=1 {where_str}"
        count_result = db.execute_one(count_query, tuple(params) if params else None)
        total = count_result['total']

        # Get scans
        query = f"""
            SELECT *
            FROM scans
            WHERE 1=1 {where_str}
            ORDER BY timestamp DESC
            LIMIT ? OFFSET ?
        """
        params.extend([limit, offset])
        scans = db.execute_query(query, tuple(params))

        # Parse JSON fields
        import ast
        for scan in scans:
            # Handle both JSON and Python literal formats
            if scan['quality_metrics']:
                try:
                    scan['quality_metrics'] = json.loads(scan['quality_metrics'])
                except json.JSONDecodeError:
                    # Try parsing as Python literal (in case it's saved as str(dict))
                    try:
                        scan['quality_metrics'] = ast.literal_eval(scan['quality_metrics'])
                    except (ValueError, SyntaxError):
                        scan['quality_metrics'] = None
            else:
                scan['quality_metrics'] = None

            if scan['quality_hints']:
                try:
                    scan['quality_hints'] = json.loads(scan['quality_hints'])
                except json.JSONDecodeError:
                    try:
                        scan['quality_hints'] = ast.literal_eval(scan['quality_hints'])
                    except (ValueError, SyntaxError):
                        scan['quality_hints'] = []
            else:
                scan['quality_hints'] = []

        return {
            "scans": scans,
            "total": total,
            "limit": limit,
            "offset": offset
        }

    except Exception as e:
        print(f"❌ Get scans error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch scans: {str(e)}")


@app.get("/scans/{scan_id}")
async def get_scan_detail(scan_id: str, db: Database = Depends(get_db)):
    """Get scan details including violations"""
    try:
        # Get scan
        scan_query = "SELECT * FROM scans WHERE scan_id = ?"
        scan = db.execute_one(scan_query, (scan_id,))

        if not scan:
            raise HTTPException(status_code=404, detail="Scan not found")

        # Parse JSON fields
        import ast
        # Handle both JSON and Python literal formats for quality_metrics
        if scan['quality_metrics']:
            try:
                scan['quality_metrics'] = json.loads(scan['quality_metrics'])
            except json.JSONDecodeError:
                try:
                    scan['quality_metrics'] = ast.literal_eval(scan['quality_metrics'])
                except (ValueError, SyntaxError):
                    scan['quality_metrics'] = None
        else:
            scan['quality_metrics'] = None

        # Handle both JSON and Python literal formats for quality_hints
        if scan['quality_hints']:
            try:
                scan['quality_hints'] = json.loads(scan['quality_hints'])
            except json.JSONDecodeError:
                try:
                    scan['quality_hints'] = ast.literal_eval(scan['quality_hints'])
                except (ValueError, SyntaxError):
                    scan['quality_hints'] = []
        else:
            scan['quality_hints'] = []

        # Get violations
        violations_query = "SELECT * FROM violations WHERE scan_id = ?"
        violations = db.execute_query(violations_query, (scan_id,))

        # Parse violation details
        for v in violations:
            if v['details']:
                try:
                    v['details'] = json.loads(v['details'])
                except json.JSONDecodeError:
                    try:
                        v['details'] = ast.literal_eval(v['details'])
                    except (ValueError, SyntaxError):
                        v['details'] = {}
            else:
                v['details'] = {}

        scan['violations'] = violations

        # Get detections
        detections_query = "SELECT * FROM detections WHERE scan_id = ? ORDER BY confidence DESC"
        detections = db.execute_query(detections_query, (scan_id,))

        # Format detections for frontend
        scan['detections'] = [
            {
                'sku': d['sku_id'],
                'label': d['label'],
                'conf': d['confidence'],
                'bbox': [d['bbox_x1'], d['bbox_y1'], d['bbox_x2'], d['bbox_y2']] if d['bbox_x1'] is not None else None,
                'slot_id': d['slot_id']
            }
            for d in detections
        ]

        # Get recommendations
        recommendations_query = "SELECT * FROM recommendations WHERE scan_id = ? ORDER BY priority DESC, created_at ASC"
        recommendations = db.execute_query(recommendations_query, (scan_id,))

        # Parse recommendation details
        for rec in recommendations:
            if rec['details']:
                try:
                    rec['details'] = json.loads(rec['details'])
                except json.JSONDecodeError:
                    rec['details'] = {}
            else:
                rec['details'] = {}

        scan['recommendations'] = recommendations

        return scan

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Get scan detail error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch scan: {str(e)}")


@app.post("/scans", status_code=201)
async def create_scan(
    scan_id: str = Form(...),
    store_id: str = Form(...),
    aisle: str = Form(...),
    category: str = Form(...),
    timestamp: str = Form(...),
    image_url: str = Form(...),
    thumbnail_url: Optional[str] = Form(None),
    quality_status: str = Form("GOOD"),
    quality_metrics: Optional[str] = Form(None),
    quality_hints: Optional[str] = Form(None),
    total_detections: int = Form(0),
    total_violations: int = Form(0),
    processing_status: str = Form("COMPLETED"),
    db: Database = Depends(get_db)
):
    """Create a new scan"""
    try:
        query = """
            INSERT INTO scans (
                scan_id, store_id, aisle, category, timestamp,
                image_url, thumbnail_url, quality_status, quality_metrics,
                quality_hints, total_detections, total_violations, processing_status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """

        with db.get_cursor() as cursor:
            cursor.execute(query, (
                scan_id, store_id, aisle, category, timestamp,
                image_url, thumbnail_url, quality_status, quality_metrics,
                quality_hints, total_detections, total_violations, processing_status
            ))

        return {"scan_id": scan_id, "message": "Scan created successfully"}

    except Exception as e:
        print(f"❌ Create scan error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to create scan: {str(e)}")


# ============================================================================
# ACTIONS ENDPOINTS
# ============================================================================

@app.get("/actions")
async def get_actions(
    store_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    action_type: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    limit: int = Query(50, le=200),
    offset: int = Query(0),
    db: Database = Depends(get_db)
):
    """
    Get actions with optional filters

    Query parameters:
    - store_id: Filter by store
    - status: Filter by status (OPEN, IN_PROGRESS, DONE)
    - action_type: Filter by action type
    - priority: Filter by priority
    - limit: Max results (default 50, max 200)
    - offset: Pagination offset
    """
    try:
        where_clauses = []
        params = []

        if store_id:
            where_clauses.append("store_id = ?")
            params.append(store_id)

        if status:
            where_clauses.append("status = ?")
            params.append(status)

        if action_type:
            where_clauses.append("action_type = ?")
            params.append(action_type)

        if priority:
            where_clauses.append("priority = ?")
            params.append(priority)

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        # Get total count
        count_query = f"SELECT COUNT(*) as total FROM actions WHERE 1=1 {where_str}"
        count_result = db.execute_one(count_query, tuple(params) if params else None)
        total = count_result['total']

        # Get actions
        query = f"""
            SELECT *
            FROM actions
            WHERE 1=1 {where_str}
            ORDER BY created_at DESC
            LIMIT ? OFFSET ?
        """
        params.extend([limit, offset])
        actions = db.execute_query(query, tuple(params))

        # Parse JSON details
        for action in actions:
            action['details'] = json.loads(action['details']) if action['details'] else {}

        return {
            "actions": actions,
            "total": total,
            "limit": limit,
            "offset": offset
        }

    except Exception as e:
        print(f"❌ Get actions error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch actions: {str(e)}")


@app.patch("/actions/{action_id}")
async def update_action(
    action_id: str,
    update_data: dict,
    db: Database = Depends(get_db)
):
    """Update action status"""
    try:
        # Check if action exists
        check_query = "SELECT action_id FROM actions WHERE action_id = ?"
        existing = db.execute_one(check_query, (action_id,))

        if not existing:
            raise HTTPException(status_code=404, detail="Action not found")

        update_fields = []
        params = []

        # Extract status from request body
        status = update_data.get('status')
        completed_by = update_data.get('completed_by')

        if status:
            update_fields.append("status = ?")
            params.append(status)

            if status == "DONE":
                update_fields.append("completed_at = ?")
                params.append(datetime.now().isoformat())

                if completed_by:
                    update_fields.append("completed_by = ?")
                    params.append(completed_by)

        if not update_fields:
            raise HTTPException(status_code=400, detail="No fields to update")

        params.append(action_id)
        update_query = f"""
            UPDATE actions
            SET {', '.join(update_fields)}
            WHERE action_id = ?
        """

        with db.get_cursor() as cursor:
            cursor.execute(update_query, tuple(params))

        return {"action_id": action_id, "message": "Action updated successfully"}

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Update action error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to update action: {str(e)}")


@app.get("/actions/daily")
async def get_actions_by_day(
    store_id: Optional[str] = Query(None),
    from_date: Optional[str] = Query(None),
    to_date: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    action_type: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    db: Database = Depends(get_db)
):
    """
    Get actions grouped by day with details

    Query parameters:
    - store_id: Filter by store (optional)
    - from_date: Start date (YYYY-MM-DD) (optional)
    - to_date: End date (YYYY-MM-DD) (optional)
    - status: Filter by status (OPEN, IN_PROGRESS, DONE) (optional)
    - action_type: Filter by action type (optional)
    - priority: Filter by priority (High, Medium, Low) (optional)

    Returns actions grouped by date with summary counts
    """
    try:
        where_clauses = []
        params = []

        if store_id:
            where_clauses.append("store_id = ?")
            params.append(store_id)

        if from_date:
            where_clauses.append("DATE(created_at) >= ?")
            params.append(from_date)

        if to_date:
            where_clauses.append("DATE(created_at) <= ?")
            params.append(to_date)

        if status:
            where_clauses.append("status = ?")
            params.append(status)

        if action_type:
            where_clauses.append("action_type = ?")
            params.append(action_type)

        if priority:
            where_clauses.append("priority = ?")
            params.append(priority)

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        # Get actions grouped by day
        query = f"""
            SELECT
                DATE(created_at) as date,
                COUNT(*) as total_actions,
                SUM(CASE WHEN status = 'OPEN' THEN 1 ELSE 0 END) as open_count,
                SUM(CASE WHEN status = 'IN_PROGRESS' THEN 1 ELSE 0 END) as in_progress_count,
                SUM(CASE WHEN status = 'DONE' THEN 1 ELSE 0 END) as done_count,
                SUM(CASE WHEN priority = 'High' THEN 1 ELSE 0 END) as high_priority_count,
                SUM(CASE WHEN priority = 'Medium' THEN 1 ELSE 0 END) as medium_priority_count,
                SUM(CASE WHEN priority = 'Low' THEN 1 ELSE 0 END) as low_priority_count
            FROM actions
            WHERE 1=1 {where_str}
            GROUP BY DATE(created_at)
            ORDER BY DATE(created_at) DESC
        """

        daily_summary = db.execute_query(query, tuple(params) if params else None)

        # For each date, get the actual actions
        result = []
        for day in daily_summary:
            date_str = day['date']

            # Get actions for this specific date
            actions_query = f"""
                SELECT *
                FROM actions
                WHERE DATE(created_at) = ? {where_str}
                ORDER BY priority DESC, created_at DESC
            """
            actions_params = [date_str]
            if params:
                actions_params.extend(params)

            actions = db.execute_query(actions_query, tuple(actions_params))

            # Parse JSON details for each action
            for action in actions:
                if action['details']:
                    try:
                        action['details'] = json.loads(action['details'])
                    except json.JSONDecodeError:
                        # Handle Python dict format (single quotes)
                        import ast
                        try:
                            action['details'] = ast.literal_eval(action['details'])
                        except (ValueError, SyntaxError):
                            action['details'] = {}
                else:
                    action['details'] = {}

            result.append({
                "date": date_str,
                "summary": {
                    "total": day['total_actions'],
                    "open": day['open_count'],
                    "in_progress": day['in_progress_count'],
                    "done": day['done_count'],
                    "high_priority": day['high_priority_count'],
                    "medium_priority": day['medium_priority_count'],
                    "low_priority": day['low_priority_count']
                },
                "actions": actions
            })

        return {
            "days": result,
            "total_days": len(result)
        }

    except Exception as e:
        print(f"❌ Get actions by day error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch actions by day: {str(e)}")


@app.get("/actions/by-type")
async def get_actions_by_type(
    store_id: Optional[str] = Query(None),
    from_date: Optional[str] = Query(None),
    to_date: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: Database = Depends(get_db)
):
    """
    Get actions grouped by type with counts

    Query parameters:
    - store_id: Filter by store (optional)
    - from_date: Start date (YYYY-MM-DD) (optional)
    - to_date: End date (YYYY-MM-DD) (optional)
    - status: Filter by status (OPEN, IN_PROGRESS, DONE) (optional)

    Returns actions grouped by action type
    """
    try:
        where_clauses = []
        params = []

        if store_id:
            where_clauses.append("store_id = ?")
            params.append(store_id)

        if from_date:
            where_clauses.append("DATE(created_at) >= ?")
            params.append(from_date)

        if to_date:
            where_clauses.append("DATE(created_at) <= ?")
            params.append(to_date)

        if status:
            where_clauses.append("status = ?")
            params.append(status)

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        query = f"""
            SELECT
                action_type,
                COUNT(*) as total,
                SUM(CASE WHEN status = 'OPEN' THEN 1 ELSE 0 END) as open,
                SUM(CASE WHEN status = 'IN_PROGRESS' THEN 1 ELSE 0 END) as in_progress,
                SUM(CASE WHEN status = 'DONE' THEN 1 ELSE 0 END) as done,
                SUM(CASE WHEN priority = 'High' THEN 1 ELSE 0 END) as high_priority,
                SUM(CASE WHEN priority = 'Medium' THEN 1 ELSE 0 END) as medium_priority,
                SUM(CASE WHEN priority = 'Low' THEN 1 ELSE 0 END) as low_priority
            FROM actions
            WHERE 1=1 {where_str}
            GROUP BY action_type
            ORDER BY total DESC
        """

        results = db.execute_query(query, tuple(params) if params else None)

        return {
            "by_type": results,
            "total_types": len(results)
        }

    except Exception as e:
        print(f"❌ Get actions by type error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch actions by type: {str(e)}")


@app.get("/actions/compliance")
async def get_compliance_metrics(
    store_id: Optional[str] = Query(None),
    from_date: Optional[str] = Query(None),
    to_date: Optional[str] = Query(None),
    db: Database = Depends(get_db)
):
    """
    Get compliance metrics and statistics

    Query parameters:
    - store_id: Filter by store (optional)
    - from_date: Start date (YYYY-MM-DD) (optional)
    - to_date: End date (YYYY-MM-DD) (optional)

    Returns compliance scores and violation statistics
    """
    try:
        where_clauses = []
        params = []

        if store_id:
            where_clauses.append("s.store_id = ?")
            params.append(store_id)

        if from_date:
            where_clauses.append("DATE(s.timestamp) >= ?")
            params.append(from_date)

        if to_date:
            where_clauses.append("DATE(s.timestamp) <= ?")
            params.append(to_date)

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        # Get overall compliance metrics
        query = f"""
            SELECT
                COUNT(DISTINCT s.scan_id) as total_scans,
                SUM(s.total_violations) as total_violations,
                SUM(s.total_detections) as total_detections,
                COUNT(DISTINCT CASE WHEN s.total_violations = 0 THEN s.scan_id END) as compliant_scans,
                COUNT(DISTINCT CASE WHEN s.total_violations > 0 THEN s.scan_id END) as non_compliant_scans,
                AVG(CASE WHEN s.total_detections > 0
                    THEN (s.total_detections - s.total_violations) * 100.0 / s.total_detections
                    ELSE 100.0
                END) as compliance_score
            FROM scans s
            WHERE 1=1 {where_str}
        """

        metrics = db.execute_query(query, tuple(params) if params else None)
        result = metrics[0] if metrics else {
            'total_scans': 0,
            'total_violations': 0,
            'total_detections': 0,
            'compliant_scans': 0,
            'non_compliant_scans': 0,
            'compliance_score': 100.0
        }

        # Get violation breakdown by type
        violation_query = f"""
            SELECT
                v.violation_type,
                COUNT(*) as count,
                v.severity
            FROM violations v
            JOIN scans s ON v.scan_id = s.scan_id
            WHERE 1=1 {where_str}
            GROUP BY v.violation_type, v.severity
            ORDER BY count DESC
        """

        violations_by_type = db.execute_query(violation_query, tuple(params) if params else None)

        return {
            "compliance_score": round(result['compliance_score'] or 100.0, 2),
            "total_scans": result['total_scans'] or 0,
            "total_violations": result['total_violations'] or 0,
            "total_detections": result['total_detections'] or 0,
            "compliant_scans": result['compliant_scans'] or 0,
            "non_compliant_scans": result['non_compliant_scans'] or 0,
            "violations_by_type": violations_by_type
        }

    except Exception as e:
        print(f"❌ Get compliance metrics error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch compliance metrics: {str(e)}")


@app.post("/violations", status_code=201)
async def create_violation(
    violation_id: str = Form(...),
    scan_id: str = Form(...),
    violation_type: str = Form(...),
    sku_id: str = Form(...),
    slot_id: str = Form(...),
    severity: str = Form(...),
    product_name: str = Form(...),
    brand: str = Form(...),
    details: str = Form(...),
    db: Database = Depends(get_db)
):
    """
    Create a new violation record

    Form parameters:
    - violation_id: Unique violation identifier
    - scan_id: Associated scan ID
    - violation_type: Type of violation
    - sku_id: Product SKU
    - slot_id: Shelf position
    - severity: Violation severity (low/medium/high)
    - product_name: Product name
    - brand: Brand name
    - details: JSON string with additional details
    """
    try:
        insert_query = """
            INSERT INTO violations (
                violation_id, scan_id, violation_type, sku_id, slot_id,
                severity, product_name, brand, details
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """

        with db.get_cursor() as cursor:
            cursor.execute(insert_query, (
                violation_id, scan_id, violation_type, sku_id, slot_id,
                severity, product_name, brand, details
            ))

        return {"violation_id": violation_id, "message": "Violation created successfully"}

    except Exception as e:
        print(f"❌ Create violation error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to create violation: {str(e)}")


@app.post("/detections", status_code=201)
async def create_detection(
    detection_id: str = Form(...),
    scan_id: str = Form(...),
    sku_id: str = Form(None),
    label: str = Form(...),
    confidence: float = Form(...),
    bbox_x1: float = Form(None),
    bbox_y1: float = Form(None),
    bbox_x2: float = Form(None),
    bbox_y2: float = Form(None),
    slot_id: str = Form(None),
    db: Database = Depends(get_db)
):
    """
    Create a new detection record

    Form parameters:
    - detection_id: Unique detection identifier
    - scan_id: Associated scan ID
    - sku_id: Product SKU (optional)
    - label: Detection label/class name
    - confidence: Detection confidence (0.0-1.0)
    - bbox_x1, bbox_y1, bbox_x2, bbox_y2: Bounding box coordinates (optional)
    - slot_id: Mapped slot position (optional)
    """
    try:
        insert_query = """
            INSERT INTO detections (
                detection_id, scan_id, sku_id, label, confidence,
                bbox_x1, bbox_y1, bbox_x2, bbox_y2, slot_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """

        with db.get_cursor() as cursor:
            cursor.execute(insert_query, (
                detection_id, scan_id, sku_id, label, confidence,
                bbox_x1, bbox_y1, bbox_x2, bbox_y2, slot_id
            ))

        return {"detection_id": detection_id, "message": "Detection created successfully"}

    except Exception as e:
        print(f"❌ Create detection error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to create detection: {str(e)}")


@app.post("/recommendations", status_code=201)
async def create_recommendation(
    recommendation_id: str = Form(...),
    scan_id: str = Form(...),
    type: str = Form(...),
    priority: str = Form(...),
    sku_id: str = Form(None),
    product_name: str = Form(None),
    action: str = Form(...),
    details: str = Form(None),
    db: Database = Depends(get_db)
):
    """
    Create a new recommendation record

    Form parameters:
    - recommendation_id: Unique recommendation identifier
    - scan_id: Associated scan ID
    - type: Recommendation type (RESTOCK, MOVE, REMOVE, etc.)
    - priority: Priority level (high, medium, low)
    - sku_id: Product SKU (optional)
    - product_name: Product name (optional)
    - action: Human-readable action description
    - details: JSON string with additional context (optional)
    """
    try:
        insert_query = """
            INSERT INTO recommendations (
                recommendation_id, scan_id, type, priority, sku_id,
                product_name, action, details
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """

        with db.get_cursor() as cursor:
            cursor.execute(insert_query, (
                recommendation_id, scan_id, type, priority, sku_id,
                product_name, action, details
            ))

        return {"recommendation_id": recommendation_id, "message": "Recommendation created successfully"}

    except Exception as e:
        print(f"❌ Create recommendation error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to create recommendation: {str(e)}")


@app.post("/actions", status_code=201)
async def create_action(
    action_id: str = Form(...),
    scan_id: str = Form(...),
    store_id: str = Form(...),
    aisle: str = Form(...),
    action_type: str = Form(...),
    priority: str = Form(...),
    status: str = Form(...),
    sku_id: str = Form(...),
    slot_id: str = Form(...),
    description: str = Form(...),
    details: str = Form(...),
    due_by: str = Form(...),
    qty_estimate: Optional[str] = Form(None),
    needed: Optional[str] = Form(None),
    from_slot: Optional[str] = Form(None),
    to_slot: Optional[str] = Form(None),
    completed_at: Optional[str] = Form(None),
    completed_by: Optional[str] = Form(None),
    db: Database = Depends(get_db)
):
    """
    Create a new action record

    Form parameters:
    - action_id: Unique action identifier
    - scan_id: Associated scan ID
    - store_id: Store identifier
    - aisle: Aisle location
    - action_type: Type of action (RESTOCK, MOVE, etc.)
    - priority: Priority (High, Medium, Low)
    - status: Status (OPEN, IN_PROGRESS, DONE)
    - sku_id: Product SKU
    - slot_id: Shelf position
    - description: Action description
    - details: JSON string with additional details
    - due_by: Due date (ISO format)
    - qty_estimate: Optional quantity for restock
    - needed: Optional count for add facings
    - from_slot: Optional source slot for moves
    - to_slot: Optional destination slot for moves
    - completed_at: Optional completion timestamp
    - completed_by: Optional completion user
    """
    try:
        insert_query = """
            INSERT INTO actions (
                action_id, scan_id, store_id, aisle, action_type, priority, status,
                sku_id, slot_id, description, details, qty_estimate, needed,
                from_slot, to_slot, due_by, completed_at, completed_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """

        with db.get_cursor() as cursor:
            cursor.execute(insert_query, (
                action_id, scan_id, store_id, aisle, action_type, priority, status,
                sku_id, slot_id, description, details,
                int(qty_estimate) if qty_estimate else None,
                int(needed) if needed else None,
                from_slot, to_slot, due_by, completed_at, completed_by
            ))

        return {"action_id": action_id, "message": "Action created successfully"}

    except Exception as e:
        print(f"❌ Create action error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to create action: {str(e)}")


# ============================================================================
# ANALYTICS ENDPOINTS
# ============================================================================

@app.get("/analytics/kpis")
async def get_analytics_kpis(
    store_id: Optional[str] = Query(None),
    from_date: Optional[str] = Query(None),
    to_date: Optional[str] = Query(None),
    db: Database = Depends(get_db)
):
    """
    Get KPI metrics for dashboard cards

    Query parameters:
    - store_id: Optional filter by store
    - from_date: Optional start date (YYYY-MM-DD)
    - to_date: Optional end date (YYYY-MM-DD)

    Returns:
    - total_actions: Total number of actions
    - pending_actions: Actions with status OPEN or IN_PROGRESS
    - completed_actions: Actions with status DONE
    - compliance_score: Percentage of scans without violations
    """
    try:
        # Build WHERE clauses
        where_actions = []
        where_scans = []
        params_actions = []
        params_scans = []

        if store_id:
            where_actions.append("store_id = ?")
            params_actions.append(store_id)
            where_scans.append("store_id = ?")
            params_scans.append(store_id)

        if from_date:
            where_actions.append("DATE(created_at) >= ?")
            params_actions.append(from_date)
            where_scans.append("DATE(timestamp) >= ?")
            params_scans.append(from_date)

        if to_date:
            where_actions.append("DATE(created_at) <= ?")
            params_actions.append(to_date)
            where_scans.append("DATE(timestamp) <= ?")
            params_scans.append(to_date)

        where_actions_str = " AND " + " AND ".join(where_actions) if where_actions else ""
        where_scans_str = " AND " + " AND ".join(where_scans) if where_scans else ""

        # Query actions metrics
        actions_query = f"""
            SELECT
                COUNT(*) as total_actions,
                SUM(CASE WHEN status IN ('OPEN', 'IN_PROGRESS') THEN 1 ELSE 0 END) as pending_actions,
                SUM(CASE WHEN status = 'DONE' THEN 1 ELSE 0 END) as completed_actions
            FROM actions
            WHERE 1=1 {where_actions_str}
        """

        actions_result = db.execute_one(actions_query, tuple(params_actions) if params_actions else None)

        # Query compliance score (% of scans with no violations)
        compliance_query = f"""
            SELECT
                COUNT(*) as total_scans,
                SUM(CASE WHEN total_violations = 0 THEN 1 ELSE 0 END) as compliant_scans
            FROM scans
            WHERE 1=1 {where_scans_str}
        """

        compliance_result = db.execute_one(compliance_query, tuple(params_scans) if params_scans else None)

        # Calculate compliance score
        total_scans = compliance_result['total_scans'] or 0
        compliant_scans = compliance_result['compliant_scans'] or 0
        compliance_score = round((compliant_scans / total_scans * 100) if total_scans > 0 else 0, 1)

        return {
            "total_actions": actions_result['total_actions'] or 0,
            "pending_actions": actions_result['pending_actions'] or 0,
            "completed_actions": actions_result['completed_actions'] or 0,
            "compliance_score": compliance_score
        }

    except Exception as e:
        print(f"❌ Analytics KPIs error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch KPIs: {str(e)}")


@app.get("/analytics/trends")
async def get_analytics_trends(
    store_id: Optional[str] = Query(None),
    days: int = Query(7, ge=1, le=30),
    db: Database = Depends(get_db)
):
    """
    Get daily action trends for the last N days

    Query parameters:
    - store_id: Optional filter by store
    - days: Number of days to include (default 7, max 30)

    Returns list of:
    - date: Date string (YYYY-MM-DD)
    - completed: Number of completed actions
    - pending: Number of pending actions
    - total: Total actions
    """
    try:
        where_clause = ""
        params = [days]

        if store_id:
            where_clause = "AND store_id = ?"
            params.append(store_id)

        query = f"""
            SELECT
                DATE(created_at) as date,
                SUM(CASE WHEN status = 'DONE' THEN 1 ELSE 0 END) as completed,
                SUM(CASE WHEN status IN ('OPEN', 'IN_PROGRESS') THEN 1 ELSE 0 END) as pending,
                COUNT(*) as total
            FROM actions
            WHERE DATE(created_at) >= DATE('now', '-' || ? || ' days')
            {where_clause}
            GROUP BY DATE(created_at)
            ORDER BY date ASC
        """

        results = db.execute_query(query, tuple(params))

        return results

    except Exception as e:
        print(f"❌ Analytics trends error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch trends: {str(e)}")


@app.get("/analytics/actions-by-type")
async def get_analytics_actions_by_type(
    store_id: Optional[str] = Query(None),
    from_date: Optional[str] = Query(None),
    to_date: Optional[str] = Query(None),
    db: Database = Depends(get_db)
):
    """
    Get action counts grouped by type

    Query parameters:
    - store_id: Optional filter by store
    - from_date: Optional start date (YYYY-MM-DD)
    - to_date: Optional end date (YYYY-MM-DD)

    Returns list of:
    - type: Display name
    - typeKey: Action type key
    - count: Number of actions
    """
    try:
        where_clauses = []
        params = []

        if store_id:
            where_clauses.append("store_id = ?")
            params.append(store_id)

        if from_date:
            where_clauses.append("DATE(created_at) >= ?")
            params.append(from_date)

        if to_date:
            where_clauses.append("DATE(created_at) <= ?")
            params.append(to_date)

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        query = f"""
            SELECT
                action_type as typeKey,
                COUNT(*) as count
            FROM actions
            WHERE 1=1 {where_str}
            GROUP BY action_type
            ORDER BY count DESC
        """

        results = db.execute_query(query, tuple(params) if params else None)

        # Map type keys to display names
        type_names = {
            'RESTOCK': 'Restock',
            'MOVE': 'Move',
            'REMOVE_OR_RELOCATE': 'Remove',
            'ADD_FACINGS': 'Add Facings',
            'REPRINT_LABEL': 'Reprint Label'
        }

        # Add display names
        for row in results:
            row['type'] = type_names.get(row['typeKey'], row['typeKey'])

        return results

    except Exception as e:
        print(f"❌ Analytics actions by type error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch actions by type: {str(e)}")


@app.get("/analytics/compliance")
async def get_analytics_compliance(
    store_id: Optional[str] = Query(None),
    from_date: Optional[str] = Query(None),
    to_date: Optional[str] = Query(None),
    db: Database = Depends(get_db)
):
    """
    Get compliance distribution for pie chart based on violation severity

    Query parameters:
    - store_id: Optional filter by store
    - from_date: Optional start date (YYYY-MM-DD)
    - to_date: Optional end date (YYYY-MM-DD)

    Returns list of:
    - name: Category name (Low Priority, Medium Priority, High Priority)
    - value: Percentage of violations by severity
    """
    try:
        where_clauses = []
        params = []

        # Build WHERE clause for scans table
        if store_id:
            where_clauses.append("s.store_id = ?")
            params.append(store_id)

        if from_date:
            where_clauses.append("DATE(s.timestamp) >= ?")
            params.append(from_date)

        if to_date:
            where_clauses.append("DATE(s.timestamp) <= ?")
            params.append(to_date)

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        # Count violations by severity
        query = f"""
            SELECT
                COUNT(CASE WHEN v.severity = 'low' THEN 1 END) as low_count,
                COUNT(CASE WHEN v.severity = 'medium' THEN 1 END) as medium_count,
                COUNT(CASE WHEN v.severity = 'high' THEN 1 END) as high_count,
                COUNT(*) as total_violations
            FROM violations v
            JOIN scans s ON v.scan_id = s.scan_id
            WHERE 1=1 {where_str}
        """

        result = db.execute_one(query, tuple(params) if params else None)

        total = result['total_violations'] or 0

        # If no violations, return zeros
        if total == 0:
            return [
                {"name": "Low Priority", "value": 0},
                {"name": "Medium Priority", "value": 0},
                {"name": "High Priority", "value": 0}
            ]

        # Calculate percentages
        low_pct = round((result['low_count'] or 0) / total * 100, 1)
        medium_pct = round((result['medium_count'] or 0) / total * 100, 1)
        high_pct = round((result['high_count'] or 0) / total * 100, 1)

        # Return in order: Low (green), Medium (orange), High (red)
        return [
            {"name": "Low Priority", "value": low_pct},
            {"name": "Medium Priority", "value": medium_pct},
            {"name": "High Priority", "value": high_pct}
        ]

    except Exception as e:
        print(f"❌ Analytics compliance error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch compliance: {str(e)}")


@app.get("/analytics/store-performance")
async def get_analytics_store_performance(
    from_date: Optional[str] = Query(None),
    to_date: Optional[str] = Query(None),
    db: Database = Depends(get_db)
):
    """
    Get performance metrics for all stores

    Query parameters:
    - from_date: Optional start date (YYYY-MM-DD)
    - to_date: Optional end date (YYYY-MM-DD)

    Returns list of:
    - store: Store ID
    - store_name: Store name
    - compliance: Compliance score (percentage)
    - violations: Total violations count
    """
    try:
        where_clauses = []
        params = []

        if from_date:
            where_clauses.append("DATE(s.timestamp) >= ?")
            params.append(from_date)

        if to_date:
            where_clauses.append("DATE(s.timestamp) <= ?")
            params.append(to_date)

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        query = f"""
            SELECT
                st.store_id as store,
                st.store_name,
                COUNT(DISTINCT s.scan_id) as total_scans,
                SUM(s.total_violations) as violations,
                ROUND(
                    CAST(SUM(CASE WHEN s.total_violations = 0 THEN 1 ELSE 0 END) AS FLOAT) /
                    COUNT(DISTINCT s.scan_id) * 100,
                    1
                ) as compliance
            FROM stores st
            LEFT JOIN scans s ON st.store_id = s.store_id
            WHERE st.is_active = 1 {where_str}
            GROUP BY st.store_id, st.store_name
            ORDER BY compliance DESC
        """

        results = db.execute_query(query, tuple(params) if params else None)

        # Ensure violations is not None
        for row in results:
            row['violations'] = row['violations'] or 0
            row['compliance'] = row['compliance'] or 0

        return results

    except Exception as e:
        print(f"❌ Analytics store performance error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch store performance: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("API_PORT", "8001"))
    host = os.getenv("API_HOST", "0.0.0.0")
    uvicorn.run(app, host=host, port=port)
