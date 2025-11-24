# RetailShelf Cloud Run - Quick Start Guide

Get your RetailShelf platform running on Google Cloud Run in 20 minutes!

## 🎯 Prerequisites (5 minutes)

1. **Google Cloud Account** - [Sign up here](https://cloud.google.com/free) (includes $300 free credit)
2. **gcloud CLI** - [Install guide](https://cloud.google.com/sdk/docs/install)
3. **OpenAI API Key** - [Get from OpenAI](https://platform.openai.com/api-keys)

## 🚀 Deploy in 3 Steps

### Step 1: Set Environment Variables (1 minute)

```bash
# Navigate to project root
cd /path/to/RetailShelf

# Set your GCP project ID (create one at console.cloud.google.com)
export GCP_PROJECT_ID="your-project-id"

# Set your OpenAI API key
export OPENAI_API_KEY="sk-proj-your-key-here"
```

### Step 2: Deploy (15 minutes)

```bash
# Run the deployment script
./deploy/cloud-run/deploy.sh
```

This will automatically:
- ✅ Enable required GCP APIs
- ✅ Create PostgreSQL database
- ✅ Build Docker images
- ✅ Deploy all 3 services (Web, API, CV)
- ✅ Configure networking

**Sit back and relax! The script will handle everything.**

### Step 3: Initialize Database (2 minutes)

```bash
# Seed the database with sample data
./deploy/cloud-run/seed-database.sh
```

## ✨ You're Done!

After deployment completes, you'll see:

```
🎉 Deployment Complete!

📱 Service URLs:
   Web Dashboard:  https://retailshelf-web-abc123-uc.a.run.app
   API Service:    https://retailshelf-api-xyz789-uc.a.run.app
   CV Service:     https://retailshelf-cv-def456-uc.a.run.app

🔐 Default Credentials:
   Email:    manager@retail.com
   Password: manager123
```

**Visit your Web Dashboard URL to start using RetailShelf!**

## 📱 Configure Mobile App (Optional)

```bash
# Update mobile app configuration
./deploy/cloud-run/configure-mobile.sh

# Rebuild mobile app
cd app-mobile
npm run build
npx expo start
```

## 💰 Cost Estimate

| Resource | Monthly Cost |
|----------|-------------|
| Cloud Run (3 services) | $65-130 |
| Cloud SQL (PostgreSQL) | $9 |
| Storage | $2-5 |
| **Total** | **~$75-145/month** |

*Free tier covers light development/testing. Only pay for actual usage!*

## 🛠️ Common Commands

```bash
# View logs
gcloud run logs tail retailshelf-api --region=us-central1

# Update a service
gcloud builds submit --config=deploy/cloud-run/cloudbuild-api.yaml .

# Scale up
gcloud run services update retailshelf-api --min-instances=2 --region=us-central1

# Scale to zero (save costs)
gcloud run services update retailshelf-web --min-instances=0 --region=us-central1
```

## 🆘 Troubleshooting

### Deployment Failed

```bash
# Check Cloud Build logs
gcloud builds list --limit=5

# View specific build
gcloud builds log BUILD_ID
```

### Can't Access Web Dashboard

```bash
# Check if service is running
gcloud run services list --region=us-central1

# View service details
gcloud run services describe retailshelf-web --region=us-central1
```

### Database Connection Issues

```bash
# Check Cloud SQL instance
gcloud sql instances describe retailshelf-db

# View service account permissions
gcloud projects get-iam-policy $GCP_PROJECT_ID
```

## 📚 Next Steps

1. Read the full [Cloud Run README](README.md) for advanced configuration
2. Set up custom domain and HTTPS
3. Configure auto-scaling based on traffic
4. Set up monitoring and alerts
5. Enable CI/CD for automatic deployments

## 🎓 Learn More

- [Cloud Run Documentation](https://cloud.google.com/run/docs)
- [Cloud SQL Best Practices](https://cloud.google.com/sql/docs/postgres/best-practices)
- [Cloud Build Triggers](https://cloud.google.com/build/docs/automating-builds/create-manage-triggers)

---

**Need help? Check the full [README](README.md) or open an issue!**
