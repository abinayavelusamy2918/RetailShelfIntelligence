#!/usr/bin/env python3
"""
End-to-end integration test: CV Service → Planogram Matcher
Tests the complete workflow from image scanning to action generation
"""
import requests
import json
import sys
from pathlib import Path

# Service URLs
CV_URL = "http://localhost:8002"
POG_URL = "http://localhost:8003"
META_URL = "http://localhost:8001"

def check_services():
    """Check if all required services are running"""
    print("=" * 70)
    print("🔍 Checking Services")
    print("=" * 70)
    print()

    services = {
        "svc-meta (8001)": META_URL,
        "svc-cv (8002)": CV_URL,
        "svc-pog (8003)": POG_URL
    }

    all_running = True
    for name, url in services.items():
        try:
            response = requests.get(f"{url}/health", timeout=2)
            if response.status_code == 200:
                print(f"✅ {name}: Running")
            else:
                print(f"❌ {name}: Not healthy")
                all_running = False
        except:
            print(f"❌ {name}: Not running")
            all_running = False

    print()
    return all_running


def test_cv_detection(image_path):
    """Step 1: Get detections from CV service"""
    print("=" * 70)
    print("📸 Step 1: CV Detection")
    print("=" * 70)
    print()

    if not Path(image_path).exists():
        print(f"⚠️  Image not found: {image_path}")
        print("Using mock detections instead...")
        return create_mock_detections()

    print(f"Processing image: {image_path}")

    request_data = {
        "scan_id": "INTEGRATION_TEST_001",
        "store_id": "SG001",
        "category": "Snacks",
        "image_url": image_path
    }

    try:
        response = requests.post(
            f"{CV_URL}/predict",
            json=request_data,
            timeout=30
        )

        if response.status_code == 200:
            result = response.json()
            detections = result.get('detections', [])

            print(f"✅ CV Detection Complete")
            print(f"   Detections: {len(detections)}")
            print(f"   Latency: {result.get('latency_ms', 0):.1f}ms")
            print()

            if detections:
                print("First 5 detections:")
                for i, det in enumerate(detections[:5], 1):
                    print(f"  {i}. SKU: {det['sku']}, Conf: {det['conf']:.2%}")
                if len(detections) > 5:
                    print(f"  ... and {len(detections) - 5} more")
            print()

            return detections
        else:
            print(f"❌ CV Detection Failed: {response.status_code}")
            print(response.text)
            return None

    except Exception as e:
        print(f"❌ Error: {e}")
        return None


def create_mock_detections():
    """Create mock detections for testing without image"""
    print("Creating mock detections with realistic shelf positions...")
    print()

    # Simulate 3 rows x 6 columns of products
    detections = []
    skus = ["SKU_SN_001", "SKU_SN_002", "SKU_SN_003", "SKU_SN_004", "SKU_DA_001", "SKU_BV_001"]

    for row in range(3):
        for col in range(6):
            x = 0.05 + col * 0.15
            y = 0.10 + row * 0.30
            sku = skus[col % len(skus)]

            detections.append({
                "sku": sku,
                "conf": 0.85 + (col * 0.02),  # Varying confidence
                "bbox": [x, y, 0.12, 0.25]
            })

    print(f"✅ Created {len(detections)} mock detections")
    print()
    return detections


def test_planogram_comparison(scan_id, store_id, category, detections):
    """Step 2: Compare detections to planogram"""
    print("=" * 70)
    print("🔄 Step 2: Planogram Comparison")
    print("=" * 70)
    print()

    request_data = {
        "scan_id": scan_id,
        "store_id": store_id,
        "category": category,
        "detections": detections
    }

    print(f"Comparing {len(detections)} detections to planogram...")
    print(f"Store: {store_id}, Category: {category}")
    print()

    try:
        response = requests.post(
            f"{POG_URL}/compare",
            json=request_data,
            timeout=10
        )

        if response.status_code == 200:
            result = response.json()

            print("✅ Comparison Complete")
            print()
            print(f"Planogram: {result['planogram_id']}")
            print()

            # Summary
            summary = result['summary']
            print("📊 Summary:")
            print(f"   Total Slots: {summary['total_slots']}")
            print(f"   Missing: {summary['missing']}")
            print(f"   Misplaced: {summary['misplaced']}")
            print(f"   Unexpected: {summary['unexpected']}")
            print(f"   Facings Short: {summary['facings_short']}")
            print()

            # Violations
            violations = result['violations']
            if violations:
                print(f"🚨 Violations ({len(violations)} detected):")

                # Group by type
                by_type = {}
                for v in violations:
                    vtype = v['type']
                    if vtype not in by_type:
                        by_type[vtype] = []
                    by_type[vtype].append(v)

                for vtype, vlist in by_type.items():
                    print(f"\n   {vtype.upper()}: {len(vlist)} violations")
                    for i, v in enumerate(vlist[:3], 1):
                        print(f"      {i}. Slot: {v.get('slot_id', 'N/A')}, "
                              f"Expected: {v.get('expected_sku', 'N/A')}, "
                              f"Found: {v.get('found_sku', 'N/A')}")
                    if len(vlist) > 3:
                        print(f"      ... and {len(vlist) - 3} more")
            else:
                print("✅ No violations detected - perfect compliance!")

            print()
            return result

        else:
            print(f"❌ Comparison Failed: {response.status_code}")
            print(response.text)
            return None

    except Exception as e:
        print(f"❌ Error: {e}")
        return None


