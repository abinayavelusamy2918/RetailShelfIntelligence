#!/usr/bin/env python3
"""
Test IoU-based position mapping with actual scan data
"""
import sys
import json
import requests

def test_iou_mapping():
    """Test the IoU-based mapping with a real scan"""
    print("\n" + "="*80)
    print("TESTING IoU-BASED POSITION MAPPING")
    print("="*80 + "\n")

    # Get the latest scan image path
    # For testing, we'll use a known test image
    test_image = "/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/test_images/shelf_with_gap.jpg"

    print(f"📸 Scanning image: {test_image}")

    # Prepare request
    url = "http://localhost:8002/cv/analyze"

    with open(test_image, 'rb') as f:
        files = {'image': f}
        data = {
            'store_id': 'SG001',
            'aisle': 'A1'
        }

        print("🔄 Sending request to CV service...")
        response = requests.post(url, files=files, data=data, timeout=60)

    if response.status_code != 200:
        print(f"❌ Error: {response.status_code}")
        print(response.text)
        return False

    result = response.json()

    print("\n📊 SCAN RESULTS")
    print("="*80)
    print(f"Detections: {result['detections_count']}")
    print(f"Compliance Score: {result.get('compliance_score', 'N/A')}%")
    print()

    # Show detections with their positions
    print("🔍 DETECTED PRODUCTS:")
    print("-"*80)
    detections = result.get('detections', [])

    # Group by row
    rows = {}
    for det in detections:
        sku = det.get('sku', 'UNKNOWN')
        bbox = det.get('bbox', [])
        if len(bbox) >= 4:
            x, y, w, h = bbox
            center_y = y + h / 2
            row = 1 if center_y < 0.5 else 2

            if row not in rows:
                rows[row] = []
            rows[row].append({
                'sku': sku,
                'bbox': bbox,
                'x': x
            })

    # Sort each row by x position
    for row in sorted(rows.keys()):
        products = sorted(rows[row], key=lambda p: p['x'])
        print(f"\nRow {row}:")
        for i, p in enumerate(products, 1):
            x, y, w, h = p['bbox']
            print(f"  Col {i}: SKU {p['sku']:12s} at x={x:.3f}, y={y:.3f}, w={w:.3f}")

    print()

    # Show violations
    violations = result.get('violations', [])
    if violations:
        print("\n⚠️  VIOLATIONS:")
        print("="*80)

        missing = [v for v in violations if v['type'] == 'missing_product']
        gaps = [v for v in violations if v['type'] == 'physical_gap']
        wrong_pos = [v for v in violations if v['type'] == 'wrong_position']

        if missing:
            print(f"\n📦 Missing Products ({len(missing)}):")
            for v in missing:
                print(f"  - SKU {v['sku_id']}: {v['product_name']} at {v['expected_position']}")

        if gaps:
            print(f"\n🔲 Physical Gaps ({len(gaps)}):")
            for v in gaps:
                pos = v.get('position', {})
                print(f"  - Row {pos.get('row_num', '?')}, Col {pos.get('column_num', '?')}: "
                     f"Expected SKU {v.get('expected_sku', 'Unknown')} "
                     f"(gap width: {v.get('gap_width', 0)*100:.1f}%)")
                between = v.get('between_skus', {})
                print(f"    Between: {between.get('left', '?')} → {between.get('right', '?')}")

        if wrong_pos:
            print(f"\n📍 Wrong Positions ({len(wrong_pos)}):")
            for v in wrong_pos:
                print(f"  - SKU {v['sku_id']}: {v['product_name']}")
                print(f"    Expected: {v['expected_position']}")
                print(f"    Actual: {v['actual_position']}")
    else:
        print("\n✅ No violations detected!")

    print("\n" + "="*80)

    # Check for the specific issues the user mentioned
    issues_found = []

    # Check for row 2 col 2 and col 3 gaps
    for gap in [v for v in violations if v['type'] == 'physical_gap']:
        pos = gap.get('position', {})
        row = pos.get('row_num')
        col = pos.get('column_num')
        if row == 2 and col in [2, 3]:
            issues_found.append(f"✅ Gap detected at row {row}, col {col}")

    # Check for false positive on SKU 13021288
    wrong_pos_13021288 = False
    for v in [v for v in violations if v['type'] == 'wrong_position']:
        if v['sku_id'] == '13021288':
            wrong_pos_13021288 = True
            issues_found.append(f"⚠️  False positive: SKU 13021288 flagged as wrong position")

    if not wrong_pos_13021288:
        issues_found.append("✅ No false positive for SKU 13021288")

    print("\n📋 ISSUE TRACKING:")
    print("-"*80)
    for issue in issues_found:
        print(f"  {issue}")

    return True

if __name__ == '__main__':
    try:
        success = test_iou_mapping()
        sys.exit(0 if success else 1)
    except Exception as e:
        print(f"\n❌ ERROR: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
