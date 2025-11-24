# ✅ RetailShelf GCP Cloud Run Deployment - SUCCESS!

## 🎉 Deployment Summary

Your RetailShelf Intelligence Platform has been successfully deployed to Google Cloud Platform using Cloud Run!

**Deployment Date:** 2025-11-24
**Region:** asia-southeast1 (Singapore)
**Platform:** GCP Cloud Run

---

## 🌐 Service URLs

### API Service (Cloud Run)
- **URL:** https://retailshelf-api-ndve7dgc4a-as.a.run.app
- **Health Check:** https://retailshelf-api-ndve7dgc4a-as.a.run.app/health
- **API Docs:** https://retailshelf-api-ndve7dgc4a-as.a.run.app/docs
- **Status:** ✅ HEALTHY

### Test Commands
```bash
# Test health endpoint
curl https://retailshelf-api-ndve7dgc4a-as.a.run.app/health

# View API documentation
open https://retailshelf-api-ndve7dgc4a-as.a.run.app/docs
```

---

## 📱 Application Configuration

### Mobile App (React Native/Expo)
The mobile app has been configured to use the Cloud Run deployment.

**Updated File:** [app-mobile/src/config/api.ts](app-mobile/src/config/api.ts#L5)

```typescript
BASE_URL: 'https://retailshelf-api-ndve7dgc4a-as.a.run.app'
```

**To use the mobile app:**
```bash
cd app-mobile
npx expo start
```
Scan the QR code with Expo Go app on your phone.

### Staff Web Dashboard (React/Vite)
The web dashboard has been configured to use the Cloud Run deployment.

**Updated File:** [app-staff-web/.env](app-staff-web/.env#L1)

```
VITE_API_URL=https://retailshelf-api-ndve7dgc4a-as.a.run.app
```

**To run the web dashboard locally:**
```bash
cd app-staff-web
npm run dev
```
Access at: http://localhost:5173

---

## 🔧 What Was Fixed

During deployment, several issues were resolved:

### 1. **Dockerfile Port Configuration**
- Fixed port mapping to use Cloud Run's PORT environment variable (8080)
- Updated CMD to use `exec` form for proper signal handling

### 2. **Missing Python Dependencies**
Added to [svc-api/requirements.txt](svc-api/requirements.txt):
- `numpy>=1.24.0`
- `scipy>=1.11.0`

### 3. **Database Migration System**
- Created consolidated SQLite schema: [svc-api/database/migrations/000_complete_schema_sqlite.sql](svc-api/database/migrations/000_complete_schema_sqlite.sql)
- Updated database initialization in [svc-api/database/db.py](svc-api/database/db.py#L92-L127)
- Resolves migration ordering issues for fresh deployments

### 4. **GCP IAM Permissions**
Granted required roles to Cloud Run service account:
- `roles/storage.admin`
- `roles/cloudbuild.builds.builder`
- `roles/artifactregistry.writer`

---

## 📊 Deployment Specs

### Cloud Run Service: `retailshelf-api`
- **Container Image:** Built from source using Cloud Build
- **Memory:** 2 GiB
- **CPU:** 2 vCPU
- **Timeout:** 300 seconds
- **Scaling:**
  - Min instances: 0 (scales to zero when idle)
  - Max instances: 10
  - Autoscaling: Enabled
- **Access:** Public (unauthenticated requests allowed)

### Environment Variables
```
DEBUG=false
SQLITE_PATH=/tmp/metadata.db
CV_SERVICE_URL=http://localhost:8002
```

---

## ⚠️ Important Notes

### Database Persistence
- **Current Setup:** SQLite database stored in `/tmp/metadata.db`
- **Limitation:** Database is **ephemeral** - resets on container restart
- **Impact:** Data is lost when:
  - Service scales to zero and back
  - New deployment is made
  - Container crashes/restarts

### Recommended for Production
For persistent data storage, migrate to **Cloud SQL PostgreSQL**:
- Persistent database across deployments
- Better performance for concurrent users
- Automatic backups
- Read replicas for scaling

### CV Service (Computer Vision)
- **Not yet deployed** to Cloud Run
- **Current config:** Points to `localhost:8002` (won't work in cloud)
- **Impact:** Image scanning features will not work
- **Next step:** Deploy svc-cv separately or use Cloud Vision API

---

## 🚀 Next Steps

### 1. Test the Deployment
```bash
# Test mobile app
cd app-mobile
npx expo start

# Test web dashboard
cd app-staff-web
npm run dev
```

### 2. Access the Platform
- **Mobile App:** Use Expo Go to scan QR code
- **Web Dashboard:** Navigate to http://localhost:5173
- **API Docs:** Visit https://retailshelf-api-ndve7dgc4a-as.a.run.app/docs

### 3. For Production Deployment

#### Option A: Deploy CV Service to Cloud Run
```bash
# Create deployment script for svc-cv
# Similar to what was done for svc-api
```

#### Option B: Use External CV Service
- Integrate with Google Cloud Vision API
- Use managed ML services for object detection

#### Option C: Migrate to Cloud SQL
See: [deploy/gcp-vm/README.md](deploy/gcp-vm/README.md) for PostgreSQL migration guide

### 4. Monitor Costs
Check [GCP Console - Cloud Run](https://console.cloud.google.com/run?project=jovial-evening-479108-e1)
- Expected cost: ~$10-30/month (depending on traffic)
- Scales to zero when not in use

---

## 📁 Modified Files

The following files were updated for Cloud Run deployment:

1. **Deployment Scripts:**
   - [deploy/DEPLOY_NOW.sh](deploy/DEPLOY_NOW.sh)

2. **Docker Configuration:**
   - [svc-api/Dockerfile](svc-api/Dockerfile)
   - [svc-api/Dockerfile.cloudrun](svc-api/Dockerfile.cloudrun)

3. **Python Dependencies:**
   - [svc-api/requirements.txt](svc-api/requirements.txt)

4. **Database:**
   - [svc-api/database/migrations/000_complete_schema_sqlite.sql](svc-api/database/migrations/000_complete_schema_sqlite.sql)
   - [svc-api/database/db.py](svc-api/database/db.py)

5. **Application Configuration:**
   - [app-mobile/src/config/api.ts](app-mobile/src/config/api.ts)
   - [app-staff-web/.env](app-staff-web/.env)

---

## 🔍 Troubleshooting

### Mobile App Can't Connect
1. Check internet connection
2. Verify API URL in `app-mobile/src/config/api.ts`
3. Test API health: `curl https://retailshelf-api-ndve7dgc4a-as.a.run.app/health`

### Web Dashboard Shows Errors
1. Restart the dev server: `npm run dev`
2. Check browser console for errors
3. Verify `.env` file has correct API URL

### API Returns Errors
1. Check Cloud Run logs:
   ```bash
   gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=retailshelf-api" --limit 50 --project=jovial-evening-479108-e1
   ```

2. View in GCP Console:
   https://console.cloud.google.com/logs/viewer?project=jovial-evening-479108-e1

### To Redeploy
```bash
cd /Users/abinayavelusamy/Documents/AI\ Hackathon/RetailShelf
./deploy/DEPLOY_NOW.sh
```

---

## 📞 Support & Documentation

- **GCP Console:** https://console.cloud.google.com/run?project=jovial-evening-479108-e1
- **Cloud Run Docs:** https://cloud.google.com/run/docs
- **Project README:** [README.md](README.md)
- **Deployment Guides:** [deploy/gcp-vm/](deploy/gcp-vm/)

---

**Congratulations! Your RetailShelf Intelligence Platform is now live on GCP! 🎊**
