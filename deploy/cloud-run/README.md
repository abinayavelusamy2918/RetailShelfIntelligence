# RetailShelf Cloud Run Deployment

Deploy the RetailShelf Intelligence Platform to Google Cloud Run - a fully managed serverless platform that automatically scales from zero to handle your traffic.

## 🌟 Benefits of Cloud Run

- **Auto-scaling**: Scales from 0 to 100+ instances based on demand
- **Pay per use**: Only pay for actual compute time (down to 100ms granularity)
- **Managed infrastructure**: No servers to manage, automatic HTTPS, health checks
- **Global deployment**: Deploy to multiple regions for low latency
- **Built-in CI/CD**: Integrated with Cloud Build for automated deployments

## 💰 Cost Estimation

| Service | Specs | Free Tier | Estimated Monthly Cost |
|---------|-------|-----------|----------------------|
| **Web Dashboard** | 512MB RAM, 1 CPU | 2M requests/month | ~$5-10 |
| **API Service** | 2GB RAM, 2 CPU | First 2M requests | ~$20-40 |
| **CV Service** | 4GB RAM, 4 CPU | | ~$40-80 |
| **Cloud SQL** | db-f1-micro (PostgreSQL) | | ~$9 |
| **Storage** | Container Registry | 5GB free | ~$2-5 |
| **OpenAI API** | GPT-4 Vision | | Variable |
| **Total** | | | **~$75-145/month** |

*Actual costs vary based on usage. Free tier covers light development/testing.*

## 📋 Prerequisites

1. **Google Cloud Account** with billing enabled
2. **gcloud CLI** installed: https://cloud.google.com/sdk/docs/install
3. **Docker** installed (for local testing)
4. **OpenAI API Key** for CV service

## 🚀 Quick Deployment (20 minutes)

### Step 1: Set Environment Variables

```bash
# Set your GCP project ID
export GCP_PROJECT_ID="your-project-id"

# Set your OpenAI API key
export OPENAI_API_KEY="sk-proj-your-key-here"

# Optional: Set JWT secret (auto-generated if not provided)
export JWT_SECRET_KEY="your-secret-key"

# Optional: Set region (defaults to us-central1)
export GCP_REGION="us-central1"
```

### Step 2: Run Deployment

```bash
# Make the script executable
chmod +x deploy/cloud-run/deploy.sh

# Deploy all services
./deploy/cloud-run/deploy.sh
```

This will:
- ✅ Enable required GCP APIs
- ✅ Create Cloud SQL PostgreSQL instance
- ✅ Build and deploy CV Service
- ✅ Build and deploy API Service
- ✅ Build and deploy Web Dashboard
- ✅ Configure networking and environment variables

**Deployment time: ~15-20 minutes**

### Step 3: Initialize Database

```bash
# Seed the database with initial data
./deploy/cloud-run/seed-database.sh
```

### Step 4: Access Your Application

After deployment, you'll receive URLs like:
```
Web Dashboard:  https://retailshelf-web-abc123-uc.a.run.app
API Service:    https://retailshelf-api-xyz789-uc.a.run.app
CV Service:     https://retailshelf-cv-def456-uc.a.run.app
```

Visit the Web Dashboard URL to access the application!

## 📱 Mobile App Configuration

Update your mobile app to point to Cloud Run:

```bash
# Run the mobile app configuration script
./deploy/cloud-run/configure-mobile.sh

# This will update app-mobile/config.js with the correct API URL
```

Then rebuild and deploy your mobile app using Expo.

## 🔧 Managing Your Deployment

### View Logs

```bash
# View logs for a specific service
gcloud run logs read retailshelf-api --region=us-central1

# Follow logs in real-time
gcloud run logs tail retailshelf-api --region=us-central1

# View Cloud Build logs
gcloud builds list --limit=10
```

### Update Services

To deploy code changes:

```bash
# Option 1: Deploy all services
./deploy/cloud-run/deploy.sh

# Option 2: Deploy specific service
gcloud builds submit --config=deploy/cloud-run/cloudbuild-api.yaml .
```

### Scale Services

