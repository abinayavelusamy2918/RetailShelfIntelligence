#!/bin/bash
curl -s -X POST http://localhost:8002/predict \
  -H "Content-Type: application/json" \
  -d '{
    "scan_id": "TEST_CUSTOM_MODEL",
    "store_id": "SG001",
    "category": "Snacks",
    "image_url": "/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/svc-cv/test-shelf-products.jpg"
  }' | python3 -m json.tool
