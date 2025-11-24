# Deploy Mobile App to Expo

Your mobile app is already configured to work with the deployed Cloud Run services!

## ✅ Current Configuration

The mobile app is configured to use your Cloud Run API:
- **API URL**: `https://retailshelf-api-ndve7dgc4a-as.a.run.app`
- **Config File**: `app-mobile/src/config/api.ts`

## 🚀 Deploy to Expo (3 Steps)

### Step 1: Login to Expo

```bash
cd app-mobile
npx expo login
```

Enter your Expo credentials (or create a free account at https://expo.dev)

### Step 2: Update Your App

Using **EAS Update** (recommended for existing apps):

```bash
# Install EAS CLI globally (if not already installed)
npm install -g eas-cli

# Login to EAS
eas login

# Create an update
eas update --branch production --message "Connected to Cloud Run API"
```

This will push an over-the-air update to existing app installations.

### Step 3: Test the App

Open the Expo Go app on your phone and scan the QR code shown after the update.

## 📱 Build Standalone Apps (Optional)

To create actual iOS/Android apps:

### For Development Testing:

```bash
# Start development server
cd app-mobile
npx expo start
```

Then scan the QR code with:
- **iOS**: Camera app
- **Android**: Expo Go app

### For Production (App Store/Play Store):

```bash
# Configure project
eas build:configure

# Build for iOS
eas build --platform ios --profile production

# Build for Android
eas build --platform android --profile production
```

## 🎯 Quick Start (No Expo Account Needed)

If you just want to test locally:

```bash
cd app-mobile
npx expo start
```

This will:
1. Start the development server
2. Show a QR code
3. You can scan with Expo Go app on your phone
4. App will connect to your Cloud Run API

## 📊 Current Deployment Status

| Service | Status | Region | URL |
|---------|--------|--------|-----|
| **Web Dashboard** | ✅ Deployed | asia-southeast1 | https://retailshelf-web-660611018126.asia-southeast1.run.app |
| **API Service** | ✅ Deployed | asia-southeast1 | https://retailshelf-api-ndve7dgc4a-as.a.run.app |
| **CV Service** | ✅ Deployed | asia-southeast1 | https://retailshelf-cv-ndve7dgc4a-as.a.run.app |
| **Mobile App** | ⚠️ Ready to deploy | N/A | Needs Expo login |

## 🔧 Alternative: Docker Deployment (Advanced)

The mobile app has a Dockerfile, but **this is not recommended** for React Native apps. Use Expo instead.

## 📝 Configuration Details

The mobile app automatically uses the Cloud Run API. No additional configuration needed!

**API Configuration** (`app-mobile/src/config/api.ts`):
```typescript
export const API_CONFIG = {
  BASE_URL: 'https://retailshelf-api-ndve7dgc4a-as.a.run.app',
  TIMEOUT: 180000,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
};
```

## 🆘 Troubleshooting

### "Not logged in" error

Run: `npx expo login` and enter your Expo credentials

### "This project is not configured for EAS Build"

Run: `eas build:configure`

### "Cannot connect to API"

Check that your Cloud Run API is running:
```bash
curl https://retailshelf-api-ndve7dgc4a-as.a.run.app/health
```

### QR Code Won't Scan

Make sure you're using:
- **iOS**: Expo Go app from App Store
- **Android**: Expo Go app from Play Store

## 💡 Testing Credentials

Use these credentials in the mobile app:

**Store Staff**:
- Email: `staff.sg001@retail.com`
- Password: `staff123`

**Store Manager**:
- Email: `manager@retail.com`
- Password: `manager123`

## 📚 Learn More

- [Expo Documentation](https://docs.expo.dev/)
- [EAS Update](https://docs.expo.dev/eas-update/introduction/)
- [EAS Build](https://docs.expo.dev/build/introduction/)

---

**Ready to deploy? Run:** `npx expo start` to begin! 🚀
