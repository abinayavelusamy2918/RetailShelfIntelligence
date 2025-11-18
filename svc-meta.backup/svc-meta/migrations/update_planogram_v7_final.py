#!/usr/bin/env python3
"""
Update planogram V7 - FINAL version with ranges directly from actual detections
Uses the exact detection centers and bbox ranges from scan 20251117_220651_SG001
"""
import sqlite3
import sys

DB_PATH = '/data/metadata.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Updating planogram to V7 - FINAL version with actual detection ranges...")

        # Delete old planogram V6
        print("  🔄 Removing old planogram V6...")
        cursor.execute("DELETE FROM planograms WHERE planogram_id = 'POG_SG001_CEREALS_V6'")
        cursor.execute("DELETE FROM store_planogram_map WHERE planogram_id = 'POG_SG001_CEREALS_V6'")

        print("  ✅ Creating planogram V7 - FINAL...")

        # Based on ACTUAL detections from scan 20251117_220651_SG001:
        # TOP ROW (y: 0.332-0.637):
        #   1. Almonds: center 0.190, bbox [0.104-0.277] → range: [0.10, 0.28]
        #   2. Honey Roasted: center 0.362, bbox [0.276-0.447] → range: [0.27, 0.45]
        #   3. (Should be Strawberries but Banana Nut is there): center 0.531, bbox [0.446-0.617] → range: [0.44, 0.62]
        #   4. Weet-Bix Kids (2x): centers 0.678, 0.800, bbox [0.617-0.861] → range: [0.61, 0.87]
        #   5. Weet-Bix Original: center 0.930, bbox [0.861-1.000] → range: [0.86, 1.00]

        # BOTTOM ROW (y: 0.595-0.900):
        #   1. Blueberry: center 0.299, bbox [0.214-0.385] → range: [0.21, 0.39]
        #   2. (Missing Banana Nut): would be around [0.39, 0.55]
        #   3. Red Berry: center 0.640, bbox [0.554-0.725] → range: [0.55, 0.73]
        #   4. Crunchy Pecan: center 0.810, bbox [0.725-0.896] → range: [0.72, 0.90]
        #   5. Crunchy Pecan: center 0.982, bbox [0.896-1.067] → range: [0.89, 1.07]

        cursor.executescript("""
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V7', 'Singapore Store 001 - Cereals Shelf v7 FINAL', 'Grid based on exact detection bboxes',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220512", "row": 1, "col": 1, "position": {"x": 0.10, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.10, 0.28], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220513", "row": 1, "col": 2, "position": {"x": 0.27, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.27, 0.45], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "row": 1, "col": 3, "position": {"x": 0.44, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.44, 0.62], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL4_STACK1", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.61, "y": 0.25, "w": 0.26, "h": 0.15}, "x_range": [0.61, 0.87], "y_range": [0.25, 0.40]},
  {"slot_id": "ROW1_COL4_STACK2", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.61, "y": 0.40, "w": 0.26, "h": 0.15}, "x_range": [0.61, 0.87], "y_range": [0.40, 0.55]},
  {"slot_id": "ROW1_COL4_STACK3", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.61, "y": 0.55, "w": 0.26, "h": 0.15}, "x_range": [0.61, 0.87], "y_range": [0.55, 0.70]},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "row": 1, "col": 5, "position": {"x": 0.86, "y": 0.25, "w": 0.14, "h": 0.45}, "x_range": [0.86, 1.00], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW2_COL1", "expected_sku": "13018680", "row": 2, "col": 1, "position": {"x": 0.21, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.21, 0.39], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL2", "expected_sku": "13020957", "row": 2, "col": 2, "position": {"x": 0.39, "y": 0.55, "w": 0.16, "h": 0.45}, "x_range": [0.39, 0.55], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL4", "expected_sku": "13224255", "row": 2, "col": 4, "position": {"x": 0.55, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.55, 0.73], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL5", "expected_sku": "13021288", "row": 2, "col": 5, "position": {"x": 0.72, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.72, 0.90], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL6", "expected_sku": "13021288", "row": 2, "col": 6, "position": {"x": 0.89, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.89, 1.07], "y_range": [0.55, 1.00]}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V7', DATE('now'));
        """)

        print("  ✅ Planogram V7 FINAL created with 12 slots (removed duplicate ROW2_COL3)")
        print("     - Weet-Bix Kids range widened to [0.61-0.87] to cover both boxes")
        print("     - All ranges based on actual detection bboxes")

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
