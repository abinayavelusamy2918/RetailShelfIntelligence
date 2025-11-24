# 📁 GCP VM Deployment - File Index

This directory contains everything you need to deploy and manage your RetailShelf Intelligence Platform on Google Cloud Platform.

## 🚀 Quick Start Files

### [QUICKSTART.md](QUICKSTART.md)
**Start here!** Step-by-step guide to deploy your entire platform to GCP in 30 minutes.

**What it covers:**
- Prerequisites checklist
- Environment configuration
- Deployment steps
- Mobile app setup
- Testing and verification

**Time to deploy**: ~30 minutes

---

## 📖 Documentation

### [README.md](README.md)
Comprehensive deployment documentation with detailed explanations.

**What it covers:**
- Detailed deployment instructions
- Management commands reference
- File locations on VM
- Security configuration
- Custom domain setup
- Cost estimation
- Monitoring and troubleshooting
- Database management
- Upgrade paths

**When to use**: For detailed information, troubleshooting, or advanced configuration

### [MOBILE-APP-SETUP.md](MOBILE-APP-SETUP.md)
Complete guide for configuring and deploying the mobile app after GCP deployment.

**What it covers:**
- Mobile app configuration
- Expo development workflow
- Testing on iOS/Android
- Production deployment options
- App Store/Play Store submission
- Troubleshooting mobile issues
- Environment-specific configurations

**Time to configure**: ~7-10 minutes

---

## 🛠️ Deployment Scripts

### [deploy-vm.sh](deploy-vm.sh) ⭐
**Main deployment script** - Deploys entire platform to GCP VM with SQLite.

**What it does:**
- Creates firewall rules (ports 80, 8000, 8002)
- Launches VM (e2-standard-2: 2 vCPU, 8GB RAM, 50GB disk)
- Installs Docker and Docker Compose
- Uploads application code
- Builds and starts all services
- Verifies deployment health
- Outputs service URLs

**Usage:**
```bash
export GCP_PROJECT_ID="your-project-id"
export OPENAI_API_KEY="sk-proj-your-key"
./deploy/gcp-vm/deploy-vm.sh
```

**Time**: ~15-20 minutes

### [configure-mobile-app.sh](configure-mobile-app.sh)
**Automatic mobile app configuration** - Updates mobile app to connect to GCP VM.

**What it does:**
- Gets VM IP automatically
- Tests API connectivity
- Updates mobile app config file
- Creates backup of original config
- Shows next steps

**Usage:**
```bash
./deploy/gcp-vm/configure-mobile-app.sh
```

**Time**: ~30 seconds

---

## 📊 Management Scripts

### [logs.sh](logs.sh)
View logs from any service or all services.

**Usage:**
```bash
# View all logs
./deploy/gcp-vm/logs.sh

# View specific service
./deploy/gcp-vm/logs.sh svc-api
./deploy/gcp-vm/logs.sh svc-cv
./deploy/gcp-vm/logs.sh app-staff-web
```

### [restart.sh](restart.sh)
Restart all services on the VM.

**Usage:**
```bash
./deploy/gcp-vm/restart.sh
```

**Time**: ~30 seconds

### [backup.sh](backup.sh)
Backup database and uploads from VM to local machine.

**What it backs up:**
- SQLite database (`metadata.db`)
- Uploaded images/videos
- Saves to `./backups/` directory with timestamp

**Usage:**
```bash
./deploy/gcp-vm/backup.sh
```

**Time**: ~1-2 minutes (depends on upload size)

---

## 📂 Deployment Architecture

### What Gets Deployed

| Component | Technology | Port | Deployment |
|-----------|-----------|------|------------|
| **app-staff-web** | React + Vite + Nginx | 80 | Docker container |
| **svc-api** | Python + Flask | 8000 | Docker container |
| **svc-cv** | Python + YOLO + VLM | 8002 | Docker container |
| **Database** | SQLite | - | File on VM |
| **Uploads** | Local storage | - | Directory on VM |

### VM Specifications

- **Instance Type**: e2-standard-2
- **vCPUs**: 2
- **RAM**: 8 GB
- **Disk**: 50 GB Standard Persistent Disk
- **OS**: Ubuntu 20.04 LTS
- **Region**: us-central1-a (configurable)

### File Locations on VM

