#!/usr/bin/env python3
"""
Update planogram V5 with row/column grid system using flexible min/max ranges
This makes matching more robust to small variations in detection positions
"""
import sqlite3
import sys

DB_PATH = '/data/metadata.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Updating planogram to V5 with row/column grid system...")

        # Delete old planogram
        print("  🔄 Removing old planogram V3...")
        cursor.execute("DELETE FROM planograms WHERE planogram_id IN ('POG_SG001_CEREALS_V3', 'POG_SG001_CEREALS_V4')")
        cursor.execute("DELETE FROM store_planogram_map WHERE planogram_id IN ('POG_SG001_CEREALS_V3', 'POG_SG001_CEREALS_V4')")

        print("  ✅ Creating planogram V5 with flexible grid ranges...")

        # Define grid system:
        # - 2 ROWS: top (0.0-0.55), bottom (0.55-1.0)
        # - 6 COLUMNS with flexible boundaries to allow for spacing/tolerances

        # ROW 1 (TOP) - Y range: 0.0 to 0.55 (first 55% of image height)
        # ROW 2 (BOTTOM) - Y range: 0.55 to 1.0 (last 45% of image height)

        # COLUMNS (X ranges with ~15-20% width each, with overlap tolerance):
        # COL1: 0.00-0.18 (leftmost)
        # COL2: 0.16-0.35
        # COL3: 0.33-0.52
        # COL4: 0.50-0.68 (Weet-Bix Kids stacked - narrower boxes)
        # COL5: 0.66-0.84
        # COL6: 0.82-1.00 (rightmost)

        cursor.executescript("""
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V5', 'Singapore Store 001 - Cereals Shelf v5', 'Grid-based 2-row shelf with flexible position ranges',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220512", "row": 1, "col": 1, "position": {"x": 0.00, "y": 0.00, "w": 0.18, "h": 0.55}, "x_range": [0.00, 0.18], "y_range": [0.00, 0.55]},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220513", "row": 1, "col": 2, "position": {"x": 0.18, "y": 0.00, "w": 0.17, "h": 0.55}, "x_range": [0.16, 0.35], "y_range": [0.00, 0.55]},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "row": 1, "col": 3, "position": {"x": 0.35, "y": 0.00, "w": 0.17, "h": 0.55}, "x_range": [0.33, 0.52], "y_range": [0.00, 0.55]},
  {"slot_id": "ROW1_COL4_STACK1", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.52, "y": 0.00, "w": 0.14, "h": 0.18}, "x_range": [0.50, 0.68], "y_range": [0.00, 0.20]},
  {"slot_id": "ROW1_COL4_STACK2", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.52, "y": 0.18, "w": 0.14, "h": 0.18}, "x_range": [0.50, 0.68], "y_range": [0.18, 0.38]},
  {"slot_id": "ROW1_COL4_STACK3", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.52, "y": 0.36, "w": 0.14, "h": 0.19}, "x_range": [0.50, 0.68], "y_range": [0.35, 0.55]},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "row": 1, "col": 5, "position": {"x": 0.66, "y": 0.00, "w": 0.18, "h": 0.55}, "x_range": [0.64, 0.84], "y_range": [0.00, 0.55]},
  {"slot_id": "ROW1_COL6", "expected_sku": "12620098", "row": 1, "col": 6, "position": {"x": 0.84, "y": 0.00, "w": 0.16, "h": 0.55}, "x_range": [0.82, 1.00], "y_range": [0.00, 0.55]},
  {"slot_id": "ROW2_COL1", "expected_sku": "13018680", "row": 2, "col": 1, "position": {"x": 0.00, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.00, 0.20], "y_range": [0.53, 1.00]},
  {"slot_id": "ROW2_COL2", "expected_sku": "13020957", "row": 2, "col": 2, "position": {"x": 0.18, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.18, 0.38], "y_range": [0.53, 1.00]},
  {"slot_id": "ROW2_COL3", "expected_sku": "13020957", "row": 2, "col": 3, "position": {"x": 0.36, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.36, 0.56], "y_range": [0.53, 1.00]},
  {"slot_id": "ROW2_COL4", "expected_sku": "13224255", "row": 2, "col": 4, "position": {"x": 0.54, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.50, 0.70], "y_range": [0.53, 1.00]},
  {"slot_id": "ROW2_COL5", "expected_sku": "13021288", "row": 2, "col": 5, "position": {"x": 0.72, "y": 0.55, "w": 0.14, "h": 0.45}, "x_range": [0.66, 0.84], "y_range": [0.53, 1.00]},
  {"slot_id": "ROW2_COL6", "expected_sku": "13021288", "row": 2, "col": 6, "position": {"x": 0.86, "y": 0.55, "w": 0.14, "h": 0.45}, "x_range": [0.82, 1.00], "y_range": [0.53, 1.00]}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V5', DATE('now'));
        """)

        print("  ✅ Planogram V5 created with 14 slots using flexible grid ranges")
        print("     - 2 rows: Top (y: 0.00-0.55), Bottom (y: 0.55-1.00)")
        print("     - 6 columns with overlapping tolerance ranges")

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
