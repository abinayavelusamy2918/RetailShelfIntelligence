#!/bin/bash

# RetailShelf Cloud Run Deployment Script
# This script deploys the web app, API, and CV services to Google Cloud Run

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Helper functions
log_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."

    if ! command -v gcloud &> /dev/null; then
        log_error "gcloud CLI not found. Please install: https://cloud.google.com/sdk/docs/install"
        exit 1
    fi

    if ! command -v docker &> /dev/null; then
        log_error "Docker not found. Please install Docker Desktop"
        exit 1
    fi

    log_success "Prerequisites check passed"
}

# Get configuration
get_configuration() {
    log_info "Getting configuration..."

    # Get GCP project ID
    if [ -z "$GCP_PROJECT_ID" ]; then
        GCP_PROJECT_ID=$(gcloud config get-value project 2>/dev/null)
        if [ -z "$GCP_PROJECT_ID" ]; then
            log_error "GCP_PROJECT_ID not set. Please run: export GCP_PROJECT_ID=your-project-id"
            exit 1
        fi
    fi

    # Get OpenAI API key
    if [ -z "$OPENAI_API_KEY" ]; then
        log_error "OPENAI_API_KEY not set. Please run: export OPENAI_API_KEY=sk-proj-..."
        exit 1
    fi

    # Get JWT secret or generate one
    if [ -z "$JWT_SECRET_KEY" ]; then
        JWT_SECRET_KEY=$(openssl rand -base64 32)
        log_warning "Generated new JWT_SECRET_KEY: $JWT_SECRET_KEY"
        log_warning "Save this for future deployments!"
    fi

    # Set region
    REGION="${GCP_REGION:-us-central1}"

    log_success "Configuration loaded"
    log_info "Project ID: $GCP_PROJECT_ID"
    log_info "Region: $REGION"
}

# Enable required APIs
enable_apis() {
    log_info "Enabling required GCP APIs..."

    gcloud services enable \
        run.googleapis.com \
        cloudbuild.googleapis.com \
        containerregistry.googleapis.com \
        sqladmin.googleapis.com \
        --project=$GCP_PROJECT_ID

    log_success "APIs enabled"
}

# Create Cloud SQL instance (PostgreSQL)
setup_database() {
    log_info "Setting up Cloud SQL database..."

    INSTANCE_NAME="retailshelf-db"

    # Check if instance exists
    if gcloud sql instances describe $INSTANCE_NAME --project=$GCP_PROJECT_ID &>/dev/null; then
        log_warning "Cloud SQL instance $INSTANCE_NAME already exists"
    else
        log_info "Creating Cloud SQL instance (this takes 5-10 minutes)..."
        gcloud sql instances create $INSTANCE_NAME \
            --database-version=POSTGRES_15 \
            --tier=db-f1-micro \
            --region=$REGION \
            --root-password=$(openssl rand -base64 20) \
            --project=$GCP_PROJECT_ID

        log_success "Cloud SQL instance created"
    fi

    # Create database
    if gcloud sql databases describe retailshelf --instance=$INSTANCE_NAME --project=$GCP_PROJECT_ID &>/dev/null; then
        log_warning "Database already exists"
    else
        gcloud sql databases create retailshelf \
            --instance=$INSTANCE_NAME \
            --project=$GCP_PROJECT_ID
        log_success "Database created"
    fi

    # Get connection name
    CLOUDSQL_CONNECTION=$(gcloud sql instances describe $INSTANCE_NAME \
        --project=$GCP_PROJECT_ID \
        --format='get(connectionName)')

    export CLOUDSQL_INSTANCE=$CLOUDSQL_CONNECTION
    log_success "Database setup complete: $CLOUDSQL_CONNECTION"
}

# Deploy CV Service
deploy_cv_service() {
    log_info "Deploying CV Service to Cloud Run..."

    gcloud builds submit \
        --config=deploy/cloud-run/cloudbuild-cv.yaml \
        --substitutions=_OPENAI_API_KEY="$OPENAI_API_KEY" \
        --project=$GCP_PROJECT_ID \
        .

    # Get CV service URL
    CV_URL=$(gcloud run services describe retailshelf-cv \
        --region=$REGION \
        --project=$GCP_PROJECT_ID \
        --format='get(status.url)')

    export CV_SERVICE_URL=$CV_URL

    log_success "CV Service deployed: $CV_URL"
}

# Deploy API Service
deploy_api_service() {
    log_info "Deploying API Service to Cloud Run..."

    gcloud builds submit \
        --config=deploy/cloud-run/cloudbuild-api.yaml \
        --substitutions=_JWT_SECRET="$JWT_SECRET_KEY",_CV_URL="$CV_SERVICE_URL",_CLOUDSQL_INSTANCE="$CLOUDSQL_INSTANCE" \
        --project=$GCP_PROJECT_ID \
        .

    # Get API service URL
    API_URL=$(gcloud run services describe retailshelf-api \
        --region=$REGION \
        --project=$GCP_PROJECT_ID \
        --format='get(status.url)')

    export API_SERVICE_URL=$API_URL

    log_success "API Service deployed: $API_URL"
}

# Deploy Web Dashboard
deploy_web_dashboard() {
    log_info "Deploying Web Dashboard to Cloud Run..."

    gcloud builds submit \
        --config=deploy/cloud-run/cloudbuild-web.yaml \
        --substitutions=_API_URL="$API_SERVICE_URL" \
        --project=$GCP_PROJECT_ID \
        .

    # Get Web service URL
    WEB_URL=$(gcloud run services describe retailshelf-web \
        --region=$REGION \
        --project=$GCP_PROJECT_ID \
        --format='get(status.url)')

    export WEB_SERVICE_URL=$WEB_URL

    log_success "Web Dashboard deployed: $WEB_URL"
}

# Initialize database
init_database() {
    log_info "Initializing database..."
    log_warning "You'll need to run seed data script manually"
    log_info "Run: ./deploy/cloud-run/seed-database.sh"
}

# Print deployment summary
print_summary() {
    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    log_success "🎉 Deployment Complete!"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""
    echo "📱 Service URLs:"
    echo "   Web Dashboard:  $WEB_SERVICE_URL"
    echo "   API Service:    $API_SERVICE_URL"
    echo "   CV Service:     $CV_SERVICE_URL"
    echo ""
    echo "🔐 Credentials:"
    echo "   JWT Secret:     $JWT_SECRET_KEY"
    echo "   (Save this for future deployments!)"
    echo ""
    echo "📊 Database:"
    echo "   Instance:       $CLOUDSQL_INSTANCE"
    echo "   Database:       retailshelf"
    echo ""
    echo "📝 Next Steps:"
    echo "   1. Initialize database: ./deploy/cloud-run/seed-database.sh"
    echo "   2. Configure mobile app: ./deploy/cloud-run/configure-mobile.sh"
    echo "   3. Visit web dashboard: $WEB_SERVICE_URL"
    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
}

# Main deployment flow
main() {
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "  🚀 RetailShelf Cloud Run Deployment"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""

    check_prerequisites
    get_configuration
    enable_apis
    setup_database
    deploy_cv_service
    deploy_api_service
    deploy_web_dashboard
    init_database
    print_summary
}

# Run main function
main
