#!/usr/bin/env python3
"""
Test physical gap detection in shelf images
"""
import sys
sys.path.insert(0, '/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/svc-cv')

from gap_detector import GapDetector

def test_physical_gap_detection():
    """Test detecting physical gaps between products"""
    print("\n" + "="*70)
    print("TESTING PHYSICAL GAP DETECTION")
    print("="*70 + "\n")

    # Create gap detector
    gap_detector = GapDetector({
        'min_gap_width': 0.05,  # 5% minimum gap
        'row_height_threshold': 0.15
    })

    # Simulate detections with a GAP at ROW2_COL3
    # Row 1: 5 products evenly spaced (no gaps)
    # Row 2: Products at col 1, 2, then GAP, then product at col 4
    detections = [
        # Row 1 - No gaps
        {'sku': '13220512', 'bbox': [0.00, 0.00, 0.18, 0.45], 'conf': 0.95},
        {'sku': '13220513', 'bbox': [0.20, 0.00, 0.18, 0.45], 'conf': 0.95},
        {'sku': '13220514', 'bbox': [0.40, 0.00, 0.18, 0.45], 'conf': 0.95},
        {'sku': '12620717', 'bbox': [0.60, 0.00, 0.18, 0.45], 'conf': 0.95},
        {'sku': '12620098', 'bbox': [0.80, 0.00, 0.18, 0.45], 'conf': 0.95},

        # Row 2 - WITH GAP at position where ROW2_COL3 should be
        {'sku': '13018680', 'bbox': [0.00, 0.52, 0.18, 0.45], 'conf': 0.95},  # COL1
        {'sku': '13020957', 'bbox': [0.20, 0.52, 0.18, 0.45], 'conf': 0.95},  # COL2
        # MISSING PRODUCT HERE (COL3) - creates a gap from 0.38 to 0.60
        {'sku': '13021288', 'bbox': [0.60, 0.52, 0.18, 0.45], 'conf': 0.95},  # COL4
    ]

    print(f"📦 Simulated {len(detections)} product detections")
    print(f"   Row 1: 5 products (no gaps)")
    print(f"   Row 2: 3 products with GAP between COL2 and COL4")
    print()

    # Detect gaps
    gaps = gap_detector.detect_gaps(detections)

    print(f"🔍 GAP DETECTION RESULTS:")
    print("="*70)

    if gaps:
        print(f"\n✅ Found {len(gaps)} physical gap(s):\n")
        for i, gap in enumerate(gaps, 1):
            print(f"Gap #{i}:")
            print(f"  Location: Row {gap['row']}, Column {gap['column']}")
            print(f"  Gap Width: {gap['gap_width']:.1%} of shelf width")
            print(f"  Between Products: {gap['between_skus']['left']} → {gap['between_skus']['right']}")
            print(f"  Severity: {gap['severity']}")
            print(f"  Center Position: ({gap['position']['center_x']:.3f}, {gap['position']['center_y']:.3f})")
            print()
    else:
        print("❌ No gaps detected!")
        return False

    # Generate recommendations
    recommendations = gap_detector.generate_gap_recommendations(gaps)

    print(f"💡 RECOMMENDATIONS ({len(recommendations)}):")
    print("="*70)
    for rec in recommendations:
        print(f"  📌 {rec['action']}")
        print(f"     Priority: {rec['priority']}")
        print(f"     Estimated missing products: {rec['details']['estimated_missing_products']}")
        print()

    print("="*70)
    print("✅ PHYSICAL GAP DETECTION TEST PASSED!")
    print("="*70)

    return len(gaps) > 0

if __name__ == '__main__':
    try:
        success = test_physical_gap_detection()
        sys.exit(0 if success else 1)
    except Exception as e:
        print(f"\n❌ ERROR: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