```bash
# Set minimum instances (always-on)
gcloud run services update retailshelf-api \
  --min-instances=1 \
  --region=us-central1

# Set maximum instances
gcloud run services update retailshelf-api \
  --max-instances=100 \
  --region=us-central1

# Scale to zero (cost savings)
gcloud run services update retailshelf-web \
  --min-instances=0 \
  --region=us-central1
```

### Environment Variables

```bash
# Update environment variable
gcloud run services update retailshelf-api \
  --set-env-vars="JWT_SECRET_KEY=new-secret" \
  --region=us-central1

# View current environment variables
gcloud run services describe retailshelf-api \
  --region=us-central1 \
  --format="value(spec.template.spec.containers[0].env)"
```

## 🔒 Security & Authentication

### Enable Authentication (Optional)

By default, services are publicly accessible. To require authentication:

```bash
# Require authentication for API service
gcloud run services update retailshelf-api \
  --no-allow-unauthenticated \
  --region=us-central1

# Grant access to specific users
gcloud run services add-iam-policy-binding retailshelf-api \
  --member="user:email@example.com" \
  --role="roles/run.invoker" \
  --region=us-central1
```

### HTTPS & Custom Domains

Cloud Run provides automatic HTTPS. To use a custom domain:

```bash
# 1. Verify domain ownership
gcloud domains verify yourdomain.com

# 2. Map domain to service
gcloud run domain-mappings create \
  --service=retailshelf-web \
  --domain=retailshelf.yourdomain.com \
  --region=us-central1

# 3. Update DNS records (shown in command output)
```

### Secrets Management

Use Secret Manager for sensitive data:

```bash
# Create secret
echo -n "sk-proj-your-openai-key" | \
  gcloud secrets create openai-api-key --data-file=-

# Grant access to Cloud Run service account
gcloud secrets add-iam-policy-binding openai-api-key \
  --member="serviceAccount:PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"

# Use in Cloud Run
gcloud run services update retailshelf-cv \
  --update-secrets=OPENAI_API_KEY=openai-api-key:latest \
  --region=us-central1
```

## 📊 Monitoring & Observability

### Cloud Run Metrics

