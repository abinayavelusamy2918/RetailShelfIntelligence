# 🔗 Backend-Frontend Connection Guide

## ✅ CONNECTION STATUS: **FULLY INTEGRATED**

The backend API and frontend web app are now fully connected and integrated!

---

## 🎯 What Was Done

### 1. Backend API Endpoints Created (svc-api)

All required endpoints have been implemented in [svc-api/main.py](svc-api/main.py):

| Endpoint | Method | Purpose | Status |
|----------|--------|---------|--------|
| `/api/stores` | GET | List all stores | ✅ Working |
| `/api/scans` | GET | List scans with filtering | ✅ Working |
| `/api/scans/{scan_id}` | GET | Get scan detail | ✅ Working |
| `/api/actions` | GET | List actions with filtering | ✅ Working |
| `/api/actions/{action_id}` | PATCH | Update action status | ✅ Working |
| `/api/actions/bulk-update` | POST | Bulk update actions | ✅ Working |

### 2. Data Models Created

- **[svc-api/models.py](svc-api/models.py)** - Pydantic models for all entities:
  - `Scan` - Shelf scan with detections and violations
  - `Action` - Staff actions with priority and status
  - `Store` - Store information
  - `Detection` - Product detection with bounding box
  - `Violation` - Planogram violations
  - `QualityMetrics` - Image quality metrics

### 3. Mock Database Created

- **[svc-api/mock_db.py](svc-api/mock_db.py)** - In-memory database with:
  - 50 sample scans across 3 stores
  - 20+ actions with various statuses
  - Realistic product detections
  - Quality metrics and violations
  - Filter functions for store-specific data

### 4. Frontend Configuration

- **[app-staff-web/.env](app-staff-web/.env)** - API URL configured:
  ```
  VITE_API_URL=http://localhost:8000/api
  ```

---

## 🚀 Running Services

All services are currently running:

```bash
✅ svc-api (Backend)      → http://localhost:8000
✅ svc-cv (CV Service)    → http://localhost:8001
✅ svc-meta (Metadata)    → http://localhost:8002
✅ svc-pog (Planogram)    → http://localhost:8003
✅ app-staff-web (Web UI) → http://localhost:3001
```

---

## 📊 Test Results

### ✅ GET /api/stores
```bash
curl "http://localhost:8000/api/stores"
```
**Result:** Returns 3 stores (SG001, SG002, MY001)

### ✅ GET /api/scans?store_id=SG001
```bash
curl "http://localhost:8000/api/scans?store_id=SG001"
```
**Result:** Returns 17 scans for Singapore - Orchard store

### ✅ GET /api/actions?store_id=SG001&status=PENDING
```bash
curl "http://localhost:8000/api/actions?store_id=SG001&status=PENDING"
```
**Result:** Returns 8 pending actions for SG001

---

## 🔐 Authentication Integration

The web app authentication system automatically filters data by store:

### Store Staff (e.g., staff.sg001@retail.com)
```javascript
// In CaptureLogs.jsx
const { user } = useAuth();
const storeId = user.store_id; // "SG001"

// API call automatically filtered
const response = await scansAPI.getScans({
  store_id: storeId  // Only returns SG001 data
});
```

### Managers (e.g., manager@retail.com)
```javascript
// user.store_id = null (can view all stores)
const [selectedStore, setSelectedStore] = useState('all');

const response = await scansAPI.getScans({
  store_id: selectedStore === 'all' ? null : selectedStore
});
```

---

## 📋 Data Flow

### Capture Logs Page (`/`)

1. User logs in → Store ID stored in context
2. Page loads → Calls `GET /api/scans?store_id=SG001`
3. Backend filters → Returns only SG001 scans
4. Frontend displays → Table with scan history

### My Actions Page (`/actions`)

1. Page loads → Calls `GET /api/actions?store_id=SG001&status=PENDING`
2. Backend filters → Returns only SG001 pending actions
3. User clicks "Mark as Done" → Calls `PATCH /api/actions/{action_id}`
4. Backend updates → Action status changed to DONE
5. Frontend refreshes → Updated list displayed

### Scan Detail Page (`/scans/:scanId`)

1. User clicks scan row → Navigate to detail page
2. Page loads → Calls `GET /api/scans/{scanId}`
3. Backend returns → Full scan with detections and violations
4. Frontend displays:
   - Shelf image
   - Bounding boxes overlayed
   - Quality metrics
   - Violations list
   - Generated actions

