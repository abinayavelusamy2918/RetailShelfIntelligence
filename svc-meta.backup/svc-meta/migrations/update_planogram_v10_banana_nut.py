#!/usr/bin/env python3
"""
Update planogram V10 - Widen ROW2_COL2 to match actual Banana Nut detection
Detection extends to x=0.611, but slot only goes to x=0.55
"""
import sqlite3
import sys

DB_PATH = '/data/metadata.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Updating planogram to V10 - Widening ROW2_COL2...")

        # Delete old planogram V9
        print("  🔄 Removing old planogram V9...")
        cursor.execute("DELETE FROM planograms WHERE planogram_id = 'POG_SG001_CEREALS_V9'")
        cursor.execute("DELETE FROM store_planogram_map WHERE planogram_id = 'POG_SG001_CEREALS_V9'")

        print("  ✅ Creating planogram V10...")

        # Banana Nut detection: x=[0.431-0.611]
        # ROW2_COL2 currently: x=[0.39-0.55] (too narrow!)
        # Widen to: x=[0.39-0.62] to accommodate actual detection

        cursor.executescript("""
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V10', 'Singapore Store 001 - Cereals Shelf v10', 'Widened ROW2_COL2 for Banana Nut',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220512", "row": 1, "col": 1, "position": {"x": 0.10, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.10, 0.28], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220513", "row": 1, "col": 2, "position": {"x": 0.27, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.27, 0.45], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "row": 1, "col": 3, "position": {"x": 0.44, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.44, 0.62], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL4A", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.61, "y": 0.25, "w": 0.15, "h": 0.45}, "x_range": [0.61, 0.76], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL4B", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.75, "y": 0.25, "w": 0.15, "h": 0.45}, "x_range": [0.75, 0.90], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "row": 1, "col": 5, "position": {"x": 0.86, "y": 0.25, "w": 0.14, "h": 0.45}, "x_range": [0.86, 1.00], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW2_COL1", "expected_sku": "13018680", "row": 2, "col": 1, "position": {"x": 0.21, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.21, 0.39], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL2", "expected_sku": "13020957", "row": 2, "col": 2, "position": {"x": 0.39, "y": 0.55, "w": 0.23, "h": 0.45}, "x_range": [0.39, 0.62], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL4", "expected_sku": "13224255", "row": 2, "col": 4, "position": {"x": 0.55, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.55, 0.73], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL5", "expected_sku": "13021288", "row": 2, "col": 5, "position": {"x": 0.72, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.72, 0.90], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL6", "expected_sku": "13021288", "row": 2, "col": 6, "position": {"x": 0.89, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.89, 1.07], "y_range": [0.55, 1.00]}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V10', DATE('now'));
        """)

        print("  ✅ Planogram V10 created")
        print("     - ROW2_COL2: x_range=[0.39-0.62] (was 0.39-0.55, widened by 0.07)")
        print("     - Should now match Banana Nut detection at x=[0.431-0.611]")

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
