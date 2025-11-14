#!/usr/bin/env python3
"""
Test trained YOLO model on images

Usage:
    python3 test_trained_model.py runs/detect/train/weights/best.pt test-image.jpg
"""
import sys
from ultralytics import YOLO
import cv2
from pathlib import Path

def test_model(model_path, image_path):
    """Test trained model on an image"""

    print("=" * 70)
    print("🧪 Testing Trained YOLO Model")
    print("=" * 70)
    print()

    # Load model
    print(f"Loading model: {model_path}")
    model = YOLO(model_path)

    # Load image
    print(f"Loading image: {image_path}")
    img = cv2.imread(image_path)
    if img is None:
        print(f"❌ Could not load image: {image_path}")
        return

    print()
    print("🔍 Running inference...")

    # Run inference
    results = model(img, conf=0.25, iou=0.5)

    # Display results
    print("=" * 70)
    print("📊 Detection Results")
    print("=" * 70)
    print()

    detections = results[0].boxes
    print(f"Total detections: {len(detections)}")
    print()

    if len(detections) == 0:
        print("❌ No objects detected")
        print()
        print("Tips:")
        print("  - Lower confidence threshold in config")
        print("  - Check if image contains trained products")
        print("  - Verify model was trained successfully")
    else:
        # Group detections by class
        class_counts = {}
        for det in detections:
            cls_id = int(det.cls[0])
            cls_name = model.names[cls_id]
            conf = float(det.conf[0])

            if cls_name not in class_counts:
                class_counts[cls_name] = []
            class_counts[cls_name].append(conf)

        # Display summary
        for cls_name, confidences in class_counts.items():
            print(f"📦 {cls_name}:")
            print(f"   Count: {len(confidences)}")
            print(f"   Avg Confidence: {sum(confidences)/len(confidences)*100:.1f}%")
            print(f"   Max Confidence: {max(confidences)*100:.1f}%")
            print(f"   Min Confidence: {min(confidences)*100:.1f}%")
            print()

    # Save annotated image
    annotated = results[0].plot()
    output_path = Path(image_path).stem + '_annotated.jpg'
    cv2.imwrite(output_path, annotated)

    print("=" * 70)
    print(f"✅ Annotated image saved: {output_path}")
    print("=" * 70)
    print()

    # Show confidence assessment
    if len(detections) > 0:
        avg_conf = sum([float(det.conf[0]) for det in detections]) / len(detections)
        print("📈 Confidence Assessment:")
        if avg_conf > 0.80:
            print(f"   🎉 Excellent! ({avg_conf*100:.1f}% average)")
            print("   Model is production-ready")
        elif avg_conf > 0.60:
            print(f"   ✅ Good! ({avg_conf*100:.1f}% average)")
            print("   Consider training longer for better results")
        elif avg_conf > 0.40:
            print(f"   ⚠️  Moderate ({avg_conf*100:.1f}% average)")
            print("   Recommendations:")
            print("   - Add more training images")
            print("   - Improve labeling quality")
            print("   - Train for more epochs")
        else:
            print(f"   ❌ Low ({avg_conf*100:.1f}% average)")
            print("   Model needs more training")

def main():
    if len(sys.argv) < 3:
        print("Usage: python3 test_trained_model.py MODEL_PATH IMAGE_PATH")
        print()
        print("Example:")
        print("  python3 test_trained_model.py runs/detect/train/weights/best.pt test-shelf.jpg")
        sys.exit(1)

    model_path = sys.argv[1]
    image_path = sys.argv[2]

    if not Path(model_path).exists():
        print(f"❌ Model not found: {model_path}")
        sys.exit(1)

    if not Path(image_path).exists():
        print(f"❌ Image not found: {image_path}")
        sys.exit(1)

    test_model(model_path, image_path)

if __name__ == '__main__':
    main()
