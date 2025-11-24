CREATE TABLE IF NOT EXISTS products (
    sku_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('Snacks', 'Beverages', 'Dairy', 'Eggs', 'Cereals')),
    pack_size TEXT,
    barcode TEXT,
    is_top_sku INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
, width_cm REAL, height_cm REAL, depth_cm REAL, weight_g REAL, dimension_source TEXT, dimension_updated_at TEXT, brand_id TEXT);

CREATE TABLE IF NOT EXISTS stores (
    store_id TEXT PRIMARY KEY,
    store_name TEXT NOT NULL,
    location TEXT,
    region TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    user_id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('store_staff', 'store_manager', 'regional_manager', 'brand_manager')),
    store_ids TEXT, -- JSON array of store IDs (for staff/managers)
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS shelves (
    shelf_id TEXT PRIMARY KEY,
    category TEXT NOT NULL CHECK (category IN ('Snacks', 'Beverages', 'Dairy', 'Eggs', 'Cereals')),
    aisle TEXT,
    rows INTEGER NOT NULL CHECK (rows > 0 AND rows <= 20),
    columns INTEGER NOT NULL CHECK (columns > 0 AND columns <= 50),
    width_cm INTEGER CHECK (width_cm > 0),
    height_cm INTEGER CHECK (height_cm > 0),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS planograms (
    planogram_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    slots TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
, shelf_id TEXT);

CREATE TABLE IF NOT EXISTS store_planogram_map (
    id INTEGER PRIMARY KEY ,
    store_id TEXT NOT NULL,
    category TEXT NOT NULL,
    planogram_id TEXT NOT NULL,
    effective_from DATE NOT NULL,
    effective_to DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (planogram_id) REFERENCES planograms(planogram_id),
    UNIQUE(store_id, category, effective_from)
);

CREATE TABLE IF NOT EXISTS scans (
    scan_id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL,
    aisle TEXT,
    category TEXT,
    timestamp TIMESTAMP NOT NULL,
    image_url TEXT,
    thumbnail_url TEXT,
    quality_status TEXT,
    quality_metrics TEXT,  -- JSON as TEXT for SQLite compatibility
    quality_hints TEXT,    -- JSON as TEXT
    total_detections INTEGER DEFAULT 0,
    total_violations INTEGER DEFAULT 0,
    processing_status TEXT DEFAULT 'COMPLETED',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, shelf_id TEXT,
    FOREIGN KEY (store_id) REFERENCES stores(store_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS violations (
    violation_id TEXT PRIMARY KEY,
    scan_id TEXT NOT NULL,
    violation_type TEXT NOT NULL,
    sku_id TEXT,
    slot_id TEXT,
    severity TEXT DEFAULT 'medium',
    product_name TEXT,
    brand TEXT,
    details TEXT,  -- JSON as TEXT
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, status TEXT DEFAULT 'OPEN', resolved_at TIMESTAMP NULL, resolved_by TEXT NULL, parent_violation_id TEXT NULL,
    FOREIGN KEY (scan_id) REFERENCES scans(scan_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS actions (
    action_id TEXT PRIMARY KEY,
    scan_id TEXT NOT NULL,
    store_id TEXT NOT NULL,
    aisle TEXT,
    action_type TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'Medium',
    status TEXT NOT NULL DEFAULT 'OPEN',
    sku_id TEXT,
    slot_id TEXT,
    description TEXT,
    details TEXT,  -- JSON as TEXT
    qty_estimate INTEGER,
    needed INTEGER,
    from_slot TEXT,
    to_slot TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    due_by TIMESTAMP,
    completed_at TIMESTAMP,
    completed_by TEXT,
    FOREIGN KEY (scan_id) REFERENCES scans(scan_id) ON DELETE CASCADE,
    FOREIGN KEY (store_id) REFERENCES stores(store_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS detections (
    detection_id TEXT PRIMARY KEY,
    scan_id TEXT NOT NULL,
    sku_id TEXT,
    label TEXT,
    confidence REAL,  -- 0.0 to 1.0
    bbox_x1 REAL,     -- Normalized bounding box coordinates
    bbox_y1 REAL,
    bbox_x2 REAL,
    bbox_y2 REAL,
    slot_id TEXT,  -- Mapped slot position
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, depth_count INTEGER DEFAULT 1,
    FOREIGN KEY (scan_id) REFERENCES scans(scan_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recommendations (
    recommendation_id TEXT PRIMARY KEY,
    scan_id TEXT NOT NULL,
    type TEXT NOT NULL,  -- RESTOCK, MOVE, REMOVE, ADD_FACINGS, etc.
    priority TEXT NOT NULL DEFAULT 'medium',  -- high, medium, low
    sku_id TEXT,
    product_name TEXT,
    action TEXT,  -- Human-readable action description
    details TEXT,  -- JSON with additional context
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (scan_id) REFERENCES scans(scan_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS pricing (
    sku_id TEXT,
    price REAL NOT NULL CHECK (price >= 0),
    currency TEXT NOT NULL DEFAULT 'SGD',
    effective_from DATE NOT NULL,
    effective_to DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (sku_id, effective_from),
    FOREIGN KEY (sku_id) REFERENCES products(sku_id) ON DELETE CASCADE,
    CHECK (effective_to IS NULL OR effective_to >= effective_from)
);

CREATE TABLE IF NOT EXISTS store_inventory (
                store_id TEXT NOT NULL,
                sku_id TEXT NOT NULL,
                quantity_on_hand INTEGER NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
                quantity_reserved INTEGER NOT NULL DEFAULT 0 CHECK (quantity_reserved >= 0),
                min_stock_level INTEGER DEFAULT 10,
                max_stock_level INTEGER DEFAULT 100,
                last_counted_at TEXT,
                last_updated TEXT DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (store_id, sku_id)
            );

CREATE TABLE IF NOT EXISTS warehouse_inventory (
                warehouse_id TEXT NOT NULL,
                sku_id TEXT NOT NULL,
                quantity_available INTEGER NOT NULL DEFAULT 0 CHECK (quantity_available >= 0),
                reorder_point INTEGER DEFAULT 50,
                reorder_quantity INTEGER DEFAULT 100,
                location TEXT,
                last_updated TEXT DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (warehouse_id, sku_id)
            );

CREATE TABLE IF NOT EXISTS store_warehouse_map (
                store_id TEXT NOT NULL,
                warehouse_id TEXT NOT NULL,
                priority INTEGER DEFAULT 1,
                distance_km REAL,
                avg_delivery_hours INTEGER,
                is_active INTEGER DEFAULT 1,
                PRIMARY KEY (store_id, warehouse_id)
            );

CREATE TABLE IF NOT EXISTS inventory_transactions (
                transaction_id INTEGER PRIMARY KEY ,
                transaction_type TEXT NOT NULL CHECK (transaction_type IN ('restock', 'sale', 'adjustment', 'transfer', 'count')),
                store_id TEXT,
                warehouse_id TEXT,
                sku_id TEXT NOT NULL,
                quantity_change INTEGER NOT NULL,
                quantity_before INTEGER NOT NULL,
                quantity_after INTEGER NOT NULL,
                reference_id TEXT,
                notes TEXT,
                created_by TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

CREATE TABLE IF NOT EXISTS sales_transactions (
    transaction_id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL,
    timestamp TIMESTAMP NOT NULL,
    total_amount REAL NOT NULL,
    currency TEXT DEFAULT 'SGD',
    payment_method TEXT,  -- cash, card, ewallet
    customer_id TEXT,      -- Optional customer ID for loyalty tracking
    staff_id TEXT,         -- Employee who processed the sale
    discount_amount REAL DEFAULT 0,
    tax_amount REAL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (store_id) REFERENCES stores(store_id),
    FOREIGN KEY (staff_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS sales_line_items (
    line_item_id TEXT PRIMARY KEY,
    transaction_id TEXT NOT NULL,
    sku_id TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price REAL NOT NULL,
    line_total REAL NOT NULL,
    discount_amount REAL DEFAULT 0,
    discount_reason TEXT,  -- promotion, clearance, loyalty, etc.
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (transaction_id) REFERENCES sales_transactions(transaction_id),
    FOREIGN KEY (sku_id) REFERENCES products(sku_id)
);

CREATE TABLE IF NOT EXISTS daily_sales_summary (
    summary_id TEXT PRIMARY KEY,
    date DATE NOT NULL,
    store_id TEXT NOT NULL,
    sku_id TEXT NOT NULL,
    quantity_sold INTEGER NOT NULL DEFAULT 0,
    total_revenue REAL NOT NULL DEFAULT 0,
    total_discount REAL NOT NULL DEFAULT 0,
    transaction_count INTEGER NOT NULL DEFAULT 0,
    avg_transaction_value REAL,
    units_returned INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(date, store_id, sku_id),
    FOREIGN KEY (store_id) REFERENCES stores(store_id),
    FOREIGN KEY (sku_id) REFERENCES products(sku_id)
);

CREATE TABLE IF NOT EXISTS brand_metadata (
    brand_id TEXT PRIMARY KEY,
    brand_name TEXT NOT NULL UNIQUE,
    manufacturer TEXT,
    category TEXT,
    target_share_of_shelf REAL DEFAULT 0.0,
    target_compliance REAL DEFAULT 95.0,
    target_oos_rate REAL DEFAULT 5.0,
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP)
);

CREATE TABLE IF NOT EXISTS daily_brand_summary (
    summary_id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    store_id TEXT NOT NULL,
    brand_id TEXT NOT NULL,
    brand_name TEXT NOT NULL,

    -- Facings metrics
    expected_facings INTEGER DEFAULT 0,
    actual_facings INTEGER DEFAULT 0,
    facing_loss INTEGER DEFAULT 0,

    -- Share of shelf
    total_shelf_facings INTEGER DEFAULT 0,
    share_of_shelf REAL DEFAULT 0.0,

    -- Compliance
    compliant_positions INTEGER DEFAULT 0,
    total_positions INTEGER DEFAULT 0,
    compliance_score REAL DEFAULT 0.0,

    -- OOS metrics
    oos_instances INTEGER DEFAULT 0,
    total_checks INTEGER DEFAULT 0,
    oos_rate REAL DEFAULT 0.0,

    -- Sales metrics
    revenue REAL DEFAULT 0.0,
    units_sold INTEGER DEFAULT 0,
    transaction_count INTEGER DEFAULT 0,

    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    FOREIGN KEY (store_id) REFERENCES stores(store_id),
    FOREIGN KEY (brand_id) REFERENCES brand_metadata(brand_id),
    UNIQUE(date, store_id, brand_id)
);
