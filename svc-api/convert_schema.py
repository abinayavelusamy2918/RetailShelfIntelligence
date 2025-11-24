#!/usr/bin/env python3
"""Convert SQLite schema to PostgreSQL-compatible schema"""
import re

def convert_sqlite_to_postgres(sqlite_schema):
    """Convert SQLite schema to PostgreSQL"""
    postgres = sqlite_schema

    # Replace SQLite types with PostgreSQL types
    postgres = re.sub(r'\bVARCHAR\((\d+)\)', r'TEXT', postgres)
    postgres = re.sub(r'\bBOOLEAN\b', 'INTEGER', postgres)
    postgres = re.sub(r'\bDATETIME\b', 'TIMESTAMP', postgres)
    postgres = re.sub(r'\bTRUE\b', '1', postgres)
    postgres = re.sub(r'\bFALSE\b', '0', postgres)
    postgres = re.sub(r'AUTOINCREMENT', '', postgres)

    # Replace SQLite datetime functions with PostgreSQL equivalents
    postgres = re.sub(r"datetime\('now'\)", 'CURRENT_TIMESTAMP', postgres)
    postgres = re.sub(r"datetime\(\"now\"\)", 'CURRENT_TIMESTAMP', postgres)
    postgres = re.sub(r'\(datetime\(\'now\'\)\)', 'CURRENT_TIMESTAMP', postgres)

    # Remove SQLite-specific pragmas
    postgres = re.sub(r'PRAGMA.*?;', '', postgres, flags=re.MULTILINE)

    # Handle IF NOT EXISTS more carefully
    postgres = postgres.replace('CREATE TABLE IF NOT EXISTS "', 'CREATE TABLE IF NOT EXISTS ')
    postgres = postgres.replace('CREATE TABLE "', 'CREATE TABLE ')
    postgres = postgres.replace('"', '')

    return postgres

# Read SQLite schema
with open('/tmp/sqlite_schema.sql', 'r') as f:
    sqlite_schema = f.read()

# Convert to PostgreSQL
postgres_schema = convert_sqlite_to_postgres(sqlite_schema)

# Write PostgreSQL schema
with open('/tmp/postgres_schema.sql', 'w') as f:
    f.write(postgres_schema)

print("✅ Schema converted successfully")
print("   Input: /tmp/sqlite_schema.sql")
print("   Output: /tmp/postgres_schema.sql")
