#!/bin/bash
# GCP Setup Script for RetailShelf Intelligence Platform
# This script sets up the initial GCP infrastructure

set -e

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
PROJECT_ID="${GCP_PROJECT_ID:-retailshelf-prod}"
REGION="${GCP_REGION:-us-central1}"
DB_INSTANCE_NAME="retailshelf-db"
DB_NAME="retail_shelf"
DB_USER="retailshelf_user"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}RetailShelf GCP Setup${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Project ID: $PROJECT_ID"
echo "Region: $REGION"
echo ""

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo -e "${RED}ERROR: gcloud CLI is not installed${NC}"
    echo "Install from: https://cloud.google.com/sdk/docs/install"
    exit 1
fi

# Step 1: Create project (if it doesn't exist)
echo -e "${YELLOW}Step 1: Setting up GCP project...${NC}"
if gcloud projects describe $PROJECT_ID &> /dev/null; then
    echo "Project $PROJECT_ID already exists"
else
    echo "Creating project $PROJECT_ID..."
    gcloud projects create $PROJECT_ID --name="RetailShelf Production"
fi

# Set project as default
gcloud config set project $PROJECT_ID

# Step 2: Enable required APIs
echo -e "${YELLOW}Step 2: Enabling required APIs...${NC}"
gcloud services enable \
    run.googleapis.com \
    sqladmin.googleapis.com \
    storage.googleapis.com \
    secretmanager.googleapis.com \
    artifactregistry.googleapis.com \
    cloudbuild.googleapis.com \
    compute.googleapis.com \
    vpcaccess.googleapis.com

echo -e "${GREEN}✓ APIs enabled${NC}"

# Step 3: Create Cloud SQL instance
echo -e "${YELLOW}Step 3: Creating Cloud SQL PostgreSQL instance...${NC}"
if gcloud sql instances describe $DB_INSTANCE_NAME &> /dev/null; then
    echo "Database instance $DB_INSTANCE_NAME already exists"
else
    echo "Creating PostgreSQL instance (this may take 5-10 minutes)..."
    gcloud sql instances create $DB_INSTANCE_NAME \
        --database-version=POSTGRES_15 \
        --tier=db-f1-micro \
        --region=$REGION \
        --network=default \
        --no-assign-ip \
        --enable-google-private-path

    echo -e "${GREEN}✓ Database instance created${NC}"
fi

# Create database
echo "Creating database $DB_NAME..."
if gcloud sql databases describe $DB_NAME --instance=$DB_INSTANCE_NAME &> /dev/null; then
    echo "Database $DB_NAME already exists"
else
    gcloud sql databases create $DB_NAME --instance=$DB_INSTANCE_NAME
    echo -e "${GREEN}✓ Database created${NC}"
fi

# Create database user
echo "Creating database user..."
DB_PASSWORD=$(openssl rand -base64 24)
if gcloud sql users list --instance=$DB_INSTANCE_NAME | grep -q $DB_USER; then
    echo "User $DB_USER already exists, updating password..."
    gcloud sql users set-password $DB_USER \
        --instance=$DB_INSTANCE_NAME \
        --password="$DB_PASSWORD"
else
    gcloud sql users create $DB_USER \
        --instance=$DB_INSTANCE_NAME \
        --password="$DB_PASSWORD"
fi

echo -e "${GREEN}✓ Database user created${NC}"
echo "Database password: $DB_PASSWORD"
echo "IMPORTANT: Save this password securely!"

# Step 4: Create Cloud Storage buckets
echo -e "${YELLOW}Step 4: Creating Cloud Storage buckets...${NC}"

# Uploads bucket
if gsutil ls gs://retailshelf-uploads-$PROJECT_ID &> /dev/null; then
    echo "Bucket gs://retailshelf-uploads-$PROJECT_ID already exists"
else
    gcloud storage buckets create gs://retailshelf-uploads-$PROJECT_ID \
        --location=$REGION \
        --uniform-bucket-level-access

    # Set lifecycle policy
    cat > /tmp/lifecycle.json <<EOF
{
  "lifecycle": {
    "rule": [
      {
        "action": {"type": "Delete"},
        "condition": {"age": 90}
      }
    ]
  }
}
EOF
    gcloud storage buckets update gs://retailshelf-uploads-$PROJECT_ID \
        --lifecycle-file=/tmp/lifecycle.json

    echo -e "${GREEN}✓ Uploads bucket created${NC}"
fi

# Models bucket
if gsutil ls gs://retailshelf-models-$PROJECT_ID &> /dev/null; then
    echo "Bucket gs://retailshelf-models-$PROJECT_ID already exists"
else
    gcloud storage buckets create gs://retailshelf-models-$PROJECT_ID \
        --location=$REGION \
        --uniform-bucket-level-access
    echo -e "${GREEN}✓ Models bucket created${NC}"
fi

# Step 5: Create secrets
echo -e "${YELLOW}Step 5: Creating secrets in Secret Manager...${NC}"

# Generate JWT secret
JWT_SECRET=$(openssl rand -base64 32)
if gcloud secrets describe jwt-secret-key &> /dev/null; then
    echo "Secret jwt-secret-key already exists, creating new version..."
    echo -n "$JWT_SECRET" | gcloud secrets versions add jwt-secret-key --data-file=-
else
    echo -n "$JWT_SECRET" | gcloud secrets create jwt-secret-key --data-file=-
fi
echo -e "${GREEN}✓ JWT secret created${NC}"

# OpenAI API Key (prompt user)
echo ""
echo -e "${YELLOW}Please enter your OpenAI API Key:${NC}"
read -s OPENAI_KEY
if gcloud secrets describe openai-api-key &> /dev/null; then
    echo "Secret openai-api-key already exists, creating new version..."
    echo -n "$OPENAI_KEY" | gcloud secrets versions add openai-api-key --data-file=-
else
    echo -n "$OPENAI_KEY" | gcloud secrets create openai-api-key --data-file=-
fi
echo -e "${GREEN}✓ OpenAI API key stored${NC}"

# Database URL
DB_URL="postgresql://$DB_USER:$DB_PASSWORD@/$DB_NAME?host=/cloudsql/$PROJECT_ID:$REGION:$DB_INSTANCE_NAME"
if gcloud secrets describe database-url &> /dev/null; then
    echo "Secret database-url already exists, creating new version..."
    echo -n "$DB_URL" | gcloud secrets versions add database-url --data-file=-
else
    echo -n "$DB_URL" | gcloud secrets create database-url --data-file=-
fi
echo -e "${GREEN}✓ Database URL stored${NC}"

# Step 6: Create Artifact Registry repository
echo -e "${YELLOW}Step 6: Creating Artifact Registry repository...${NC}"
if gcloud artifacts repositories describe retailshelf-images --location=$REGION &> /dev/null; then
    echo "Repository retailshelf-images already exists"
else
    gcloud artifacts repositories create retailshelf-images \
        --repository-format=docker \
        --location=$REGION \
        --description="RetailShelf Docker images"
    echo -e "${GREEN}✓ Artifact Registry repository created${NC}"
fi

# Configure Docker authentication
gcloud auth configure-docker $REGION-docker.pkg.dev

# Step 7: Grant IAM permissions
echo -e "${YELLOW}Step 7: Configuring IAM permissions...${NC}"

# Get compute service account
PROJECT_NUMBER=$(gcloud projects describe $PROJECT_ID --format='value(projectNumber)')
COMPUTE_SA="$PROJECT_NUMBER-compute@developer.gserviceaccount.com"

# Grant secret accessor role
for SECRET in jwt-secret-key openai-api-key database-url; do
    gcloud secrets add-iam-policy-binding $SECRET \
        --member="serviceAccount:$COMPUTE_SA" \
        --role="roles/secretmanager.secretAccessor"
done

echo -e "${GREEN}✓ IAM permissions configured${NC}"

# Summary
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Setup Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Project ID: $PROJECT_ID"
echo "Region: $REGION"
echo "Database Instance: $DB_INSTANCE_NAME"
echo "Database Name: $DB_NAME"
echo "Database User: $DB_USER"
echo "Uploads Bucket: gs://retailshelf-uploads-$PROJECT_ID"
echo "Models Bucket: gs://retailshelf-models-$PROJECT_ID"
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo "1. Upload YOLO model to Cloud Storage:"
echo "   gsutil cp svc-cv/runs/detect/retail_shelf_train/weights/best.pt gs://retailshelf-models-$PROJECT_ID/yolo/"
echo ""
echo "2. Run database migration:"
echo "   ./deploy/gcp/migrate-database.sh"
echo ""
echo "3. Build and deploy services:"
echo "   ./deploy/gcp/deploy.sh"
echo ""
