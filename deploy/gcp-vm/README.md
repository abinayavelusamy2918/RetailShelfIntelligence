# RetailShelf GCP VM Deployment (SQLite)

This deployment method uses a single Google Compute Engine VM with SQLite database. Perfect for demos, testing, and small-scale production deployments.

## 📋 Prerequisites

1. **Google Cloud Account** with billing enabled
2. **gcloud CLI** installed: https://cloud.google.com/sdk/docs/install
3. **OpenAI API Key** for CV service

## 🚀 Quick Deployment (30 minutes)

### Step 1: Configure Environment

```bash
# Set your GCP project ID
export GCP_PROJECT_ID="your-project-id"

# Set your OpenAI API key
export OPENAI_API_KEY="sk-proj-your-key-here"

# Optional: Customize zone
export GCP_ZONE="us-central1-a"
```

### Step 2: Deploy to GCP

```bash
# Make scripts executable
chmod +x deploy/gcp-vm/*.sh

# Run deployment
./deploy/gcp-vm/deploy-vm.sh
```

This will:
- ✅ Create firewall rules
- ✅ Launch a VM (e2-standard-2: 2 vCPU, 8GB RAM, 50GB disk)
- ✅ Install Docker and Docker Compose
- ✅ Build and deploy all services
- ✅ Configure networking

**Deployment time: ~10-15 minutes**

### Step 3: Access Your Application

After deployment completes, you'll see:

```
Service URLs:
  Web Dashboard: http://YOUR_VM_IP
  API Service:   http://YOUR_VM_IP:8000
  CV Service:    http://YOUR_VM_IP:8002
```

Visit `http://YOUR_VM_IP` to access the staff dashboard!

## 📱 Mobile App Configuration

Update your mobile app to point to the VM:

```javascript
// app-mobile/config.js
export const API_URL = 'http://YOUR_VM_IP:8000';
```

Rebuild and deploy your mobile app.

## 🛠️ Management Commands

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
# Download database and uploads to local machine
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

# Check Docker containers
cd /opt/retailshelf/infra
docker-compose ps

# View logs
docker-compose logs -f svc-api
```

## 📁 File Locations on VM

| Data | Location |
|------|----------|
| Application code | `/opt/retailshelf/` |
| SQLite database | `/opt/retailshelf/svc-api/metadata.db` |
| Uploaded images/videos | `/opt/retailshelf/data/uploads/` |
| YOLO model weights | `/opt/retailshelf/svc-cv/runs/` |
| Environment config | `/opt/retailshelf/.env` |
| Docker Compose | `/opt/retailshelf/infra/` |

## 🔒 Security Configuration

### Update OpenAI API Key
```bash
# SSH to VM
gcloud compute ssh retailshelf-vm --zone=us-central1-a

# Edit .env file
cd /opt/retailshelf
nano .env

# Update OPENAI_API_KEY
# Save and restart services
cd infra
docker-compose down
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

### Update JWT Secret
The JWT secret is auto-generated during deployment. To change it:

```bash
# Generate new secret
NEW_SECRET=$(openssl rand -base64 32)

# Update .env on VM
ssh to VM and edit /opt/retailshelf/.env
```

## 🌐 Custom Domain Setup

To use a custom domain (e.g., `retailshelf.yourdomain.com`):

### Option 1: DNS A Record
1. Get VM external IP: `gcloud compute instances describe retailshelf-vm --zone=us-central1-a --format='get(networkInterfaces[0].accessConfigs[0].natIP)'`
2. Add DNS A record pointing to this IP
3. Access via `http://yourdomain.com`

### Option 2: Cloud Load Balancer + HTTPS (Recommended for Production)
```bash
# Reserve static IP
gcloud compute addresses create retailshelf-ip --global

# Set up HTTPS load balancer
./deploy/gcp-vm/setup-https.sh yourdomain.com
```

## 💰 Cost Estimation

| Resource | Specs | Monthly Cost |
|----------|-------|--------------|
| e2-standard-2 VM | 2 vCPU, 8GB RAM | ~$49 |
| 50GB Standard Persistent Disk | | ~$2 |
| External IP | Static | ~$7 |
| Outbound Traffic | 1GB+ free, then $0.12/GB | ~$5-20 |
| **Total** | | **~$65-80/month** |

**OpenAI API costs are additional** and depend on usage.

## 📊 Monitoring

### Check VM Metrics
- Visit [GCP Console > Compute Engine > VM instances](https://console.cloud.google.com/compute/instances)
- Click on `retailshelf-vm`
- View CPU, memory, disk, network metrics

### Application Logs
```bash
# View all logs
./deploy/gcp-vm/logs.sh

# View specific service logs
docker-compose logs -f svc-api
docker-compose logs -f svc-cv
```

## 🔄 Updates and Redeploy

To deploy code changes:

```bash
# 1. Update your code locally
# 2. Re-run deployment
./deploy/gcp-vm/deploy-vm.sh

# The script will:
# - Upload new code
# - Rebuild Docker images
# - Restart services
# - Preserve database and uploads
```

## 🗄️ Database Management

### Backup
```bash
# Automated backup to local machine
./deploy/gcp-vm/backup.sh
```

### Manual Backup (on VM)
```bash
# SSH to VM
cd /opt/retailshelf/svc-api

# Create backup
cp metadata.db metadata.db.backup-$(date +%Y%m%d)
```

### Restore
```bash
# SSH to VM
cd /opt/retailshelf/svc-api

# Stop services
cd ../infra
docker-compose down

# Restore backup
cp metadata.db.backup-YYYYMMDD metadata.db

# Start services
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

## 🚨 Troubleshooting

### Services not starting
```bash
# SSH to VM
gcloud compute ssh retailshelf-vm --zone=us-central1-a

# Check Docker status
sudo systemctl status docker

# View container logs
cd /opt/retailshelf/infra
docker-compose logs

# Restart services
docker-compose down
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

### Can't access web dashboard
1. Check firewall rules: `gcloud compute firewall-rules list`
2. Check VM external IP: `gcloud compute instances describe retailshelf-vm --format='get(networkInterfaces[0].accessConfigs[0].natIP)'`
3. Check if port 80 is listening: `docker-compose ps`

### Database locked errors
- SQLite can only handle one write at a time
- If you see frequent "database is locked" errors, consider migrating to PostgreSQL
- Run: `./deploy/gcp-vm/migrate-to-postgres.sh`

### Out of disk space
```bash
# SSH to VM
df -h

# Clean up Docker images
docker system prune -a

# Increase disk size (requires VM restart)
gcloud compute disks resize retailshelf-vm --size=100GB --zone=us-central1-a
```

## 🔼 Upgrade to PostgreSQL

When you're ready for production-scale deployment:

```bash
# Run migration script
./deploy/gcp-vm/migrate-to-postgres.sh

# This will:
# - Export SQLite data
# - Create Cloud SQL PostgreSQL instance
# - Migrate data
# - Update application configuration
# - Redeploy services
```

## 🗑️ Cleanup

To delete all resources:

```bash
# Delete VM
gcloud compute instances delete retailshelf-vm --zone=us-central1-a

# Delete firewall rules
gcloud compute firewall-rules delete allow-http allow-api allow-cv
```

## 📞 Support

For issues or questions:
1. Check logs: `./deploy/gcp-vm/logs.sh`
2. Review this README
3. Check GCP Console for VM status
4. SSH to VM and investigate: `gcloud compute ssh retailshelf-vm`

---

**Happy deploying! 🚀**
