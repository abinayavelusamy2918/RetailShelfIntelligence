#!/usr/bin/env python3
"""
Update planogram V16 - Fix ROW2 layout
Correct ROW2 configuration:
  ROW2_COL1: Blueberry Nut Crunch
  ROW2_COL3: Red Berry Almond Crunch
  ROW2_COL4: Red Berry Almond Crunch
  ROW2_COL5: Crunchy Pecan
  ROW2_COL6: Crunchy Pecan
"""
import sqlite3
import sys

DB_PATH = '/data/metadata.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Updating planogram to V16 - Fixing ROW2 layout...")

        # Delete old planogram V15
        print("  🔄 Removing old planogram V15...")
        cursor.execute("DELETE FROM planograms WHERE planogram_id = 'POG_SG001_CEREALS_V15'")
        cursor.execute("DELETE FROM store_planogram_map WHERE planogram_id = 'POG_SG001_CEREALS_V15'")

        print("  ✅ Creating planogram V16...")

        # CORRECT LAYOUT:
        # TOP ROW:
        #   1. Almonds: x=[0.08-0.27]
        #   2. Honey Roasted: x=[0.28-0.46]
        #   3. Strawberries: x=[0.47-0.65]
        #   4. Weet-Bix Kids (4 boxes): x=[0.65-0.89]
        #   5. Weet-Bix Original: x=[0.89-1.01]
        #
        # BOTTOM ROW (CORRECTED):
        #   COL1: Blueberry: x=[0.21-0.39]
        #   COL3: Red Berry: x=[0.49-0.67]  (FIXED: was COL2)
        #   COL4: Red Berry: x=[0.67-0.85]  (ADDED)
        #   COL5: Crunchy Pecan: x=[0.85-0.95]  (FIXED: was COL3)
        #   COL6: Crunchy Pecan: x=[0.95-1.05]  (FIXED: was COL4)

        cursor.executescript("""
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V16', 'Singapore Store 001 - Cereals Shelf v16', 'Corrected ROW2 layout with proper column assignments',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220512", "row": 1, "col": 1, "position": {"x": 0.08, "y": 0.25, "w": 0.19, "h": 0.45}, "x_range": [0.08, 0.27], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220513", "row": 1, "col": 2, "position": {"x": 0.28, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.28, 0.46], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "row": 1, "col": 3, "position": {"x": 0.47, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.47, 0.65], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL4", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.65, "y": 0.25, "w": 0.24, "h": 0.45}, "x_range": [0.65, 0.89], "y_range": [0.25, 0.70], "facings": 4},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "row": 1, "col": 5, "position": {"x": 0.89, "y": 0.25, "w": 0.12, "h": 0.45}, "x_range": [0.89, 1.01], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW2_COL1", "expected_sku": "13018680", "row": 2, "col": 1, "position": {"x": 0.21, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.21, 0.39], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL3", "expected_sku": "13224255", "row": 2, "col": 3, "position": {"x": 0.49, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.49, 0.67], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL4", "expected_sku": "13224255", "row": 2, "col": 4, "position": {"x": 0.67, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.67, 0.85], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL5", "expected_sku": "13021288", "row": 2, "col": 5, "position": {"x": 0.85, "y": 0.55, "w": 0.10, "h": 0.45}, "x_range": [0.85, 0.95], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL6", "expected_sku": "13021288", "row": 2, "col": 6, "position": {"x": 0.95, "y": 0.55, "w": 0.10, "h": 0.45}, "x_range": [0.95, 1.05], "y_range": [0.55, 1.00]}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V16', DATE('now'));
        """)

        print("  ✅ Planogram V16 created with 11 slots")
        print("     TOP ROW: Almonds, Honey Roasted, Strawberries, Weet-Bix Kids (4), Weet-Bix Original")
        print("     BOTTOM ROW: Blueberry (COL1), Red Berry (COL3), Red Berry (COL4), Crunchy Pecan (COL5), Crunchy Pecan (COL6)")
        print("     - FIXED: ROW2 now has correct column assignments")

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
