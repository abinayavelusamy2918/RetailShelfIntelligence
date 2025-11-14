# Why Violations and Recommendations Were Not Showing in Web App UI

## Problem Summary

Violations and recommendations were not appearing in the staff web app UI even though:
- ✅ The UI code correctly displays violations and recommendations ([ScanDetail.jsx:302-463](app-staff-web/src/pages/ScanDetail.jsx))
- ✅ The CV service has a working planogram compliance check endpoint (`POST /planogram/check`)
- ✅ The backend API has code to call the compliance check and extract violations/recommendations

## Root Cause

The **svc-api backend service was running an OLD version of the code** that didn't include the planogram compliance check integration.

**Evidence:**
- Existing scans in the database have `violations: []` and `recommendations: []`
- No compliance check logs in `/tmp/svc-api.log`
- The service needed to be restarted with the updated code

## Solution

**Restart svc-api** with the latest code that includes planogram compliance check:

```bash
cd svc-api
source venv/bin/activate
python3 main.py > /tmp/svc-api.log 2>&1 &
```

Now when images are uploaded:
1. CV service detects products
2. **svc-api calls compliance check:** `POST http://localhost:8002/planogram/check`
3. Violations and recommendations extracted from response
4. Stored with the scan in the database
5. Returned via `GET /api/scans/{scan_id}`
6. Displayed in the web app UI

## How It Works

### 1. Image Upload Flow

**File:** [svc-api/main.py:200-259](svc-api/main.py)

When a shelf image is uploaded via `POST /api/v1/images/upload`:

```python
# Step 1: CV service detects products
cv_response = await client.post('http://localhost:8002/predict', ...)
detections = cv_response.json()['detections']

# Step 2: Call planogram compliance check
compliance_payload = {
    "scan_id": scan_id,
    "store_id": store_id,
    "aisle": aisle,
    "detections": detections
}
compliance_response = await client.post(
    'http://localhost:8002/planogram/check',
    json=compliance_payload
)

# Step 3: Extract violations and recommendations
for viol in compliance_data.get('violations', []):
    compliance_violations.append(Violation(...))

for rec in compliance_data.get('recommendations', []):
    recommendations.append(Recommendation(...))

# Step 4: Store with scan
new_scan = Scan(
    ...
    violations=compliance_violations,
    recommendations=recommendations,
    ...
)
```

### 2. Compliance Check Endpoint

**File:** [svc-cv/main.py:251-297](svc-cv/main.py)

The CV service provides planogram compliance checking:

```python
@app.post("/planogram/check")
async def check_planogram(request: dict):
    """Check shelf compliance against planogram expectations"""
    report = planogram_checker.check_compliance(
        detections=detections,
        store_id=store_id,
        aisle=aisle
    )
    return report  # Contains violations and recommendations
```

### 3. Planogram Checker Logic

**File:** [svc-cv/planogram_checker.py](svc-cv/planogram_checker.py)

The checker analyzes detections and identifies:

**Violations:**
- **Missing products** (line 99-128): Expected in planogram but not detected
- **Wrong positions** (line 130-170): Detected at unexpected location
- **Price mismatches** (line 172-214): Price tag doesn't match catalog
- **Duplicates** (line 216-250): Same SKU detected multiple times

**Recommendations:**
- **Restock** (high priority): For missing products
- **Reposition** (medium priority): Move to correct location
- **Update price** (high priority): Fix price tag mismatch
- **Verify duplicate** (low priority): Check if variant or actual duplicate

### 4. Web App Display

**File:** [app-staff-web/src/pages/ScanDetail.jsx](app-staff-web/src/pages/ScanDetail.jsx)

The UI correctly displays violations and recommendations when present:

```jsx
{/* Violations Section (lines 302-418) */}
{Object.keys(violationsByType).length > 0 && (
  <div className="card">
    <h3>Violations ({scan.violations.length})</h3>
    {/* Groups by type, shows severity, product info, positions, prices */}
  </div>
)}

{/* Recommendations Section (lines 420-463) */}
{scan.recommendations && scan.recommendations.length > 0 && (
  <div className="card">
    <h3>Recommendations ({scan.recommendations.length})</h3>
    {/* Shows priority, SKU, action */}
  </div>
)}
```

## Testing

### 1. Verify Services Are Running

```bash
# Check svc-cv (port 8002)
curl http://localhost:8002/health

# Check svc-api (port 8000)
curl http://localhost:8000/health

# Check svc-meta (port 8001)
curl http://localhost:8001/health
```

### 2. Test Compliance Check Endpoint Directly

