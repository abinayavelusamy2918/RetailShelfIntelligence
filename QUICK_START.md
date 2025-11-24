# 🚀 RetailShelf Quick Start Guide

## Your Deployment is LIVE! ✅

**API Service:** https://retailshelf-api-ndve7dgc4a-as.a.run.app

---

## Test Your Deployment (30 seconds)

```bash
# 1. Test API health
curl https://retailshelf-api-ndve7dgc4a-as.a.run.app/health

# 2. View API documentation
open https://retailshelf-api-ndve7dgc4a-as.a.run.app/docs
```

---

## Run Mobile App

```bash
cd app-mobile
npx expo start
```

Then scan the QR code with **Expo Go** app on your phone.

**API is already configured!** ✨

---

## Run Web Dashboard

```bash
cd app-staff-web
npm run dev
```

Then open: http://localhost:5173

**API is already configured!** ✨

---

## What's Configured

✅ Mobile app → Cloud Run API
✅ Web dashboard → Cloud Run API
✅ Database → SQLite (ephemeral)
⚠️ CV Service → Not deployed (image scanning won't work yet)

---

## Important Notes

### Data Persistence
- Database resets on redeploy
- Upload `/tmp/` - lost on restart
- For production: Migrate to Cloud SQL

### CV Service
- Computer vision not deployed
- Image scanning features disabled
- Deploy separately or use Cloud Vision API

---

## Common Commands

```bash
# View Cloud Run logs
gcloud logging read \
  "resource.type=cloud_run_revision AND resource.labels.service_name=retailshelf-api" \
  --limit 50 --project=jovial-evening-479108-e1

# Redeploy
./deploy/DEPLOY_NOW.sh

# Check Cloud Run status
gcloud run services describe retailshelf-api \
  --region=asia-southeast1 \
  --project=jovial-evening-479108-e1
```

---

## Full Documentation

📄 [DEPLOYMENT_SUCCESS.md](DEPLOYMENT_SUCCESS.md) - Complete deployment details

---

**Happy testing! 🎉**
