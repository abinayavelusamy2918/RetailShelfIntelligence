#!/usr/bin/env python3
"""
Upload existing local images to Google Cloud Storage
"""
import os
import sys
from pathlib import Path
from google.cloud import storage

# Configuration
BUCKET_NAME = "retailshelf-uploads"
LOCAL_IMAGES_DIR = "/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/data/uploads"
GCS_PREFIX = "scans/"

def upload_images():
    """Upload all images from local directory to GCS"""
    print("=" * 60)
    print("📸 Uploading Local Images to Cloud Storage")
    print("=" * 60)
    print()

    # Initialize GCS client
    try:
        storage_client = storage.Client()
        bucket = storage_client.bucket(BUCKET_NAME)
        print(f"✅ Connected to bucket: gs://{BUCKET_NAME}")
    except Exception as e:
        print(f"❌ Error connecting to Cloud Storage: {e}")
        return False

    # Get all image files
    image_dir = Path(LOCAL_IMAGES_DIR)
    if not image_dir.exists():
        print(f"❌ Directory not found: {LOCAL_IMAGES_DIR}")
        return False

    image_files = list(image_dir.glob("*.jpg")) + list(image_dir.glob("*.jpeg")) + list(image_dir.glob("*.png"))
    total_images = len(image_files)

    print(f"📂 Found {total_images} images in {LOCAL_IMAGES_DIR}")
    print()

    if total_images == 0:
        print("No images to upload")
        return True

    # Upload each image
    uploaded = 0
    skipped = 0
    failed = 0

    for idx, image_path in enumerate(image_files, 1):
        filename = image_path.name
        blob_name = f"{GCS_PREFIX}{filename}"
        blob = bucket.blob(blob_name)

        # Check if already exists
        if blob.exists():
            print(f"[{idx}/{total_images}] ⏭️  Skipping (already exists): {filename}")
            skipped += 1
            continue

        try:
            # Upload the image
            blob.upload_from_filename(str(image_path))

            # Make it publicly accessible
            blob.make_public()

            public_url = f"https://storage.googleapis.com/{BUCKET_NAME}/{blob_name}"
            print(f"[{idx}/{total_images}] ✅ Uploaded: {filename}")
            uploaded += 1

        except Exception as e:
            print(f"[{idx}/{total_images}] ❌ Failed: {filename} - {e}")
            failed += 1

    # Summary
    print()
    print("=" * 60)
    print("📊 Upload Summary")
    print("=" * 60)
    print(f"✅ Uploaded: {uploaded}")
    print(f"⏭️  Skipped (already exists): {skipped}")
    print(f"❌ Failed: {failed}")
    print(f"📁 Total processed: {total_images}")
    print()
    print(f"🌐 Images are now available at:")
    print(f"   https://storage.googleapis.com/{BUCKET_NAME}/{GCS_PREFIX}")
    print()

    return failed == 0

if __name__ == "__main__":
    success = upload_images()
    sys.exit(0 if success else 1)
