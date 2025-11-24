# 📱 Mobile App Setup After GCP Deployment

After deploying your RetailShelf platform to GCP, you need to configure and deploy the mobile app to connect to your cloud API.

## Prerequisites

- ✅ GCP VM deployment completed ([QUICKSTART.md](QUICKSTART.md))
- ✅ VM external IP address (from deployment output)
- ✅ Expo CLI installed: `npm install -g expo-cli`
- ✅ iOS device with Expo Go app, OR Android device with Expo Go app

## Step 1: Get Your VM IP Address (1 minute)

If you don't have it from the deployment, get your VM's external IP:

```bash
gcloud compute instances describe retailshelf-vm \
  --zone=us-central1-a \
  --format='get(networkInterfaces[0].accessConfigs[0].natIP)'
```

**Example output**: `34.172.45.123`

## Step 2: Update Mobile App Configuration (2 minutes)

Edit the API configuration file:

```bash
cd /Users/abinayavelusamy/Documents/AI\ Hackathon/RetailShelf
nano app-mobile/src/config/api.ts
```

Update the `BASE_URL` to point to your VM:

```typescript
// Before (local development)
export const API_CONFIG = {
  BASE_URL: 'http://192.168.18.85:8000',
  TIMEOUT: 180000,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
};

// After (GCP deployment)
export const API_CONFIG = {
  BASE_URL: 'http://YOUR_VM_IP:8000',  // Replace YOUR_VM_IP with actual IP
  TIMEOUT: 180000,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
};
```

**Example**:
```typescript
export const API_CONFIG = {
  BASE_URL: 'http://34.172.45.123:8000',  // Your actual VM IP
  TIMEOUT: 180000,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
};
```

**Save the file**: `Ctrl+O`, `Enter`, `Ctrl+X`

## Step 3: Test API Connection (1 minute)

Verify the API is accessible from your computer:

```bash
# Replace YOUR_VM_IP with actual IP
curl http://YOUR_VM_IP:8000/health
```

**Expected response**:
```json
{
  "status": "healthy",
  "services": {
    "api": "running",
    "cv": "running"
  }
}
```

## Step 4: Start Expo Development Server (2 minutes)

```bash
cd app-mobile

# Install dependencies if needed
npm install

# Start Expo
npx expo start
```

You'll see a QR code in your terminal.

## Step 5: Test on Your Phone (5 minutes)

### For iOS:

1. Install **Expo Go** from the App Store
2. Open the Camera app
3. Scan the QR code from the terminal
4. Tap the notification to open in Expo Go

### For Android:

1. Install **Expo Go** from the Play Store
2. Open Expo Go app
3. Tap "Scan QR Code"
4. Scan the QR code from the terminal

**Note**: Your phone and computer must be on the same network!

## Step 6: Test the App (3 minutes)

1. **Login** with test credentials:
   - Email: `staff.sg001@retail.com`
   - Password: `password123`

2. **Test Dashboard**: Should show your store (SG001)

3. **Test Camera**: Navigate to Camera screen and verify it loads

4. **Test API Connection**:
   - Take a test shelf photo
   - Check if it uploads to the cloud API
   - Verify results appear in the dashboard

## Alternative: Deploy via Tunnel (If Phone on Different Network)

If your phone is on a different network than your computer, use Expo's tunnel mode:

```bash
npx expo start --tunnel
```

This creates a publicly accessible URL that works across networks.

---

## Production Deployment Options

Once you've tested the app, you have several deployment options:

### Option 1: Expo Go (Easiest - Good for Testing)

**Pros**: No build required, instant updates
**Cons**: Can only be used with Expo Go app

**Keep using**: `npx expo start` and share the QR code with your team

### Option 2: Expo Development Build (Recommended for Internal Testing)

**Pros**: Custom app icon, works without Expo Go
**Cons**: Requires build process (~15 minutes)

```bash
cd app-mobile

# Build for iOS (requires Apple Developer account)
npx eas build --profile development --platform ios

# Build for Android
npx eas build --profile development --platform android
```

### Option 3: Production Build (For App Store/Play Store)

**Pros**: Fully production-ready app
**Cons**: Requires Apple Developer ($99/year) and Google Play ($25 one-time)

#### 3a. Configure app.json for Production

```bash
nano app-mobile/app.json
```

Ensure these fields are set:

```json
{
  "expo": {
    "name": "RetailShelf Intelligence",
    "slug": "retail-shelf-mobile",
    "version": "1.0.0",
    "ios": {
      "bundleIdentifier": "com.yourcompany.retailshelf",
      "buildNumber": "1"
    },
    "android": {
      "package": "com.yourcompany.retailshelf",
      "versionCode": 1
    }
  }
}
```

#### 3b. Setup Expo EAS (Expo Application Services)

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Configure EAS
cd app-mobile
eas build:configure
```

#### 3c. Build for Production

```bash
# Build for iOS App Store
eas build --platform ios --profile production

