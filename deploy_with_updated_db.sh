#!/bin/bash

# Deploy API with updated database to Cloud Run
# This uploads the local SQLite database with updated image URLs

set -e

echo "========================================="
echo "Deploying API with Updated Database"
echo "========================================="
echo ""

PROJECT_ID="jovial-evening-479108-e1"
REGION="asia-southeast1"
SERVICE_NAME="retailshelf-api"
DB_PATH="svc-api/metadata.db"

echo "1️⃣  Checking if database exists..."
if [ ! -f "$DB_PATH" ]; then
    echo "❌ Database not found: $DB_PATH"
    exit 1
fi
echo "✅ Database found"
echo ""

echo "2️⃣  Creating a backup..."
cp "$DB_PATH" "$DB_PATH.backup.$(date +%Y%m%d_%H%M%S)"
echo "✅ Backup created"
echo ""

echo "3️⃣  Building and deploying to Cloud Run..."
echo "   This will include the updated database with Cloud Storage URLs"
echo ""

gcloud run deploy $SERVICE_NAME \
    --source=svc-api \
    --platform=managed \
    --region=$REGION \
    --project=$PROJECT_ID \
    --allow-unauthenticated \
    --memory=2Gi \
    --cpu=2 \
    --timeout=300 \
    --max-instances=10 \
    --set-env-vars="DEBUG=false,GCS_BUCKET_NAME=retailshelf-uploads,USE_CLOUD_STORAGE=true"

echo ""
echo "4️⃣  Deployment complete!"
echo ""

# Get the service URL
SERVICE_URL=$(gcloud run services describe $SERVICE_NAME \
    --platform=managed \
    --region=$REGION \
    --project=$PROJECT_ID \
    --format='value(status.url)')

echo "✅ Service URL: $SERVICE_URL"
echo ""
echo "5️⃣  Testing the deployment..."
echo ""

# Test health endpoint
echo "Testing health endpoint..."
curl -s "$SERVICE_URL/health" | head -20
echo ""
echo ""

echo "========================================="
echo "✅ Deployment Complete!"
echo "========================================="
echo ""
echo "Your database now has Cloud Storage URLs!"
echo "Images will now display in the web app."
echo ""
echo "Test it: $SERVICE_URL"
echo ""
