# Expo Mobile App Deployment Instructions

## ✅ Prerequisites Complete
- Web Dashboard deployed to asia-southeast1
- API Service deployed to asia-southeast1
- CV Service deployed to asia-southeast1
- Mobile app configured with correct API endpoints

## 🚀 Deploy Mobile App (Interactive Steps)

### Step 1: Login to Expo

**Open your terminal** and run:

```bash
cd "/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/app-mobile"
npx expo login
```

When prompted, enter your Expo credentials:
- If you don't have an account, create one at https://expo.dev/signup
- Username or email
- Password

### Step 2: Start Development Server (Quick Test)

Test the app locally first:

```bash
npx expo start
```

This will:
1. Start the Metro bundler
2. Show a QR code in your terminal
3. You can scan it with the Expo Go app on your phone
4. The app will connect to your Cloud Run API at `https://retailshelf-api-ndve7dgc4a-as.a.run.app`

**Test Credentials:**
- Store Staff: `staff.sg001@retail.com` / `staff123`
- Store Manager: `manager@retail.com` / `manager123`

### Step 3: Publish to Expo (Optional)

To publish your app to Expo's servers (for sharing with others):

```bash
# Publish to default channel
npx expo publish
```

This creates a hosted version that anyone with the Expo Go app can access.

### Step 4: Build Standalone Apps (Optional - Advanced)

For production iOS/Android apps:

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to EAS
eas login

# Configure the project (first time only)
eas build:configure

# Build for Android
eas build --platform android --profile production

# Build for iOS (requires Apple Developer account)
eas build --platform ios --profile production
```

## 📊 Deployment Status

| Service | Status | Region | URL |
|---------|--------|--------|-----|
| **Web Dashboard** | ✅ Deployed | asia-southeast1 | https://retailshelf-web-660611018126.asia-southeast1.run.app |
| **API Service** | ✅ Deployed | asia-southeast1 | https://retailshelf-api-ndve7dgc4a-as.a.run.app |
| **CV Service** | ✅ Deployed | asia-southeast1 | https://retailshelf-cv-ndve7dgc4a-as.a.run.app |
| **Mobile App** | ⚠️ Awaiting deployment | N/A | Run commands above |

## 🔧 Configuration

The mobile app is already configured to use the asia-southeast1 API:

**File:** `app-mobile/src/config/api.ts`
```typescript
export const API_CONFIG = {
  BASE_URL: 'https://retailshelf-api-ndve7dgc4a-as.a.run.app',
  TIMEOUT: 180000,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
};
```

## 🆘 Troubleshooting

### Can't login to Expo?
- Make sure you have an Expo account at https://expo.dev
- Try resetting your password if needed
- Check your internet connection

### QR code won't scan?
- Make sure you have Expo Go app installed:
  - iOS: https://apps.apple.com/app/expo-go/id982107779
  - Android: https://play.google.com/store/apps/details?id=host.exp.exponent

### Build fails?
- Run `npm install` in the app-mobile directory first
- Make sure all dependencies are up to date
- Check that you're using Node 18 or higher

### Can't connect to API?
- Verify the API is running:
  ```bash
  curl https://retailshelf-api-ndve7dgc4a-as.a.run.app/health
  ```
- Check your phone is connected to the internet
- Make sure your phone can reach the Cloud Run URL (not blocked by firewall)

## 📱 Testing on Physical Device

1. Install Expo Go app on your phone
2. Make sure your phone and computer are on the same network (for local dev)
3. Scan the QR code shown after `npx expo start`
4. The app will load and connect to the Cloud Run API

## 🌐 Alternative: Web Version

The mobile app can also run as a web app:

```bash
cd "/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/app-mobile"
npx expo start --web
```

This opens the app in your browser at http://localhost:8081

## 📚 Next Steps

1. **Test the mobile app** with the development server
2. **Publish to Expo** if you want to share with others
3. **Build standalone apps** when ready for production deployment
4. **Submit to app stores** (requires developer accounts)

---

**Need help?** Check the [Expo Documentation](https://docs.expo.dev/)
