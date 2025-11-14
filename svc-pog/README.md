# Planogram Matcher Service (svc-pog)

Compares CV detections against store planograms and generates actionable tasks for staff.

## Features

- **Hungarian Algorithm Matching**: Optimal assignment of detections to planogram slots using IoU
- **Violation Detection**: Identifies missing, misplaced, unexpected products, and facing shortages
- **Rule Engine**: Converts violations into prioritized staff actions
- **Configurable Thresholds**: Tunable confidence, IoU, and coverage thresholds
- **Top SKU Prioritization**: Automatically prioritizes high-performing products

## Architecture

```
┌─────────────┐
│  CV Service │ → Detections
└─────────────┘
       ↓
┌─────────────┐
│  svc-pog    │
│  /compare   │ ← Planogram (from svc-meta)
│  /actions   │
└─────────────┘
       ↓
   Actions
```

## API Endpoints

### POST /compare

Compares detections against planogram and identifies violations.

**Request:**
```json
{
  "scan_id": "SCN123",
  "store_id": "SG001",
  "category": "Snacks",
  "detections": [
    {
      "sku": "SKU_SN_001",
      "conf": 0.91,
      "bbox": [0.12, 0.18, 0.10, 0.16]
    }
  ]
}
```

**Response:**
```json
{
  "scan_id": "SCN123",
  "planogram_id": "POG_SN_SMALL",
  "summary": {
    "total_slots": 18,
    "missing": 2,
    "misplaced": 1,
    "unexpected": 0,
    "facings_short": 1
  },
  "violations": [
    {
      "type": "missing",
      "slot_id": "row1-col2",
      "expected_sku": "SKU_SN_002",
      "found_sku": null
    },
    {
      "type": "misplaced",
      "slot_id": "row1-col5",
      "expected_sku": "SKU_SN_003",
      "found_sku": "SKU_SN_001"
    }
  ]
}
```

### POST /actions

Generates staff actions from violations.

**Request:**
```json
{
  "scan_id": "SCN123",
  "violations": [
    {
      "type": "missing",
      "slot_id": "row1-col2",
      "expected_sku": "SKU_SN_002"
    }
  ]
}
```

**Response:**
```json
{
  "scan_id": "SCN123",
  "actions": [
    {
      "action_id": "ACT-A1B2C3D4",
      "type": "RESTOCK",
      "priority": "High",
      "sku": "SKU_SN_002",
      "slot_id": "row1-col2",
      "qty_estimate": 1,
      "due_by": "2025-11-13T19:45:00Z",
      "status": "OPEN"
    }
  ]
}
```

### GET /health

Health check endpoint.

## Setup

```bash
# Install dependencies
./setup.sh

# Start service
./start.sh
```

The service will start on `http://localhost:8003`

## Configuration

Edit `config.yml` to adjust settings:

```yaml
matcher:
  conf_min: 0.70          # Minimum detection confidence
  iou_slot_min: 0.40      # Minimum IoU for matching
  min_slot_coverage: 0.35 # Minimum slot coverage

rules:
  high_priority_for_top_sku: true
  default_due_hours: 24
```

## Violation Types

### 1. Missing
- **Detection**: Planogram slot has no matching detection
- **Action**: `RESTOCK` - Restock the missing product
- **Priority**: High (if top SKU), else Medium

### 2. Misplaced
- **Detection**: Wrong SKU detected in slot
- **Action**: `MOVE` - Move product to correct location
- **Priority**: High (if top SKU), else Medium

### 3. Unexpected
- **Detection**: Detection found outside any planogram slot
- **Action**: `REMOVE_OR_RELOCATE` - Remove or relocate product
- **Priority**: Medium

### 4. Facings Short
- **Detection**: Correct SKU but insufficient quantity/facings
- **Action**: `ADD_FACINGS` - Add more product facings
- **Priority**: High (if top SKU), else Medium

### 5. Price Mismatch
- **Detection**: Price tag doesn't match expected price
- **Action**: `REPRINT_LABEL` - Reprint price label
- **Priority**: Low

## Matching Algorithm

Uses **Hungarian algorithm** (linear sum assignment) for optimal detection-to-slot matching:

1. **Build Cost Matrix**: Compute IoU between all detection-slot pairs
2. **Optimize Assignment**: Find optimal pairing that maximizes total IoU
3. **Filter by Thresholds**: Keep only matches above IoU and coverage thresholds
4. **Detect Violations**: Classify unmatched slots and detections

## Testing

```bash
# Test health endpoint
curl http://localhost:8003/health

# Test compare endpoint
curl -X POST http://localhost:8003/compare \
  -H "Content-Type: application/json" \
  -d '{
    "scan_id": "TEST001",
    "store_id": "SG001",
    "category": "Snacks",
    "detections": [
      {"sku": "SKU_SN_001", "conf": 0.95, "bbox": [0.1, 0.1, 0.2, 0.3]}
    ]
  }'
```

## Integration

This service integrates with:

- **svc-meta**: Fetches planograms and top SKUs
- **svc-cv**: Receives detections
- **svc-api**: Provides comparison results and actions

## Dependencies

- FastAPI: Web framework
- NumPy: Numerical operations
- SciPy: Hungarian algorithm implementation
- Pydantic: Data validation
- Requests: HTTP client for meta service

## Development

```bash
# Activate virtual environment
source venv/bin/activate

# Run with auto-reload
uvicorn main:app --reload --port 8003

# View API docs
open http://localhost:8003/docs
```

## Logs

Service logs include:
- Detection-to-slot matching details
- Violation detection summaries
- Action generation logs
- Meta service communication status

## Error Handling

- Returns 503 if meta service is unavailable
- Returns 500 for internal processing errors
- Validates all input data with Pydantic models
- Gracefully handles empty planograms or detections
