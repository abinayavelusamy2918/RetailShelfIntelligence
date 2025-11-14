#!/bin/bash

# Create a test image
echo "Creating test image..."
curl -s "https://via.placeholder.com/400x300.jpg" -o test-shelf.jpg 2>/dev/null || convert -size 400x300 xc:blue test-shelf.jpg 2>/dev/null || echo "test" > test-shelf.jpg

# Test upload
echo "Testing upload to API..."
curl -v -X POST "http://192.168.18.85:8000/api/v1/images/upload" \
  -F "file=@test-shelf.jpg" \
  -F "store_id=SG001" \
  -F "aisle=A1" \
  -F "timestamp=$(date -u +%Y-%m-%dT%H:%M:%SZ)"

echo ""
echo "Done!"
