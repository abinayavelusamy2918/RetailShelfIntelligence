# RetailShelf Cloud Deployment Summary

## Deployment Complete

All services have been successfully deployed to **asia-southeast1** region on Google Cloud Run.

## Live Services

| Service | Status | Region | URL | Health |
|---------|--------|--------|-----|--------|
| **Web Dashboard** | ✅ Live | asia-southeast1 | https://retailshelf-web-660611018126.asia-southeast1.run.app | ✅ Healthy |
| **API Service** | ✅ Live | asia-southeast1 | https://retailshelf-api-660611018126.asia-southeast1.run.app | ✅ Healthy |
| **CV Service** | ✅ Live | asia-southeast1 | https://retailshelf-cv-660611018126.asia-southeast1.run.app | ✅ Healthy |
| **Mobile App** | ⚠️ Pending | N/A | See instructions below | Configured |

## Quick Access

### Web Dashboard
**URL:** https://retailshelf-web-660611018126.asia-southeast1.run.app

**Login Credentials:**
- **Store Manager:** `manager@retail.com` / `manager123`
- **Regional Manager:** `regional@retail.com` / `regional123`
- **Store Staff:** `staff.sg001@retail.com` / `staff123`

### API Documentation
**URL:** https://retailshelf-api-660611018126.asia-southeast1.run.app/docs

### Health Checks
- Web: https://retailshelf-web-660611018126.asia-southeast1.run.app
- API: https://retailshelf-api-660611018126.asia-southeast1.run.app/health
- CV: https://retailshelf-cv-660611018126.asia-southeast1.run.app/health

## Mobile App Deployment

The mobile app is configured and ready to deploy. Since Expo requires interactive login, follow these steps:

### Option 1: Quick Local Testing (No Login Required)

```bash
cd "/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/app-mobile"
npx expo start
```

Scan the QR code with Expo Go app on your phone.

### Option 2: Publish to Expo

1. Login to Expo:
```bash
cd "/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/app-mobile"
npx expo login
```

2. Start the development server:
```bash
npx expo start
```

For detailed mobile deployment instructions, see: [EXPO-DEPLOY-INSTRUCTIONS.md](./EXPO-DEPLOY-INSTRUCTIONS.md)

## Configuration Details

### API Configuration
The mobile app is configured to use the asia-southeast1 API:
- **BASE_URL:** `https://retailshelf-api-660611018126.asia-southeast1.run.app`
- **Config File:** [app-mobile/src/config/api.ts](../../app-mobile/src/config/api.ts)

### Resource Allocation
Each service is configured with:
- **Memory:** 512MB
- **CPU:** 1 vCPU
- **Instances:** 0-10 (auto-scaling)
- **Port:** 80 (web), 8000 (api), 8002 (cv)

## Deployment Timeline

1. **API Service** - Deployed by user to asia-southeast1
2. **CV Service** - Deployed by user to asia-southeast1
3. **Web Dashboard** - Deployed to asia-southeast1 (old us-central1 deployment removed)
4. **Mobile App** - Configured, awaiting Expo login for deployment

## Testing the Deployment

### 1. Test Web Dashboard
Visit: https://retailshelf-web-660611018126.asia-southeast1.run.app
- Login with manager credentials
- Check dashboard loads correctly
- Verify data displays properly

### 2. Test API Service
```bash
# Health check
curl https://retailshelf-api-660611018126.asia-southeast1.run.app/health

# Get stores
curl https://retailshelf-api-660611018126.asia-southeast1.run.app/api/stores
```

### 3. Test CV Service
```bash
# Health check
curl https://retailshelf-cv-660611018126.asia-southeast1.run.app/health
```

### 4. Test Mobile App
Run `npx expo start` and scan QR code with Expo Go app.

## Important Notes

### Database
- Currently using SQLite database at `svc-api/metadata.db`
- For production, consider migrating to Cloud SQL for persistence
- Database is ephemeral and will reset on container restarts

### File Storage
- Images are currently stored in local container storage
- For production, migrate to Google Cloud Storage for persistence
- Current storage is ephemeral

### Security
- All services allow unauthenticated access
- Implement proper authentication before production use
- Use Cloud Armor for DDoS protection in production
- Add Cloud CDN for better global performance

### Cost Optimization
- Services scale to zero when not in use
- You only pay for actual usage
- Current configuration is cost-effective for development/testing

## Monitoring

### Cloud Console
- **Project:** jovial-evening-479108-e1
- **Console:** https://console.cloud.google.com/run?project=jovial-evening-479108-e1
- **Logs:** https://console.cloud.google.com/logs/query?project=jovial-evening-479108-e1

### Logs Commands
```bash
# View web app logs
gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=retailshelf-web" --limit 50

# View API logs
gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=retailshelf-api" --limit 50

# View CV logs
gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=retailshelf-cv" --limit 50
```

## Updating Deployments

### Update Web Dashboard
```bash
cd app-staff-web
gcloud builds submit --tag=gcr.io/jovial-evening-479108-e1/retailshelf-web
gcloud run deploy retailshelf-web \
  --image=gcr.io/jovial-evening-479108-e1/retailshelf-web:latest \
  --region=asia-southeast1 \
  --platform=managed
```

### Update API Service
```bash
cd svc-api
gcloud builds submit --tag=gcr.io/jovial-evening-479108-e1/retailshelf-api
gcloud run deploy retailshelf-api \
  --image=gcr.io/jovial-evening-479108-e1/retailshelf-api:latest \
  --region=asia-southeast1 \
  --platform=managed
```

### Update CV Service
```bash
cd svc-cv
gcloud builds submit --tag=gcr.io/jovial-evening-479108-e1/retailshelf-cv
gcloud run deploy retailshelf-cv \
  --image=gcr.io/jovial-evening-479108-e1/retailshelf-cv:latest \
  --region=asia-southeast1 \
  --platform=managed
```

## Troubleshooting

### Service Not Responding
1. Check service status in Cloud Console
2. View logs for errors
3. Verify container health checks pass
4. Check for resource limits

### Database Issues
- Database resets on redeploy (SQLite limitation)
- Run seed data script after each deployment
- Consider Cloud SQL for persistence

### API Connection Issues
- Verify URLs in mobile/web configuration
- Check CORS settings if needed
- Verify authentication tokens

## Next Steps

1. **Complete Mobile Deployment:** Follow [EXPO-DEPLOY-INSTRUCTIONS.md](./EXPO-DEPLOY-INSTRUCTIONS.md)
2. **Set Up Monitoring:** Configure Cloud Monitoring alerts
3. **Implement CI/CD:** Automate deployments with Cloud Build triggers
4. **Add Custom Domain:** Map custom domains to services
5. **Implement Cloud Storage:** Migrate image storage to GCS
6. **Set Up Cloud SQL:** Migrate database for persistence
7. **Configure CDN:** Add Cloud CDN for better performance
8. **Add Authentication:** Implement proper auth before production

## Support

- **Deployment Issues:** Check logs in Cloud Console
- **API Issues:** Review API documentation at `/docs` endpoint
- **Mobile App Issues:** See [EXPO-DEPLOY-INSTRUCTIONS.md](./EXPO-DEPLOY-INSTRUCTIONS.md)
- **General Issues:** Check the main [README.md](../../README.md)

---

**Deployment Date:** 2025-11-24
**Region:** asia-southeast1
**Project:** jovial-evening-479108-e1
