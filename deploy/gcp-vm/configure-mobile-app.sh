#!/bin/bash
# Configure mobile app to connect to GCP VM

PROJECT_ID="${GCP_PROJECT_ID:-retailshelf-prod}"
ZONE="${GCP_ZONE:-us-central1-a}"
VM_NAME="retailshelf-vm"

# Color codes
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Mobile App Configuration for GCP${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Step 1: Get VM IP
echo -e "${YELLOW}Step 1: Getting VM IP address...${NC}"
VM_IP=$(gcloud compute instances describe $VM_NAME \
    --zone=$ZONE \
    --format='get(networkInterfaces[0].accessConfigs[0].natIP)')

if [ -z "$VM_IP" ]; then
    echo -e "${RED}✗ Failed to get VM IP address${NC}"
    echo "Make sure the VM is deployed and running."
    exit 1
fi

echo -e "${GREEN}✓ VM IP: $VM_IP${NC}"
echo ""

# Step 2: Test API connectivity
echo -e "${YELLOW}Step 2: Testing API connectivity...${NC}"
if curl -s -f "http://$VM_IP:8000/health" > /dev/null; then
    echo -e "${GREEN}✓ API is accessible${NC}"
else
    echo -e "${RED}✗ Warning: API not responding at http://$VM_IP:8000/health${NC}"
    echo "The API might be starting up. Check logs: ./deploy/gcp-vm/logs.sh"
fi
echo ""

# Step 3: Update mobile app config
echo -e "${YELLOW}Step 3: Updating mobile app configuration...${NC}"

CONFIG_FILE="app-mobile/src/config/api.ts"

if [ ! -f "$CONFIG_FILE" ]; then
    echo -e "${RED}✗ Config file not found: $CONFIG_FILE${NC}"
    exit 1
fi

# Create backup
cp "$CONFIG_FILE" "$CONFIG_FILE.backup"
echo -e "${GREEN}✓ Created backup: $CONFIG_FILE.backup${NC}"

# Update the BASE_URL
sed -i.tmp "s|BASE_URL: 'http://[^']*'|BASE_URL: 'http://$VM_IP:8000'|g" "$CONFIG_FILE"
rm "$CONFIG_FILE.tmp"

echo -e "${GREEN}✓ Updated BASE_URL to: http://$VM_IP:8000${NC}"
echo ""

# Step 4: Show updated config
echo -e "${YELLOW}Step 4: Verifying configuration...${NC}"
echo -e "${BLUE}Current API configuration:${NC}"
grep -A 4 "export const API_CONFIG" "$CONFIG_FILE" | head -5
echo ""

# Step 5: Instructions
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Configuration Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${BLUE}Your mobile app is now configured to use:${NC}"
echo "  API URL: http://$VM_IP:8000"
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo ""
echo "1. Start the Expo development server:"
echo "   cd app-mobile"
echo "   npx expo start"
echo ""
echo "2. Scan the QR code with Expo Go app on your phone"
echo ""
echo "3. Login with test credentials:"
echo "   Email: staff.sg001@retail.com"
echo "   Password: password123"
echo ""
echo -e "${BLUE}Troubleshooting:${NC}"
echo "• If connection fails, check firewall: gcloud compute firewall-rules list"
echo "• View API logs: ./deploy/gcp-vm/logs.sh svc-api"
echo "• Restart services: ./deploy/gcp-vm/restart.sh"
echo ""
echo -e "${BLUE}Documentation:${NC}"
echo "• Full mobile setup guide: deploy/gcp-vm/MOBILE-APP-SETUP.md"
echo ""
