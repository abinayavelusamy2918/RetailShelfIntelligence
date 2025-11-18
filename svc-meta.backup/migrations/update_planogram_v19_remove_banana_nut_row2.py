#!/usr/bin/env python3
"""
Update planogram V19 - Remove Banana Nut from ROW2
Based on actual detections - there is NO Banana Nut in Row 2, only:
  ROW2_COL1: Blueberry
  ROW2_COL2: Red Berry (NOT Banana Nut)
  ROW2_COL3: Crunchy Pecan
  ROW2_COL4: Crunchy Pecan
"""
import sqlite3
import sys

DB_PATH = '/data/metadata.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Updating planogram to V19 - Removing Banana Nut from ROW2...")

        # Delete old planogram V18
        print("  🔄 Removing old planogram V18...")
        cursor.execute("DELETE FROM planograms WHERE planogram_id = 'POG_SG001_CEREALS_V18'")
        cursor.execute("DELETE FROM store_planogram_map WHERE planogram_id = 'POG_SG001_CEREALS_V18'")

        print("  ✅ Creating planogram V19...")

        # CORRECT LAYOUT - NO Banana Nut in Row 2!
        cursor.executescript("""
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V19', 'Singapore Store 001 - Cereals Shelf v19', 'Removed Banana Nut from ROW2 - not present on shelf',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220512", "row": 1, "col": 1, "position": {"x": 0.08, "y": 0.33, "w": 0.19, "h": 0.31}, "x_range": [0.08, 0.27], "y_range": [0.33, 0.64]},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220513", "row": 1, "col": 2, "position": {"x": 0.27, "y": 0.33, "w": 0.19, "h": 0.31}, "x_range": [0.27, 0.46], "y_range": [0.33, 0.64]},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "row": 1, "col": 3, "position": {"x": 0.46, "y": 0.33, "w": 0.19, "h": 0.31}, "x_range": [0.46, 0.65], "y_range": [0.33, 0.64]},
  {"slot_id": "ROW1_COL4", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.65, "y": 0.33, "w": 0.24, "h": 0.31}, "x_range": [0.65, 0.89], "y_range": [0.33, 0.64], "facings": 2},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "row": 1, "col": 5, "position": {"x": 0.89, "y": 0.33, "w": 0.14, "h": 0.31}, "x_range": [0.89, 1.03], "y_range": [0.33, 0.64]},
  {"slot_id": "ROW2_COL1", "expected_sku": "13018680", "row": 2, "col": 1, "position": {"x": 0.21, "y": 0.60, "w": 0.20, "h": 0.34}, "x_range": [0.21, 0.41], "y_range": [0.60, 0.94]},
  {"slot_id": "ROW2_COL2", "expected_sku": "13224255", "row": 2, "col": 2, "position": {"x": 0.41, "y": 0.60, "w": 0.19, "h": 0.34}, "x_range": [0.41, 0.60], "y_range": [0.60, 0.94]},
  {"slot_id": "ROW2_COL3", "expected_sku": "13021288", "row": 2, "col": 3, "position": {"x": 0.60, "y": 0.60, "w": 0.19, "h": 0.34}, "x_range": [0.60, 0.79], "y_range": [0.60, 0.94]},
  {"slot_id": "ROW2_COL4", "expected_sku": "13021288", "row": 2, "col": 4, "position": {"x": 0.79, "y": 0.60, "w": 0.19, "h": 0.34}, "x_range": [0.79, 0.98], "y_range": [0.60, 0.94]}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V19', DATE('now'));
        """)

        print("  ✅ Planogram V19 created with 9 slots")
        print("     TOP ROW: Almonds, Honey Roasted, Strawberries, Weet-Bix Kids (2), Weet-Bix Original")
        print("     BOTTOM ROW: Blueberry, Red Berry, Crunchy Pecan (2)")
        print("     - REMOVED: Banana Nut from ROW2 (not present on shelf)")
        print("     - FIXED: ROW2_COL2 now expects Red Berry (not Banana Nut)")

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
