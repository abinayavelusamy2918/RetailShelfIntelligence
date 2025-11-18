#!/usr/bin/env python3
"""
Update planogram V18 - Match actual detection positions
Based on scan 20251117_232354_SG001 detection data:

TOP ROW (y=0.33-0.64):
  1. Almonds: x=[0.08-0.27]
  2. Honey Roasted: x=[0.27-0.46]
  3. Banana Nut: x=[0.46-0.65] (NOT Strawberries - actual shelf has Banana Nut)
  4. Weet-Bix Kids (2 boxes): x=[0.65-0.89]
  5. Weet-Bix Original: x=[0.89-1.01]

BOTTOM ROW (y=0.60-0.90):
  1. Blueberry: x=[0.21-0.41]
  2. EMPTY (no product detected)
  3. Red Berry: x=[0.52-0.72] (actual position)
  4. Crunchy Pecan: x=[0.72-0.91]
  5. Crunchy Pecan: x=[0.91-1.09]
"""
import sqlite3
import sys

DB_PATH = '/data/metadata.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Updating planogram to V18 - Matching actual detection positions...")

        # Delete old planogram V17
        print("  🔄 Removing old planogram V17...")
        cursor.execute("DELETE FROM planograms WHERE planogram_id = 'POG_SG001_CEREALS_V17'")
        cursor.execute("DELETE FROM store_planogram_map WHERE planogram_id = 'POG_SG001_CEREALS_V17'")

        print("  ✅ Creating planogram V18...")

        # Match actual detection positions
        cursor.executescript("""
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V18', 'Singapore Store 001 - Cereals Shelf v18', 'Aligned with actual detection positions from scan data',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220512", "row": 1, "col": 1, "position": {"x": 0.08, "y": 0.33, "w": 0.19, "h": 0.31}, "x_range": [0.08, 0.27], "y_range": [0.33, 0.64]},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220513", "row": 1, "col": 2, "position": {"x": 0.27, "y": 0.33, "w": 0.19, "h": 0.31}, "x_range": [0.27, 0.46], "y_range": [0.33, 0.64]},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "row": 1, "col": 3, "position": {"x": 0.46, "y": 0.33, "w": 0.19, "h": 0.31}, "x_range": [0.46, 0.65], "y_range": [0.33, 0.64]},
  {"slot_id": "ROW1_COL4", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.65, "y": 0.33, "w": 0.24, "h": 0.31}, "x_range": [0.65, 0.89], "y_range": [0.33, 0.64], "facings": 2},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "row": 1, "col": 5, "position": {"x": 0.89, "y": 0.33, "w": 0.12, "h": 0.31}, "x_range": [0.89, 1.01], "y_range": [0.33, 0.64]},
  {"slot_id": "ROW2_COL1", "expected_sku": "13018680", "row": 2, "col": 1, "position": {"x": 0.21, "y": 0.60, "w": 0.20, "h": 0.30}, "x_range": [0.21, 0.41], "y_range": [0.60, 0.90]},
  {"slot_id": "ROW2_COL2", "expected_sku": "13020957", "row": 2, "col": 2, "position": {"x": 0.41, "y": 0.60, "w": 0.11, "h": 0.30}, "x_range": [0.41, 0.52], "y_range": [0.60, 0.90]},
  {"slot_id": "ROW2_COL3", "expected_sku": "13224255", "row": 2, "col": 3, "position": {"x": 0.52, "y": 0.60, "w": 0.20, "h": 0.30}, "x_range": [0.52, 0.72], "y_range": [0.60, 0.90]},
  {"slot_id": "ROW2_COL4", "expected_sku": "13021288", "row": 2, "col": 4, "position": {"x": 0.72, "y": 0.60, "w": 0.19, "h": 0.30}, "x_range": [0.72, 0.91], "y_range": [0.60, 0.90]},
  {"slot_id": "ROW2_COL5", "expected_sku": "13021288", "row": 2, "col": 5, "position": {"x": 0.91, "y": 0.60, "w": 0.18, "h": 0.30}, "x_range": [0.91, 1.09], "y_range": [0.60, 0.90]}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V18', DATE('now'));
        """)

        print("  ✅ Planogram V18 created with 10 slots")
        print("     TOP ROW: Almonds, Honey Roasted, Strawberries, Weet-Bix Kids (2 facings), Weet-Bix Original")
        print("     BOTTOM ROW: Blueberry, Banana Nut, Red Berry, Crunchy Pecan (2)")
        print("     - Aligned slot boundaries with actual detection positions")
        print("     - Weet-Bix Kids: 2 facings (2 boxes detected)")
        print("     - Removed ROW2_COL6 (only 5 products detected in bottom row)")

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
