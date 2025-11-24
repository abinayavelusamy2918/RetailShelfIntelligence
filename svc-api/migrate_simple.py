#!/usr/bin/env python3
"""
Simple migration script - exports SQLite data to JSON for import to Cloud SQL
This avoids authentication issues by using gcloud sql import
"""
import sqlite3
import json
from pathlib import Path

SQLITE_DB = "metadata.db"
OUTPUT_DIR = Path("migration_data")

# Tables to export (in dependency order)
TABLES = [
    'stores', 'users', 'shelves', 'planograms', 'store_planogram_map',
    'store_warehouse_map', 'products', 'scans', 'detections', 'actions',
    'violations', 'recommendations', 'sales_transactions', 'sales_line_items',
    'inventory_transactions', 'store_inventory', 'warehouse_inventory',
    'pricing', 'brand_metadata', 'daily_brand_summary', 'daily_sales_summary'
]

def export_table_to_sql(conn, table_name, output_file):
    """Export table data to SQL INSERT statements"""
    cursor = conn.cursor()

    # Get table schema
    cursor.execute(f"PRAGMA table_info({table_name})")
    columns = [col[1] for col in cursor.fetchall()]

    # Get all data, filtering orphaned records
    if table_name == 'actions':
        # Only export actions that have valid scan_id references
        cursor.execute(f"SELECT * FROM {table_name} WHERE scan_id IN (SELECT scan_id FROM scans)")
    elif table_name == 'violations':
        cursor.execute(f"SELECT * FROM {table_name} WHERE scan_id IN (SELECT scan_id FROM scans)")
    elif table_name == 'detections':
        cursor.execute(f"SELECT * FROM {table_name} WHERE scan_id IN (SELECT scan_id FROM scans)")
    elif table_name == 'recommendations':
        cursor.execute(f"SELECT * FROM {table_name} WHERE scan_id IN (SELECT scan_id FROM scans)")
    else:
        cursor.execute(f"SELECT * FROM {table_name}")
    rows = cursor.fetchall()

    if not rows:
        print(f"  ℹ️  {table_name}: No data")
        return

    with open(output_file, 'w') as f:
        for row in rows:
            # Convert row to SQL INSERT
            values = []
            for val in row:
                if val is None:
                    values.append('NULL')
                elif isinstance(val, str):
                    # Escape single quotes
                    escaped = val.replace("'", "''")
                    values.append(f"'{escaped}'")
                elif isinstance(val, (int, float)):
                    values.append(str(val))
                else:
                    values.append(f"'{val}'")

            cols_str = ', '.join(columns)
            vals_str = ', '.join(values)
            f.write(f"INSERT INTO {table_name} ({cols_str}) VALUES ({vals_str}) ON CONFLICT DO NOTHING;\n")

    print(f"  ✅ {table_name}: {len(rows)} rows exported")

def main():
    print("=" * 60)
    print("SQLite Data Export for Cloud SQL Migration")
    print("=" * 60)

    # Create output directory
    OUTPUT_DIR.mkdir(exist_ok=True)

    # Connect to SQLite
    conn = sqlite3.connect(SQLITE_DB)
    conn.row_factory = sqlite3.Row

    print("\n📦 Exporting tables...")

    for table in TABLES:
        output_file = OUTPUT_DIR / f"{table}.sql"
        try:
            export_table_to_sql(conn, table, output_file)
        except Exception as e:
            print(f"  ⚠️  {table}: Error - {e}")

    conn.close()

    # Create combined file
    combined_file = OUTPUT_DIR / "all_data.sql"
    with open(combined_file, 'w') as outfile:
        for table in TABLES:
            table_file = OUTPUT_DIR / f"{table}.sql"
            if table_file.exists():
                outfile.write(f"\n-- {table}\n")
                with open(table_file) as infile:
                    outfile.write(infile.read())

    print("\n" + "=" * 60)
    print("✅ Export Complete!")
    print("=" * 60)
    print(f"\nData exported to: {OUTPUT_DIR}/")
    print(f"Combined file: {combined_file}")
    print("\nTo import to Cloud SQL:")
    print("  gcloud sql import sql retailshelf-db gs://YOUR_BUCKET/all_data.sql")

if __name__ == "__main__":
    main()
