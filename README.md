# RetailShelf Intelligence Platform

AI-powered retail shelf monitoring with computer vision, product detection, and real-time compliance checking.

## Documentation

- [Setup Guide](docs/SETUP.md) - Complete installation and setup instructions
- [Architecture](docs/ARCHITECTURE.md) - System architecture and design
- [Mobile App Guide](docs/MOBILE_APP.md) - Mobile app usage and features
- [Complete Guide](docs/COMPLETE_GUIDE.md) - Comprehensive documentation

## Architecture

```
RetailShelf/
├── app-mobile/          # React Native mobile app
├── svc-api/            # Main FastAPI backend service
├── svc-cv/             # Computer Vision service (YOLO/detection)
├── svc-rules/          # Business rules & compliance engine
├── dashboard/          # Streamlit analytics dashboard
├── infra/              # Docker Compose & infrastructure
└── data/               # Shared data directory
```

## Services

| Service | Port | Description |
|---------|------|-------------|
| **svc-api** | 8000 | Main REST API, orchestrates services |
| **svc-cv** | 8001 | Computer vision & product detection |
| **svc-rules** | 8002 | Business rules & compliance checking |
| **dashboard** | 8501 | Streamlit analytics dashboard |
| **app-mobile** | 19000 | React Native mobile app (dev) |
| **postgres** | 5432 | PostgreSQL database |
| **redis** | 6379 | Redis cache |

## Quick Start

### Prerequisites

- Docker & Docker Compose
- Make (optional, for convenience)

### Setup

1. **Clone and navigate to the repository**

```bash
cd RetailShelf
```

2. **Copy environment configuration**

```bash
cp .env.example .env
```

3. **Build and start all services**

```bash
cd infra
docker-compose up --build
```

Or using Make:

```bash
cd infra
make build
make up
```

### Access Points

Once all services are running:

- **API Documentation**: http://localhost:8000/docs
- **Dashboard**: http://localhost:8501
- **CV Service**: http://localhost:8001/docs
- **Rules Service**: http://localhost:8002/docs
- **Mobile App**: http://localhost:19000

### Health Checks

Check service health:

```bash
# API Service
curl http://localhost:8000/health

# CV Service
curl http://localhost:8001/health

# Rules Service
curl http://localhost:8002/health
```

Or use Make:

```bash
cd infra
make test
```

## Development

### Running Individual Services

Each service can be run independently:

**API Service:**
```bash
cd svc-api
pip install -r requirements.txt
uvicorn main:app --reload
```

**CV Service:**
```bash
cd svc-cv
pip install -r requirements.txt
uvicorn main:app --reload --port 8001
```

**Rules Service:**
```bash
cd svc-rules
pip install -r requirements.txt
uvicorn main:app --reload --port 8002
```

**Dashboard:**
```bash
cd dashboard
pip install -r requirements.txt
streamlit run app.py
```

**Mobile App:**
```bash
cd app-mobile
npm install
npm start
```

### Development Mode

Start services with hot reload:

```bash
cd infra
docker-compose -f docker-compose.yml -f docker-compose.dev.yml up
```

Or:

```bash
cd infra
make dev
```

### Production Mode

```bash
cd infra
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

Or:

```bash
cd infra
make prod
```

## Project Structure

### API Service (`svc-api`)
- FastAPI backend
- REST API endpoints
- Database integration
- Service orchestration

### CV Service (`svc-cv`)
- YOLO-based product detection
- Image preprocessing
- Shelf analysis
- Gap detection

### Rules Service (`svc-rules`)
- Planogram compliance
- Business rule validation
- Alert generation
- Custom rule configuration

### Dashboard (`dashboard`)
- Real-time monitoring
- Analytics visualization
- Compliance reporting
- Image upload & analysis

### Mobile App (`app-mobile`)
- React Native / Expo
- Camera integration
- Image capture
- Results viewing

## API Examples

### Upload Image for Analysis

```bash
curl -X POST "http://localhost:8001/api/v1/detect" \
  -H "Content-Type: multipart/form-data" \
  -F "file=@shelf_image.jpg"
```

### Check Compliance

```bash
curl -X POST "http://localhost:8002/api/v1/check-compliance" \
  -H "Content-Type: application/json" \
  -d '{
    "shelf_id": "shelf_001",
    "detections": [],
    "planogram_id": "plan_001"
  }'
```

### Get Analytics

```bash
curl "http://localhost:8000/api/v1/analytics"
```

## Database

PostgreSQL database is automatically created with the following credentials (change in production):

- Database: `retail_shelf`
- User: `retail_user`
- Password: `retail_pass`

Connect to database:

```bash
docker exec -it retail-shelf-db psql -U retail_user -d retail_shelf
```

## Stopping Services

```bash
cd infra
docker-compose down
```

Or:

```bash
cd infra
make down
```

To remove all data:

```bash
cd infra
make clean
```

## Troubleshooting

### Services not starting

1. Check if ports are available:
```bash
lsof -i :8000
lsof -i :8001
lsof -i :8002
lsof -i :8501
```

2. Check service logs:
```bash
cd infra
docker-compose logs -f [service-name]
```

### Database connection issues

1. Ensure PostgreSQL is healthy:
```bash
docker-compose ps postgres
```

2. Check database logs:
```bash
docker-compose logs postgres
```

## Next Steps

1. **Implement YOLO Model**: Add trained model weights to `svc-cv/models/`
2. **Database Migrations**: Set up Alembic migrations in `svc-api`
3. **Authentication**: Add JWT authentication to API endpoints
4. **Mobile Development**: Complete React Native app implementation
5. **Testing**: Add unit and integration tests
6. **CI/CD**: Set up GitHub Actions or similar

## Contributing

1. Create feature branch
2. Make changes
3. Test locally with `make test`
4. Submit pull request

## License

MIT License - See LICENSE file for details

## Support

For issues and questions:
- Create GitHub issue
- Contact: dev@example.com
