#!/bin/bash
# Test script for Metadata API
set -e

BASE_URL="http://localhost:8001"

echo "=================================================="
echo "🧪 Testing Retail Shelf Metadata API"
echo "=================================================="
echo ""

# Health check
echo "✅ Testing health endpoint..."
curl -s "$BASE_URL/health" | python3 -m json.tool
echo ""

# 1. Create shelf
echo "1️⃣  Creating shelf..."
curl -s -X POST "$BASE_URL/meta/shelves" \
  -H "Content-Type: application/json" \
  -d '{
    "shelf_id": "SHELF_SN_01",
    "category": "Snacks",
    "aisle": "A1",
    "rows": 3,
    "columns": 4,
    "width_cm": 120,
    "height_cm": 180
  }' | python3 -m json.tool
echo ""

# 2. Upload products (bulk)
echo "2️⃣  Bulk uploading products..."
curl -s -X POST "$BASE_URL/meta/products/bulk" \
  -F "file=@test_data/products.csv" | python3 -m json.tool
echo ""

# 3. Get products
echo "3️⃣  Getting products (category=Snacks)..."
curl -s "$BASE_URL/meta/products?category=Snacks" | python3 -m json.tool
echo ""

# 4. Create planogram
echo "4️⃣  Creating planogram..."
curl -s -X POST "$BASE_URL/meta/planograms" \
  -H "Content-Type: application/json" \
  -d @test_data/test_planogram.json | python3 -m json.tool
echo ""

# 5. Create store-planogram mapping
echo "5️⃣  Creating store-planogram mapping..."
curl -s -X POST "$BASE_URL/meta/store-planogram" \
  -H "Content-Type: application/json" \
  -d '{
    "store_id": "SG001",
    "category": "Snacks",
    "planogram_id": "POG_SN_SMALL"
  }' | python3 -m json.tool
echo ""

# 6. Query store planogram
echo "6️⃣  Querying store planogram (store=SG001, category=Snacks)..."
curl -s "$BASE_URL/meta/store-planogram?store_id=SG001&category=Snacks" | python3 -m json.tool
echo ""

# 7. Get planogram by ID
echo "7️⃣  Getting planogram details (planogram_id=POG_SN_SMALL)..."
curl -s "$BASE_URL/meta/planograms/POG_SN_SMALL" | python3 -m json.tool
echo ""

# 8. Create pricing
echo "8️⃣  Creating pricing..."
curl -s -X POST "$BASE_URL/meta/pricing" \
  -H "Content-Type: application/json" \
  -d '{
    "sku_id": "SKU_SN_001",
    "price": 4.50,
    "currency": "SGD"
  }' | python3 -m json.tool
echo ""

# 9. Get pricing
echo "9️⃣  Getting pricing (sku_id=SKU_SN_001)..."
curl -s "$BASE_URL/meta/pricing?sku_id=SKU_SN_001" | python3 -m json.tool
echo ""

echo "=================================================="
echo "✅ All tests completed!"
echo "=================================================="
