#!/bin/bash
# Complete Cloud SQL Setup and Migration Script
# This script:
# 1. Creates Cloud SQL database
# 2. Initializes schema
# 3. Migrates data from local SQLite
# 4. Updates API configuration

set -e

PROJECT_ID="${GCP_PROJECT_ID:-jovial-evening-479108-e1}"
REGION="asia-southeast1"
INSTANCE_NAME="retailshelf-db"
DATABASE_NAME="retailshelf"
DB_PASSWORD="RetailShelf2024!"

echo "========================================="
echo "Cloud SQL Setup & Migration"
echo "========================================="
echo ""
echo "Project: $PROJECT_ID"
echo "Region: $REGION"
echo "Instance: $INSTANCE_NAME"
echo ""

# Step 1: Check if instance is ready
echo "1️⃣  Checking Cloud SQL instance status..."
INSTANCE_STATUS=$(gcloud sql instances describe $INSTANCE_NAME \
  --project=$PROJECT_ID \
  --format='value(state)' 2>/dev/null || echo "NOT_FOUND")

if [ "$INSTANCE_STATUS" = "NOT_FOUND" ]; then
  echo "❌ Cloud SQL instance not found!"
  echo "Please wait for instance creation to complete."
  exit 1
elif [ "$INSTANCE_STATUS" != "RUNNABLE" ]; then
  echo "⏳ Instance status: $INSTANCE_STATUS"
  echo "Waiting for instance to become RUNNABLE..."
  gcloud sql operations wait $(gcloud sql operations list \
    --instance=$INSTANCE_NAME \
    --project=$PROJECT_ID \
    --limit=1 \
    --format='value(name)') \
    --project=$PROJECT_ID
fi

echo "✅ Cloud SQL instance is RUNNABLE"

# Step 2: Create database
echo ""
echo "2️⃣  Creating database '$DATABASE_NAME'..."
gcloud sql databases create $DATABASE_NAME \
  --instance=$INSTANCE_NAME \
  --project=$PROJECT_ID 2>/dev/null || echo "Database already exists"
echo "✅ Database ready"

# Step 3: Get connection info
echo ""
echo "3️⃣  Getting connection information..."
CONNECTION_NAME=$(gcloud sql instances describe $INSTANCE_NAME \
  --project=$PROJECT_ID \
  --format='value(connectionName)')
echo "Connection name: $CONNECTION_NAME"

# Step 4: Set up gcloud authentication
echo ""
echo "4️⃣  Setting up authentication..."
gcloud auth application-default login --quiet 2>/dev/null || echo "Using existing credentials"

# Step 5: Initialize schema
echo ""
echo "5️⃣  Initializing PostgreSQL schema..."
cd "$(dirname "$0")/../svc-api"

# Install Python dependencies for migration
echo "Installing migration dependencies..."
source venv/bin/activate 2>/dev/null || python3 -m venv venv && source venv/bin/activate
pip install -q cloud-sql-python-connector[pg8000] psycopg2-binary 2>/dev/null || echo "Dependencies already installed"

# Run schema initialization
cat > /tmp/init_schema.py <<'EOF'
import sys
sys.path.insert(0, '.')
from database.db_postgres import db, init_db

print("Initializing schema...")
try:
    init_db()
    print("✅ Schema initialized successfully")
except Exception as e:
    print(f"❌ Schema initialization failed: {e}")
    sys.exit(1)
EOF

python3 /tmp/init_schema.py
echo "✅ Schema initialized"

# Step 6: Migrate data
echo ""
echo "6️⃣  Migrating data from SQLite to Cloud SQL..."
echo "This will preserve all your existing data:"
echo "  - 11,700+ sales transactions"
echo "  - 361 detections"
echo "  - 276 actions"
echo "  - 149 violations"
echo "  - 31 scans"
echo "  - Users, stores, planograms, etc."
echo ""

python3 migrate_to_cloudsql.py

echo ""
echo "========================================="
echo "✅ Cloud SQL Setup Complete!"
echo "========================================="
echo ""
echo "Connection Details:"
echo "  Instance: $CONNECTION_NAME"
echo "  Database: $DATABASE_NAME"
echo "  User: postgres"
echo ""
echo "Environment Variables for Cloud Run:"
echo "  USE_CLOUD_SQL=true"
echo "  CLOUD_SQL_INSTANCE=$CONNECTION_NAME"
echo "  DB_NAME=$DATABASE_NAME"
echo "  DB_USER=postgres"
echo "  DB_PASSWORD=$DB_PASSWORD"
echo ""
echo "Next step: Deploy API with Cloud SQL"
echo "  ./deploy/DEPLOY_API_CLOUDSQL.sh"
echo ""
