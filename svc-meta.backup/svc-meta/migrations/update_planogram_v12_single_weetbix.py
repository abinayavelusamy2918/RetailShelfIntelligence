#!/usr/bin/env python3
"""
Update planogram V12 - Single slot for all Weet-Bix Kids boxes
User request: Use one ROW1_COL4 slot to cover all 4 Weet-Bix Kids boxes
Detection area: x=[0.688-0.935], y=[0.332-0.665]
"""
import sqlite3
import sys

DB_PATH = '/data/metadata.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Updating planogram to V12 - Single slot for Weet-Bix Kids...")

        # Delete old planogram V11
        print("  🔄 Removing old planogram V11...")
        cursor.execute("DELETE FROM planograms WHERE planogram_id = 'POG_SG001_CEREALS_V11'")
        cursor.execute("DELETE FROM store_planogram_map WHERE planogram_id = 'POG_SG001_CEREALS_V11'")

        print("  ✅ Creating planogram V12...")

        # Single slot covering all 4 Weet-Bix Kids boxes:
        # Detections span x=[0.688-0.935], y=[0.332-0.665]
        # Create one ROW1_COL4 slot: x=[0.68-0.94], y=[0.25-0.70]

        cursor.executescript("""
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V12', 'Singapore Store 001 - Cereals Shelf v12', 'Single slot for Weet-Bix Kids (4 boxes)',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220512", "row": 1, "col": 1, "position": {"x": 0.10, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.10, 0.28], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220513", "row": 1, "col": 2, "position": {"x": 0.27, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.27, 0.45], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "row": 1, "col": 3, "position": {"x": 0.44, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.44, 0.62], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL4", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.68, "y": 0.25, "w": 0.26, "h": 0.45}, "x_range": [0.68, 0.94], "y_range": [0.25, 0.70], "facings": 4},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "row": 1, "col": 5, "position": {"x": 0.93, "y": 0.25, "w": 0.07, "h": 0.45}, "x_range": [0.93, 1.00], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW2_COL1", "expected_sku": "13018680", "row": 2, "col": 1, "position": {"x": 0.21, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.21, 0.39], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL2", "expected_sku": "13020957", "row": 2, "col": 2, "position": {"x": 0.39, "y": 0.55, "w": 0.23, "h": 0.45}, "x_range": [0.39, 0.62], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL4", "expected_sku": "13224255", "row": 2, "col": 4, "position": {"x": 0.55, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.55, 0.73], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL5", "expected_sku": "13021288", "row": 2, "col": 5, "position": {"x": 0.72, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.72, 0.90], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL6", "expected_sku": "13021288", "row": 2, "col": 6, "position": {"x": 0.89, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.89, 1.07], "y_range": [0.55, 1.00]}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V12', DATE('now'));
        """)

        print("  ✅ Planogram V12 created with 10 slots")
        print("     - ROW1_COL4 (Weet-Bix Kids): x=[0.68-0.94], y=[0.25-0.70], facings=4")
        print("     - Single slot covering all 4 boxes")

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
