# Adding the ReSI Logo to Mobile App

## Instructions

To add your custom ReSI logo (the white cube icon on transparent background):

### Option 1: Using your screenshot
1. Save your logo image (the white cube icon) as a PNG file with transparent background
2. Name it `resi-logo.png`
3. Copy it to: `/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/app-mobile/assets/resi-logo.png`

### Option 2: Quick command to download/process the logo
If you have the logo file ready, run:
```bash
# Copy your logo to the assets folder
cp /path/to/your/logo.png /Users/abinayavelusamy/Documents/AI\ Hackathon/RetailShelf/app-mobile/assets/resi-logo.png
```

### After adding the logo:
Update line 71 in `app-mobile/src/screens/LoginScreen.tsx` from:
```typescript
source={require('../../assets/icon.png')}
```
to:
```typescript
source={require('../../assets/resi-logo.png')}
```

## Current Status
✅ Logo container with frosted glass effect added
✅ Logo styling configured (white tint color)
✅ Temporarily using default icon.png as placeholder
⏳ Waiting for custom resi-logo.png file

## Logo Specifications
- Format: PNG with transparent background
- Recommended size: 512x512 pixels or larger
- Color: White or light color (will be tinted white automatically)
- Icon: White cube/box icon as shown in screenshot
