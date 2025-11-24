-- Complete SQLite schema for Cloud Run deployment
-- This consolidates all migrations into a single file to avoid migration ordering issues

-- ====================
-- CORE TABLES
-- ====================

CREATE TABLE IF NOT EXISTS stores (
    store_id VARCHAR(100) PRIMARY KEY,
    store_name VARCHAR(200) NOT NULL,
    location VARCHAR(200),
    region VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS shelves (
    shelf_id TEXT PRIMARY KEY,
    store_id TEXT,
    category TEXT NOT NULL,
    aisle TEXT,
    rows INTEGER DEFAULT 5,
    columns INTEGER DEFAULT 10,
    width_cm INTEGER,
    height_cm INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (store_id) REFERENCES stores(store_id)
);

CREATE TABLE IF NOT EXISTS scans (
    scan_id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL,
    shelf_id TEXT,
    aisle TEXT,
    category TEXT,
    timestamp TIMESTAMP NOT NULL,
    image_url TEXT,
    thumbnail_url TEXT,
    quality_status TEXT,
    quality_metrics TEXT,
    quality_hints TEXT,
    total_detections INTEGER DEFAULT 0,
    total_violations INTEGER DEFAULT 0,
    processing_status TEXT DEFAULT 'COMPLETED',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (store_id) REFERENCES stores(store_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS actions (
    action_id VARCHAR(100) PRIMARY KEY,
    scan_id VARCHAR(100) NOT NULL,
    store_id VARCHAR(100) NOT NULL,
    aisle VARCHAR(50),
    action_type VARCHAR(50) NOT NULL,
    priority VARCHAR(20) DEFAULT 'Medium',
    status VARCHAR(20) DEFAULT 'OPEN',
    sku_id VARCHAR(100),
    slot_id VARCHAR(100),
    description TEXT,
    details TEXT,
    qty_estimate INTEGER,
    needed INTEGER,
    from_slot VARCHAR(100),
    to_slot VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    due_by TIMESTAMP,
    completed_at TIMESTAMP,
    completed_by VARCHAR(200),
    FOREIGN KEY (scan_id) REFERENCES scans(scan_id)
);

-- ====================
-- USER & AUTH TABLES
-- ====================

CREATE TABLE IF NOT EXISTS users (
    user_id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT,
    role TEXT NOT NULL CHECK(role IN ('store_staff', 'store_manager', 'regional_manager', 'brand_manager')),
    store_ids TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_stores (
    user_id TEXT NOT NULL,
    store_id TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, store_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (store_id) REFERENCES stores(store_id)
);

-- ====================
-- PLANOGRAM TABLES
-- ====================

CREATE TABLE IF NOT EXISTS planograms (
    planogram_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT,
    shelf_id TEXT,
    version INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS planogram_positions (
    position_id TEXT PRIMARY KEY,
    planogram_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    facing_count INTEGER DEFAULT 1,
    position_row INTEGER NOT NULL,
    position_col INTEGER NOT NULL,
    width REAL,
    height REAL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (planogram_id) REFERENCES planograms(planogram_id)
);

CREATE TABLE IF NOT EXISTS store_planogram_map (
    store_id TEXT NOT NULL,
    planogram_id TEXT NOT NULL,
    category TEXT NOT NULL,
    effective_from DATE NOT NULL,
    effective_to DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (store_id, planogram_id),
    FOREIGN KEY (store_id) REFERENCES stores(store_id),
    FOREIGN KEY (planogram_id) REFERENCES planograms(planogram_id)
);

-- ====================
-- DETECTION & VIOLATIONS
-- ====================

CREATE TABLE IF NOT EXISTS detections (
    detection_id VARCHAR(100) PRIMARY KEY,
    scan_id VARCHAR(100) NOT NULL,
    sku_id VARCHAR(100),
    label VARCHAR(200),
    confidence REAL,
    bbox_x1 REAL,
    bbox_y1 REAL,
    bbox_x2 REAL,
    bbox_y2 REAL,
    slot_id VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    depth_count INTEGER DEFAULT 1,
    FOREIGN KEY (scan_id) REFERENCES scans(scan_id)
);

CREATE TABLE IF NOT EXISTS violations (
    violation_id VARCHAR(100) PRIMARY KEY,
    scan_id VARCHAR(100) NOT NULL,
    violation_type VARCHAR(50) NOT NULL,
    sku_id VARCHAR(100),
    slot_id VARCHAR(100),
    severity VARCHAR(20) DEFAULT 'medium',
    product_name VARCHAR(200),
    brand VARCHAR(100),
    details TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) DEFAULT 'OPEN',
    resolved_at TIMESTAMP,
    resolved_by VARCHAR(100),
    parent_violation_id VARCHAR(100),
    FOREIGN KEY (scan_id) REFERENCES scans(scan_id)
);

-- ====================
-- ANALYTICS TABLES
-- ====================

CREATE TABLE IF NOT EXISTS scan_analytics (
    analytics_id INTEGER PRIMARY KEY AUTOINCREMENT,
    scan_id TEXT NOT NULL,
    total_products INTEGER DEFAULT 0,
    compliant_products INTEGER DEFAULT 0,
    misplaced_products INTEGER DEFAULT 0,
    missing_products INTEGER DEFAULT 0,
    compliance_score REAL DEFAULT 0.0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (scan_id) REFERENCES scans(scan_id)
);

CREATE TABLE IF NOT EXISTS action_analytics (
    analytics_id INTEGER PRIMARY KEY AUTOINCREMENT,
    store_id TEXT NOT NULL,
    action_type TEXT,
    total_count INTEGER DEFAULT 0,
    completed_count INTEGER DEFAULT 0,
    pending_count INTEGER DEFAULT 0,
    avg_completion_time_hours REAL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (store_id) REFERENCES stores(store_id)
);

-- ====================
-- SALES TABLES
-- ====================

CREATE TABLE IF NOT EXISTS sales_data (
    sales_id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    sale_date DATE NOT NULL,
    quantity_sold INTEGER NOT NULL,
    revenue REAL NOT NULL,
    cost REAL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (store_id) REFERENCES stores(store_id)
);

-- ====================
-- BRAND ANALYTICS
-- ====================

CREATE TABLE IF NOT EXISTS brand_scans (
    scan_id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL,
    scanned_by TEXT NOT NULL,
    image_path TEXT,
    brand_name TEXT NOT NULL,
    category TEXT,
    status TEXT DEFAULT 'processing',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (store_id) REFERENCES stores(store_id)
);

-- ====================
-- INDEXES
-- ====================

CREATE INDEX IF NOT EXISTS idx_scans_store ON scans(store_id);
CREATE INDEX IF NOT EXISTS idx_scans_created ON scans(created_at);
CREATE INDEX IF NOT EXISTS idx_actions_scan ON actions(scan_id);
CREATE INDEX IF NOT EXISTS idx_actions_status ON actions(status);
CREATE INDEX IF NOT EXISTS idx_planograms_shelf ON planograms(shelf_id);
CREATE INDEX IF NOT EXISTS idx_scans_shelf ON scans(shelf_id);
CREATE INDEX IF NOT EXISTS idx_spm_store_cat ON store_planogram_map(store_id, category);
CREATE INDEX IF NOT EXISTS idx_spm_planogram ON store_planogram_map(planogram_id);
CREATE INDEX IF NOT EXISTS idx_detections_scan ON detections(scan_id);
CREATE INDEX IF NOT EXISTS idx_violations_scan ON violations(scan_id);
CREATE INDEX IF NOT EXISTS idx_violations_status ON violations(status);

-- ====================
-- TRIGGERS
-- ====================

CREATE TRIGGER IF NOT EXISTS update_scans_updated_at
AFTER UPDATE ON scans
FOR EACH ROW
BEGIN
    UPDATE scans SET updated_at = CURRENT_TIMESTAMP WHERE scan_id = NEW.scan_id;
END;

CREATE TRIGGER IF NOT EXISTS update_actions_updated_at
AFTER UPDATE ON actions
FOR EACH ROW
BEGIN
    UPDATE actions SET updated_at = CURRENT_TIMESTAMP WHERE action_id = NEW.action_id;
END;

CREATE TRIGGER IF NOT EXISTS update_store_planogram_map_updated_at
AFTER UPDATE ON store_planogram_map
FOR EACH ROW
BEGIN
    UPDATE store_planogram_map SET updated_at = CURRENT_TIMESTAMP
    WHERE store_id = NEW.store_id AND planogram_id = NEW.planogram_id;
END;

-- ====================
-- SEED DATA
-- ====================

-- Insert stores
INSERT OR REPLACE INTO stores (store_id, store_name, location, region) VALUES
('SG001', 'Raffles Place', 'Singapore', 'Singapore'),
('SG002', 'Orchard Road', 'Singapore', 'Singapore');

-- Insert users (password: demo123 for all)
-- Password hash for 'demo123' using bcrypt
INSERT OR REPLACE INTO users (user_id, email, password_hash, full_name, role, store_ids, is_active) VALUES
('USR8D3225B4', 'staff.sg001@retail.com', '$2b$12$xyrmgJibCa8yIFkieqFlveG3rK2z55ji911juBfwgasU1OUlcvP2u', 'John Doe', 'store_staff', '["SG001"]', 1),
('USR86316F1F', 'manager@retail.com', '$2b$12$xyrmgJibCa8yIFkieqFlveG3rK2z55ji911juBfwgasU1OUlcvP2u', 'Sarah Johnson', 'store_manager', '["SG001"]', 1),
('USR0CE2E6DC', 'regional@retail.com', '$2b$12$xyrmgJibCa8yIFkieqFlveG3rK2z55ji911juBfwgasU1OUlcvP2u', 'Michael Chen', 'regional_manager', '[]', 1);
