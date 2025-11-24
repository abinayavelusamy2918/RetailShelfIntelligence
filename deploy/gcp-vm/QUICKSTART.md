# 🚀 Quick Start: Deploy RetailShelf to GCP in 30 Minutes

This guide will get your RetailShelf Intelligence Platform running on Google Cloud Platform with minimal configuration.

## Prerequisites Checklist

Before you begin, make sure you have:

- [ ] **Google Cloud Account** with billing enabled
- [ ] **gcloud CLI** installed ([Install here](https://cloud.google.com/sdk/docs/install))
- [ ] **OpenAI API Key** (for CV service)
- [ ] Authenticated with gcloud: `gcloud auth login`

## Step 1: Configure (2 minutes)

Open your terminal and set these environment variables:

```bash
# REQUIRED: Your GCP project ID
export GCP_PROJECT_ID="your-project-id"

# REQUIRED: Your OpenAI API key
export OPENAI_API_KEY="sk-proj-your-key-here"

# OPTIONAL: Customize zone (default: us-central1-a)
export GCP_ZONE="us-central1-a"
```

**💡 Tip**: Find your project ID at https://console.cloud.google.com/

## Step 2: Deploy (15-20 minutes)

Navigate to your project directory and run:

```bash
cd /Users/abinayavelusamy/Documents/AI\ Hackathon/RetailShelf

# Deploy everything
./deploy/gcp-vm/deploy-vm.sh
```

This single command will:
- ✅ Create firewall rules for web access
- ✅ Launch a VM (2 vCPU, 8GB RAM, 50GB disk)
- ✅ Install Docker and Docker Compose
- ✅ Upload and build all services
- ✅ Start the application
- ✅ Verify deployment

**☕ Grab a coffee** - this takes about 15-20 minutes.

## Step 3: Access Your Application (1 minute)

After deployment completes, you'll see:

```
========================================
Deployment Complete!
========================================

Service URLs:
  Web Dashboard: http://YOUR_VM_IP
  API Service:   http://YOUR_VM_IP:8000
  CV Service:    http://YOUR_VM_IP:8002
```

**Access the staff dashboard**: Open `http://YOUR_VM_IP` in your browser!

### Default Login Credentials

**Store Manager:**
- Email: `manager@retail.com`
- Password: `password123`

**Store Staff:**
- Email: `staff.sg001@retail.com`
- Password: `password123`

## Step 4: Configure Mobile App (2 minutes)

**Option A: Automatic Configuration (Recommended)**

Run the automatic configuration script:

```bash
./deploy/gcp-vm/configure-mobile-app.sh
```

This will:
- ✅ Get your VM IP automatically
- ✅ Test API connectivity
- ✅ Update mobile app configuration
- ✅ Show next steps

**Option B: Manual Configuration**

Edit the mobile app config file:

```bash
nano app-mobile/src/config/api.ts
```

Update the BASE_URL with your VM IP:

```typescript
export const API_CONFIG = {
  BASE_URL: 'http://YOUR_VM_IP:8000',  // Replace with actual VM IP
  TIMEOUT: 180000,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
};
```

## Step 5: Test Mobile App (3 minutes)

Start the Expo development server:

```bash
cd app-mobile
npx expo start
```

On your phone:
1. Install **Expo Go** (App Store or Play Store)
2. Scan the QR code from the terminal
3. Login with test credentials
4. Test camera and upload features

📖 **Detailed mobile app guide**: [MOBILE-APP-SETUP.md](MOBILE-APP-SETUP.md)

## 🎉 You're Done!

Your RetailShelf platform is now running in the cloud!

---

## Common Management Tasks

### View Logs

```bash
# All services
./deploy/gcp-vm/logs.sh

# Specific service
./deploy/gcp-vm/logs.sh svc-api
./deploy/gcp-vm/logs.sh svc-cv
./deploy/gcp-vm/logs.sh app-staff-web
```

### Restart Services

```bash
./deploy/gcp-vm/restart.sh
```

### Backup Database

```bash
# Download database and uploads to ./backups/
./deploy/gcp-vm/backup.sh
```

### SSH to VM

```bash
gcloud compute ssh retailshelf-vm --zone=us-central1-a
```

### Check Service Status

```bash
# SSH to VM first
gcloud compute ssh retailshelf-vm --zone=us-central1-a

# View Docker containers
cd /opt/retailshelf/infra
docker-compose ps

# View logs
docker-compose logs -f
```

---

## Troubleshooting

### ❌ "Permission denied" error

Make sure scripts are executable:

```bash
chmod +x deploy/gcp-vm/*.sh
```

### ❌ "Project not found" error

Set your GCP project ID:

```bash
export GCP_PROJECT_ID="your-actual-project-id"
gcloud config set project $GCP_PROJECT_ID
```

### ❌ "Billing not enabled" error

Enable billing at: https://console.cloud.google.com/billing

### ❌ Can't access web dashboard

1. Check VM is running: `gcloud compute instances list`
2. Check firewall rules: `gcloud compute firewall-rules list`
3. Get VM IP: `gcloud compute instances describe retailshelf-vm --format='get(networkInterfaces[0].accessConfigs[0].natIP)'`
4. Try accessing: `http://YOUR_VM_IP`

### ❌ Services not starting

SSH to VM and check logs:

```bash
gcloud compute ssh retailshelf-vm --zone=us-central1-a
cd /opt/retailshelf/infra
docker-compose logs
```

---

## What Gets Deployed?

| Service | Description | Port | URL |
|---------|-------------|------|-----|
| **app-staff-web** | Web dashboard (React + Nginx) | 80 | http://YOUR_VM_IP |
| **svc-api** | Main API (Python + Flask) | 8000 | http://YOUR_VM_IP:8000 |
| **svc-cv** | Computer Vision (YOLO + VLM) | 8002 | http://YOUR_VM_IP:8002 |

**Database**: SQLite at `/opt/retailshelf/svc-api/metadata.db`
**Uploads**: Stored at `/opt/retailshelf/data/uploads/`
**YOLO Models**: Stored at `/opt/retailshelf/svc-cv/runs/`

---

## Monthly Costs

| Resource | Cost |
|----------|------|
| VM (e2-standard-2) | ~$49 |
| 50GB Disk | ~$2 |
| Static IP | ~$7 |
| Network Traffic | ~$5-20 |
| **Total** | **~$65-80/month** |

**Plus**: OpenAI API costs (depends on usage)

---

## Next Steps

- [ ] Set up custom domain: See [README.md](README.md#custom-domain-setup)
- [ ] Configure HTTPS: `./deploy/gcp-vm/setup-https.sh yourdomain.com`
- [ ] Schedule backups: Add cron job for `./deploy/gcp-vm/backup.sh`
- [ ] Monitor costs: https://console.cloud.google.com/billing
- [ ] Scale up: When ready, migrate to PostgreSQL for production

---

## Need Help?

📖 **Full Documentation**: See [README.md](README.md)
🔍 **Check Logs**: `./deploy/gcp-vm/logs.sh`
💬 **GCP Console**: https://console.cloud.google.com/

**Happy deploying! 🎊**
