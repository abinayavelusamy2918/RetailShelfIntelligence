# START HERE - Quick Setup

## What You Have

A complete React Native mobile app for retail shelf image capture with:
- ✅ Camera with grid overlay
- ✅ Auto-tagging (store_id, aisle, timestamp)
- ✅ Offline support with sync
- ✅ Upload to API with scan ID response

## Setup Steps

### Terminal 1: Start API Server

```bash
cd svc-api
python simple_server.py
```

You should see:
```
✅ Server running on http://0.0.0.0:8000
```

Leave this running!

### Terminal 2: Get Your Local IP

```bash
ifconfig | grep "inet " | grep -v 127.0.0.1 | head -1 | awk '{print $2}'
```

Example output: `192.168.1.100` ← **Write this down!**

### Terminal 3: Configure & Start Mobile App

```bash
cd app-mobile

# 1. Install dependencies
npm install

# 2. Update API URL
# Open: src/config/api.ts
# Change line 5 to your IP:
# BASE_URL: 'http://192.168.1.100:8000',

# 3. Start app
npm start
```

### On Your Phone

1. Install **Expo Go** from App Store
2. Scan QR code from terminal
3. App opens → Go to **Settings** tab
4. Enter Store ID: `SG001`
5. Tap **Save Store ID**
6. Go to **Camera** tab
7. Capture image → Upload
8. Success! ✅

## If API Server Has Issues

The simple_server.py requires no dependencies - just Python 3!

If you want to use the FastAPI version later:
```bash
cd svc-api
pip install "fastapi>=0.100" "uvicorn[standard]" python-multipart
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

## Verify Upload Works

In Terminal 1 (API server), you'll see:
```
✅ Image uploaded: SCAN20251111... | Store: SG001 | Aisle: A1
```

Check the uploaded file:
```bash
ls -lh data/uploads/
```

## What's Built

```
app-mobile/
├── src/
│   ├── screens/
│   │   ├── CameraScreen.tsx    # Camera with grid overlay
│   │   ├── HistoryScreen.tsx   # Upload history
│   │   └── SettingsScreen.tsx  # Store configuration
│   ├── services/
│   │   ├── api.ts              # Upload service
│   │   └── storage.ts          # Offline storage
│   ├── context/
│   │   └── StoreContext.tsx    # Store ID state
│   └── config/
│       └── api.ts              # API config ← UPDATE THIS!
└── App.tsx                     # Main app
```

## Common Issues

### "Cannot connect to API"
- ✅ Use local IP, NOT `localhost`
- ✅ Ensure phone and Mac on same WiFi
- ✅ Test in phone's browser: `http://YOUR_IP:8000/health`

### "Camera permission denied"
- ✅ iOS: Settings → App → Camera → Enable
- ✅ Restart app after granting permission

### "Store ID not set"
- ✅ Go to Settings tab
- ✅ Enter any ID (e.g., `TEST001`)
- ✅ Tap Save

## Expected Result

When you upload an image, you should see:

**Mobile App:**
```
Upload Successful ✅
Scan ID: SCAN20251111164523ab12
Store: SG001
Aisle: A1
```

**API Server:**
```
✅ Image uploaded: SCAN20251111164523ab12_SG001_A1.jpg | Store: SG001 | Aisle: A1
```

**File System:**
```bash
$ ls data/uploads/
SCAN20251111164523ab12_SG001_A1.jpg
```

## Documentation

- [app-mobile/README.md](app-mobile/README.md) - Mobile app quick start
- [MOBILE_APP_README.md](app-mobile/MOBILE_APP_README.md) - Full documentation
- [MOBILE_APP_DEMO.md](MOBILE_APP_DEMO.md) - Demo walkthrough
- [QUICK_START.md](QUICK_START.md) - Troubleshooting guide

## Success!

You now have a working mobile app that:
1. Captures shelf images with camera
2. Auto-tags with store_id, aisle, timestamp
3. Uploads to API (online or saves offline)
4. Shows success with Scan ID
5. Tracks history with sync capability

Perfect for the hackathon demo! 🎉
