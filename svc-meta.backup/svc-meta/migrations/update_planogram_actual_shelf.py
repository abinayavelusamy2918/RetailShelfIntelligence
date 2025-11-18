#!/usr/bin/env python3
"""
Update planogram to match the actual shelf layout from the image
Based on the uploaded shelf image showing 2 rows of products
"""
import sqlite3
import sys

DB_PATH = '/data/metadata.db'

def main():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        print("📊 Updating planogram to match actual shelf layout...")

        # Delete old planogram
        print("  🔄 Removing old planogram V2...")
        cursor.execute("DELETE FROM planograms WHERE planogram_id = 'POG_SG001_CEREALS_V2'")
        cursor.execute("DELETE FROM store_planogram_map WHERE planogram_id = 'POG_SG001_CEREALS_V2'")

        print("  ✅ Creating new planogram V3 matching actual shelf...")

        # Based on the image analysis:
        # TOP ROW (y: 0.12-0.48): 5 products from left to right
        # 1. Honey Bunches Almonds (13220512) - x: 0.00-0.16
        # 2. Honey Bunches Honey Roasted (13220513) - x: 0.16-0.32
        # 3. Honey Bunches Strawberries (13220514) - x: 0.32-0.48
        # 4. Weet-Bix Kids stacked 3x (12620717) - x: 0.48-0.64
        # 5. Weet-Bix Original 2x (12620098) - x: 0.64-1.00

        # BOTTOM ROW (y: 0.48-0.84): 6 products from left to right
        # 1. Great Grains Blueberry (13018680) - x: 0.00-0.16
        # 2. Great Grains Banana Nut (13020957) - x: 0.16-0.32
        # 3. Great Grains Banana Nut (13020957) - x: 0.32-0.48
        # 4. Great Grains Red Berry (13224255) - x: 0.48-0.64
        # 5. Great Grains Crunchy Pecan (13021288) - x: 0.64-0.80
        # 6. Great Grains Crunchy Pecan (13021288) - x: 0.80-1.00

        cursor.executescript("""
INSERT INTO planograms (planogram_id, name, description, slots) VALUES
('POG_SG001_CEREALS_V3', 'Singapore Store 001 - Cereals Shelf v3', 'Actual 2-row shelf layout',
'[
  {"slot_id": "ROW1_COL1", "expected_sku": "13220512", "position": {"x": 0.00, "y": 0.12, "w": 0.16, "h": 0.36}},
  {"slot_id": "ROW1_COL2", "expected_sku": "13220513", "position": {"x": 0.16, "y": 0.12, "w": 0.16, "h": 0.36}},
  {"slot_id": "ROW1_COL3", "expected_sku": "13220514", "position": {"x": 0.32, "y": 0.12, "w": 0.16, "h": 0.36}},
  {"slot_id": "ROW1_COL4_STACK1", "expected_sku": "12620717", "position": {"x": 0.48, "y": 0.12, "w": 0.16, "h": 0.12}},
  {"slot_id": "ROW1_COL4_STACK2", "expected_sku": "12620717", "position": {"x": 0.48, "y": 0.24, "w": 0.16, "h": 0.12}},
  {"slot_id": "ROW1_COL4_STACK3", "expected_sku": "12620717", "position": {"x": 0.48, "y": 0.36, "w": 0.16, "h": 0.12}},
  {"slot_id": "ROW1_COL5", "expected_sku": "12620098", "position": {"x": 0.64, "y": 0.12, "w": 0.18, "h": 0.36}},
  {"slot_id": "ROW1_COL6", "expected_sku": "12620098", "position": {"x": 0.82, "y": 0.12, "w": 0.18, "h": 0.36}},
  {"slot_id": "ROW2_COL1", "expected_sku": "13018680", "position": {"x": 0.00, "y": 0.48, "w": 0.16, "h": 0.36}},
  {"slot_id": "ROW2_COL2", "expected_sku": "13020957", "position": {"x": 0.16, "y": 0.48, "w": 0.16, "h": 0.36}},
  {"slot_id": "ROW2_COL3", "expected_sku": "13020957", "position": {"x": 0.32, "y": 0.48, "w": 0.16, "h": 0.36}},
  {"slot_id": "ROW2_COL4", "expected_sku": "13224255", "position": {"x": 0.48, "y": 0.48, "w": 0.16, "h": 0.36}},
  {"slot_id": "ROW2_COL5", "expected_sku": "13021288", "position": {"x": 0.64, "y": 0.48, "w": 0.18, "h": 0.36}},
  {"slot_id": "ROW2_COL6", "expected_sku": "13021288", "position": {"x": 0.82, "y": 0.48, "w": 0.18, "h": 0.36}}
]');

INSERT INTO store_planogram_map (store_id, category, planogram_id, effective_from)
VALUES ('SG001', 'Cereals', 'POG_SG001_CEREALS_V3', DATE('now'));
        """)

        print("  ✅ Planogram V3 created with 14 slots (8 top row + 6 bottom row)")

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
