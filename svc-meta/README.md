# Retail Shelf Intelligence - Metadata Service (svc-meta)

Data-driven metadata service for retail shelf management with PostgreSQL backend and FastAPI.

## Features

- ✅ **Products**: SKU master data with categories, brands, and barcodes
- ✅ **Shelves**: Physical shelf definitions with dimensions
- ✅ **Planograms**: Shelf layouts with expected product positions (0-1 normalized coordinates)
- ✅ **Store Mappings**: Maps stores to planograms by category with date ranges
- ✅ **Pricing**: Product pricing with effective date ranges
- ✅ **Bulk Upload**: CSV upload for products with validation
- ✅ **Fast Lookups**: Indexed queries complete <50ms locally
- ✅ **Validation**: Category enums, slot uniqueness, position ranges [0-1]

## Quick Start

### 1. Setup PostgreSQL

```bash
# Install PostgreSQL (if not installed)
brew install postgresql@15

# Start PostgreSQL
brew services start postgresql@15

# Create database
createdb retail_shelf_meta
```

### 2. Install Dependencies

```bash
cd svc-meta
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### 3. Configure Environment

```bash
cp .env.example .env
# Edit .env if needed (default: localhost:5432, db: retail_shelf_meta)
```

### 4. Run Migrations

```bash
# Migrations run automatically on startup, or manually:
python3 -c "from database import init_db; init_db()"
```

### 5. Start Server

```bash
python3 main.py

# Server runs on http://localhost:8001
# API docs: http://localhost:8001/docs
```

## API Endpoints

### Products

- `GET /meta/products` - List products (filters: sku_id, category, brand, is_top_sku)
- `GET /meta/products?sku_id=SKU_SN_001` - Get specific product
- `POST /meta/products` - Create/update product
- `PUT /meta/products/{sku_id}` - Update product
- `DELETE /meta/products/{sku_id}` - Delete product
- `POST /meta/products/bulk` - Bulk upload from CSV

### Shelves

- `GET /meta/shelves` - List shelves (filters: shelf_id, category)
- `POST /meta/shelves` - Create shelf

### Planograms

- `GET /meta/planograms` - List planograms (filters: shelf_id)
- `GET /meta/planograms/{planogram_id}` - Get planogram with slots array
- `POST /meta/planograms` - Create/update planogram

### Store Mappings

- `GET /meta/store-planogram?store_id=SG001&category=Snacks` - Get planogram for store+category
- `POST /meta/store-planogram` - Create store-planogram mapping

### Pricing

- `GET /meta/pricing?sku_id=SKU_SN_001` - Get pricing (filters: sku_id, effective_date)
- `POST /meta/pricing` - Create pricing entry

## Database Schema

### products
```sql
sku_id (PK), name, brand, category, pack_size, barcode, is_top_sku
```

### shelves
```sql
shelf_id (PK), category, aisle, rows, columns, width_cm, height_cm
```

### planograms
```sql
planogram_id (PK), shelf_id (FK), rows, columns, slots (JSONB)
```

**Slots format**:
```json
[{
  "slot_id": "R1C1",
  "expected_sku": "SKU_SN_001",
  "expected_facings": 2,
  "position": {"x": 0.0, "y": 0.0, "w": 0.25, "h": 0.33}
}]
```

### store_planogram_map
```sql
store_id (PK), category (PK), planogram_id (FK), effective_from (PK), effective_to
```

### pricing
```sql
sku_id (PK), price, currency, effective_from (PK), effective_to
```

## Testing

### Run Full Test Suite

```bash
chmod +x test_api.sh
./test_api.sh
```

### Manual Testing

```bash
# 1. Create shelf
curl -X POST http://localhost:8001/meta/shelves \
  -H "Content-Type: application/json" \
  -d '{
    "shelf_id": "SHELF_SN_01",
    "category": "Snacks",
    "aisle": "A1",
    "rows": 3,
    "columns": 4,
    "width_cm": 120,
    "height_cm": 180
  }'

# 2. Bulk upload products
curl -X POST http://localhost:8001/meta/products/bulk \
  -F "file=@test_data/products.csv"

# 3. Create planogram
curl -X POST http://localhost:8001/meta/planograms \
  -H "Content-Type: application/json" \
  -d @test_data/test_planogram.json

# 4. Create store mapping
curl -X POST http://localhost:8001/meta/store-planogram \
  -H "Content-Type: application/json" \
  -d '{
    "store_id": "SG001",
    "category": "Snacks",
    "planogram_id": "POG_SN_SMALL"
  }'

# 5. Query store planogram
curl "http://localhost:8001/meta/store-planogram?store_id=SG001&category=Snacks"

# 6. Get planogram details
curl http://localhost:8001/meta/planograms/POG_SN_SMALL
```

## Validation Rules

### Category Enum
- `Snacks`, `Beverages`, `Dairy`, `Eggs`

### Planogram Slots
- `slot_id` must be unique within planogram
- Position coordinates: `x, y, w, h ∈ [0, 1]`
- Must satisfy: `x + w ≤ 1` and `y + h ≤ 1`

### Bulk Upload
- Required CSV columns: `sku_id, name, brand, category`
- Returns: `{inserted, updated, skipped, errors[], total}`
- Upserts on `sku_id` conflict

## Performance

- **Indexed queries**: All lookups use covering indexes
- **JSONB slots**: GIN index for fast slot searches
- **Local performance**: All queries <50ms
- **Bulk operations**: Batch inserts for efficiency

## Architecture

```
svc-meta/
├── main.py              # FastAPI application
├── models.py            # Pydantic models
├── database.py          # PostgreSQL connection
├── migrations/          # SQL migrations
│   └── 001_init_schema.sql
├── test_data/          # Sample data
│   ├── products.csv
│   └── test_planogram.json
├── test_api.sh         # Test script
├── requirements.txt
└── .env.example
```

## Integration

Other services can fetch metadata:

```python
import requests

# Get planogram for store
response = requests.get(
    "http://localhost:8001/meta/store-planogram",
    params={"store_id": "SG001", "category": "Snacks"}
)
planogram_id = response.json()["planogram_id"]

# Get planogram details
planogram = requests.get(
    f"http://localhost:8001/meta/planograms/{planogram_id}"
).json()

# Access slots
for slot in planogram["slots"]:
    print(f"{slot['slot_id']}: {slot['expected_sku']}")
```

## Production Considerations

1. **Database**: Use connection pooling (asyncpg, SQLAlchemy async)
2. **Auth**: Add API key authentication
3. **Rate limiting**: Add rate limits per endpoint
4. **Caching**: Add Redis cache for frequent lookups
5. **Monitoring**: Add logging, metrics, health checks
6. **Backup**: Automated PostgreSQL backups
7. **Migrations**: Use Alembic for production migrations

## License

MIT
