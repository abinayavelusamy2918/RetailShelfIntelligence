#!/usr/bin/env python3
"""
Update planogram V14 - Match ACTUAL shelf layout from photo
Based on user confirmation that current layout is correct
"""
import sqlite3
import sys

DB_PATH = '/data/metadata.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Updating planogram to V14 - Matching actual shelf layout...")

        # Delete old planogram V13
        print("  🔄 Removing old planogram V13...")
        cursor.execute("DELETE FROM planograms WHERE planogram_id = 'POG_SG001_CEREALS_V13'")
        cursor.execute("DELETE FROM store_planogram_map WHERE planogram_id = 'POG_SG001_CEREALS_V13'")

        print("  ✅ Creating planogram V14...")

        # ACTUAL LAYOUT (from detections):
        # TOP ROW:
        #   1. Almonds: x=[0.08-0.27]
        #   2. Honey Roasted: x=[0.28-0.46]
        #   3. Banana Nut: x=[0.47-0.65]  (NOT Strawberries!)
        #   4. Weet-Bix Kids (4 boxes): x=[0.65-0.89]
        #   5. Weet-Bix Original: x=[0.89-1.01]
        #
        # BOTTOM ROW:
        #   1. Blueberry: x=[0.21-0.39]
        #   2. Red Berry: x=[0.49-0.67]  (NOT Banana Nut!)
        #   3. Crunchy Pecan: x=[0.67-0.85]
        #   4. Crunchy Pecan: x=[0.85-1.03]

        cursor.executescript("""
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V14', 'Singapore Store 001 - Cereals Shelf v14', 'Actual shelf layout as photographed',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220512", "row": 1, "col": 1, "position": {"x": 0.08, "y": 0.25, "w": 0.19, "h": 0.45}, "x_range": [0.08, 0.27], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220513", "row": 1, "col": 2, "position": {"x": 0.28, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.28, 0.46], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL3", "expected_sku": "13020957", "row": 1, "col": 3, "position": {"x": 0.47, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.47, 0.65], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL4", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.65, "y": 0.25, "w": 0.24, "h": 0.45}, "x_range": [0.65, 0.89], "y_range": [0.25, 0.70], "facings": 4},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "row": 1, "col": 5, "position": {"x": 0.89, "y": 0.25, "w": 0.12, "h": 0.45}, "x_range": [0.89, 1.01], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW2_COL1", "expected_sku": "13018680", "row": 2, "col": 1, "position": {"x": 0.21, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.21, 0.39], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL2", "expected_sku": "13224255", "row": 2, "col": 2, "position": {"x": 0.49, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.49, 0.67], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL3", "expected_sku": "13021288", "row": 2, "col": 3, "position": {"x": 0.67, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.67, 0.85], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL4", "expected_sku": "13021288", "row": 2, "col": 4, "position": {"x": 0.85, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.85, 1.03], "y_range": [0.55, 1.00]}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V14', DATE('now'));
        """)

        print("  ✅ Planogram V14 created with 9 slots")
        print("     TOP ROW: Almonds, Honey Roasted, Banana Nut, Weet-Bix Kids (4), Weet-Bix Original")
        print("     BOTTOM ROW: Blueberry, Red Berry, Crunchy Pecan (2)")
        print("     - Removed Strawberries slot (not on shelf)")
        print("     - Moved Red Berry to ROW2_COL2 (actual location)")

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