| Data | Location |
|------|----------|
| Application code | `/opt/retailshelf/` |
| SQLite database | `/opt/retailshelf/svc-api/metadata.db` |
| Uploaded images/videos | `/opt/retailshelf/data/uploads/` |
| YOLO model weights | `/opt/retailshelf/svc-cv/runs/` |
| Environment config | `/opt/retailshelf/.env` |
| Docker Compose | `/opt/retailshelf/infra/` |

---

## 💰 Cost Estimate

| Resource | Monthly Cost |
|----------|--------------|
| e2-standard-2 VM | ~$49 |
| 50GB Persistent Disk | ~$2 |
| Static External IP | ~$7 |
| Network Traffic | ~$5-20 |
| **Total Infrastructure** | **~$65-80** |
| OpenAI API (variable) | Depends on usage |

---

## 🔄 Typical Workflows

### First-Time Deployment

```bash
# 1. Set environment variables
export GCP_PROJECT_ID="your-project-id"
export OPENAI_API_KEY="sk-proj-your-key"

# 2. Deploy to GCP
./deploy/gcp-vm/deploy-vm.sh

# 3. Configure mobile app
./deploy/gcp-vm/configure-mobile-app.sh

# 4. Start mobile app
cd app-mobile
npx expo start
```

**Total time**: ~30 minutes

### Daily Operations

```bash
# View logs
./deploy/gcp-vm/logs.sh

# Restart services (if needed)
./deploy/gcp-vm/restart.sh

# Backup data (recommended: daily)
./deploy/gcp-vm/backup.sh
```

### Code Updates

```bash
# 1. Make code changes locally
# 2. Re-run deployment (preserves database and uploads)
./deploy/gcp-vm/deploy-vm.sh
```

**Time**: ~10 minutes (faster than initial deployment)

---

## 🔍 Troubleshooting Quick Reference

| Issue | Solution |
|-------|----------|
| Can't access web dashboard | Check firewall rules: `gcloud compute firewall-rules list` |
| Services not starting | View logs: `./deploy/gcp-vm/logs.sh` |
| Mobile app can't connect | Run: `./deploy/gcp-vm/configure-mobile-app.sh` |
| Database locked errors | Consider migrating to PostgreSQL (see README.md) |
| Out of disk space | Resize disk or clean up: `docker system prune -a` |

**Full troubleshooting guide**: [README.md - Troubleshooting](README.md#troubleshooting)

---

## 📞 Getting Help

1. **Check documentation**:
   - [QUICKSTART.md](QUICKSTART.md) - Fast deployment
   - [README.md](README.md) - Comprehensive guide
   - [MOBILE-APP-SETUP.md](MOBILE-APP-SETUP.md) - Mobile app help

2. **View logs**:
   ```bash
   ./deploy/gcp-vm/logs.sh
   ```

3. **Check VM status**:
   - Visit [GCP Console](https://console.cloud.google.com/compute/instances)
   - Click on `retailshelf-vm`

4. **SSH to VM for debugging**:
   ```bash
   gcloud compute ssh retailshelf-vm --zone=us-central1-a
   ```

---

## 🚀 Next Steps After Deployment

- [ ] Test all features (web dashboard, mobile app, camera, uploads)
- [ ] Set up daily backups (cron job for `backup.sh`)
- [ ] Configure custom domain and HTTPS (optional)
- [ ] Monitor costs in GCP Console
- [ ] Share Expo QR code with team for mobile testing
- [ ] Plan for production: PostgreSQL migration, monitoring, scaling

---

## 📋 Prerequisites Reminder

Before deploying, ensure you have:

- ✅ Google Cloud Account with billing enabled
- ✅ gcloud CLI installed and authenticated
- ✅ OpenAI API Key
- ✅ GCP Project ID
- ✅ Expo CLI (for mobile app): `npm install -g expo-cli`

---

## 📄 File Checklist

This directory contains:

- ✅ **QUICKSTART.md** - Quick start guide
- ✅ **README.md** - Comprehensive documentation
- ✅ **MOBILE-APP-SETUP.md** - Mobile app guide
- ✅ **INDEX.md** - This file
- ✅ **deploy-vm.sh** - Main deployment script
- ✅ **configure-mobile-app.sh** - Mobile config script
- ✅ **logs.sh** - View logs
- ✅ **restart.sh** - Restart services
- ✅ **backup.sh** - Backup data

---

**Ready to deploy?** Start with [QUICKSTART.md](QUICKSTART.md)!

**Questions?** Check [README.md](README.md) for detailed documentation.

**Happy deploying! 🎉**
