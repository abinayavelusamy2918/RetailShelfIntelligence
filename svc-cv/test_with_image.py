#!/usr/bin/env python3
"""
Test CV service with a real or simulated shelf image
"""
import requests
import sys
import json
from pathlib import Path

BASE_URL = "http://localhost:8002"

def test_health():
    """Test health endpoint"""
    print("🔍 Testing health endpoint...")
    response = requests.get(f"{BASE_URL}/health")
    print(f"Status: {response.status_code}")
    print(json.dumps(response.json(), indent=2))
    print()

def test_predict(image_path):
    """Test prediction endpoint"""
    print(f"📸 Testing prediction with image: {image_path}")
    print()
    
    # Prepare request
    payload = {
        "scan_id": "TEST_SCAN_001",
        "store_id": "SG001",
        "category": "Snacks",
        "image_url": image_path
    }
    
    print("Request:")
    print(json.dumps(payload, indent=2))
    print()
    
    # Make request
    response = requests.post(
        f"{BASE_URL}/predict",
        json=payload,
        timeout=30
    )
    
    print(f"Status: {response.status_code}")
    print()
    
    if response.status_code == 200:
        result = response.json()
        
        # Print summary
        print("=" * 60)
        print("✅ PREDICTION SUCCESSFUL")
        print("=" * 60)
        print()
        
        # Quality
        print("📊 Quality Check:")
        quality = result['quality']
        print(f"  Status: {'✅ PASS' if quality['ok'] else '❌ FAIL'}")
        if quality['issues']:
            print(f"  Issues: {', '.join(quality['issues'])}")
        print(f"  Metrics:")
        for key, val in quality['metrics'].items():
            print(f"    - {key}: {val:.3f}")
        print()
        
        # SKU Counts Summary
        if result.get('sku_counts'):
            print(f"📦 SKU Counts ({len(result['sku_counts'])} unique products):")
            for sku, count in sorted(result['sku_counts'].items(), key=lambda x: x[1], reverse=True):
                print(f"  - {sku}: {count} unit{'s' if count > 1 else ''}")
            print()

        # Detections
        print(f"🎯 Detections ({len(result['detections'])} found):")
        for i, det in enumerate(result['detections'][:10], 1):  # Show first 10
            print(f"  {i}. SKU: {det['sku']}")
            print(f"     Confidence: {det['conf']:.2%}")
            print(f"     BBox: [{det['bbox'][0]:.3f}, {det['bbox'][1]:.3f}, {det['bbox'][2]:.3f}, {det['bbox'][3]:.3f}]")
            print(f"     Class: {det.get('class_name', 'unknown')} (ID: {det.get('class_id', -1)})")
            print()

        if len(result['detections']) > 10:
            print(f"  ... and {len(result['detections']) - 10} more")
            print()
        
        # Price tags
        if result.get('price_tags'):
            print(f"💰 Price Tags ({len(result['price_tags'])} found):")
            for tag in result['price_tags']:
                print(f"  - Price: {tag['price_detected']}")
                if tag.get('sku_hint'):
                    print(f"    Associated SKU: {tag['sku_hint']}")
                print()
        
        # Performance
        print("⚡ Performance:")
        print(f"  Total Latency: {result['latency_ms']:.1f}ms")
        print()
        
        # Metrics
        print("📈 Metrics:")
        metrics = result.get('metrics', {})
        print(f"  Detections: {metrics.get('num_detections', 0)}")
        print(f"  Avg Confidence: {metrics.get('confidence_avg', 0):.2%}")
        print(f"  Min Confidence: {metrics.get('confidence_min', 0):.2%}")
        print(f"  Max Confidence: {metrics.get('confidence_max', 0):.2%}")
        print()
        
        print("=" * 60)
        
    else:
        print("❌ PREDICTION FAILED")
        print(response.text)

def main():
    """Main test function"""
    print("=" * 60)
    print("🧪 CV Service Test Suite")
    print("=" * 60)
    print()
    
    # Check if server is running
    try:
        response = requests.get(f"{BASE_URL}/health", timeout=5)
        if response.status_code != 200:
            print("❌ Server is not healthy!")
            sys.exit(1)
    except requests.exceptions.RequestException as e:
        print(f"❌ Cannot connect to server at {BASE_URL}")
        print("Please start the server first:")
        print("  cd svc-cv && ./start.sh")
        sys.exit(1)
    
    # Test health
    test_health()
    
    # Get image path
    if len(sys.argv) > 1:
        image_path = sys.argv[1]
    else:
        # Try to find test image
        possible_paths = [
            "../test-shelf.jpg",
            "test-shelf.jpg",
            "../data/test-shelf.jpg",
        ]
        
        image_path = None
        for path in possible_paths:
            if Path(path).exists():
                image_path = path
                break
        
        if not image_path:
            print("⚠️  No test image provided and no default found.")
            print()
            print("Usage:")
            print("  python3 test_with_image.py <path-to-image>")
            print()
            print("Or download a test image:")
            print("  curl -o test-shelf.jpg https://via.placeholder.com/640x480")
            print()
            sys.exit(1)
    
    # Test prediction
    test_predict(image_path)

if __name__ == "__main__":
    main()
