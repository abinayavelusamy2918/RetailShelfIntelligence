#!/bin/bash
# Restart RetailShelf services on GCP VM

PROJECT_ID="${GCP_PROJECT_ID:-retailshelf-prod}"
ZONE="${GCP_ZONE:-us-central1-a}"
VM_NAME="retailshelf-vm"

# Color codes
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}Restarting RetailShelf services...${NC}"

gcloud compute ssh $VM_NAME --zone=$ZONE --command="
    cd /opt/retailshelf/infra
    docker-compose down
    docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
    echo 'Waiting for services to start...'
    sleep 10
    docker-compose ps
"

echo -e "${GREEN}✓ Services restarted${NC}"
