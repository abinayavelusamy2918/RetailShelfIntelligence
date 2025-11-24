#!/usr/bin/env python3
"""
Update image URLs in database to point to Cloud Storage
"""
import sqlite3
import sys

# Configuration
DB_PATH = "/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/svc-api/metadata.db"
GCS_BASE_URL = "https://storage.googleapis.com/retailshelf-uploads/scans/"

def update_image_urls():
    """Update all image URLs to point to Cloud Storage"""
    print("=" * 60)
    print("🔄 Updating Image URLs to Cloud Storage")
    print("=" * 60)
    print()

    try:
        # Connect to database
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        print(f"✅ Connected to database: {DB_PATH}")
        print()

        # Get current scans with old URLs
        cursor.execute("""
            SELECT scan_id, image_url, thumbnail_url
            FROM scans
            WHERE image_url LIKE '/images/%' OR image_url LIKE '/uploads/%'
            ORDER BY created_at DESC
        """)

        old_scans = cursor.fetchall()
        print(f"📊 Found {len(old_scans)} scans with old image URLs")
        print()

        if len(old_scans) == 0:
            print("✅ All image URLs are already up to date!")
            return True

        # Show first few examples
        print("Examples of current URLs:")
        for i, (scan_id, image_url, thumb_url) in enumerate(old_scans[:3]):
            print(f"  {scan_id}: {image_url}")
        print()

        # Update each scan
        updated = 0
        for scan_id, image_url, thumbnail_url in old_scans:
            # Extract filename from path
            if '/' in image_url:
                filename = image_url.split('/')[-1]
            else:
                filename = image_url

            # Build new Cloud Storage URL
            new_image_url = f"{GCS_BASE_URL}{filename}"
            new_thumbnail_url = f"{GCS_BASE_URL}{filename}"  # Same for now

            # Update the database
            cursor.execute("""
                UPDATE scans
                SET image_url = ?,
                    thumbnail_url = ?
                WHERE scan_id = ?
            """, (new_image_url, new_thumbnail_url, scan_id))

            updated += 1

        # Commit changes
        conn.commit()
        print(f"✅ Updated {updated} scan records")
        print()

        # Verify updates
        cursor.execute("""
            SELECT scan_id, image_url
            FROM scans
            WHERE image_url LIKE 'https://storage.googleapis.com/%'
            ORDER BY created_at DESC
            LIMIT 3
        """)

        updated_scans = cursor.fetchall()
        print("Verification - New URLs:")
        for scan_id, image_url in updated_scans:
            print(f"  {scan_id}: {image_url}")
        print()

        conn.close()

        print("=" * 60)
        print("✅ Database Update Complete!")
        print("=" * 60)
        print()
        print("Next step: Deploy API to update Cloud Run database")
        print()

        return True

    except Exception as e:
        print(f"❌ Error: {e}")
        return False

if __name__ == "__main__":
    success = update_image_urls()
    sys.exit(0 if success else 1)
