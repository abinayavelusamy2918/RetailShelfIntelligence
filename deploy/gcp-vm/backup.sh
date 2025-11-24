#!/bin/bash
# Backup RetailShelf database from GCP VM

PROJECT_ID="${GCP_PROJECT_ID:-retailshelf-prod}"
ZONE="${GCP_ZONE:-us-central1-a}"
VM_NAME="retailshelf-vm"

# Color codes
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

BACKUP_DIR="./backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="metadata_${TIMESTAMP}.db"

mkdir -p "$BACKUP_DIR"

echo -e "${YELLOW}Backing up database...${NC}"

# Download database from VM
gcloud compute scp $VM_NAME:/opt/retailshelf/svc-api/metadata.db \
    "$BACKUP_DIR/$BACKUP_FILE" --zone=$ZONE

# Download uploads folder
echo -e "${YELLOW}Backing up uploads...${NC}"
gcloud compute scp --recurse $VM_NAME:/opt/retailshelf/data/uploads \
    "$BACKUP_DIR/uploads_${TIMESTAMP}/" --zone=$ZONE || echo "No uploads to backup"

echo -e "${GREEN}✓ Backup complete${NC}"
echo "Database: $BACKUP_DIR/$BACKUP_FILE"
echo "Uploads: $BACKUP_DIR/uploads_${TIMESTAMP}/"