```bash
curl -X POST http://localhost:8002/planogram/check \
  -H 'Content-Type: application/json' \
  -d '{
    "scan_id": "TEST_001",
    "store_id": "SG001",
    "aisle": "Cereals",
    "detections": [
      {"sku": "12620098", "bbox": [0.1, 0.2, 0.15, 0.3]}
    ]
  }' | python3 -m json.tool
```

**Expected Output:**
```json
{
  "violations": [
    {
      "type": "missing_product",
      "severity": "high",
      "sku_id": "13220514",
      "product_name": "Honey Bunches of Oats - Strawberries",
      "message": "Product ... is missing from shelf"
    },
    ...
  ],
  "recommendations": [
    {
      "type": "restock",
      "priority": "high",
      "sku_id": "13220514",
      "product_name": "Honey Bunches of Oats - Strawberries",
      "action": "Restock ... at row 1, column 2"
    },
    ...
  ]
}
```

### 3. Upload a New Image

Upload a new shelf image via the mobile app or staff web app. Check that the scan detail page shows violations and recommendations.

### 4. Check Scan Detail API

```bash
# Get latest scan ID
SCAN_ID=$(curl -s http://localhost:8000/api/scans | python3 -c "import sys,json; print(json.load(sys.stdin)['scans'][0]['scan_id'])")

# Get scan details
curl -s http://localhost:8000/api/scans/$SCAN_ID | \
  python3 -c "import sys,json; data=json.load(sys.stdin); \
  print(f'Violations: {len(data.get(\"violations\", []))}'); \
  print(f'Recommendations: {len(data.get(\"recommendations\", []))}')"
```

**Expected:** Non-zero violations and recommendations for Cereals aisle

### 5. Check Web App UI

1. Open staff web app: http://localhost:3000
2. Navigate to Capture Logs
3. Click on any scan
4. Verify violations and recommendations sections appear in the right sidebar

## Expected Planogram for Cereals Aisle

**File:** [svc-cv/planogram_checker.py:329-351](svc-cv/planogram_checker.py)

The default planogram for Cereals aisle expects 10 products:

| Row | Column | SKU | Product |
|-----|--------|-----|---------|
| 1 | 1 | 37600269 | Cheerios Original |
| 1 | 2 | 13220514 | Honey Bunches - Strawberries |
| 1 | 3 | 13220513 | Honey Bunches - Honey Roasted |
| 1 | 4 | 38000385 | Honey Nut Cheerios |
| 2 | 1 | 13020956 | Great Grains - Raisins |
| 2 | 2 | 13020957 | Great Grains - Banana Nut |
| 2 | 3 | 16000275 | Frosted Flakes |
| 2 | 4 | 16000468 | Froot Loops |
| 3 | 1 | 16000415 | Rice Krispies |
| 3 | 2 | 38000790 | Lucky Charms |

Any products detected that aren't in this planogram will generate **missing product violations**.

Products detected at wrong positions will generate **wrong position violations**.

## Troubleshooting

### Issue: Still no violations/recommendations after restart

**Check:**
1. Is svc-api actually restarted with the new code?
   ```bash
   lsof -i :8000  # Check PID, should be recent
   ```

2. Are compliance check logs appearing?
   ```bash
   tail -f /tmp/svc-api-restart.log | grep -E "Planogram|compliance"
   ```

3. Is the CV service responding?
   ```bash
   curl http://localhost:8002/health
   ```

### Issue: Compliance check failing

**Check svc-api logs:**
```bash
tail -50 /tmp/svc-api-restart.log
```

Look for errors like:
- `⚠️  Planogram compliance check error: ...`
- Connection refused (CV service not running)
- Timeout (CV service slow/stuck)

### Issue: Old scans still don't have violations

**Expected behavior:** Old scans created before the compliance check code was added will have empty violations/recommendations.

**Solution:** Upload new images to create new scans with violations/recommendations.

## Files Modified

No files were modified to fix this issue. The problem was that the service needed to be restarted.

## Services Status

| Service | Port | Status | Log File |
|---------|------|--------|----------|
| svc-cv | 8002 | ✅ Running | /tmp/svc-cv-new.log |
| svc-api | 8000 | ✅ Restarted | /tmp/svc-api-restart.log |
| svc-meta | 8001 | ✅ Running | - |
| app-staff-web | 3000 | ✅ Running | - |

## Next Steps

1. **Test with a new image upload** to verify violations and recommendations appear
2. **Check the web app UI** to confirm display is working
3. **Monitor logs** during upload to see compliance check in action:
   ```bash
   tail -f /tmp/svc-api-restart.log
   ```

The violations and recommendations should now appear correctly in the web app UI for all new scans!
