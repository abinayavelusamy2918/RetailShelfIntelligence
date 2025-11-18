#!/usr/bin/env python3
"""
Update planogram V20 - Correct ROW2 layout per user specification
User-confirmed correct ROW2 configuration:
  ROW2_COL1: Blueberry
  ROW2_COL2: Banana Nut
  ROW2_COL3: Banana Nut
  ROW2_COL4: Red Berry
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
        print("📊 Updating planogram to V20 - Applying user-confirmed ROW2 layout...")

        # Delete old planogram V18
        print("  🔄 Removing old planogram V18...")
        cursor.execute("DELETE FROM planograms WHERE planogram_id = 'POG_SG001_CEREALS_V18'")
        cursor.execute("DELETE FROM store_planogram_map WHERE planogram_id = 'POG_SG001_CEREALS_V18'")

        print("  ✅ Creating planogram V20...")

        # CORRECT LAYOUT (user-confirmed):
        # TOP ROW:
        #   1. Almonds: x=[0.08-0.27]
        #   2. Honey Roasted: x=[0.27-0.46]
        #   3. Strawberries: x=[0.46-0.65]
        #   4. Weet-Bix Kids (2 boxes): x=[0.65-0.89]
        #   5. Weet-Bix Original: x=[0.89-1.03]
        #
        # BOTTOM ROW (user-confirmed):
        #   COL1: Blueberry: x=[0.21-0.39]
        #   COL2: Banana Nut: x=[0.39-0.57]
        #   COL3: Banana Nut: x=[0.57-0.75]
        #   COL4: Red Berry: x=[0.75-0.93]
        #   COL5: Crunchy Pecan: x=[0.93-1.04]
        #   COL6: Crunchy Pecan: x=[1.04-1.15]

        cursor.executescript("""
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V20', 'Singapore Store 001 - Cereals Shelf v20', 'User-confirmed correct ROW2 layout with Banana Nut in COL2 and COL3',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220512", "row": 1, "col": 1, "position": {"x": 0.08, "y": 0.33, "w": 0.19, "h": 0.31}, "x_range": [0.08, 0.27], "y_range": [0.33, 0.64]},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220513", "row": 1, "col": 2, "position": {"x": 0.27, "y": 0.33, "w": 0.19, "h": 0.31}, "x_range": [0.27, 0.46], "y_range": [0.33, 0.64]},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "row": 1, "col": 3, "position": {"x": 0.46, "y": 0.33, "w": 0.19, "h": 0.31}, "x_range": [0.46, 0.65], "y_range": [0.33, 0.64]},
  {"slot_id": "ROW1_COL4", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.65, "y": 0.33, "w": 0.24, "h": 0.31}, "x_range": [0.65, 0.89], "y_range": [0.33, 0.64], "facings": 2},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "row": 1, "col": 5, "position": {"x": 0.89, "y": 0.33, "w": 0.14, "h": 0.31}, "x_range": [0.89, 1.03], "y_range": [0.33, 0.64]},
  {"slot_id": "ROW2_COL1", "expected_sku": "13018680", "row": 2, "col": 1, "position": {"x": 0.21, "y": 0.60, "w": 0.18, "h": 0.34}, "x_range": [0.21, 0.39], "y_range": [0.60, 0.94]},
  {"slot_id": "ROW2_COL2", "expected_sku": "13020957", "row": 2, "col": 2, "position": {"x": 0.39, "y": 0.60, "w": 0.18, "h": 0.34}, "x_range": [0.39, 0.57], "y_range": [0.60, 0.94]},
  {"slot_id": "ROW2_COL3", "expected_sku": "13020957", "row": 2, "col": 3, "position": {"x": 0.57, "y": 0.60, "w": 0.18, "h": 0.34}, "x_range": [0.57, 0.75], "y_range": [0.60, 0.94]},
  {"slot_id": "ROW2_COL4", "expected_sku": "13224255", "row": 2, "col": 4, "position": {"x": 0.75, "y": 0.60, "w": 0.18, "h": 0.34}, "x_range": [0.75, 0.93], "y_range": [0.60, 0.94]},
  {"slot_id": "ROW2_COL5", "expected_sku": "13021288", "row": 2, "col": 5, "position": {"x": 0.93, "y": 0.60, "w": 0.11, "h": 0.34}, "x_range": [0.93, 1.04], "y_range": [0.60, 0.94]},
  {"slot_id": "ROW2_COL6", "expected_sku": "13021288", "row": 2, "col": 6, "position": {"x": 1.04, "y": 0.60, "w": 0.11, "h": 0.34}, "x_range": [1.04, 1.15], "y_range": [0.60, 0.94]}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V20', DATE('now'));
        """)

        print("  ✅ Planogram V20 created with 11 slots")
        print("     TOP ROW: Almonds, Honey Roasted, Strawberries, Weet-Bix Kids (2), Weet-Bix Original")
        print("     BOTTOM ROW: Blueberry, Banana Nut (COL2), Banana Nut (COL3), Red Berry (COL4), Crunchy Pecan (COL5-6)")
        print("     - CORRECT: ROW2 now has Banana Nut in both COL2 and COL3")
        print("     - CORRECT: Red Berry is in COL4 (not COL3)")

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
