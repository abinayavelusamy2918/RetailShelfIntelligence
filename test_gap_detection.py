#!/usr/bin/env python3
"""
Test script to verify gap detection for ROW2_COL3
"""
import sys
import json
import logging

# Setup logging
logging.basicConfig(level=logging.DEBUG, format='%(levelname)s: %(message)s')

# Add svc-cv to path
sys.path.insert(0, '/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/svc-cv')

from planogram_checker import PlanogramChecker

def test_gap_detection():
    """Test that ROW2_COL3 gap is properly detected"""
    print("\n" + "="*60)
    print("TESTING GAP DETECTION FOR ROW2_COL3")
    print("="*60 + "\n")

    # Load POG data
    pog_path = '/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/svc-meta/seed_data/POG_SG001_CEREAL_001.json'
    with open(pog_path, 'r') as f:
        pog_data = json.load(f)

    print(f"📋 Loaded planogram: {pog_data['planogram_id']}")
    print(f"   Rows: {pog_data['rows']}, Columns: {pog_data['columns']}")
    print(f"   Total slots: {len(pog_data['slots'])}")
    print()

    # Show ROW2_COL3 details
    row2_col3 = None
    for slot in pog_data['slots']:
        if slot['slot_id'] == 'ROW2_COL3':
            row2_col3 = slot
            break

    print(f"🎯 ROW2_COL3 Details:")
    print(f"   Expected SKU: {row2_col3['expected_sku']}")
    print(f"   Position: {row2_col3['position']}")
    print()

    # Create mock product catalog
    product_catalog = [
        {'sku_id': '13224255', 'name': 'Test Product ROW2_COL3', 'brand': 'Test Brand', 'price': 5.99}
    ]

    # Initialize checker
    checker = PlanogramChecker(product_catalog)

    # Convert POG slots to expected_products format
    expected_products = []
    for slot in pog_data['slots']:
        expected_sku = slot.get('expected_sku')
        if expected_sku and expected_sku != 'null' and expected_sku is not None:
            slot_id = slot['slot_id']
            parts = slot_id.split('_')
            if len(parts) >= 2:
                try:
                    row_num = int(parts[0].replace('ROW', ''))
                    col_num = int(parts[1].replace('COL', ''))
                    expected_products.append({
                        'sku_id': str(expected_sku),
                        'position': {
                            'row_num': row_num,
                            'column_num': col_num,
                            'bbox': slot['position']
                        }
                    })
                except (ValueError, AttributeError):
                    pass

    planogram_data = {'expected_products': expected_products}

    print(f"📦 Expected products: {len(expected_products)}")
    for ep in expected_products:
        print(f"   - SKU {ep['sku_id']} at row {ep['position']['row_num']}, col {ep['position']['column_num']}")
    print()

    # Simulate detections WITHOUT ROW2_COL3 product (to simulate the gap)
    # Detect all other products EXCEPT SKU 13224255 at ROW2_COL3
    detections = []
    for ep in expected_products:
        if ep['sku_id'] == '13224255':
            print(f"❌ SIMULATING GAP: Not detecting SKU {ep['sku_id']} at row {ep['position']['row_num']}, col {ep['position']['column_num']}")
            continue  # Skip this one to simulate gap

        # Simulate detection at the expected position
        bbox = ep['position']['bbox']
        detections.append({
            'sku': ep['sku_id'],
            'bbox': [bbox['x'], bbox['y'], bbox['w'], bbox['h']],
            'conf': 0.95
        })

    print(f"\n🔍 Simulated detections: {len(detections)} products")
    print()

    # Run compliance check
    print("🔧 Running compliance check...")
    print("-" * 60)

    report = checker.check_compliance(
        detections=detections,
        store_id='SG001',
        aisle='A1',
        planogram_data=planogram_data
    )

    print("-" * 60)
    print()

    # Display results
    print("📊 COMPLIANCE REPORT")
    print("="*60)
    print(f"Compliance Score: {report['compliance_score']}%")
    print(f"Total Detections: {report['total_detections']}")
    print(f"Total Expected: {report['total_expected']}")
    print(f"Total Violations: {report['total_violations']}")
    print()
    print(f"Summary:")
    print(f"  - Missing Products: {report['summary']['missing_products']}")
    print(f"  - Wrong Positions: {report['summary']['wrong_positions']}")
    print(f"  - Price Mismatches: {report['summary']['price_mismatches']}")
    print()

    # Check if ROW2_COL3 gap was detected
    print("🔍 CHECKING FOR ROW2_COL3 GAP...")
    print("-" * 60)

    row2_col3_detected = False
    for violation in report['violations']:
        if violation['type'] == 'missing_product' and violation['sku_id'] == '13224255':
            row2_col3_detected = True
            print("✅ SUCCESS! ROW2_COL3 gap was DETECTED!")
            print(f"   Violation: {violation['message']}")
            print(f"   Expected Position: {violation['expected_position']}")
            print(f"   Severity: {violation['severity']}")
            break

    if not row2_col3_detected:
        print("❌ FAILURE! ROW2_COL3 gap was NOT detected!")
        print("\nAll violations found:")
        for v in report['violations']:
            print(f"  - {v['type']}: {v.get('message', v)}")

    print("-" * 60)
    print()

    # Display recommendations
    if report['recommendations']:
        print("💡 RECOMMENDATIONS:")
        for rec in report['recommendations']:
            if rec.get('sku_id') == '13224255':
                print(f"  ✨ {rec['action']} (Priority: {rec['priority']})")

    print()
    print("="*60)
    print("TEST COMPLETE")
    print("="*60)

    return row2_col3_detected

if __name__ == '__main__':
    try:
        success = test_gap_detection()
        sys.exit(0 if success else 1)
    except Exception as e:
        print(f"\n❌ ERROR: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
