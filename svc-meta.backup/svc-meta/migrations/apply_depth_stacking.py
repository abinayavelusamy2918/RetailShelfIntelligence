#!/usr/bin/env python3
"""
Migration 008: Add depth stacking to planogram
Enable 4-deep stacking for all cereal products on the shelf
"""
import sqlite3
import sys

DB_PATH = '/data/retail_shelf.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Applying depth stacking migration...")

        # Migration 008: Add depth stacking to planogram
        print("  🔄 Creating planogram V3 with depth stacking...")
        cursor.executescript("""
DELETE FROM planograms WHERE planogram_id IN ('POG_SG001_CEREALS_V1', 'POG_SG001_CEREALS_V2');
DELETE FROM store_planogram_map WHERE planogram_id IN ('POG_SG001_CEREALS_V1', 'POG_SG001_CEREALS_V2');

INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V3', 'Singapore Store 001 - Cereals Shelf v3', 'Cereal shelf with 4-deep stacking support',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220513", "expected_depth": 4, "position": {"x": 0.0, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220512", "expected_depth": 4, "position": {"x": 0.09, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "expected_depth": 4, "position": {"x": 0.18, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL4_STACK1", "expected_sku": "12620717", "expected_depth": 4, "position": {"x": 0.27, "y": 0.1, "w": 0.09, "h": 0.25}},
  {"slot_id": "ROW1_COL4_STACK2", "expected_sku": "12620717", "expected_depth": 4, "position": {"x": 0.27, "y": 0.35, "w": 0.09, "h": 0.25}},
  {"slot_id": "ROW1_COL4_STACK3", "expected_sku": "12620717", "expected_depth": 4, "position": {"x": 0.27, "y": 0.6, "w": 0.09, "h": 0.25}},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "expected_depth": 4, "position": {"x": 0.36, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL6", "expected_sku": "13018680", "expected_depth": 4, "position": {"x": 0.45, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL7", "expected_sku": "13020957", "expected_depth": 4, "position": {"x": 0.54, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL8", "expected_sku": "13020957", "expected_depth": 4, "position": {"x": 0.63, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL9", "expected_sku": "13224255", "expected_depth": 4, "position": {"x": 0.72, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL10", "expected_sku": "13021288", "expected_depth": 4, "position": {"x": 0.81, "y": 0.1, "w": 0.09, "h": 0.8}},
  {"slot_id": "ROW1_COL11", "expected_sku": "13021288", "expected_depth": 4, "position": {"x": 0.90, "y": 0.1, "w": 0.09, "h": 0.8}}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V3', DATE('now'));
        """)

        print("  ✅ Migration 008 complete")
        print("  📦 All slots now support 4-deep stacking")
        print("  📊 Expected quantities:")
        print("     - Banana Nut Crunch (ROW1_COL7 + ROW1_COL8): 2 positions × 4 deep = 8 units")
        print("     - Each other product: 4 units per position")

        conn.commit()
        print("✅ Depth stacking migration applied successfully!")

    except Exception as e:
        print(f"❌ Migration failed: {e}")
        conn.rollback()
        sys.exit(1)
    finally:
        conn.close()

if __name__ == "__main__":
    main()
