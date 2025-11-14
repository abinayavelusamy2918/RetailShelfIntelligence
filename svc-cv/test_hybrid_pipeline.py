#!/usr/bin/env python3
"""
Test the new Smart Hybrid pipeline (VLM-first with YOLO fallback)
"""
import cv2
import yaml
import logging
import sys
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables from .env file
env_path = Path(__file__).parent / '.env'
load_dotenv(dotenv_path=env_path)

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

def test_hybrid_pipeline():
    """Test the hybrid VLM-first + YOLO fallback pipeline"""

    # Load config
    config_path = Path(__file__).parent / "config.yml"
    with open(config_path) as f:
        config = yaml.safe_load(f)

    # Import inference engine
    from inference import InferenceEngine

    # Initialize engine
    logger.info("Initializing Inference Engine...")
    engine = InferenceEngine(config)

    # Find a test image
    test_images = list(Path("datasets/retail_shelf/valid/images").glob("*.jpg"))
    if not test_images:
        logger.error("No test images found!")
        return

    test_image_path = test_images[0]
    logger.info(f"Using test image: {test_image_path}")

    # Load image
    image = cv2.imread(str(test_image_path))
    if image is None:
        logger.error(f"Failed to load image: {test_image_path}")
        return

    logger.info(f"Image shape: {image.shape}")

    # Run inference
    logger.info("\n" + "="*60)
    logger.info("Starting Hybrid Pipeline Test")
    logger.info("="*60)

    detections, price_tags, metrics = engine.predict(image)

    # Print results
    logger.info("\n" + "="*60)
    logger.info("RESULTS")
    logger.info("="*60)
    logger.info(f"Detection Method: {metrics.get('detection_method', 'unknown')}")
    logger.info(f"Total Detections: {len(detections)}")
    logger.info(f"Latency: {metrics['latency_ms']:.1f}ms")
    logger.info(f"Avg Confidence: {metrics['confidence_avg']:.2f}")

    if detections:
        logger.info("\nFirst 5 Detections:")
        for i, det in enumerate(detections[:5], 1):
            logger.info(f"  {i}. SKU: {det['sku']}")
            logger.info(f"     Bbox Confidence: {det['conf']:.2f}")
            logger.info(f"     SKU Confidence: {det.get('sku_confidence', det['conf']):.2f}")
            logger.info(f"     Class: {det.get('class_name', 'unknown')}")

    if price_tags:
        logger.info(f"\nPrice Tags Found: {len(price_tags)}")

    logger.info("\n" + "="*60)

    # Test interpretation
    if metrics.get('detection_method') == 'vlm':
        logger.info("✅ SUCCESS: VLM-first approach worked!")
        logger.info("   The VLM detected products with sufficient confidence.")
    elif metrics.get('detection_method') == 'yolo':
        logger.info("⚠️  FALLBACK: YOLO was used")
        logger.info("   VLM confidence was below threshold or failed.")
        logger.info("   This is expected for poor quality images.")
    else:
        logger.info("❓ UNKNOWN: Detection method not reported")

    logger.info("\n" + "="*60)

if __name__ == "__main__":
    test_hybrid_pipeline()
