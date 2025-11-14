# Quick Start - Mobile App Development

## The Problem

You got: `zsh: command not found: docker-compose`

**Root Cause:** Docker Desktop is not running on your Mac.

## Solution (Choose One)

### Option A: Start Docker Desktop (Easiest)

1. **Open Docker Desktop** from Applications
2. **Wait for it to start** (whale icon in menu bar should be solid)
3. **Run:**
   ```bash
   cd infra
   docker compose up -d  # Note: space, not hyphen
   ```

### Option B: Manual Setup (No Docker Needed)

Use the minimal startup script:

```bash
./start-minimal.sh
```

This will:
- Start API service on port 8000
- Create upload directory
- Show your local IP address

### Option C: Completely Manual

**Terminal 1 - API Service:**
```bash
cd svc-api
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
mkdir -p ../data/uploads
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

**Terminal 2 - Mobile App:**
```bash
cd app-mobile
npm install
npm start
```

## Mobile App Configuration

1. **Find your local IP:**
   ```bash
   ifconfig | grep "inet " | grep -v 127.0.0.1
   ```
   Example output: `192.168.1.100`

2. **Edit API config:**
   ```bash
   nano app-mobile/src/config/api.ts
   ```

3. **Change BASE_URL:**
   ```typescript
   export const API_CONFIG = {
     BASE_URL: 'http://192.168.1.100:8000',  // Your IP here
     TIMEOUT: 30000,
     RETRY_ATTEMPTS: 3,
     RETRY_DELAY: 1000,
   };
   ```

## Test Everything

```bash
# 1. Test API
curl http://localhost:8000/health

# 2. Test from phone's browser
# Open Safari on iPhone, visit: http://YOUR_IP:8000/health

# 3. Start mobile app
cd app-mobile
npm start

# 4. Scan QR code with Expo Go app
```

## Mobile App Workflow

1. **Settings Tab** → Enter Store ID (e.g., `SG001`)
2. **Camera Tab** → Set Aisle → Capture Image
3. **Upload** → Should show success with Scan ID
4. **History Tab** → View uploaded images

## Verify Upload

```bash
# Check if image was saved
ls -lh data/uploads/

# Check API logs
tail -f api.log  # If using minimal setup
# or
docker compose logs -f svc-api  # If using Docker
```

## Common Issues

### "Cannot connect to API"
- ✅ Use local IP, not `localhost`
- ✅ Ensure phone and Mac on same WiFi
- ✅ Check firewall (System Preferences → Security)
- ✅ Test in phone's browser first

### "Camera permission denied"
- ✅ iOS: Settings → [Your App] → Camera → Enable
- ✅ Android: Settings → Apps → Permissions → Camera

### "Store ID not set"
- ✅ Go to Settings tab in app
- ✅ Enter any Store ID (e.g., `TEST001`)
- ✅ Tap Save

## What You Should See

### API Response (200 OK):
```json
{
  "success": true,
  "message": "Upload successful",
  "scan_id": "SCAN20251111164500ab12",
  "store_id": "SG001",
  "aisle": "A1",
  "timestamp": "2025-11-11T16:45:00Z",
  "file_path": "/data/uploads/SCAN20251111164500ab12_SG001_A1.jpg"
}
```

### Mobile App Alert:
```
Upload Successful ✅
Scan ID: SCAN20251111164500ab12
Store: SG001
Aisle: A1
```

## Files Created

Your complete mobile app is ready:

```
app-mobile/
├── App.tsx                          # Main app with navigation
├── package.json                     # All dependencies
├── app.json                         # Expo config
├── src/
│   ├── config/api.ts               # API configuration
│   ├── context/StoreContext.tsx    # Store ID management
│   ├── services/
│   │   ├── api.ts                  # Upload service
│   │   └── storage.ts              # Offline storage
│   └── screens/
│       ├── CameraScreen.tsx        # Camera UI
│       ├── HistoryScreen.tsx       # Upload history
│       └── SettingsScreen.tsx      # Settings
```

## Need More Help?

- [SETUP_GUIDE.md](SETUP_GUIDE.md) - Detailed setup instructions
- [MOBILE_APP_README.md](app-mobile/MOBILE_APP_README.md) - Full documentation
- [MOBILE_APP_DEMO.md](MOBILE_APP_DEMO.md) - Demo walkthrough

## Summary

**Minimum to test mobile app:**
1. ✅ Start API: `./start-minimal.sh` or run manually
2. ✅ Update API URL in `app-mobile/src/config/api.ts`
3. ✅ Start app: `cd app-mobile && npm start`
4. ✅ Scan QR with Expo Go app
5. ✅ Configure Store ID in Settings tab
6. ✅ Capture and upload!

That's it! 🎉
