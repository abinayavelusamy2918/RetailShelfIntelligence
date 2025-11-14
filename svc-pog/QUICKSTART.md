# Planogram Matcher Service - Quick Start

## ✅ Installation Complete!

The service has been fully implemented and is ready to use.

---

## 🚀 Quick Start (3 steps)

### 1. Start the Service

```bash
cd svc-pog
source venv/bin/activate
python3 main.py
```

The service will start on **http://localhost:8003**

### 2. Check Health

```bash
curl http://localhost:8003/health
```

Expected response:
```json
{
  "status": "healthy",
  "service": "svc-pog",
  "meta_service_reachable": true
}
```

> **Note**: Make sure [svc-meta](../svc-meta) is running on port 8001 first!

### 3. Test Compare Endpoint

```bash
curl -X POST http://localhost:8003/compare \
  -H "Content-Type: application/json" \
  -d '{
    "scan_id": "TEST001",
    "store_id": "SG001",
    "category": "Snacks",
    "detections": [
      {"sku": "SKU_SN_001", "conf": 0.95, "bbox": [0.05, 0.10, 0.15, 0.25]},
      {"sku": "SKU_SN_002", "conf": 0.88, "bbox": [0.25, 0.10, 0.15, 0.25]}
    ]
  }'
```

---

## 📚 API Endpoints

### GET /health
Health check with meta service connectivity

### POST /compare
- **Input**: Scan data with detections
- **Output**: Violations (missing, misplaced, unexpected, facings_short)
- **Integration**: Fetches planogram from svc-meta

### POST /actions
- **Input**: Violations list
- **Output**: Prioritized staff actions
- **Actions**: RESTOCK, MOVE, REMOVE_OR_RELOCATE, ADD_FACINGS, REPRINT_LABEL

---

## 🧪 Run Full Test Suite

```bash
# Make sure svc-meta is running first
python3 test_service.py
```

This will test:
1. Health check
2. /compare endpoint with sample data
3. /actions endpoint with detected violations

---

## 📊 Key Features

✅ **Hungarian Algorithm**: Optimal detection-to-slot matching
✅ **Deterministic**: Consistent results with configurable thresholds
✅ **Violation Types**: missing, misplaced, unexpected, facings_short, price_mismatch
✅ **Smart Prioritization**: High priority for top SKUs
✅ **Action Generation**: Converts violations to actionable tasks

---

## ⚙️ Configuration

Edit [config.yml](config.yml):

```yaml
matcher:
  conf_min: 0.70          # Detection confidence threshold
  iou_slot_min: 0.40      # Minimum IoU for matching
  min_slot_coverage: 0.35 # Minimum slot coverage

rules:
  high_priority_for_top_sku: true
  default_due_hours: 24
```

---

## 📖 Documentation

- [README.md](README.md) - Full documentation
- [SUMMARY.md](SUMMARY.md) - Implementation details
- [config.yml](config.yml) - Configuration options

---

## 🔗 Integration

This service integrates with:
- **svc-meta** (port 8001): Fetches planograms and top SKUs
- **svc-cv** (port 8002): Receives detections
- **svc-api** (port 8000): Provides comparison results

---

## 💡 Next Steps

1. **Start all services**:
   ```bash
   # Terminal 1: svc-meta
   cd ../svc-meta && ./start.sh

   # Terminal 2: svc-cv
   cd ../svc-cv && ./start.sh

   # Terminal 3: svc-pog
   cd ../svc-pog && python3 main.py
   ```

2. **Test end-to-end**: Run a full scan through svc-api

3. **Monitor violations**: Check logs for matching quality

4. **Tune thresholds**: Adjust config.yml based on results

---

## 🎯 Example Workflow

```
1. CV Service detects products in shelf image
2. svc-pog /compare: Matches detections to planogram
3. svc-pog /actions: Generates staff tasks
4. Staff app displays prioritized actions
5. Staff completes actions (RESTOCK, MOVE, etc.)
```

---

## ✅ You're Ready!

The Planogram Matcher Service is fully functional and ready for integration.

Start the service and begin testing with your CV detections!
