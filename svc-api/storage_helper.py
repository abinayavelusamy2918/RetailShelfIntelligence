"""
Cloud Storage Helper for RetailShelf
Handles image uploads to Google Cloud Storage
"""
import os
from pathlib import Path
from google.cloud import storage
from typing import Optional

# Configuration
BUCKET_NAME = os.getenv('GCS_BUCKET_NAME', 'retailshelf-uploads')
USE_CLOUD_STORAGE = os.getenv('USE_CLOUD_STORAGE', 'true').lower() == 'true'

# Initialize storage client (will use Application Default Credentials on Cloud Run)
try:
    storage_client = storage.Client()
    bucket = storage_client.bucket(BUCKET_NAME)
    print(f"✅ Cloud Storage initialized: bucket={BUCKET_NAME}")
except Exception as e:
    print(f"⚠️  Cloud Storage initialization failed: {e}")
    storage_client = None
    bucket = None


def upload_to_gcs(local_file_path: Path, destination_blob_name: str) -> Optional[str]:
    """
    Upload a file to Google Cloud Storage

    Args:
        local_file_path: Path to local file
        destination_blob_name: Name for the blob in GCS (e.g., 'scans/image.jpg')

    Returns:
        Public URL of uploaded file, or None if upload fails
    """
    if not USE_CLOUD_STORAGE or bucket is None:
        print(f"⚠️  Cloud Storage not enabled, using local storage")
        return None

    try:
        # Upload file
        blob = bucket.blob(destination_blob_name)
        blob.upload_from_filename(str(local_file_path))

        # Make blob publicly readable
        blob.make_public()

        # Return public URL
        public_url = blob.public_url
        print(f"✅ Uploaded to GCS: {destination_blob_name} -> {public_url}")
        return public_url

    except Exception as e:
        print(f"❌ GCS upload failed: {e}")
        return None


def get_gcs_url(blob_name: str) -> str:
    """
    Get public URL for a blob in GCS

    Args:
        blob_name: Name of the blob (e.g., 'scans/image.jpg')

    Returns:
        Public URL
    """
    return f"https://storage.googleapis.com/{BUCKET_NAME}/{blob_name}"


def delete_from_gcs(blob_name: str) -> bool:
    """
    Delete a file from Google Cloud Storage

    Args:
        blob_name: Name of the blob to delete

    Returns:
        True if successful, False otherwise
    """
    if not USE_CLOUD_STORAGE or bucket is None:
        return False

    try:
        blob = bucket.blob(blob_name)
        blob.delete()
        print(f"✅ Deleted from GCS: {blob_name}")
        return True
    except Exception as e:
        print(f"❌ GCS deletion failed: {e}")
        return False


def get_signed_url(blob_name: str, expiration_minutes: int = 60) -> Optional[str]:
    """
    Generate a signed URL for accessing a private blob in GCS

    Args:
        blob_name: Name of the blob (e.g., 'scans/image.jpg')
        expiration_minutes: How long the signed URL should be valid (default: 60 minutes)

    Returns:
        Signed URL string, or None if generation fails
    """
    if not USE_CLOUD_STORAGE or bucket is None:
        return None

    try:
        from datetime import timedelta

        blob = bucket.blob(blob_name)

        # Generate signed URL valid for specified duration
        signed_url = blob.generate_signed_url(
            version="v4",
            expiration=timedelta(minutes=expiration_minutes),
            method="GET"
        )

        return signed_url
    except Exception as e:
        print(f"❌ Failed to generate signed URL for {blob_name}: {e}")
        return None


def convert_local_path_to_signed_url(image_url: str) -> str:
    """
    Convert a local image path to a signed Cloud Storage URL

    Args:
        image_url: Local path like '/images/filename.jpg' or full GCS URL

    Returns:
        Signed URL if path is local, otherwise returns original URL
    """
    if not image_url:
        return image_url

    # If already a full URL, return as-is
    if image_url.startswith('http'):
        return image_url

    # Extract filename from local path
    if image_url.startswith('/images/'):
        filename = image_url.replace('/images/', '')
        # Generate signed URL for the blob
        signed_url = get_signed_url(filename)
        return signed_url if signed_url else image_url

    return image_url
