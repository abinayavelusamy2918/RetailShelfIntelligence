#!/usr/bin/env python3
"""
Apply planogram migrations 005 and 006 to the database
"""
import sqlite3
import sys

DB_PATH = '/data/retail_shelf.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Applying planogram migrations...")

        # Migration 005: Drop and recreate planogram tables
        print("  🔄 Dropping old planogram tables...")
        cursor.execute("DROP TABLE IF EXISTS store_planogram_map")
        cursor.execute("DROP TABLE IF EXISTS planograms")

        print("  ✅ Creating new planogram tables...")
        cursor.executescript("""
CREATE TABLE planograms (
    planogram_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    slots TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE store_planogram_map (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    store_id TEXT NOT NULL,
    category TEXT NOT NULL,
    planogram_id TEXT NOT NULL,
    effective_from DATE NOT NULL,
    effective_to DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (planogram_id) REFERENCES planograms(planogram_id),
    UNIQUE(store_id, category, effective_from)
);

-- Insert planogram V1 with position data
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V1', 'Singapore Store 001 - Cereals Shelf', 'Standard cereal shelf layout with 11 slots',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220513", "position": {"x": 0.0, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220512", "position": {"x": 0.09, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "position": {"x": 0.18, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL4", "expected_sku": "12620717", "position": {"x": 0.27, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "position": {"x": 0.36, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL6", "expected_sku": "13018680", "position": {"x": 0.45, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL7", "expected_sku": "13020957", "position": {"x": 0.54, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL8", "expected_sku": "13020957", "position": {"x": 0.63, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL9", "expected_sku": "13224255", "position": {"x": 0.72, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL10", "expected_sku": "13021288", "position": {"x": 0.81, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL11", "expected_sku": "13021288", "position": {"x": 0.90, "y": 0.1, "w": 0.09, "h": 0.8}}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V1', DATE('now'));
        """)

        print("  ✅ Migration 005 complete")

        # Migration 006: Update to reflect actual shelf with 3x stacked Weet-Bix Kids
        print("  🔄 Applying migration 006...")
        cursor.executescript("""
DELETE FROM planograms WHERE planogram_id = 'POG_SG001_CEREALS_V1';
DELETE FROM store_planogram_map WHERE planogram_id = 'POG_SG001_CEREALS_V1';

INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V2', 'Singapore Store 001 - Cereals Shelf v2', 'Updated cereal shelf with 3x stacked Weet-Bix Kids',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220513", "position": {"x": 0.0, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220512", "position": {"x": 0.09, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "position": {"x": 0.18, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL4_STACK1", "expected_sku": "12620717", "position": {"x": 0.27, "y": 0.1, "w": 0.09, "h": 0.25}},
  {"slot_id": "ROW1_COL4_STACK2", "expected_sku": "12620717", "position": {"x": 0.27, "y": 0.35, "w": 0.09, "h": 0.25}},
  {"slot_id": "ROW1_COL4_STACK3", "expected_sku": "12620717", "position": {"x": 0.27, "y": 0.6, "w": 0.09, "h": 0.25}},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "position": {"x": 0.36, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL6", "expected_sku": "13018680", "position": {"x": 0.45, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL7", "expected_sku": "13020957", "position": {"x": 0.54, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL8", "expected_sku": "13020957", "position": {"x": 0.63, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL9", "expected_sku": "13224255", "position": {"x": 0.72, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL10", "expected_sku": "13021288", "position": {"x": 0.81, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL11", "expected_sku": "13021288", "position": {"x": 0.90, "y": 0.1, "w": 0.09, "h": 0.8}}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V2', DATE('now'));
        """)

        print("  ✅ Migration 006 complete")

        conn.commit()
        print("✅ All planogram migrations applied successfully!")

    except Exception as e:
        print(f"❌ Error applying migrations: {e}")
        conn.rollback()
        sys.exit(1)
    finally:
        conn.close()

if __name__ == '__main__':
    main()
