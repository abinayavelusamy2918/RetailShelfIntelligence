#!/bin/bash
# Deploy CV Service to GCP Cloud Run

set -e

PROJECT_ID="${GCP_PROJECT_ID:-jovial-evening-479108-e1}"
REGION="asia-southeast1"
SERVICE_NAME="retailshelf-cv"
OPENAI_KEY="${OPENAI_API_KEY:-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}"

echo "========================================"
echo "RetailShelf CV Service Cloud Run Deploy"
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

# Deploy CV service directly from source
echo ""
echo "Deploying CV service (this takes 10-15 minutes - large container)..."
cd svc-cv

gcloud run deploy $SERVICE_NAME \
    --source=. \
    --platform=managed \
    --region=$REGION \
    --allow-unauthenticated \
    --port=8080 \
    --set-env-vars="DEBUG=false,OPENAI_API_KEY=$OPENAI_KEY,API_SERVICE_URL=https://retailshelf-api-660611018126.asia-southeast1.run.app" \
    --memory=4Gi \
    --cpu=2 \
    --timeout=300 \
    --max-instances=5 \
    --min-instances=1 \
    --project=$PROJECT_ID

# Get the service URL
SERVICE_URL=$(gcloud run services describe $SERVICE_NAME --region=$REGION --project=$PROJECT_ID --format='value(status.url)')

echo ""
echo "========================================"
echo "CV Service Deployment Complete!"
echo "========================================"
echo ""
echo "CV Service URL: $SERVICE_URL"
echo ""
echo "Test it:"
echo "  curl $SERVICE_URL/health"
echo ""
echo "Next steps:"
echo "1. Update API service to use: $SERVICE_URL"
echo "2. Redeploy API service with new CV_SERVICE_URL"
echo ""
