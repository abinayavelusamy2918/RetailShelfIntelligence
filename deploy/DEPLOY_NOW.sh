#!/bin/bash
# Simple, Working GCP Cloud Run Deployment
# This deploys ONLY the essential API service to get you running ASAP

set -e

PROJECT_ID="${GCP_PROJECT_ID:-jovial-evening-479108-e1}"
REGION="asia-southeast1"
SERVICE_NAME="retailshelf-api"

echo "========================================"
echo "RetailShelf Quick Cloud Run Deployment"
echo "========================================"
echo ""
echo "Project: $PROJECT_ID"
echo "Region: $REGION"
echo ""

# Enable required APIs
echo "Enabling Cloud Run API..."
gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com --project=$PROJECT_ID

# Create artifact registry if doesn't exist
echo "Creating container registry..."
gcloud artifacts repositories create retailshelf-repo \
    --repository-format=docker \
    --location=$REGION \
    --project=$PROJECT_ID 2>/dev/null || echo "Registry already exists"

# Deploy API service directly from source
echo ""
echo "Deploying API service (this takes 5-10 minutes)..."
cd svc-api

gcloud run deploy $SERVICE_NAME \
    --source=. \
    --platform=managed \
    --region=$REGION \
    --allow-unauthenticated \
    --port=8080 \
    --set-env-vars="DEBUG=false,SQLITE_PATH=/tmp/metadata.db,CV_SERVICE_URL=https://retailshelf-cv-ndve7dgc4a-as.a.run.app" \
    --memory=2Gi \
    --cpu=2 \
    --timeout=300 \
    --max-instances=10 \
    --min-instances=0 \
    --project=$PROJECT_ID

# Get the service URL
SERVICE_URL=$(gcloud run services describe $SERVICE_NAME --region=$REGION --project=$PROJECT_ID --format='value(status.url)')

echo ""
echo "========================================"
echo "Deployment Complete!"
echo "========================================"
echo ""
echo "API Service URL: $SERVICE_URL"
echo ""
echo "Test it:"
echo "  curl $SERVICE_URL/health"
echo ""
echo "Next steps:"
echo "1. Update mobile app config to: $SERVICE_URL"
echo "2. The database is in-memory (will reset on redeploy)"
echo "3. For production, add Cloud SQL database"
echo ""
