#!/bin/bash
# Create a simple white cube logo using base64 encoded PNG

# Use sips (built-in macOS tool) to create a simple logo
# First create a temporary white square
cd "/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/app-mobile/assets"

# Open the HTML file to generate the logo
open -a "Safari" "/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/create_resi_logo.html"

echo "✅ Safari opened with logo generator"
echo ""
echo "Instructions:"
echo "1. Click the 'Download Logo' button in Safari"
echo "2. The logo will be saved to your Downloads folder as 'resi-logo.png'"
echo "3. Move it to: /Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/app-mobile/assets/resi-logo.png"
echo ""
echo "After that, the app will automatically use the new logo!"
