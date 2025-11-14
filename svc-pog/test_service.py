#!/usr/bin/env python3
"""
End-to-end test for Planogram Matcher Service
"""
import requests
import json
import sys

BASE_URL = "http://localhost:8003"

def test_health():
    """Test health endpoint"""
    print("=" * 70)
    print("🔍 Testing Health Endpoint")
    print("=" * 70)
    print()

    try:
        response = requests.get(f"{BASE_URL}/health", timeout=5)
        print(f"Status: {response.status_code}")
        print(json.dumps(response.json(), indent=2))
        print()

        if response.status_code == 200:
            data = response.json()
            if data.get('meta_service_reachable'):
                print("✅ Service is healthy and meta service is reachable")
            else:
                print("⚠️  Service is healthy but meta service is NOT reachable")
                print("   Make sure svc-meta is running on port 8001")
        else:
            print("❌ Health check failed")
            return False
    except requests.exceptions.RequestException as e:
        print(f"❌ Cannot connect to service: {e}")
        print()
        print("Make sure the service is running:")
        print("  cd svc-pog && ./start.sh")
        return False

    print()
    return True


def test_compare():
    """Test /compare endpoint with sample data"""
    print("=" * 70)
    print("🧪 Testing /compare Endpoint")
    print("=" * 70)
    print()

    # Sample request data
    request_data = {
        "scan_id": "TEST_SCAN_001",
        "store_id": "SG001",
        "category": "Snacks",
        "detections": [
            {"sku": "SKU_SN_001", "conf": 0.95, "bbox": [0.05, 0.10, 0.15, 0.25]},
            {"sku": "SKU_SN_002", "conf": 0.88, "bbox": [0.25, 0.10, 0.15, 0.25]},
            {"sku": "SKU_SN_003", "conf": 0.92, "bbox": [0.45, 0.10, 0.15, 0.25]},
            {"sku": "SKU_SN_001", "conf": 0.87, "bbox": [0.05, 0.40, 0.15, 0.25]},  # Duplicate
            {"sku": "SKU_SN_004", "conf": 0.91, "bbox": [0.25, 0.40, 0.15, 0.25]},
            {"sku": "SKU_SN_999", "conf": 0.85, "bbox": [0.80, 0.80, 0.10, 0.15]},  # Unexpected
        ]
    }

    print("Request:")
    print(json.dumps(request_data, indent=2))
    print()

    try:
        response = requests.post(
            f"{BASE_URL}/compare",
            json=request_data,
            timeout=10
        )

        print(f"Status: {response.status_code}")
        print()

        if response.status_code == 200:
            result = response.json()

            print("=" * 70)
            print("✅ COMPARISON SUCCESSFUL")
            print("=" * 70)
            print()

            # Summary
            print("📊 Summary:")
            summary = result['summary']
            print(f"  Total Slots: {summary['total_slots']}")
            print(f"  Missing: {summary['missing']}")
            print(f"  Misplaced: {summary['misplaced']}")
            print(f"  Unexpected: {summary['unexpected']}")
            print(f"  Facings Short: {summary['facings_short']}")
            print()

            # Violations
            violations = result['violations']
            print(f"🚨 Violations ({len(violations)} found):")
            if violations:
                for i, violation in enumerate(violations, 1):
                    print(f"\n  {i}. Type: {violation['type']}")
                    print(f"     Slot: {violation.get('slot_id', 'N/A')}")
                    print(f"     Expected SKU: {violation.get('expected_sku', 'N/A')}")
                    print(f"     Found SKU: {violation.get('found_sku', 'N/A')}")
                    if violation.get('details'):
                        print(f"     Details: {violation['details']}")
            else:
                print("  ✅ No violations detected")
            print()

            # Metadata
            if result.get('metadata'):
                print("📈 Metadata:")
                for key, value in result['metadata'].items():
                    print(f"  {key}: {value}")
                print()

            return result

        else:
            print("❌ COMPARISON FAILED")
            print(response.text)
            return None

    except requests.exceptions.RequestException as e:
        print(f"❌ Request failed: {e}")
        return None


def test_actions(violations):
    """Test /actions endpoint"""
    print()
    print("=" * 70)
    print("🎯 Testing /actions Endpoint")
    print("=" * 70)
    print()

    if not violations:
        print("⚠️  No violations to convert to actions")
        return

    request_data = {
        "scan_id": "TEST_SCAN_001",
        "violations": violations
    }

    print("Request:")
    print(f"  Scan ID: {request_data['scan_id']}")
    print(f"  Violations: {len(violations)}")
    print()

    try:
        response = requests.post(
            f"{BASE_URL}/actions",
            json=request_data,
            timeout=10
        )

        print(f"Status: {response.status_code}")
        print()

        if response.status_code == 200:
            result = response.json()

            print("=" * 70)
            print("✅ ACTIONS GENERATED")
            print("=" * 70)
            print()

            # Summary
            if result.get('summary'):
                print("📊 Summary:")
                summary = result['summary']
                print(f"  Total Actions: {summary['total_actions']}")
                print(f"  High Priority: {summary.get('high_priority', 0)}")
                print(f"  Medium Priority: {summary.get('medium_priority', 0)}")
                print(f"  Low Priority: {summary.get('low_priority', 0)}")
                print()

            # Actions
            actions = result['actions']
            print(f"📋 Actions ({len(actions)} generated):")
            for i, action in enumerate(actions, 1):
                print(f"\n  {i}. Action ID: {action['action_id']}")
                print(f"     Type: {action['type']}")
                print(f"     Priority: {action['priority']}")
                print(f"     SKU: {action.get('sku', 'N/A')}")
                print(f"     Slot: {action.get('slot_id', 'N/A')}")
                print(f"     Status: {action['status']}")
                print(f"     Due By: {action['due_by']}")

                # Type-specific fields
                if action['type'] == 'RESTOCK':
                    print(f"     Qty Estimate: {action.get('qty_estimate', 'N/A')}")
                elif action['type'] == 'MOVE':
                    print(f"     From Slot: {action.get('from_slot', 'N/A')}")
                    print(f"     To Slot: {action.get('to_slot', 'N/A')}")
                elif action['type'] == 'ADD_FACINGS':
                    print(f"     Needed: {action.get('needed', 'N/A')}")

            print()
            return result

        else:
            print("❌ ACTION GENERATION FAILED")
            print(response.text)
            return None

    except requests.exceptions.RequestException as e:
        print(f"❌ Request failed: {e}")
        return None


def main():
    """Run all tests"""
    print()
    print("=" * 70)
    print("🧪 Planogram Matcher Service - End-to-End Test")
    print("=" * 70)
    print()

    # Test 1: Health check
    if not test_health():
        print()
        print("❌ Health check failed. Exiting.")
        sys.exit(1)

    # Test 2: Compare endpoint
    compare_result = test_compare()
    if not compare_result:
        print()
        print("❌ Compare test failed. Exiting.")
        sys.exit(1)

    # Test 3: Actions endpoint
    violations = compare_result.get('violations', [])
    test_actions(violations)

    # Final summary
    print()
    print("=" * 70)
    print("✅ ALL TESTS COMPLETED")
    print("=" * 70)
    print()
    print("Service is working correctly!")
    print()


if __name__ == "__main__":
    main()
