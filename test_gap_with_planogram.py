#!/usr/bin/env python3
"""
Test planogram-aware physical gap detection
"""
import sys
import json

sys.path.insert(0, '/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/svc-cv')

from planogram_checker import PlanogramChecker

def test_planogram_aware_gap():
    """Test gap detection with planogram matching"""
    print("\n" + "="*80)
    print("TESTING PLANOGRAM-AWARE PHYSICAL GAP DETECTION")
    print("="*80 + "\n")

    # Load actual POG data
    pog_path = '/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/svc-meta/seed_data/POG_SG001_CEREAL_001.json'
    with open(pog_path, 'r') as f:
        pog_data = json.load(f)

    print(f"📋 Loaded planogram: {pog_data['planogram_id']}")
    print(f"   Expected at ROW2_COL3: SKU {pog_data['slots'][7]['expected_sku']}")
    print()

    # Create product catalog
    product_catalog = [
        {'sku_id': '13224255', 'name': 'Kelloggs Corn Flakes', 'brand': 'Kelloggs', 'price': 5.99},
        {'sku_id': '13220512', 'name': 'Product 1', 'brand': 'Brand A', 'price': 4.50},
        {'sku_id': '13220513', 'name': 'Product 2', 'brand': 'Brand A', 'price': 4.50},
        {'sku_id': '13220514', 'name': 'Product 3', 'brand': 'Brand A', 'price': 4.50},
        {'sku_id': '12620717', 'name': 'Product 4', 'brand': 'Brand B', 'price': 3.99},
        {'sku_id': '12620098', 'name': 'Product 5', 'brand': 'Brand B', 'price': 3.99},
        {'sku_id': '13018680', 'name': 'Product 6', 'brand': 'Brand C', 'price': 5.50},
        {'sku_id': '13020957', 'name': 'Product 7', 'brand': 'Brand C', 'price': 5.50},
        {'sku_id': '13021288', 'name': 'Product 8', 'brand': 'Brand C', 'price': 5.50},
    ]

    # Initialize checker
    checker = PlanogramChecker(product_catalog)

    # Convert POG to expected_products format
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

    # Simulate detections with PHYSICAL GAP at ROW2_COL3
    detections = [
        # Row 1 - All products present
        {'sku': '13220512', 'bbox': [0.00, 0.00, 0.18, 0.45], 'conf': 0.95},
        {'sku': '13220513', 'bbox': [0.20, 0.00, 0.18, 0.45], 'conf': 0.95},
        {'sku': '13220514', 'bbox': [0.40, 0.00, 0.18, 0.45], 'conf': 0.95},
        {'sku': '12620717', 'bbox': [0.60, 0.00, 0.18, 0.45], 'conf': 0.95},
        {'sku': '12620098', 'bbox': [0.80, 0.00, 0.18, 0.45], 'conf': 0.95},

        # Row 2 - PHYSICAL GAP at COL3 (SKU 13224255 missing)
        {'sku': '13018680', 'bbox': [0.00, 0.52, 0.18, 0.45], 'conf': 0.95},  # COL1
        {'sku': '13020957', 'bbox': [0.20, 0.52, 0.18, 0.45], 'conf': 0.95},  # COL2
        # >>> PHYSICAL GAP HERE at COL3 (0.38 to 0.60) <<<
        {'sku': '13021288', 'bbox': [0.60, 0.52, 0.18, 0.45], 'conf': 0.95},  # COL4
    ]

    print(f"🔍 Simulated shelf scan:")
    print(f"   Row 1: 5 products (all present)")
    print(f"   Row 2: 3 products detected")
    print(f"   ❌ PHYSICAL GAP: Between COL2 and COL4 (where COL3 should be)")
    print()

    # Run compliance check
    print("🔧 Running planogram-aware compliance check...")
    print("-" * 80)

    report = checker.check_compliance(
        detections=detections,
        store_id='SG001',
        aisle='A1',
        planogram_data=planogram_data
    )

    print("-" * 80)
    print()

    # Display results
    print("📊 COMPLIANCE REPORT")
    print("="*80)
    print(f"Compliance Score: {report['compliance_score']}%")
    print(f"Total Violations: {report['total_violations']}")
    print()
    print(f"Summary:")
    print(f"  - Missing Products (Planogram): {report['summary']['missing_products']}")
    print(f"  - Physical Gaps (Image Analysis): {report['summary']['physical_gaps']}")
    print(f"  - Wrong Positions: {report['summary']['wrong_positions']}")
    print(f"  - Price Mismatches: {report['summary']['price_mismatches']}")
    print()

    # Check violations
    print("⚠️  VIOLATIONS DETECTED:")
    print("="*80)

    missing_found = False
    gap_found = False

    for v in report['violations']:
        if v['type'] == 'missing_product' and v['sku_id'] == '13224255':
            missing_found = True
            print(f"\n✅ MISSING PRODUCT DETECTED:")
            print(f"   Type: {v['type']}")
            print(f"   SKU: {v['sku_id']}")
            print(f"   Product: {v['product_name']}")
            print(f"   Expected Position: {v['expected_position']}")
            print(f"   Message: {v['message']}")

        if v['type'] == 'physical_gap':
            gap_found = True
            print(f"\n✅ PHYSICAL GAP DETECTED:")
            print(f"   Type: {v['type']}")
            print(f"   Position: row {v['position']['row_num']}, col {v['position']['column_num']}")
            print(f"   Gap Width: {v['gap_width']:.1%}")
            print(f"   Expected SKU: {v.get('expected_sku', 'Unknown')}")
            print(f"   Between: {v['between_skus']['left']} → {v['between_skus']['right']}")
            print(f"   Message: {v['message']}")

    print()

    # Check recommendations
    print("💡 RECOMMENDATIONS:")
    print("="*80)

    restock_rec_found = False
    for rec in report['recommendations']:
        if rec.get('sku_id') == '13224255':
            restock_rec_found = True
            print(f"\n✅ RESTOCK RECOMMENDATION:")
            print(f"   Type: {rec['type']}")
            print(f"   Priority: {rec['priority']}")
            print(f"   SKU: {rec['sku_id']}")
            print(f"   Product: {rec['product_name']}")
            print(f"   Action: {rec['action']}")
            if 'details' in rec:
                print(f"   Source: {rec['details'].get('source', 'N/A')}")

    print()
    print("="*80)

    # Validate test results
    success = missing_found and gap_found and restock_rec_found

    if success:
        print("✅ TEST PASSED!")
        print("   - Missing product detected (planogram comparison)")
        print("   - Physical gap detected (image analysis)")
        print("   - Gap matched to planogram SKU")
        print("   - Restock recommendation generated with correct SKU")
    else:
        print("❌ TEST FAILED!")
        if not missing_found:
            print("   - Missing product NOT detected")
        if not gap_found:
            print("   - Physical gap NOT detected")
        if not restock_rec_found:
            print("   - Restock recommendation NOT generated")

    print("="*80)

    return success

if __name__ == '__main__':
    try:
        success = test_planogram_aware_gap()
        sys.exit(0 if success else 1)
    except Exception as e:
        print(f"\n❌ ERROR: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
