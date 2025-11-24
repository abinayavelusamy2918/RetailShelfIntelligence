#!/bin/bash
# GCP Deployment Script for RetailShelf Intelligence Platform
# This script builds and deploys all services to Cloud Run

set -e

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Configuration
PROJECT_ID="${GCP_PROJECT_ID:-retailshelf-prod}"
REGION="${GCP_REGION:-us-central1}"
REGISTRY="$REGION-docker.pkg.dev/$PROJECT_ID/retailshelf-images"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}RetailShelf Deployment to GCP${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Navigate to project root
cd "$(dirname "$0")/../.."

# Step 1: Build and push svc-cv (CV Service)
echo -e "${YELLOW}Step 1: Building and pushing svc-cv...${NC}"
docker build -t $REGISTRY/svc-cv:latest \
    -f svc-cv/Dockerfile svc-cv/
docker push $REGISTRY/svc-cv:latest
echo -e "${GREEN}✓ svc-cv image pushed${NC}"

# Step 2: Deploy svc-cv to Cloud Run
echo -e "${YELLOW}Step 2: Deploying svc-cv to Cloud Run...${NC}"
gcloud run deploy svc-cv \
    --image=$REGISTRY/svc-cv:latest \
    --platform=managed \
    --region=$REGION \
    --allow-unauthenticated \
    --port=8002 \
    --memory=4Gi \
    --cpu=2 \
    --timeout=180 \
    --max-instances=10 \
    --min-instances=0 \
    --set-secrets=OPENAI_API_KEY=openai-api-key:latest \
    --set-env-vars="API_PORT=8002,MODEL_PATH=/app/models" \
    --quiet

CV_SERVICE_URL=$(gcloud run services describe svc-cv --region=$REGION --format='value(status.url)')
echo -e "${GREEN}✓ svc-cv deployed${NC}"
echo "CV Service URL: $CV_SERVICE_URL"

# Step 3: Build and push svc-api (Main API)
echo -e "${YELLOW}Step 3: Building and pushing svc-api...${NC}"
docker build -t $REGISTRY/svc-api:latest \
    -f svc-api/Dockerfile svc-api/
docker push $REGISTRY/svc-api:latest
echo -e "${GREEN}✓ svc-api image pushed${NC}"

# Step 4: Deploy svc-api to Cloud Run
echo -e "${YELLOW}Step 4: Deploying svc-api to Cloud Run...${NC}"
gcloud run deploy svc-api \
    --image=$REGISTRY/svc-api:latest \
    --platform=managed \
    --region=$REGION \
    --allow-unauthenticated \
    --port=8000 \
    --memory=2Gi \
    --cpu=1 \
    --timeout=60 \
    --max-instances=20 \
    --min-instances=0 \
    --add-cloudsql-instances=$PROJECT_ID:$REGION:retailshelf-db \
    --set-secrets=JWT_SECRET_KEY=jwt-secret-key:latest,DATABASE_URL=database-url:latest \
    --set-env-vars="CV_SERVICE_URL=$CV_SERVICE_URL,DEBUG=false" \
    --quiet

API_SERVICE_URL=$(gcloud run services describe svc-api --region=$REGION --format='value(status.url)')
echo -e "${GREEN}✓ svc-api deployed${NC}"
echo "API Service URL: $API_SERVICE_URL"

# Step 5: Build and push app-staff-web (Web Dashboard)
echo -e "${YELLOW}Step 5: Building and pushing app-staff-web...${NC}"
docker build \
    --build-arg VITE_API_URL=$API_SERVICE_URL \
    -t $REGISTRY/app-staff-web:latest \
    -f app-staff-web/Dockerfile app-staff-web/
docker push $REGISTRY/app-staff-web:latest
echo -e "${GREEN}✓ app-staff-web image pushed${NC}"

# Step 6: Deploy app-staff-web to Cloud Run
echo -e "${YELLOW}Step 6: Deploying app-staff-web to Cloud Run...${NC}"
gcloud run deploy app-staff-web \
    --image=$REGISTRY/app-staff-web:latest \
    --platform=managed \
    --region=$REGION \
    --allow-unauthenticated \
    --port=80 \
    --memory=512Mi \
    --cpu=1 \
    --max-instances=10 \
    --min-instances=0 \
    --quiet

WEB_URL=$(gcloud run services describe app-staff-web --region=$REGION --format='value(status.url)')
echo -e "${GREEN}✓ app-staff-web deployed${NC}"
echo "Web Dashboard URL: $WEB_URL"

# Summary
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Deployment Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Service URLs:"
echo "  CV Service:    $CV_SERVICE_URL"
echo "  API Service:   $API_SERVICE_URL"
echo "  Web Dashboard: $WEB_URL"
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo "1. Test the API:"
echo "   curl $API_SERVICE_URL/health"
echo ""
echo "2. Access the web dashboard:"
echo "   open $WEB_URL"
echo ""
echo "3. Update mobile app configuration:"
echo "   Update API_URL in app-mobile to: $API_SERVICE_URL"
echo ""
echo "4. Set up custom domain and HTTPS:"
echo "   ./deploy/gcp/setup-domain.sh yourdomain.com"
echo ""
