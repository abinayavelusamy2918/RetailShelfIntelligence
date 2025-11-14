#!/bin/bash
# Diagnose the latest scan detections

echo "==================================================================="
echo "LATEST SCAN DIAGNOSIS"
echo "==================================================================="
echo ""

# Get the latest scan from database
sqlite3 /Users/abinayavelusamy/Documents/AI\ Hackathon/RetailShelf/svc-meta/meta.db "SELECT scan_id, store_id, category, timestamp, detections_count, violations_count FROM scans ORDER BY timestamp DESC LIMIT 1;" 2>/dev/null

echo ""
echo "Checking API logs for recent violations..."
echo ""

tail -300 /tmp/svc-api.log | grep -E "(Wrong position|missing|Physical gap|SKU.*detected)" | tail -30

echo ""
echo "Checking CV logs for detection details..."
echo ""

tail -200 /tmp/svc-cv-no-false-positives.log | grep -E "(detected|Row.*products|Gap detected)" | tail -20

echo ""
echo "==================================================================="
