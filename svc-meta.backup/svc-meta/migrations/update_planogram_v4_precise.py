#!/usr/bin/env python3
"""
Update planogram V4 with precise positions based on actual shelf image analysis
"""
import sqlite3
import sys

DB_PATH = '/data/metadata.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Updating planogram to V4 with precise positions...")

        # Delete old planogram V3
        print("  🔄 Removing old planogram V3...")
        cursor.execute("DELETE FROM planograms WHERE planogram_id = 'POG_SG001_CEREALS_V3'")
        cursor.execute("DELETE FROM store_planogram_map WHERE planogram_id = 'POG_SG001_CEREALS_V3'")

        print("  ✅ Creating planogram V4 with precise bbox positions...")

        # Based on the actual shelf image and GPT-5.1 detection coordinates:
        # The image shows a 2-row shelf with products at these approximate positions

        # TOP ROW (y: 0.12-0.52 approximately, 40% height):
        # Looking left to right:
        # 1. Honey Bunches Almonds (yellow box) - leftmost
        # 2. Honey Bunches Honey Roasted (yellow/orange box)
        # 3. Honey Bunches Strawberries (red/pink box)
        # 4. Weet-Bix Kids stacked 3x (smaller colorful boxes)
        # 5. Weet-Bix Original large blue boxes (2x)

        # BOTTOM ROW (y: 0.52-0.92 approximately, 40% height):
        # 1. Great Grains Blueberry (leftmost)
        # 2. Great Grains Banana Nut
        # 3. (missing product - should be another Banana Nut)
        # 4. Great Grains Red Berry
        # 5. Great Grains Crunchy Pecan (2x at rightmost)

        cursor.executescript("""
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V4', 'Singapore Store 001 - Cereals Shelf v4', 'Precise 2-row shelf layout based on actual image',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220512", "position": {"x": 0.00, "y": 0.12, "w": 0.17, "h": 0.40}},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220513", "position": {"x": 0.17, "y": 0.12, "w": 0.17, "h": 0.40}},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "position": {"x": 0.34, "y": 0.12, "w": 0.17, "h": 0.40}},
  {"slot_id": "ROW1_COL4_STACK1", "expected_sku": "12620717", "position": {"x": 0.51, "y": 0.12, "w": 0.12, "h": 0.13}},
  {"slot_id": "ROW1_COL4_STACK2", "expected_sku": "12620717", "position": {"x": 0.51, "y": 0.25, "w": 0.12, "h": 0.13}},
  {"slot_id": "ROW1_COL4_STACK3", "expected_sku": "12620717", "position": {"x": 0.51, "y": 0.38, "w": 0.12, "h": 0.13}},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "position": {"x": 0.63, "y": 0.12, "w": 0.19, "h": 0.40}},
  {"slot_id": "ROW1_COL6", "expected_sku": "12620098", "position": {"x": 0.82, "y": 0.12, "w": 0.18, "h": 0.40}},
  {"slot_id": "ROW2_COL1", "expected_sku": "13018680", "position": {"x": 0.00, "y": 0.52, "w": 0.19, "h": 0.40}},
  {"slot_id": "ROW2_COL2", "expected_sku": "13020957", "position": {"x": 0.19, "y": 0.52, "w": 0.19, "h": 0.40}},
  {"slot_id": "ROW2_COL3", "expected_sku": "13020957", "position": {"x": 0.38, "y": 0.52, "w": 0.19, "h": 0.40}},
  {"slot_id": "ROW2_COL4", "expected_sku": "13224255", "position": {"x": 0.57, "y": 0.52, "w": 0.19, "h": 0.40}},
  {"slot_id": "ROW2_COL5", "expected_sku": "13021288", "position": {"x": 0.76, "y": 0.52, "w": 0.12, "h": 0.40}},
  {"slot_id": "ROW2_COL6", "expected_sku": "13021288", "position": {"x": 0.88, "y": 0.52, "w": 0.12, "h": 0.40}}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V4', DATE('now'));
        """)

        print("  ✅ Planogram V4 created with adjusted slot positions")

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