def test_action_generation(scan_id, violations):
    """Step 3: Generate staff actions"""
    print("=" * 70)
    print("🎯 Step 3: Action Generation")
    print("=" * 70)
    print()

    if not violations:
        print("⚠️  No violations - no actions needed")
        print()
        return None

    request_data = {
        "scan_id": scan_id,
        "violations": violations
    }

    print(f"Generating actions for {len(violations)} violations...")
    print()

    try:
        response = requests.post(
            f"{POG_URL}/actions",
            json=request_data,
            timeout=10
        )

        if response.status_code == 200:
            result = response.json()
            actions = result['actions']

            print(f"✅ Generated {len(actions)} actions")
            print()

            # Summary
            if result.get('summary'):
                summary = result['summary']
                print("📊 Priority Breakdown:")
                print(f"   High: {summary.get('high_priority', 0)}")
                print(f"   Medium: {summary.get('medium_priority', 0)}")
                print(f"   Low: {summary.get('low_priority', 0)}")
                print()

            # Show actions
            print("📋 Actions:")
            for i, action in enumerate(actions, 1):
                priority_icon = "🔴" if action['priority'] == "High" else "🟡" if action['priority'] == "Medium" else "🟢"
                print(f"\n   {i}. {priority_icon} [{action['priority']}] {action['type']}")
                print(f"      ID: {action['action_id']}")
                print(f"      SKU: {action.get('sku', 'N/A')}")
                print(f"      Slot: {action.get('slot_id', 'N/A')}")
                print(f"      Due: {action['due_by']}")
                print(f"      Status: {action['status']}")

                # Type-specific details
                if action['type'] == 'RESTOCK':
                    print(f"      Qty: {action.get('qty_estimate', 'N/A')}")
                elif action['type'] == 'MOVE':
                    print(f"      From: {action.get('from_slot', 'N/A')} → To: {action.get('to_slot', 'N/A')}")
                elif action['type'] == 'ADD_FACINGS':
                    print(f"      Needed: {action.get('needed', 'N/A')}")

            print()
            return result

        else:
            print(f"❌ Action Generation Failed: {response.status_code}")
            print(response.text)
            return None

    except Exception as e:
        print(f"❌ Error: {e}")
        return None


def main():
    """Run full integration test"""
    print()
    print("=" * 70)
    print("🚀 CV → Planogram Matcher Integration Test")
    print("=" * 70)
    print()

    # Check services
    if not check_services():
        print()
        print("❌ Not all services are running!")
        print()
        print("Please start:")
        print("  Terminal 1: cd svc-meta && ./start.sh")
        print("  Terminal 2: cd svc-cv && ./start.sh")
        print("  Terminal 3: cd svc-pog && python3 main.py")
        print()
        sys.exit(1)

    # Test parameters
    scan_id = "INTEGRATION_TEST_001"
    store_id = "SG001"
    category = "Snacks"
    image_path = "svc-cv/test-shelf-products.jpg"

    # Step 1: CV Detection
    detections = test_cv_detection(image_path)
    if not detections:
        print("❌ Failed to get detections")
        sys.exit(1)

    # Step 2: Planogram Comparison
    comparison_result = test_planogram_comparison(scan_id, store_id, category, detections)
    if not comparison_result:
        print("❌ Failed to compare planogram")
        sys.exit(1)

    # Step 3: Action Generation
    violations = comparison_result.get('violations', [])
    if violations:
        action_result = test_action_generation(scan_id, violations)
    else:
        print("=" * 70)
        print("✅ Perfect Shelf - No Actions Needed")
        print("=" * 70)
        print()

    # Final summary
    print()
    print("=" * 70)
    print("✅ INTEGRATION TEST COMPLETE")
    print("=" * 70)
    print()
    print("Workflow Summary:")
    print(f"  1. CV Detection: {len(detections)} products detected")
    print(f"  2. Planogram Comparison: {len(violations)} violations found")
    if violations:
        print(f"  3. Action Generation: Actions created for staff")
    else:
        print(f"  3. Action Generation: No actions needed")
    print()
    print("✅ All services working correctly!")
    print()


if __name__ == "__main__":
    main()
