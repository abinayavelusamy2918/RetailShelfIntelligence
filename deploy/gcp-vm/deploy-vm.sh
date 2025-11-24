#!/bin/bash
# GCP VM Deployment Script for RetailShelf (SQLite Version)
# This script creates a VM and deploys all services with Docker Compose

set -e

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
PROJECT_ID="${GCP_PROJECT_ID:-retailshelf-prod}"
ZONE="${GCP_ZONE:-us-central1-a}"
REGION="${GCP_REGION:-us-central1}"
VM_NAME="retailshelf-vm"
MACHINE_TYPE="e2-standard-2"  # 2 vCPU, 8GB RAM
DISK_SIZE="50GB"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}RetailShelf VM Deployment (SQLite)${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Project: $PROJECT_ID"
echo "Zone: $ZONE"
echo "VM Name: $VM_NAME"
echo "Machine: $MACHINE_TYPE"
echo ""

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo -e "${RED}ERROR: gcloud CLI not installed${NC}"
    echo "Install from: https://cloud.google.com/sdk/docs/install"
    exit 1
fi

# Set project
gcloud config set project $PROJECT_ID

# Step 1: Enable required APIs
echo -e "${YELLOW}Step 1: Enabling required APIs...${NC}"
gcloud services enable compute.googleapis.com
echo -e "${GREEN}✓ APIs enabled${NC}"

# Step 2: Create firewall rules
echo -e "${YELLOW}Step 2: Creating firewall rules...${NC}"

# Allow HTTP (port 80) for web dashboard
if ! gcloud compute firewall-rules describe allow-http &> /dev/null; then
    gcloud compute firewall-rules create allow-http \
        --allow=tcp:80 \
        --source-ranges=0.0.0.0/0 \
        --description="Allow HTTP access to web dashboard"
    echo -e "${GREEN}✓ HTTP firewall rule created${NC}"
else
    echo "HTTP firewall rule already exists"
fi

# Allow API (port 8000)
if ! gcloud compute firewall-rules describe allow-api &> /dev/null; then
    gcloud compute firewall-rules create allow-api \
        --allow=tcp:8000 \
        --source-ranges=0.0.0.0/0 \
        --description="Allow API access"
    echo -e "${GREEN}✓ API firewall rule created${NC}"
else
    echo "API firewall rule already exists"
fi

# Allow CV service (port 8002)
if ! gcloud compute firewall-rules describe allow-cv &> /dev/null; then
    gcloud compute firewall-rules create allow-cv \
        --allow=tcp:8002 \
        --source-ranges=0.0.0.0/0 \
        --description="Allow CV service access"
    echo -e "${GREEN}✓ CV firewall rule created${NC}"
else
    echo "CV firewall rule already exists"
fi

# Step 3: Create VM instance
echo -e "${YELLOW}Step 3: Creating VM instance...${NC}"

if gcloud compute instances describe $VM_NAME --zone=$ZONE &> /dev/null; then
    echo -e "${YELLOW}VM $VM_NAME already exists. Delete it first? (y/n)${NC}"
    read -r response
    if [[ "$response" =~ ^[Yy]$ ]]; then
        echo "Deleting existing VM..."
        gcloud compute instances delete $VM_NAME --zone=$ZONE --quiet
    else
        echo "Using existing VM"
        EXISTING_VM=true
    fi
fi

if [ -z "$EXISTING_VM" ]; then
    echo "Creating new VM..."
    gcloud compute instances create $VM_NAME \
        --zone=$ZONE \
        --machine-type=$MACHINE_TYPE \
        --boot-disk-size=$DISK_SIZE \
        --boot-disk-type=pd-standard \
        --image-family=ubuntu-2204-lts \
        --image-project=ubuntu-os-cloud \
        --tags=http-server,https-server \
        --metadata=startup-script='#!/bin/bash
# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh
usermod -aG docker $USER

# Install Docker Compose
curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
chmod +x /usr/local/bin/docker-compose

# Create app directory
mkdir -p /opt/retailshelf
chown -R $USER:$USER /opt/retailshelf
'

    echo -e "${GREEN}✓ VM created${NC}"
    echo "Waiting 30 seconds for VM to boot and install Docker..."
    sleep 30
fi

# Get VM external IP
VM_IP=$(gcloud compute instances describe $VM_NAME --zone=$ZONE --format='get(networkInterfaces[0].accessConfigs[0].natIP)')
echo -e "${GREEN}VM IP: $VM_IP${NC}"

# Step 4: Prepare deployment files
echo -e "${YELLOW}Step 4: Preparing deployment files...${NC}"

# Create temporary directory for deployment files
TEMP_DIR=$(mktemp -d)
cd "$(dirname "$0")/../.."

# Copy necessary files to temp directory
cp -r svc-api svc-cv app-staff-web app-mobile "$TEMP_DIR/"
cp -r infra "$TEMP_DIR/"

# Create .env file
cat > "$TEMP_DIR/.env" <<EOF
# RetailShelf Environment Configuration
OPENAI_API_KEY=${OPENAI_API_KEY:-your-openai-key-here}
CV_SERVICE_URL=http://localhost:8002
API_SERVICE_URL=http://localhost:8000
SQLITE_PATH=./metadata.db
JWT_SECRET_KEY=$(openssl rand -base64 32)
DEBUG=false
EOF

echo -e "${GREEN}✓ Deployment files prepared${NC}"

# Step 5: Upload files to VM
echo -e "${YELLOW}Step 5: Uploading files to VM...${NC}"

# Create archive
cd "$TEMP_DIR"
tar -czf retailshelf.tar.gz *

# Upload to VM
gcloud compute scp retailshelf.tar.gz $VM_NAME:/tmp/ --zone=$ZONE

echo -e "${GREEN}✓ Files uploaded${NC}"

# Step 6: Deploy on VM
echo -e "${YELLOW}Step 6: Deploying application...${NC}"

gcloud compute ssh $VM_NAME --zone=$ZONE --command="
set -e

# Extract files
cd /opt/retailshelf
sudo tar -xzf /tmp/retailshelf.tar.gz
sudo chown -R \$USER:\$USER /opt/retailshelf

# Ensure user is in docker group and restart session
sudo usermod -aG docker \$USER

# Copy current database if exists
if [ -f /opt/retailshelf/svc-api/metadata.db ]; then
    echo 'Backing up existing database...'
    cp /opt/retailshelf/svc-api/metadata.db /opt/retailshelf/svc-api/metadata.db.backup
fi

# Stop existing containers (use sudo for first run)
cd /opt/retailshelf/infra
sudo docker-compose down || true

# Build and start services (use sudo for first run)
sudo docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build

# Wait for services to start
echo 'Waiting for services to start...'
sleep 10

# Check service status
sudo docker-compose ps

echo 'Deployment complete!'
"

echo -e "${GREEN}✓ Application deployed${NC}"

# Clean up temp directory
rm -rf "$TEMP_DIR"

# Step 7: Verify deployment
echo -e "${YELLOW}Step 7: Verifying deployment...${NC}"

sleep 5

# Test API
echo "Testing API service..."
if curl -s http://$VM_IP:8000/health | grep -q "healthy"; then
    echo -e "${GREEN}✓ API service is healthy${NC}"
else
    echo -e "${RED}✗ API service not responding${NC}"
fi

# Test CV service
echo "Testing CV service..."
if curl -s http://$VM_IP:8002/health | grep -q "healthy"; then
    echo -e "${GREEN}✓ CV service is healthy${NC}"
else
    echo -e "${RED}✗ CV service not responding${NC}"
fi

# Test Web dashboard
echo "Testing web dashboard..."
if curl -s -o /dev/null -w "%{http_code}" http://$VM_IP | grep -q "200"; then
    echo -e "${GREEN}✓ Web dashboard is accessible${NC}"
else
    echo -e "${RED}✗ Web dashboard not responding${NC}"
fi

# Summary
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Deployment Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${BLUE}Service URLs:${NC}"
echo "  Web Dashboard: http://$VM_IP"
echo "  API Service:   http://$VM_IP:8000"
echo "  CV Service:    http://$VM_IP:8002"
echo ""
echo -e "${BLUE}API Endpoints:${NC}"
echo "  Health:  http://$VM_IP:8000/health"
echo "  Login:   http://$VM_IP:8000/auth/login"
echo "  Scans:   http://$VM_IP:8000/scans"
echo ""
echo -e "${BLUE}Management Commands:${NC}"
echo "  SSH to VM:       gcloud compute ssh $VM_NAME --zone=$ZONE"
echo "  View logs:       ./deploy/gcp-vm/logs.sh"
echo "  Restart services: ./deploy/gcp-vm/restart.sh"
echo "  Backup database: ./deploy/gcp-vm/backup.sh"
echo ""
echo -e "${YELLOW}Next Steps:${NC}"
echo "1. Update mobile app API URL to: http://$VM_IP:8000"
echo "2. Test the application at: http://$VM_IP"
echo "3. Configure custom domain (optional): ./deploy/gcp-vm/setup-domain.sh"
echo ""
echo -e "${YELLOW}Important:${NC}"
echo "- Remember to set OPENAI_API_KEY in /opt/retailshelf/.env on the VM"
echo "- Database is stored in /opt/retailshelf/svc-api/metadata.db"
echo "- Uploads are stored in /opt/retailshelf/data/uploads"
echo ""
