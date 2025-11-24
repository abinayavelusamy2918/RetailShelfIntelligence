#!/usr/bin/env python3
"""
Simple Cloud SQL migration - exports SQLite to SQL dump and imports to Cloud SQL
"""
import subprocess
import sys
import os

# Configuration
SQLITE_DB = "svc-api/metadata.db"
SQL_DUMP = "/tmp/retailshelf_dump.sql"
PROJECT_ID = "jovial-evening-479108-e1"
INSTANCE_NAME = "retailshelf-db"
DB_NAME = "retailshelf"
BUCKET = "retailshelf-uploads"

print("=" * 60)
print("🚀 Migrating SQLite to Cloud SQL (PostgreSQL)")
print("=" * 60)
print()

# Step 1: Export SQLite to SQL dump
print("1️⃣  Exporting SQLite database to SQL dump...")
try:
    # Use sqlite3 to create a dump
    with open(SQL_DUMP, 'w') as f:
        subprocess.run([
            'sqlite3', SQLITE_DB, '.dump'
        ], stdout=f, check=True)
    print(f"✅ Exported to {SQL_DUMP}")

    # Check file size
    size = os.path.getsize(SQL_DUMP)
    print(f"   File size: {size / 1024 / 1024:.2f} MB")
    print()
except Exception as e:
    print(f"❌ Error: {e}")
    sys.exit(1)

# Step 2: Convert SQLite dump to PostgreSQL format
print("2️⃣  Converting SQLite syntax to PostgreSQL...")
try:
    with open(SQL_DUMP, 'r') as f:
        content = f.read()

    # Basic conversions for PostgreSQL compatibility
    content = content.replace('AUTOINCREMENT', 'SERIAL')
    content = content.replace('INTEGER PRIMARY KEY AUTOINCREMENT', 'SERIAL PRIMARY KEY')
    content = content.replace('DATETIME', 'TIMESTAMP')
    content = content.replace('BEGIN TRANSACTION;', 'BEGIN;')

    # Write converted content
    pg_dump = SQL_DUMP.replace('.sql', '_pg.sql')
    with open(pg_dump, 'w') as f:
        f.write(content)

    print(f"✅ Converted to PostgreSQL format: {pg_dump}")
    print()
except Exception as e:
    print(f"❌ Error: {e}")
    sys.exit(1)

# Step 3: Upload to Cloud Storage
print("3️⃣  Uploading SQL dump to Cloud Storage...")
try:
    subprocess.run([
        'gsutil', 'cp', pg_dump, f'gs://{BUCKET}/migration/schema.sql'
    ], check=True)
    print(f"✅ Uploaded to gs://{BUCKET}/migration/schema.sql")
    print()
except Exception as e:
    print(f"❌ Error: {e}")
    sys.exit(1)

# Step 4: Import to Cloud SQL
print("4️⃣  Importing to Cloud SQL...")
print("   This may take a few minutes...")
print()

try:
    subprocess.run([
        'gcloud', 'sql', 'import', 'sql', INSTANCE_NAME,
        f'gs://{BUCKET}/migration/schema.sql',
        f'--database={DB_NAME}',
        f'--project={PROJECT_ID}',
        '--quiet'
    ], check=True)
    print("✅ Import complete!")
    print()
except Exception as e:
    print(f"⚠️  Import may have had issues: {e}")
    print("   This is often due to syntax differences. Manual fixes may be needed.")
    print()

print("=" * 60)
print("📝 Next Steps")
print("=" * 60)
print()
print("1. Test Cloud SQL connection")
print("2. Verify data was imported")
print("3. Update API to use Cloud SQL")
print("4. Redeploy API service")
print()
