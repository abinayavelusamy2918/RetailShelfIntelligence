#!/usr/bin/env python3
"""
Interactive CV Service Tester
Usage: python3 test_interactive.py [image_path]
"""
import sys
import requests
import json
from pathlib import Path

BASE_URL = "http://localhost:8002"

def test_cv_service(image_path):
    """Test CV service with a local image"""

    # Check if image exists
    if not Path(image_path).exists():
        print(f"❌ Error: Image not found at {image_path}")
        return

    print(f"📸 Testing CV service with: {image_path}")
    print("=" * 60)

    # Test health first
    print("\n1️⃣  Checking service health...")
    try:
        health_response = requests.get(f"{BASE_URL}/health")
        if health_response.status_code == 200:
            print("✅ Service is healthy")
            print(json.dumps(health_response.json(), indent=2))
        else:
            print(f"❌ Health check failed: {health_response.status_code}")
            return
    except Exception as e:
        print(f"❌ Cannot connect to CV service: {e}")
        print("\nMake sure the service is running:")
        print("  cd svc-cv && source venv/bin/activate && python3 main.py")
        return

    # Run prediction
    print("\n2️⃣  Running prediction...")
    payload = {
        "scan_id": "TEST_MANUAL_001",
        "store_id": "SG001",
        "category": "Snacks",
        "image_url": str(Path(image_path).absolute())
    }

    print(f"\nRequest payload:")
    print(json.dumps(payload, indent=2))

    try:
        response = requests.post(
            f"{BASE_URL}/predict",
            json=payload,
            timeout=30
        )

        print(f"\n✅ Response Status: {response.status_code}")

        if response.status_code == 200:
            result = response.json()

            print("\n" + "=" * 60)
            print("📊 PREDICTION RESULTS")
            print("=" * 60)

            # Quality
            quality = result.get('quality', {})
            print(f"\n🔍 Quality: {'✅ PASS' if quality.get('ok') else '❌ FAIL'}")
            if quality.get('issues'):
                print(f"   Issues: {', '.join(quality.get('issues'))}")
            if quality.get('metrics'):
                print(f"   Metrics:")
                for key, value in quality['metrics'].items():
                    print(f"     - {key}: {value:.2f}")

            # Detections
            detections = result.get('detections', [])
            print(f"\n🎯 Detections: {len(detections)} found")
            for i, det in enumerate(detections, 1):
                print(f"\n   {i}. SKU: {det.get('sku')}")
                print(f"      Confidence: {det.get('conf', 0) * 100:.1f}%")
                print(f"      BBox: {det.get('bbox')}")
                if det.get('class_name'):
                    print(f"      Class: {det.get('class_name')} (ID: {det.get('class_id')})")

            # Performance
            latency = result.get('latency_ms', 0)
            print(f"\n⚡ Latency: {latency:.1f}ms")

            # Metrics
            if result.get('metrics'):
                metrics = result['metrics']
                print(f"\n📈 Metrics:")
                print(f"   - Detection count: {metrics.get('detection_count', 0)}")
                if metrics.get('confidence_histogram'):
                    print(f"   - Avg confidence: {metrics['confidence_histogram'].get('mean', 0) * 100:.1f}%")

            print("\n" + "=" * 60)

            # Full JSON response
            print("\n📄 Full JSON Response:")
            print(json.dumps(result, indent=2))

        else:
            print(f"\n❌ Error: {response.status_code}")
            print(response.text)

    except requests.exceptions.Timeout:
        print("\n❌ Request timed out (>30 seconds)")
    except Exception as e:
        print(f"\n❌ Error: {e}")

def main():
    if len(sys.argv) < 2:
        print("Usage: python3 test_interactive.py <image_path>")
        print("\nAvailable test images:")
        test_dir = Path(__file__).parent
        for img in test_dir.glob("*.jpg"):
            print(f"  - {img.name}")
        print("\nExample:")
        print("  python3 test_interactive.py test-shelf-real.jpg")
        sys.exit(1)

    image_path = sys.argv[1]
    test_cv_service(image_path)

if __name__ == "__main__":
    main()
