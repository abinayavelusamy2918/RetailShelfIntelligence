#!/bin/bash
# View logs from RetailShelf services on GCP VM

PROJECT_ID="${GCP_PROJECT_ID:-retailshelf-prod}"
ZONE="${GCP_ZONE:-us-central1-a}"
VM_NAME="retailshelf-vm"

# Color codes
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

SERVICE="${1:-all}"

echo -e "${GREEN}Viewing logs for: $SERVICE${NC}"
echo ""

if [ "$SERVICE" = "all" ]; then
    gcloud compute ssh $VM_NAME --zone=$ZONE --command="
        cd /opt/retailshelf/infra
        docker-compose logs --tail=100 -f
    "
else
    gcloud compute ssh $VM_NAME --zone=$ZONE --command="
        cd /opt/retailshelf/infra
        docker-compose logs --tail=100 -f $SERVICE
    "
fi
