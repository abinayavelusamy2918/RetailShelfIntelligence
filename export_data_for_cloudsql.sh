#!/bin/bash

# Export current SQLite database schema and data for Cloud SQL migration
set -e

DB_PATH="svc-api/metadata.db"
EXPORT_DIR="/tmp/db_export"
BUCKET="gs://retailshelf-uploads/migration"

echo "========================================="
echo "📦 Exporting Database for Cloud SQL"
echo "========================================="
echo ""

# Create export directory
mkdir -p "$EXPORT_DIR"

echo "1️⃣  Exporting current schema..."
sqlite3 "$DB_PATH" ".schema" > "$EXPORT_DIR/schema.sql"
echo "✅ Schema exported"
echo ""

echo "2️⃣  Exporting all data as SQL inserts..."
sqlite3 "$DB_PATH" ".dump" > "$EXPORT_DIR/full_dump.sql"
echo "✅ Full dump created"
echo ""

echo "3️⃣  Exporting data statistics..."
sqlite3 "$DB_PATH" << 'EOF' > "$EXPORT_DIR/stats.txt"
.mode column
.headers on
SELECT 'stores' as table_name, COUNT(*) as count FROM stores
UNION ALL SELECT 'users', COUNT(*) FROM users
UNION ALL SELECT 'scans', COUNT(*) FROM scans
UNION ALL SELECT 'detections', COUNT(*) FROM detections
UNION ALL SELECT 'actions', COUNT(*) FROM actions
UNION ALL SELECT 'violations', COUNT(*) FROM violations
UNION ALL SELECT 'sales_transactions', COUNT(*) FROM sales_transactions;
EOF
cat "$EXPORT_DIR/stats.txt"
echo ""

echo "4️⃣  Uploading to Cloud Storage..."
gsutil -m cp -r "$EXPORT_DIR/*" "$BUCKET/"
echo "✅ Uploaded to $BUCKET"
echo ""

echo "========================================="
echo "✅ Export Complete!"
echo "========================================="
echo ""
echo "Files exported to: $EXPORT_DIR"
echo "Uploaded to: $BUCKET"
echo ""
echo "Next: Run the Cloud SQL migration script"
echo ""
