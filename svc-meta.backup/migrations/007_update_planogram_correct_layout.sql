-- Update Planogram V3: Correct 2-Row Layout (11 positions total)
-- Row 1: 5 positions (Honey Bunches, Weet-Bix)
-- Row 2: 6 positions (Great Grains)
-- Depth detection: Only used when there's a gap (not for full stock)

UPDATE planograms
SET
    name = 'Singapore Store 001 - Cereals Shelf v3 (2 Rows)',
    description = 'Cereal shelf with 2 rows, 11 positions. Depth detection only applies when gaps exist.',
    slots = json('[
        {
            "slot_id": "ROW1_COL1",
            "expected_sku": "13220512",
            "expected_depth": 4,
            "position": {"x": 0.00, "y": 0.0, "w": 0.20, "h": 0.45}
        },
        {
            "slot_id": "ROW1_COL2",
            "expected_sku": "13220513",
            "expected_depth": 4,
            "position": {"x": 0.20, "y": 0.0, "w": 0.20, "h": 0.45}
        },
        {
            "slot_id": "ROW1_COL3",
            "expected_sku": "13220514",
            "expected_depth": 4,
            "position": {"x": 0.40, "y": 0.0, "w": 0.20, "h": 0.45}
        },
        {
            "slot_id": "ROW1_COL4",
            "expected_sku": "12620717",
            "expected_depth": 4,
            "position": {"x": 0.60, "y": 0.0, "w": 0.20, "h": 0.45}
        },
        {
            "slot_id": "ROW1_COL5",
            "expected_sku": "12620098",
            "expected_depth": 4,
            "position": {"x": 0.80, "y": 0.0, "w": 0.20, "h": 0.45}
        },
        {
            "slot_id": "ROW2_COL1",
            "expected_sku": "13018680",
            "expected_depth": 4,
            "position": {"x": 0.00, "y": 0.50, "w": 0.167, "h": 0.45}
        },
        {
            "slot_id": "ROW2_COL2",
            "expected_sku": "13020957",
            "expected_depth": 4,
            "position": {"x": 0.167, "y": 0.50, "w": 0.167, "h": 0.45}
        },
        {
            "slot_id": "ROW2_COL3",
            "expected_sku": "13020957",
            "expected_depth": 4,
            "position": {"x": 0.334, "y": 0.50, "w": 0.167, "h": 0.45}
        },
        {
            "slot_id": "ROW2_COL4",
            "expected_sku": "13224255",
            "expected_depth": 4,
            "position": {"x": 0.501, "y": 0.50, "w": 0.167, "h": 0.45}
        },
        {
            "slot_id": "ROW2_COL5",
            "expected_sku": "13021288",
            "expected_depth": 4,
            "position": {"x": 0.668, "y": 0.50, "w": 0.167, "h": 0.45}
        },
        {
            "slot_id": "ROW2_COL6",
            "expected_sku": "13021288",
            "expected_depth": 4,
            "position": {"x": 0.835, "y": 0.50, "w": 0.165, "h": 0.45}
        }
    ]'),
    updated_at = CURRENT_TIMESTAMP
WHERE planogram_id = 'POG_SG001_CEREALS_V3';
