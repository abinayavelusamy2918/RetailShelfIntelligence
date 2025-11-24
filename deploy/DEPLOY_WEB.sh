#!/bin/bash
# Deploy Staff Web Dashboard to Cloud Run

set -e

PROJECT_ID="${GCP_PROJECT_ID:-jovial-evening-479108-e1}"
REGION="asia-southeast1"
SERVICE_NAME="retailshelf-web"

echo "========================================="
echo "Deploy Staff Web Dashboard"
echo "========================================="
echo ""
echo "Project: $PROJECT_ID"
echo "Region: $REGION"
echo ""

# Deploy web service
echo "Deploying web dashboard..."
cd "$(dirname "$0")/../app-staff-web"

gcloud run deploy $SERVICE_NAME \
    --source=. \
    --platform=managed \
    --region=$REGION \
    --allow-unauthenticated \
    --port=80 \
    --memory=512Mi \
    --cpu=1 \
    --timeout=60 \
    --max-instances=10 \
    --min-instances=0 \
    --project=$PROJECT_ID

# Get service URL
SERVICE_URL=$(gcloud run services describe $SERVICE_NAME --region=$REGION --project=$PROJECT_ID --format='value(status.url)')

echo ""
echo "========================================="
echo "✅ Deployment Complete!"
echo "========================================="
echo ""
echo "Web Dashboard URL: $SERVICE_URL"
echo ""
echo "Login credentials:"
echo "  Email: manager@retail.com"
echo "  Password: demo123"
echo ""
echo "Test it:"
echo "  Open in browser: $SERVICE_URL"
echo ""
