#!/usr/bin/env python3
"""
Update planogram V6 based on ACTUAL detection positions from the latest scan
Using detection center coordinates to define accurate grid ranges
"""
import sqlite3
import sys

DB_PATH = '/data/metadata.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Updating planogram to V6 based on actual detection positions...")

        # Delete old planogram V5
        print("  🔄 Removing old planogram V5...")
        cursor.execute("DELETE FROM planograms WHERE planogram_id = 'POG_SG001_CEREALS_V5'")
        cursor.execute("DELETE FROM store_planogram_map WHERE planogram_id = 'POG_SG001_CEREALS_V5'")

        print("  ✅ Creating planogram V6 with actual product ranges...")

        # Based on actual detection centers from scan 20251117_220212_SG001:
        # TOP ROW (y_center around 0.50, y_range: 0.25-0.70):
        #   Col1 (Almonds): center 0.185, range: 0.08-0.29
        #   Col2 (Honey Roasted): center 0.378, range: 0.29-0.47
        #   Col3 (Banana Nut): center 0.560, range: 0.47-0.65
        #   Col4 (Weet-Bix Kids stack): centers 0.722, range: 0.65-0.79
        #   Col5 (Weet-Bix Kids): center 0.863, range: 0.79-1.00
        #   Col6 (Missing - should be Weet-Bix Original)

        # BOTTOM ROW (y_center around 0.776, y_range: 0.55-1.00):
        #   Col1 (Blueberry): center 0.305, range: 0.00-0.40
        #   Col2 (Missing Banana Nut): range: 0.40-0.50
        #   Col3 (Missing Banana Nut): would be around 0.40-0.50
        #   Col4 (Red Berry): center 0.590, range: 0.50-0.68
        #   Col5 (Crunchy Pecan): center 0.772, range: 0.68-0.86
        #   Col6 (Crunchy Pecan): center 0.954, range: 0.86-1.05

        cursor.executescript("""
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V6', 'Singapore Store 001 - Cereals Shelf v6', 'Grid based on actual detection positions',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220512", "row": 1, "col": 1, "position": {"x": 0.08, "y": 0.25, "w": 0.21, "h": 0.45}, "x_range": [0.08, 0.29], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220513", "row": 1, "col": 2, "position": {"x": 0.29, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.29, 0.47], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "row": 1, "col": 3, "position": {"x": 0.47, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.47, 0.65], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL4_STACK1", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.65, "y": 0.25, "w": 0.14, "h": 0.15}, "x_range": [0.65, 0.79], "y_range": [0.25, 0.40]},
  {"slot_id": "ROW1_COL4_STACK2", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.65, "y": 0.40, "w": 0.14, "h": 0.15}, "x_range": [0.65, 0.79], "y_range": [0.40, 0.55]},
  {"slot_id": "ROW1_COL4_STACK3", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.65, "y": 0.55, "w": 0.14, "h": 0.15}, "x_range": [0.65, 0.79], "y_range": [0.55, 0.70]},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "row": 1, "col": 5, "position": {"x": 0.79, "y": 0.25, "w": 0.21, "h": 0.45}, "x_range": [0.79, 1.00], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW2_COL1", "expected_sku": "13018680", "row": 2, "col": 1, "position": {"x": 0.00, "y": 0.55, "w": 0.40, "h": 0.45}, "x_range": [0.00, 0.40], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL2", "expected_sku": "13020957", "row": 2, "col": 2, "position": {"x": 0.40, "y": 0.55, "w": 0.10, "h": 0.45}, "x_range": [0.40, 0.50], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL3", "expected_sku": "13020957", "row": 2, "col": 3, "position": {"x": 0.40, "y": 0.55, "w": 0.10, "h": 0.45}, "x_range": [0.40, 0.50], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL4", "expected_sku": "13224255", "row": 2, "col": 4, "position": {"x": 0.50, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.50, 0.68], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL5", "expected_sku": "13021288", "row": 2, "col": 5, "position": {"x": 0.68, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.68, 0.86], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL6", "expected_sku": "13021288", "row": 2, "col": 6, "position": {"x": 0.86, "y": 0.55, "w": 0.19, "h": 0.45}, "x_range": [0.86, 1.05], "y_range": [0.55, 1.00]}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V6', DATE('now'));
        """)

        print("  ✅ Planogram V6 created based on actual detection positions")
        print("     Note: Currently detecting 9 products, expecting 13 (4 missing)")

        conn.commit()
        print("✅ Planogram update complete!")

    except Exception as e:
        print(f"❌ Error updating planogram: {e}")
        conn.rollback()
        sys.exit(1)
    finally:
        conn.close()

if __name__ == '__main__':
    main()
