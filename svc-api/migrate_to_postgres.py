#!/usr/bin/env python3
"""
Migrate SQLite data to PostgreSQL Cloud SQL
"""
import sqlite3
import psycopg2
from psycopg2.extras import execute_values
import os

# SQLite database
SQLITE_DB = "/Users/abinayavelusamy/Documents/AI Hackathon/RetailShelf/svc-api/metadata.db"

# PostgreSQL connection (will be set via environment or command line)
PG_HOST = os.getenv("PG_HOST", "34.126.156.254")
PG_PORT = os.getenv("PG_PORT", "5432")
PG_DB = os.getenv("PG_DB", "retailshelf")
PG_USER = os.getenv("PG_USER", "postgres")
PG_PASSWORD = os.getenv("PG_PASSWORD", "RetailShelf2024!")

def get_sqlite_schema(cursor, table_name):
    """Get CREATE TABLE statement from SQLite"""
    cursor.execute(f"SELECT sql FROM sqlite_master WHERE type='table' AND name='{table_name}'")
    result = cursor.fetchone()
    return result[0] if result else None

def convert_sqlite_to_postgres(sqlite_sql):
    """Convert SQLite CREATE TABLE to PostgreSQL"""
    # Basic conversions
    pg_sql = sqlite_sql.replace("AUTOINCREMENT", "")
    pg_sql = pg_sql.replace("INTEGER PRIMARY KEY", "SERIAL PRIMARY KEY")
    pg_sql = pg_sql.replace("DATETIME", "TIMESTAMP")
    pg_sql = pg_sql.replace("TEXT", "TEXT")  # Keep TEXT in PostgreSQL
    pg_sql = pg_sql.replace("REAL", "NUMERIC")
    pg_sql = pg_sql.replace("BOOLEAN", "BOOLEAN")
    return pg_sql

def migrate_table(sqlite_conn, pg_conn, table_name):
    """Migrate a single table from SQLite to PostgreSQL"""
    print(f"Migrating table: {table_name}")

    sqlite_cur = sqlite_conn.cursor()
    pg_cur = pg_conn.cursor()

    # Get schema
    schema_sql = get_sqlite_schema(sqlite_cur, table_name)
    if not schema_sql:
        print(f"  Table {table_name} not found in SQLite")
        return

    # Convert and create table in PostgreSQL
    pg_schema = convert_sqlite_to_postgres(schema_sql)
    try:
        pg_cur.execute(f"DROP TABLE IF EXISTS {table_name} CASCADE")
        pg_cur.execute(pg_schema)
        pg_conn.commit()
        print(f"  Created table schema")
    except Exception as e:
        print(f"  Error creating schema: {e}")
        print(f"  Schema SQL: {pg_schema}")
        pg_conn.rollback()
        return

    # Get all data
    sqlite_cur.execute(f"SELECT * FROM {table_name}")
    rows = sqlite_cur.fetchall()

    if not rows:
        print(f"  No data to migrate")
        pg_conn.commit()
        return

    # Get column names
    column_names = [description[0] for description in sqlite_cur.description]
    columns_str = ", ".join(column_names)

    # Insert data
    try:
        placeholders = ", ".join(["%s"] * len(column_names))
        insert_sql = f"INSERT INTO {table_name} ({columns_str}) VALUES ({placeholders})"
        pg_cur.executemany(insert_sql, rows)
        pg_conn.commit()
        print(f"  Migrated {len(rows)} rows")
    except Exception as e:
        print(f"  Error inserting data: {e}")
        pg_conn.rollback()

def main():
    print("=" * 60)
    print("SQLite to PostgreSQL Migration")
    print("=" * 60)
    print(f"Source: {SQLITE_DB}")
    print(f"Target: {PG_USER}@{PG_HOST}:{PG_PORT}/{PG_DB}")
    print()

    # Connect to SQLite
    print("Connecting to SQLite...")
    sqlite_conn = sqlite3.connect(SQLITE_DB)

    # Connect to PostgreSQL
    print("Connecting to PostgreSQL...")
    try:
        pg_conn = psycopg2.connect(
            host=PG_HOST,
            port=PG_PORT,
            database=PG_DB,
            user=PG_USER,
            password=PG_PASSWORD
        )
        print("Connected successfully!\n")
    except Exception as e:
        print(f"Error connecting to PostgreSQL: {e}")
        return

    # Get list of tables
    sqlite_cur = sqlite_conn.cursor()
    sqlite_cur.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    tables = [row[0] for row in sqlite_cur.fetchall()]

    print(f"Found {len(tables)} tables to migrate:")
    for table in tables:
        print(f"  - {table}")
    print()

    # Migrate each table
    for table in tables:
        migrate_table(sqlite_conn, pg_conn, table)
        print()

    # Close connections
    sqlite_conn.close()
    pg_conn.close()

    print("=" * 60)
    print("Migration completed!")
    print("=" * 60)

if __name__ == "__main__":
    main()
