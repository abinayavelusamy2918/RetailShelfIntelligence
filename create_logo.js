const fs = require('fs');

// Create SVG with white cube icon
const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <!-- White 3D Cube/Box Icon on Transparent Background -->
  <g stroke="white" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <!-- Top face -->
    <path d="M 256 120 L 380 180 L 256 240 L 132 180 Z"/>

    <!-- Left face -->
    <path d="M 132 180 L 132 300 L 256 360 L 256 240 Z"/>

    <!-- Right face -->
    <path d="M 256 240 L 256 360 L 380 300 L 380 180 Z"/>

    <!-- Center vertical lines for depth -->
    <line x1="256" y1="120" x2="256" y2="240"/>
    <line x1="256" y1="240" x2="256" y2="360"/>

    <!-- Horizontal connections -->
    <line x1="132" y1="180" x2="256" y2="120"/>
    <line x1="256" y1="120" x2="380" y2="180"/>
  </g>
</svg>`;

// Save as SVG (React Native can render SVG)
const outputPath = '/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/app-mobile/assets/resi-logo.svg';
fs.writeFileSync(outputPath, svg);
console.log(`✅ Logo saved to: ${outputPath}`);
console.log('The logo is an SVG file that React Native can render.');
