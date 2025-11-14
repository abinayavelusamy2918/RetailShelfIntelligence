#!/bin/bash
# Load seed data into metadata service
set -e

BASE_URL="http://localhost:8001"
SEED_DIR="seed_data"

echo "=================================================="
echo "🌱 Loading Seed Data into Metadata Service"
echo "=================================================="
echo ""

# Check if server is running
if ! curl -s "$BASE_URL/health" > /dev/null 2>&1; then
    echo "❌ Server is not running on $BASE_URL"
    echo "Please start the server first:"
    echo "  cd svc-meta && source venv/bin/activate && python3 main_sqlite.py"
    exit 1
fi

echo "✅ Server is running"
echo ""

# 1. Load shelves first (required for planograms)
echo "1️⃣  Loading shelves..."
cat $SEED_DIR/shelves.json | jq -c '.[]' | while read shelf; do
    curl -s -X POST "$BASE_URL/meta/shelves" \
        -H "Content-Type: application/json" \
        -d "$shelf" > /dev/null && echo "  ✅ Loaded shelf: $(echo $shelf | jq -r '.shelf_id')"
done
echo ""

# 2. Load products
echo "2️⃣  Loading products..."
cat $SEED_DIR/products.json | jq -c '.[]' | while read product; do
    curl -s -X POST "$BASE_URL/meta/products" \
        -H "Content-Type: application/json" \
        -d "$product" > /dev/null && echo "  ✅ Loaded product: $(echo $product | jq -r '.sku_id')"
done
echo ""

# 3. Load planograms
echo "3️⃣  Loading planograms..."
for pog_file in $SEED_DIR/POG_*.json; do
    POG_ID=$(jq -r '.planogram_id' "$pog_file")
    curl -s -X POST "$BASE_URL/meta/planograms" \
        -H "Content-Type: application/json" \
        -d @"$pog_file" > /dev/null && echo "  ✅ Loaded planogram: $POG_ID ($(jq '.slots | length' "$pog_file") slots)"
done
echo ""

# 4. Load store-planogram mappings
echo "4️⃣  Loading store-planogram mappings..."
cat $SEED_DIR/store_planogram_map.json | jq -c '.[]' | while read mapping; do
    STORE_ID=$(echo $mapping | jq -r '.store_id')
    CATEGORY=$(echo $mapping | jq -r '.category')
    POG_ID=$(echo $mapping | jq -r '.planogram_id')

    curl -s -X POST "$BASE_URL/meta/store-planogram" \
        -H "Content-Type: application/json" \
        -d "$mapping" > /dev/null && echo "  ✅ Loaded mapping: $STORE_ID / $CATEGORY → $POG_ID"
done
echo ""

# 5. Load pricing
echo "5️⃣  Loading pricing..."
cat $SEED_DIR/pricing.json | jq -c '.[]' | while read price; do
    SKU=$(echo $price | jq -r '.sku_id')
    AMOUNT=$(echo $price | jq -r '.price')

    curl -s -X POST "$BASE_URL/meta/pricing" \
        -H "Content-Type: application/json" \
        -d "$price" > /dev/null && echo "  ✅ Loaded pricing: $SKU → \$${AMOUNT} SGD"
done
echo ""

echo "=================================================="
echo "✅ Seed data loaded successfully!"
echo "=================================================="
echo ""

# Verify data
echo "📊 Database Summary:"
echo "-------------------"
PRODUCT_COUNT=$(curl -s "$BASE_URL/meta/products" | jq 'length')
echo "Products: $PRODUCT_COUNT"

PLANOGRAM_COUNT=$(curl -s "$BASE_URL/meta/planograms" | jq 'length')
echo "Planograms: $PLANOGRAM_COUNT"

echo ""
echo "🧪 Quick Validation:"
echo "-------------------"

# Test store lookup
echo "Query: SG001 / Snacks → Planogram?"
RESULT=$(curl -s "$BASE_URL/meta/store-planogram?store_id=SG001&category=Snacks")
POG=$(echo $RESULT | jq -r '.planogram_id')
echo "Result: $POG ✅"

echo ""
echo "Query: SG001 / Dairy → Planogram?"
RESULT=$(curl -s "$BASE_URL/meta/store-planogram?store_id=SG001&category=Dairy")
POG=$(echo $RESULT | jq -r '.planogram_id')
echo "Result: $POG ✅"

echo ""
echo "=================================================="
echo "🎉 All seed data loaded and validated!"
echo "=================================================="
echo ""
echo "Next steps:"
echo "  • View API docs: http://localhost:8001/docs"
echo "  • Query products: curl http://localhost:8001/meta/products"
echo "  • Get planogram: curl http://localhost:8001/meta/planograms/POG_SN_SMALL"
echo ""
