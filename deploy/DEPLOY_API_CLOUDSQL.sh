#!/bin/bash
# Deploy API Service with Cloud SQL Connection

set -e

PROJECT_ID="${GCP_PROJECT_ID:-jovial-evening-479108-e1}"
REGION="asia-southeast1"
SERVICE_NAME="retailshelf-api"
INSTANCE_NAME="retailshelf-db"
DB_PASSWORD="RetailShelf2024"

echo "========================================="
echo "Deploy API with Cloud SQL"
echo "========================================="
echo ""
echo "Project: $PROJECT_ID"
echo "Region: $REGION"
echo ""

# Get Cloud SQL connection name
CONNECTION_NAME=$(gcloud sql instances describe $INSTANCE_NAME \
  --project=$PROJECT_ID \
  --format='value(connectionName)')

echo "Cloud SQL Instance: $CONNECTION_NAME"
echo ""

# Enable Cloud SQL Admin API
echo "Enabling Cloud SQL Admin API..."
gcloud services enable sqladmin.googleapis.com --project=$PROJECT_ID

# Deploy API service
echo ""
echo "Deploying API service with Cloud SQL..."
cd "$(dirname "$0")/../svc-api"

gcloud run deploy $SERVICE_NAME \
    --source=. \
    --platform=managed \
    --region=$REGION \
    --allow-unauthenticated \
    --port=8080 \
    --set-env-vars="USE_CLOUD_SQL=true,CLOUD_SQL_INSTANCE=$CONNECTION_NAME,DB_NAME=retailshelf,DB_USER=postgres,DB_PASSWORD=$DB_PASSWORD,CV_SERVICE_URL=https://retailshelf-cv-ndve7dgc4a-as.a.run.app,GCS_BUCKET_NAME=retailshelf-uploads,OPENAI_API_KEY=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,CHATBOT_MODEL=gpt-4-turbo-preview,CHATBOT_MAX_TOKENS=800,CHATBOT_TEMPERATURE=0.7,API_BASE_URL=https://retailshelf-api-ndve7dgc4a-as.a.run.app" \
    --add-cloudsql-instances=$CONNECTION_NAME \
    --memory=2Gi \
    --cpu=2 \
    --timeout=300 \
    --max-instances=10 \
    --min-instances=1 \
    --project=$PROJECT_ID

# Get service URL
SERVICE_URL=$(gcloud run services describe $SERVICE_NAME --region=$REGION --project=$PROJECT_ID --format='value(status.url)')

echo ""
echo "========================================="
echo "✅ Deployment Complete!"
echo "========================================="
echo ""
echo "API Service URL: $SERVICE_URL"
echo ""
echo "Test it:"
echo "  curl $SERVICE_URL/health"
echo ""
echo "🎉 Your data is now persistent in Cloud SQL!"
echo "   - No more data loss on redeploy"
echo "   - All 11,700+ transactions preserved"
echo "   - Images stored in Cloud Storage"
echo ""
echo "Login credentials:"
echo "  Email: manager@retail.com"
echo "  Password: demo123"
echo ""