---

## 🎨 Sample Data

### Store: Singapore - Orchard (SG001)
- **Scans:** 17 scans
- **Pending Actions:** 8 actions
- **Categories:** Snacks, Beverages, Dairy, Frozen
- **Aisles:** A1, A2, B1, B2, C1

### Sample Scan
```json
{
  "scan_id": "SCAN20251112205011_SG001_000",
  "store_id": "SG001",
  "store_name": "Singapore - Orchard",
  "aisle": "A1",
  "category": "Snacks",
  "quality_status": "GOOD",
  "total_detections": 12,
  "total_violations": 2,
  "detections": [
    {
      "sku": "SKU001",
      "bbox": [0.1, 0.2, 0.15, 0.2],
      "conf": 0.92,
      "label": "Product 1"
    }
  ]
}
```

### Sample Action
```json
{
  "action_id": "ACT00002",
  "scan_id": "SCAN20251112205011_SG001_000",
  "store_id": "SG001",
  "action_type": "RESTOCK",
  "priority": "HIGH",
  "status": "PENDING",
  "sku": "SKU001",
  "description": "Restock SKU001 in A1"
}
```

---

## 🧪 Testing the Integration

### Step 1: Open Web App
Navigate to: **http://localhost:3001**

### Step 2: Login
Use demo account:
- **Email:** `staff.sg001@retail.com`
- **Password:** `demo123`

### Step 3: Test Capture Logs
1. Should see scans from **Singapore - Orchard** only
2. Change date range → Should filter scans
3. Change category → Should filter by category
4. Click on a scan → Should navigate to detail page

### Step 4: Test My Actions
1. Navigate to "My Actions" page
2. Should see actions for **Singapore - Orchard** only
3. Click "Mark as Done" → Action should disappear from pending
4. Filter by priority → Should show filtered results

### Step 5: Test Scan Detail
1. Click on any scan from Capture Logs
2. Should see:
   - Shelf image (placeholder)
   - Bounding boxes drawn on canvas
   - Quality status and metrics
   - Violations list
   - Generated actions

---

## 🔧 API Documentation

Full API documentation available at:
**http://localhost:8000/docs**

Interactive Swagger UI allows you to:
- Test all endpoints
- See request/response schemas
- Try different query parameters

---

## 📝 Files Modified/Created

### Backend (svc-api)
- ✅ Created `models.py` - Pydantic models
- ✅ Created `mock_db.py` - In-memory database
- ✅ Updated `main.py` - Added 6 new endpoints

### Frontend (app-staff-web)
- ✅ Created `.env` - API URL configuration
- ✅ Existing `services/api.js` - Already configured correctly
- ✅ Existing pages - Already using API service layer

---

## ✅ Integration Checklist

- [x] Backend endpoints implemented
- [x] Mock database with sample data
- [x] CORS enabled on backend
- [x] Frontend API service configured
- [x] Environment variables set
- [x] Store-specific filtering
- [x] Authentication context integration
- [x] Error handling in API calls
- [x] Success tested with curl
- [x] All services running

---

## 🎉 Ready to Use!

The backend and frontend are **fully connected** and ready for testing!

### What You Can Do Now:

1. **Login** with any demo account
2. **View scans** filtered by your store
3. **Complete actions** and see real-time updates
4. **View scan details** with bounding boxes
5. **Filter by date**, category, priority, etc.

### Next Steps (Optional):

1. Replace mock database with real database (PostgreSQL/MongoDB)
2. Add authentication API endpoint
3. Implement JWT token verification
4. Add file upload for real shelf images
5. Deploy to production

---

## 🆘 Troubleshooting

### Frontend can't connect to backend
```bash
# Check backend is running
curl http://localhost:8000/health

# Check CORS is enabled
curl -I http://localhost:8000/api/stores
```

### No data showing in frontend
```bash
# Check API returns data
curl "http://localhost:8000/api/scans?store_id=SG001"

# Check browser console for errors
# Open DevTools → Console tab
```

### Actions not updating
```bash
# Test update endpoint
curl -X PATCH http://localhost:8000/api/actions/ACT00001 \
  -H "Content-Type: application/json" \
  -d '{"status": "DONE"}'
```

---

**The system is fully operational!** 🚀
