#!/usr/bin/env python3
"""
Create a simulated shelf image for testing
"""
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import requests
from io import BytesIO

def create_simulated_shelf(width=640, height=480):
    """Create a simulated retail shelf image"""
    print("🎨 Creating simulated shelf image...")
    
    # Create blank image
    img = np.ones((height, width, 3), dtype=np.uint8) * 200  # Light gray background
    
    # Draw shelf structure
    # Top shelf
    cv2.rectangle(img, (50, 50), (590, 150), (139, 90, 43), -1)  # Brown shelf
    cv2.rectangle(img, (50, 50), (590, 150), (0, 0, 0), 2)  # Border
    
    # Middle shelf
    cv2.rectangle(img, (50, 170), (590, 270), (139, 90, 43), -1)
    cv2.rectangle(img, (50, 170), (590, 270), (0, 0, 0), 2)
    
    # Bottom shelf  
    cv2.rectangle(img, (50, 290), (590, 390), (139, 90, 43), -1)
    cv2.rectangle(img, (50, 290), (590, 390), (0, 0, 0), 2)
    
    # Simulate products as colored rectangles
    products = [
        # Top shelf
        ((60, 60), (140, 140), (255, 0, 0), "Alpha"),    # Red - Alpha Chips
        ((160, 60), (240, 140), (0, 0, 255), "Beta"),    # Blue - Beta Chips
        ((260, 60), (340, 140), (255, 0, 0), "Alpha"),
        ((360, 60), (440, 140), (0, 0, 255), "Beta"),
        ((460, 60), (540, 140), (255, 0, 0), "Alpha"),
        
        # Middle shelf
        ((60, 180), (140, 260), (0, 0, 255), "Beta"),
        ((160, 180), (240, 260), (255, 0, 0), "Alpha"),
        ((260, 180), (340, 260), (0, 0, 255), "Beta"),
        ((360, 180), (440, 260), (255, 0, 0), "Alpha"),
        ((460, 180), (540, 260), (0, 0, 255), "Beta"),
        
        # Bottom shelf
        ((60, 300), (140, 380), (255, 0, 0), "Alpha"),
        ((160, 300), (240, 380), (0, 0, 255), "Beta"),
        ((260, 300), (340, 380), (255, 0, 0), "Alpha"),
        ((360, 300), (440, 380), (0, 0, 255), "Beta"),
        ((460, 300), (540, 380), (255, 0, 0), "Alpha"),
    ]
    
    # Draw products
    for (x1, y1), (x2, y2), color, label in products:
        # Draw product box
        cv2.rectangle(img, (x1, y1), (x2, y2), color, -1)
        cv2.rectangle(img, (x1, y1), (x2, y2), (0, 0, 0), 2)
        
        # Add label
        cv2.putText(img, label, (x1+5, y1+20), 
                   cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255, 255, 255), 1)
        
        # Add price tag
        price_y = y2 - 15
        cv2.rectangle(img, (x1, price_y), (x1+40, y2), (255, 255, 255), -1)
        price = "$1.50" if "Alpha" in label else "$1.60"
        cv2.putText(img, price, (x1+2, y2-2), 
                   cv2.FONT_HERSHEY_SIMPLEX, 0.3, (0, 0, 0), 1)
    
    # Add title
    cv2.putText(img, "TEST RETAIL SHELF", (150, 30), 
               cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 0, 0), 2)
    
    return img

def download_real_image(url, output_path):
    """Download a real shelf image from URL"""
    print(f"📥 Downloading image from {url}...")
    try:
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        
        img = Image.open(BytesIO(response.content))
        img.save(output_path)
        print(f"✅ Image saved to {output_path}")
        return True
    except Exception as e:
        print(f"❌ Failed to download: {e}")
        return False

def main():
    """Main function"""
    print("=" * 60)
    print("🏪 Retail Shelf Test Image Generator")
    print("=" * 60)
    print()
    
    # Option 1: Try to download a real retail shelf image
    real_shelf_urls = [
        "https://images.unsplash.com/photo-1578916171728-46686eac8d58?w=640",  # Supermarket aisle
        "https://images.pexels.com/photos/264636/pexels-photo-264636.jpeg?w=640",  # Grocery store
    ]
    
    print("Option 1: Download real shelf image")
    for i, url in enumerate(real_shelf_urls, 1):
        print(f"  {i}. {url}")
    print()
    
    downloaded = False
    for url in real_shelf_urls:
        if download_real_image(url, "test-shelf-real.jpg"):
            downloaded = True
            break
    
    print()
    
    # Option 2: Create simulated shelf
    print("Option 2: Create simulated shelf image")
    img = create_simulated_shelf()
    cv2.imwrite("test-shelf-simulated.jpg", img)
    print("✅ Simulated shelf saved to test-shelf-simulated.jpg")
    print()
    
    # Summary
    print("=" * 60)
    print("📁 Test Images Created:")
    print("=" * 60)
    
    if downloaded:
        print("  ✅ test-shelf-real.jpg (downloaded)")
    
    print("  ✅ test-shelf-simulated.jpg (generated)")
    print()
    
    print("You can now test with:")
    print("  python3 test_with_image.py test-shelf-simulated.jpg")
    if downloaded:
        print("  python3 test_with_image.py test-shelf-real.jpg")
    print()

if __name__ == "__main__":
    main()