# Build for Android Play Store
eas build --platform android --profile production
```

**Build time**: ~15-30 minutes

#### 3d. Submit to App Stores

```bash
# Submit to App Store (requires Apple Developer account)
eas submit --platform ios

# Submit to Play Store (requires Google Play account)
eas submit --platform android
```

---

## Troubleshooting

### ❌ Can't connect to API from mobile app

**Check 1**: Verify firewall rules allow port 8000:

```bash
gcloud compute firewall-rules list | grep allow-api
```

If missing, create it:

```bash
gcloud compute firewall-rules create allow-api \
  --allow tcp:8000 \
  --target-tags http-server
```

**Check 2**: Test API from your phone's browser:

Open Safari/Chrome on your phone and visit: `http://YOUR_VM_IP:8000/health`

**Check 3**: Verify VM IP is correct:

```bash
gcloud compute instances describe retailshelf-vm \
  --zone=us-central1-a \
  --format='get(networkInterfaces[0].accessConfigs[0].natIP)'
```

### ❌ "Network request failed" error

This usually means the API URL is wrong or the API is down.

**Fix**:
1. Check [app-mobile/src/config/api.ts](../../app-mobile/src/config/api.ts:5) has correct IP
2. Verify API is running: `./deploy/gcp-vm/logs.sh svc-api`
3. Restart services if needed: `./deploy/gcp-vm/restart.sh`

### ❌ QR code won't scan

**Option 1**: Use tunnel mode
```bash
npx expo start --tunnel
```

**Option 2**: Manually enter URL in Expo Go
1. Note the exp:// URL from terminal
2. Open Expo Go app
3. Tap "Enter URL manually"
4. Paste the URL

### ❌ Slow upload speeds from mobile app

This is normal! Uploading images to your GCP VM depends on:
- Your mobile internet speed
- Distance to GCP datacenter
- Image size (can be 5-10 MB)

**Optimization**: Consider adding Cloud CDN or using Cloud Storage for uploads (advanced setup).

### ❌ Camera permissions denied

**iOS**: Go to Settings > Expo Go > Allow Camera access

**Android**: Go to Settings > Apps > Expo Go > Permissions > Enable Camera

---

## Environment-Specific Configurations

You can maintain multiple configurations for different environments:

### Create config/api.dev.ts (Local Development)

```typescript
export const API_CONFIG = {
  BASE_URL: 'http://192.168.18.85:8000',  // Local network
  TIMEOUT: 180000,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
};
```

### Create config/api.prod.ts (Production GCP)

```typescript
export const API_CONFIG = {
  BASE_URL: 'http://34.172.45.123:8000',  // GCP VM IP
  TIMEOUT: 180000,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
};
```

### Update config/api.ts to switch based on environment

```typescript
import Constants from 'expo-constants';

const ENV = Constants.expoConfig?.extra?.environment || 'production';

export const API_CONFIG = ENV === 'development'
  ? require('./api.dev').API_CONFIG
  : require('./api.prod').API_CONFIG;
```

### Update app.json

```json
{
  "expo": {
    "extra": {
      "environment": "production"
    }
  }
}
```

---

## Using Custom Domain (Optional)

If you set up a custom domain for your API (e.g., `api.retailshelf.com`), update the config:

```typescript
export const API_CONFIG = {
  BASE_URL: 'https://api.retailshelf.com',  // HTTPS with custom domain
  TIMEOUT: 180000,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
};
```

See [README.md - Custom Domain Setup](README.md#custom-domain-setup) for details.

---

## Summary: Quick Reference

| Step | Command | Time |
|------|---------|------|
| 1. Get VM IP | `gcloud compute instances describe retailshelf-vm --format='get(networkInterfaces[0].accessConfigs[0].natIP)'` | 30s |
| 2. Update config | Edit `app-mobile/src/config/api.ts` | 1min |
| 3. Test API | `curl http://YOUR_VM_IP:8000/health` | 30s |
| 4. Start Expo | `cd app-mobile && npx expo start` | 2min |
| 5. Open on phone | Scan QR code in Expo Go | 1min |
| 6. Login & test | Use `staff.sg001@retail.com` | 2min |
| **Total** | | **~7-10 minutes** |

---

## Next Steps After Mobile Setup

- [ ] Share QR code with your team for testing
- [ ] Test all features (camera, upload, dashboard, actions)
- [ ] Monitor API logs: `./deploy/gcp-vm/logs.sh`
- [ ] Set up analytics tracking (optional)
- [ ] Build production apps for App Store/Play Store
- [ ] Configure push notifications (optional)

---

## Cost Implications

**Mobile App**: Free with Expo Go
**Expo EAS Builds**: Free tier includes limited builds, paid plans start at $29/month
**App Store**: $99/year (Apple Developer)
**Play Store**: $25 one-time fee

---

**Questions?** Check [QUICKSTART.md](QUICKSTART.md) or [README.md](README.md)

**Happy mobile testing! 📱**
