#!/usr/bin/env python3
"""
Migrate SQLite data to PostgreSQL Cloud SQL - Version 2
Handles dependencies and data type conversions
"""
import sqlite3
import psycopg2
import os

# SQLite database
SQLITE_DB = "/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/svc-api/metadata.db"

# PostgreSQL connection
PG_HOST = os.getenv("PG_HOST", "34.126.156.254")
PG_PORT = os.getenv("PG_PORT", "5432")
PG_DB = os.getenv("PG_DB", "retailshelf")
PG_USER = os.getenv("PG_USER", "postgres")
PG_PASSWORD = os.getenv("PG_PASSWORD", "RetailShelf2024!")

# Table migration order (respecting foreign keys)
TABLE_ORDER = [
    'users',
    'stores',
    'products',
    'shelves',
    'pricing',
    'planograms',
    'store_planogram_map',
    'store_inventory',
    'warehouse_inventory',
    'store_warehouse_map',
    'inventory_transactions',
    'scans',
    'violations',
    'actions',
    'detections',
    'recommendations',
    'brand_metadata',
    'sales_transactions',
    'sales_line_items',
    'daily_sales_summary',
    'daily_brand_summary',
]

def convert_boolean(value):
    """Convert SQLite integer boolean to PostgreSQL boolean"""
    if value in (0, '0', False, 'false', 'False'):
        return False
    elif value in (1, '1', True, 'true', 'True'):
        return True
    return value

def convert_row_values(row, table_name):
    """Convert row values for PostgreSQL compatibility"""
    converted = list(row)

    # Handle boolean conversions for known boolean columns
    boolean_columns = {
        'stores': [4],  # is_active
        'products': [8],  # is_active
    }

    if table_name in boolean_columns:
        for idx in boolean_columns[table_name]:
            if idx < len(converted) and converted[idx] is not None:
                converted[idx] = convert_boolean(converted[idx])

    return tuple(converted)

def get_sqlite_schema(cursor, table_name):
    """Get CREATE TABLE statement from SQLite"""
    cursor.execute(f"SELECT sql FROM sqlite_master WHERE type='table' AND name='{table_name}'")
    result = cursor.fetchone()
    return result[0] if result else None

def convert_sqlite_to_postgres(sqlite_sql):
    """Convert SQLite CREATE TABLE to PostgreSQL"""
    pg_sql = sqlite_sql.replace("AUTOINCREMENT", "")
    pg_sql = pg_sql.replace("INTEGER PRIMARY KEY", "SERIAL PRIMARY KEY")
    pg_sql = pg_sql.replace("DATETIME", "TIMESTAMP")
    pg_sql = pg_sql.replace("REAL", "NUMERIC")
    pg_sql = pg_sql.replace("datetime('now')", "CURRENT_TIMESTAMP")
    pg_sql = pg_sql.replace("datetime(", "TIMESTAMP(")
    return pg_sql

def migrate_table(sqlite_conn, pg_conn, table_name):
    """Migrate a single table"""
    print(f"\nMigrating: {table_name}")

    sqlite_cur = sqlite_conn.cursor()
    pg_cur = pg_conn.cursor()

    # Get schema
    schema_sql = get_sqlite_schema(sqlite_cur, table_name)
    if not schema_sql:
        print(f"  ⚠️  Table not found in SQLite")
        return False

    # Convert and create table
    pg_schema = convert_sqlite_to_postgres(schema_sql)
    try:
        pg_cur.execute(f"DROP TABLE IF EXISTS {table_name} CASCADE")
        pg_cur.execute(pg_schema)
        pg_conn.commit()
        print(f"  ✅ Schema created")
    except Exception as e:
        print(f"  ❌ Schema error: {e}")
        pg_conn.rollback()
        return False

    # Get all data
    sqlite_cur.execute(f"SELECT * FROM {table_name}")
    rows = sqlite_cur.fetchall()

    if not rows:
        print(f"  ℹ️  No data to migrate")
        return True

    # Get column names
    column_names = [desc[0] for desc in sqlite_cur.description]
    columns_str = ", ".join(column_names)
    placeholders = ", ".join(["%s"] * len(column_names))
    insert_sql = f"INSERT INTO {table_name} ({columns_str}) VALUES ({placeholders})"

    # Insert data with conversions
    try:
        converted_rows = [convert_row_values(row, table_name) for row in rows]
        pg_cur.executemany(insert_sql, converted_rows)
        pg_conn.commit()
        print(f"  ✅ Migrated {len(rows)} rows")
        return True
    except Exception as e:
        print(f"  ❌ Data error: {e}")
        pg_conn.rollback()
        return False

def main():
    print("=" * 70)
    print("SQLite → PostgreSQL Migration (v2)")
    print("=" * 70)
    print(f"Source: {SQLITE_DB}")
    print(f"Target: {PG_USER}@{PG_HOST}:{PG_PORT}/{PG_DB}\n")

    # Connect to databases
    print("Connecting...")
    sqlite_conn = sqlite3.connect(SQLITE_DB)

    try:
        pg_conn = psycopg2.connect(
            host=PG_HOST,
            port=PG_PORT,
            database=PG_DB,
            user=PG_USER,
            password=PG_PASSWORD
        )
        print("✅ Connected to both databases\n")
    except Exception as e:
        print(f"❌ PostgreSQL connection failed: {e}")
        return

    # Migrate tables in order
    success_count = 0
    fail_count = 0

    for table in TABLE_ORDER:
        if migrate_table(sqlite_conn, pg_conn, table):
            success_count += 1
        else:
            fail_count += 1

    # Close connections
    sqlite_conn.close()
    pg_conn.close()

    print("\n" + "=" * 70)
    print(f"Migration Complete: {success_count} succeeded, {fail_count} failed")
    print("=" * 70)

if __name__ == "__main__":
    main()
