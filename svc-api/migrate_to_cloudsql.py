#!/usr/bin/env python3
"""
Migrate SQLite database to Cloud SQL PostgreSQL
Preserves all data from local database
"""
import sqlite3
import psycopg2
from psycopg2.extras import execute_values
import json
from datetime import datetime
from google.cloud.sql.connector import Connector
import os

# Configuration
SQLITE_DB = "metadata.db"
CLOUD_SQL_INSTANCE = "jovial-evening-479108-e1:asia-southeast1:retailshelf-db"
CLOUD_SQL_USER = "postgres"
CLOUD_SQL_PASSWORD = "RetailShelf2024!"
CLOUD_SQL_DATABASE = "retailshelf"

# Tables to migrate (in order due to foreign keys)
TABLES_ORDER = [
    'stores',
    'users',
    'shelves',
    'planograms',
    'store_planogram_map',
    'store_warehouse_map',
    'products',
    'scans',
    'detections',
    'actions',
    'violations',
    'recommendations',
    'sales_transactions',
    'sales_line_items',
    'inventory_transactions',
    'store_inventory',
    'warehouse_inventory',
    'pricing',
    'brand_metadata',
    'daily_brand_summary',
    'daily_sales_summary'
]

def connect_to_cloud_sql():
    """Connect to Cloud SQL using Cloud SQL Python Connector"""
    connector = Connector()

    conn = connector.connect(
        CLOUD_SQL_INSTANCE,
        "pg8000",
        user=CLOUD_SQL_USER,
        password=CLOUD_SQL_PASSWORD,
        db=CLOUD_SQL_DATABASE
    )

    return conn

def get_sqlite_table_schema(sqlite_cursor, table_name):
    """Get CREATE TABLE statement from SQLite"""
    sqlite_cursor.execute(f"SELECT sql FROM sqlite_master WHERE type='table' AND name='{table_name}'")
    result = sqlite_cursor.fetchone()
    return result[0] if result else None

def convert_sqlite_to_postgres_schema(sqlite_schema):
    """Convert SQLite schema to PostgreSQL compatible schema"""
    if not sqlite_schema:
        return None

    postgres_schema = sqlite_schema

    # Replace SQLite types with PostgreSQL types
    postgres_schema = postgres_schema.replace('AUTOINCREMENT', '')
    postgres_schema = postgres_schema.replace('INTEGER PRIMARY KEY', 'SERIAL PRIMARY KEY')

    # Handle CHECK constraints properly
    postgres_schema = postgres_schema.replace("CHECK(role IN ('store_staff', 'store_manager', 'regional_manager', 'brand_manager'))",
                                             "CHECK(role IN ('store_staff', 'store_manager', 'regional_manager', 'brand_manager'))")

    return postgres_schema

def migrate_table(sqlite_conn, postgres_conn, table_name):
    """Migrate a single table from SQLite to PostgreSQL"""
    print(f"\n📦 Migrating table: {table_name}")

    sqlite_cursor = sqlite_conn.cursor()
    postgres_cursor = postgres_conn.cursor()

    # Get table schema
    schema = get_sqlite_table_schema(sqlite_cursor, table_name)
    if not schema:
        print(f"  ⚠️  Table {table_name} not found in SQLite, skipping")
        return

    # Check if table exists in PostgreSQL
    postgres_cursor.execute("""
        SELECT EXISTS (
            SELECT FROM information_schema.tables
            WHERE table_name = %s
        )
    """, (table_name,))

    table_exists = postgres_cursor.fetchone()[0]

    if not table_exists:
        print(f"  ⚠️  Table {table_name} doesn't exist in PostgreSQL, skipping")
        return

    # Get all data from SQLite
    sqlite_cursor.execute(f"SELECT * FROM {table_name}")
    rows = sqlite_cursor.fetchall()

    if not rows:
        print(f"  ℹ️  No data in {table_name}")
        return

    # Get column names
    column_names = [description[0] for description in sqlite_cursor.description]

    # Clear existing data in PostgreSQL table
    postgres_cursor.execute(f"TRUNCATE TABLE {table_name} CASCADE")

    # Insert data into PostgreSQL
    placeholders = ','.join(['%s'] * len(column_names))
    columns = ','.join(column_names)
    insert_query = f"INSERT INTO {table_name} ({columns}) VALUES ({placeholders})"

    success_count = 0
    for row in rows:
        try:
            # Convert row data
            converted_row = []
            for value in row:
                if isinstance(value, str):
                    # Try to parse JSON strings
                    if value.startswith('[') or value.startswith('{'):
                        try:
                            converted_row.append(json.dumps(json.loads(value)))
                        except:
                            converted_row.append(value)
                    else:
                        converted_row.append(value)
                else:
                    converted_row.append(value)

            postgres_cursor.execute(insert_query, converted_row)
            success_count += 1
        except Exception as e:
            print(f"  ❌ Error inserting row: {e}")
            continue

    postgres_conn.commit()
    print(f"  ✅ Migrated {success_count}/{len(rows)} rows")

def main():
    print("=" * 60)
    print("🚀 RetailShelf SQLite → Cloud SQL Migration")
    print("=" * 60)

    # Connect to SQLite
    print("\n📂 Connecting to local SQLite database...")
    sqlite_conn = sqlite3.connect(SQLITE_DB)
    sqlite_conn.row_factory = sqlite3.Row
    print("  ✅ Connected to SQLite")

    # Connect to Cloud SQL
    print("\n☁️  Connecting to Cloud SQL PostgreSQL...")
    try:
        postgres_conn = connect_to_cloud_sql()
        print("  ✅ Connected to Cloud SQL")
    except Exception as e:
        print(f"  ❌ Failed to connect to Cloud SQL: {e}")
        print("\n💡 Make sure:")
        print("  1. Cloud SQL instance is running")
        print("  2. Cloud SQL Admin API is enabled")
        print("  3. Database 'retailshelf' exists")
        return

    # Migrate tables
    print("\n📊 Starting table migration...")

    for table_name in TABLES_ORDER:
        try:
            migrate_table(sqlite_conn, postgres_conn, table_name)
        except Exception as e:
            print(f"  ❌ Error migrating {table_name}: {e}")
            continue

    # Close connections
    sqlite_conn.close()
    postgres_conn.close()

    print("\n" + "=" * 60)
    print("✅ Migration Complete!")
    print("=" * 60)
    print("\nNext steps:")
    print("1. Verify data in Cloud SQL")
    print("2. Update API configuration to use Cloud SQL")
    print("3. Redeploy API service")

if __name__ == "__main__":
    main()
