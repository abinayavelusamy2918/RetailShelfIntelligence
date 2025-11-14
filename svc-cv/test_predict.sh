#!/bin/bash
# Test CV inference service

BASE_URL="http://localhost:8002"

echo "=================================================="
echo "🧪 Testing CV Inference Service"
echo "=================================================="
echo ""

# Health check
echo "✅ Testing health endpoint..."
curl -s "$BASE_URL/health" | python3 -m json.tool
echo ""

# Prepare test image
TEST_IMAGE="../test-shelf.jpg"

if [ ! -f "$TEST_IMAGE" ]; then
    echo "⚠️  Test image not found at $TEST_IMAGE"
    echo "Using placeholder URL for test"
    TEST_IMAGE="https://via.placeholder.com/640x480"
fi

echo "1️⃣  Testing /predict with test image..."
curl -s -X POST "$BASE_URL/predict" \
  -H "Content-Type: application/json" \
  -d "{
    \"scan_id\": \"TEST_SCAN_001\",
    \"store_id\": \"SG001\",
    \"category\": \"Snacks\",
    \"image_url\": \"$TEST_IMAGE\"
  }" | python3 -m json.tool

echo ""
echo "=================================================="
echo "✅ Test completed!"
echo "=================================================="
