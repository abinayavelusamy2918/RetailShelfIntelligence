"""
Seed script to add detections and recommendations for existing scans
"""
import sqlite3
import json
import random
from datetime import datetime

# Connect to database
conn = sqlite3.connect('metadata.db')
cursor = conn.cursor()

# Product catalog for realistic data
PRODUCTS = {
    'Cereal': [
        {'sku': 'SKU_CE_001', 'label': 'Cheerios Original', 'brand': 'General Mills'},
        {'sku': 'SKU_CE_002', 'label': 'Frosted Flakes', 'brand': 'Kelloggs'},
        {'sku': 'SKU_CE_003', 'label': 'Lucky Charms', 'brand': 'General Mills'},
        {'sku': 'SKU_CE_004', 'label': 'Corn Flakes', 'brand': 'Kelloggs'},
        {'sku': 'SKU_CE_005', 'label': 'Raisin Bran', 'brand': 'Kelloggs'},
    ],
    'Snacks': [
        {'sku': 'SKU_SN_001', 'label': 'Lays Classic Chips', 'brand': 'Lays'},
        {'sku': 'SKU_SN_002', 'label': 'Doritos Nacho', 'brand': 'Doritos'},
        {'sku': 'SKU_SN_003', 'label': 'Pringles Original', 'brand': 'Pringles'},
        {'sku': 'SKU_SN_004', 'label': 'Ruffles Sour Cream', 'brand': 'Ruffles'},
        {'sku': 'SKU_SN_005', 'label': 'Cheetos Crunchy', 'brand': 'Cheetos'},
    ],
    'Beverages': [
        {'sku': 'SKU_BV_001', 'label': 'Coca-Cola 1.5L', 'brand': 'Coca-Cola'},
        {'sku': 'SKU_BV_002', 'label': 'Pepsi 1.5L', 'brand': 'Pepsi'},
        {'sku': 'SKU_BV_003', 'label': 'Sprite 1.5L', 'brand': 'Sprite'},
        {'sku': 'SKU_BV_004', 'label': 'Fanta Orange', 'brand': 'Fanta'},
        {'sku': 'SKU_BV_005', 'label': 'Mountain Dew', 'brand': 'Mountain Dew'},
    ],
    'Dairy': [
        {'sku': 'SKU_DA_001', 'label': 'Milk Full Cream 2L', 'brand': 'Farmhouse'},
        {'sku': 'SKU_DA_002', 'label': 'Yogurt Strawberry', 'brand': 'Yoplait'},
        {'sku': 'SKU_DA_003', 'label': 'Cheese Cheddar', 'brand': 'Kraft'},
        {'sku': 'SKU_DA_004', 'label': 'Butter Salted', 'brand': 'Anchor'},
        {'sku': 'SKU_DA_005', 'label': 'Cream Cheese', 'brand': 'Philadelphia'},
    ],
}

# Get all scans
cursor.execute("SELECT scan_id, category FROM scans")
scans = cursor.fetchall()

print(f"Found {len(scans)} scans to process")

detection_counter = 1
recommendation_counter = 1

for scan_id, category in scans:
    # Get products for this category
    products = PRODUCTS.get(category, PRODUCTS['Snacks'])

    # Generate 10-20 detections per scan
    num_detections = random.randint(10, 20)
    detections = []

    for i in range(num_detections):
        product = random.choice(products)

        # Generate normalized bbox coordinates (x1, y1, x2, y2)
        x1 = random.uniform(0.0, 0.7)
        y1 = random.uniform(0.0, 0.7)
        x2 = x1 + random.uniform(0.1, 0.3)
        y2 = y1 + random.uniform(0.1, 0.3)

        # Generate confidence score
        confidence = random.uniform(0.75, 0.99)

        # Generate slot ID
        slot_id = f"row{random.randint(1, 4)}-col{random.randint(1, 8)}"

        detection_id = f"DET{detection_counter:08d}"
        detection_counter += 1

        cursor.execute("""
            INSERT INTO detections (
                detection_id, scan_id, sku_id, label, confidence,
                bbox_x1, bbox_y1, bbox_x2, bbox_y2, slot_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            detection_id, scan_id, product['sku'], product['label'], confidence,
            x1, y1, x2, y2, slot_id
        ))

        detections.append(detection_id)

    # Generate 2-5 recommendations per scan
    num_recommendations = random.randint(2, 5)
    recommendation_types = ['RESTOCK', 'MOVE', 'REMOVE_OR_RELOCATE', 'ADD_FACINGS', 'REPRINT_LABEL']
    priorities = ['high', 'medium', 'low']

    for i in range(num_recommendations):
        product = random.choice(products)
        rec_type = random.choice(recommendation_types)
        priority = random.choice(priorities)

        # Generate action description based on type
        actions = {
            'RESTOCK': f"Restock {random.randint(3, 10)} units of {product['label']} to fill missing slot",
            'MOVE': f"Move {product['label']} from incorrect position to proper slot",
            'REMOVE_OR_RELOCATE': f"Remove {product['label']} as it doesn't belong in this planogram",
            'ADD_FACINGS': f"Add {random.randint(2, 4)} more facings of {product['label']}",
            'REPRINT_LABEL': f"Reprint price label for {product['label']} - current label is damaged/missing"
        }

        action = actions[rec_type]

        # Additional details
        details = json.dumps({
            'estimated_time': f"{random.randint(2, 10)} minutes",
            'tools_needed': random.choice([
                ['Step ladder'],
                ['Price gun', 'Labels'],
                ['Cart for restocking'],
                []
            ]),
            'notes': f"Priority {priority} action for {category} aisle"
        })

        recommendation_id = f"REC{recommendation_counter:08d}"
        recommendation_counter += 1

        cursor.execute("""
            INSERT INTO recommendations (
                recommendation_id, scan_id, type, priority, sku_id,
                product_name, action, details
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            recommendation_id, scan_id, rec_type, priority, product['sku'],
            product['label'], action, details
        ))

conn.commit()
print(f"✅ Created {detection_counter - 1} detections")
print(f"✅ Created {recommendation_counter - 1} recommendations")
conn.close()
