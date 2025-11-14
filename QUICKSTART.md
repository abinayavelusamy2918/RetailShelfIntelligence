# Quick Start Guide

Get the Retail Shelf Intelligence MVP running in 3 steps!

## 1. Start Services

```bash
./start.sh
```

Or manually:

```bash
cp .env.example .env
cd infra
docker-compose up --build
```

## 2. Access the Dashboard

Open your browser and go to: **http://localhost:8501**

## 3. Test the APIs

### API Health Check
```bash
curl http://localhost:8000/health
```

Expected response:
```json
{
  "status": "healthy",
  "service": "svc-api",
  "timestamp": "2024-01-01T00:00:00",
  "version": "0.1.0"
}
```

### Upload Image for Detection
```bash
curl -X POST "http://localhost:8001/api/v1/detect" \
  -F "file=@your_shelf_image.jpg"
```

### Check Compliance
```bash
curl -X POST "http://localhost:8002/api/v1/check-compliance" \
  -H "Content-Type: application/json" \
  -d '{
    "shelf_id": "shelf_001",
    "detections": []
  }'
```

## What's Running?

| Service | URL | Purpose |
|---------|-----|---------|
| Dashboard | http://localhost:8501 | Main analytics UI |
| API Docs | http://localhost:8000/docs | Interactive API documentation |
| CV Service | http://localhost:8001/docs | Computer Vision API |
| Rules Engine | http://localhost:8002/docs | Compliance checking API |
| Mobile Dev | http://localhost:19000 | React Native app (dev mode) |

## View Logs

```bash
cd infra

# All services
docker-compose logs -f

# Specific service
docker-compose logs -f svc-api
docker-compose logs -f svc-cv
docker-compose logs -f dashboard
```

## Stop Services

```bash
cd infra
docker-compose down
```

## Clean Everything

Remove all containers, volumes, and data:

```bash
cd infra
make clean
```

## Troubleshooting

### Port Already in Use

If you see errors about ports being in use:

```bash
# Check what's using the port
lsof -i :8000
lsof -i :8501

# Kill the process or change the port in docker-compose.yml
```

### Services Won't Start

```bash
# Rebuild from scratch
cd infra
docker-compose down -v
docker-compose build --no-cache
docker-compose up
```

### Can't Access Dashboard

1. Wait 30 seconds for services to fully start
2. Check logs: `docker-compose logs dashboard`
3. Verify container is running: `docker-compose ps`

## Next Steps

1. **Upload test images** via the Dashboard
2. **Explore the API** at http://localhost:8000/docs
3. **Configure rules** in the Rules Service
4. **Develop mobile app** in `app-mobile/`
5. **Add ML models** to `svc-cv/models/`

## Development

For active development with hot reload:

```bash
cd infra
make dev
```

## Need Help?

- Check the main [README.md](README.md) for detailed documentation
- View service-specific READMEs in each service folder
- Check logs with `docker-compose logs -f`