View metrics in [GCP Console](https://console.cloud.google.com/run):
- Request count
- Request latency
- Error rate
- Container instance count
- CPU utilization
- Memory utilization

### Set Up Alerts

```bash
# Create alert for high error rate
gcloud alpha monitoring policies create \
  --notification-channels=CHANNEL_ID \
  --display-name="High Error Rate" \
  --condition-threshold-value=0.05 \
  --condition-threshold-duration=60s \
  --condition-display-name="Error rate > 5%"
```

### Logging

All logs are automatically sent to Cloud Logging:

```bash
# Query logs
gcloud logging read "resource.type=cloud_run_revision" \
  --limit=50 \
  --format=json

# Export logs to BigQuery for analysis
gcloud logging sinks create retailshelf-logs \
  bigquery.googleapis.com/projects/PROJECT_ID/datasets/logs \
  --log-filter='resource.type="cloud_run_revision"'
```

## 🗄️ Database Management

### Connect to Cloud SQL

```bash
# Using Cloud SQL Proxy
cloud_sql_proxy -instances=PROJECT:REGION:INSTANCE=tcp:5432

# Direct connection (requires whitelisted IP)
psql "host=INSTANCE_IP dbname=retailshelf user=postgres"
```

### Backup Database

```bash
# Create on-demand backup
gcloud sql backups create \
  --instance=retailshelf-db

# List backups
gcloud sql backups list \
  --instance=retailshelf-db

# Restore from backup
gcloud sql backups restore BACKUP_ID \
  --backup-instance=retailshelf-db \
  --backup-id=BACKUP_ID
```

### Migrate from SQLite

```bash
# Run migration script
./deploy/cloud-run/migrate-from-sqlite.sh /path/to/metadata.db
```

## 🌍 Multi-Region Deployment

Deploy to multiple regions for low latency:

```bash
# Deploy to Asia
export GCP_REGION="asia-southeast1"
./deploy/cloud-run/deploy.sh

# Deploy to Europe
export GCP_REGION="europe-west1"
./deploy/cloud-run/deploy.sh

# Set up global load balancer
./deploy/cloud-run/setup-global-lb.sh
```

## 🔄 CI/CD Integration

### GitHub Actions

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Cloud Run

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2

      - uses: google-github-actions/setup-gcloud@v0
        with:
          service_account_key: ${{ secrets.GCP_SA_KEY }}
          project_id: ${{ secrets.GCP_PROJECT_ID }}

      - name: Deploy API
        run: |
          gcloud builds submit \
            --config=deploy/cloud-run/cloudbuild-api.yaml
```

### Cloud Build Triggers

```bash
# Create trigger for automatic deployment on git push
gcloud builds triggers create github \
  --repo-name=retailshelf \
  --repo-owner=YOUR_GITHUB_USERNAME \
  --branch-pattern=^main$ \
  --build-config=deploy/cloud-run/cloudbuild-api.yaml
```

## 💾 Data Persistence

Cloud Run is stateless. Use these for data:

- **Cloud SQL**: PostgreSQL database (already configured)
- **Cloud Storage**: Images, videos, model weights
- **Firestore**: Real-time data sync (optional)

### Set Up Cloud Storage

```bash
# Create bucket for uploads
gsutil mb -l us-central1 gs://retailshelf-uploads-$PROJECT_ID

# Grant access to Cloud Run service account
gsutil iam ch \
  serviceAccount:PROJECT_NUMBER-compute@developer.gserviceaccount.com:objectAdmin \
  gs://retailshelf-uploads-$PROJECT_ID
```

## 🐛 Troubleshooting

### Service Won't Start

```bash
# Check logs
gcloud run logs read retailshelf-api --limit=100

# Check service details
gcloud run services describe retailshelf-api \
  --region=us-central1
```

### Database Connection Issues

```bash
# Verify Cloud SQL connection
gcloud sql instances describe retailshelf-db

# Check service account permissions
gcloud projects get-iam-policy PROJECT_ID \
  --flatten="bindings[].members" \
  --filter="bindings.members:compute@developer.gserviceaccount.com"
```

### Out of Memory

```bash
# Increase memory
gcloud run services update retailshelf-cv \
  --memory=8Gi \
  --region=us-central1
```

### Cold Start Latency

```bash
# Keep at least 1 instance warm
gcloud run services update retailshelf-api \
  --min-instances=1 \
  --region=us-central1
```

## 📈 Performance Optimization

### Enable CPU Boost

```bash
# Use more CPU during request processing
gcloud run services update retailshelf-api \
  --cpu-boost \
  --region=us-central1
```

### Increase Concurrency

```bash
# Handle more requests per instance
gcloud run services update retailshelf-api \
  --concurrency=80 \
  --region=us-central1
```

### Use VPC Connector

For faster Cloud SQL access:

```bash
# Create VPC connector
gcloud compute networks vpc-access connectors create retailshelf-connector \
  --network=default \
  --region=us-central1 \
  --range=10.8.0.0/28

# Attach to service
gcloud run services update retailshelf-api \
  --vpc-connector=retailshelf-connector \
  --region=us-central1
```

## 🗑️ Cleanup

To delete all resources:

```bash
# Delete Cloud Run services
gcloud run services delete retailshelf-web --region=us-central1 --quiet
gcloud run services delete retailshelf-api --region=us-central1 --quiet
gcloud run services delete retailshelf-cv --region=us-central1 --quiet

# Delete Cloud SQL instance
gcloud sql instances delete retailshelf-db --quiet

# Delete container images
gcloud container images delete gcr.io/PROJECT_ID/retailshelf-web --quiet
gcloud container images delete gcr.io/PROJECT_ID/retailshelf-api --quiet
gcloud container images delete gcr.io/PROJECT_ID/retailshelf-cv --quiet
```

## 📞 Support

For issues or questions:
1. Check [Cloud Run documentation](https://cloud.google.com/run/docs)
2. Review service logs: `gcloud run logs read SERVICE_NAME`
3. Check [GCP Status Dashboard](https://status.cloud.google.com/)

---

**Happy deploying! 🚀**
