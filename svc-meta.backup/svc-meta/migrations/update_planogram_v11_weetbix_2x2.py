#!/usr/bin/env python3
"""
Update planogram V11 - Fix Weet-Bix Kids to 2x2 grid (4 boxes stacked)
Based on actual detections showing vertical stacking:
  Top row: x=[0.688-0.811] and x=[0.812-0.935], y=[0.332-0.498]
  Bottom row: x=[0.688-0.811] and x=[0.812-0.935], y=[0.499-0.665]
"""
import sqlite3
import sys

DB_PATH = '/data/metadata.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Updating planogram to V11 - Fixing Weet-Bix Kids 2x2 layout...")

        # Delete old planogram V10
        print("  🔄 Removing old planogram V10...")
        cursor.execute("DELETE FROM planograms WHERE planogram_id = 'POG_SG001_CEREALS_V10'")
        cursor.execute("DELETE FROM store_planogram_map WHERE planogram_id = 'POG_SG001_CEREALS_V10'")

        print("  ✅ Creating planogram V11...")

        # Actual detections show Weet-Bix Kids in 2x2 grid (4 boxes):
        #   Top-left: x=[0.688-0.811], y=[0.332-0.498]
        #   Top-right: x=[0.812-0.935], y=[0.332-0.498]
        #   Bottom-left: x=[0.688-0.811], y=[0.499-0.665]
        #   Bottom-right: x=[0.812-0.935], y=[0.499-0.665]
        #
        # Create 4 slots for 2x2 grid with some margin:
        #   ROW1_COL4A_TOP: x=[0.68-0.82], y=[0.25-0.50]
        #   ROW1_COL4B_TOP: x=[0.81-0.94], y=[0.25-0.50]
        #   ROW1_COL4A_BOT: x=[0.68-0.82], y=[0.49-0.70]
        #   ROW1_COL4B_BOT: x=[0.81-0.94], y=[0.49-0.70]

        cursor.executescript("""
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V11', 'Singapore Store 001 - Cereals Shelf v11', 'Weet-Bix Kids 2x2 grid (4 boxes stacked)',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220512", "row": 1, "col": 1, "position": {"x": 0.10, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.10, 0.28], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220513", "row": 1, "col": 2, "position": {"x": 0.27, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.27, 0.45], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "row": 1, "col": 3, "position": {"x": 0.44, "y": 0.25, "w": 0.18, "h": 0.45}, "x_range": [0.44, 0.62], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW1_COL4A_TOP", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.68, "y": 0.25, "w": 0.14, "h": 0.25}, "x_range": [0.68, 0.82], "y_range": [0.25, 0.50]},
  {"slot_id": "ROW1_COL4B_TOP", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.81, "y": 0.25, "w": 0.13, "h": 0.25}, "x_range": [0.81, 0.94], "y_range": [0.25, 0.50]},
  {"slot_id": "ROW1_COL4A_BOT", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.68, "y": 0.49, "w": 0.14, "h": 0.21}, "x_range": [0.68, 0.82], "y_range": [0.49, 0.70]},
  {"slot_id": "ROW1_COL4B_BOT", "expected_sku": "12620717", "row": 1, "col": 4, "position": {"x": 0.81, "y": 0.49, "w": 0.13, "h": 0.21}, "x_range": [0.81, 0.94], "y_range": [0.49, 0.70]},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "row": 1, "col": 5, "position": {"x": 0.93, "y": 0.25, "w": 0.07, "h": 0.45}, "x_range": [0.93, 1.00], "y_range": [0.25, 0.70]},
  {"slot_id": "ROW2_COL1", "expected_sku": "13018680", "row": 2, "col": 1, "position": {"x": 0.21, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.21, 0.39], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL2", "expected_sku": "13020957", "row": 2, "col": 2, "position": {"x": 0.39, "y": 0.55, "w": 0.23, "h": 0.45}, "x_range": [0.39, 0.62], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL4", "expected_sku": "13224255", "row": 2, "col": 4, "position": {"x": 0.55, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.55, 0.73], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL5", "expected_sku": "13021288", "row": 2, "col": 5, "position": {"x": 0.72, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.72, 0.90], "y_range": [0.55, 1.00]},
  {"slot_id": "ROW2_COL6", "expected_sku": "13021288", "row": 2, "col": 6, "position": {"x": 0.89, "y": 0.55, "w": 0.18, "h": 0.45}, "x_range": [0.89, 1.07], "y_range": [0.55, 1.00]}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V11', DATE('now'));
        """)

        print("  ✅ Planogram V11 created with 13 slots")
        print("     - Weet-Bix Kids: 4 slots in 2x2 grid")
        print("     - Top row: ROW1_COL4A_TOP [0.68-0.82], ROW1_COL4B_TOP [0.81-0.94]")
        print("     - Bottom row: ROW1_COL4A_BOT [0.68-0.82], ROW1_COL4B_BOT [0.81-0.94]")
        print("     - ROW1_COL5 (Weet-Bix Original) shifted to [0.93-1.00]")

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
