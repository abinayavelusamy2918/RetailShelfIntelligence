#!/usr/bin/env python3
"""
Clear Cloud SQL database and import fresh data from SQLite
"""
import sys
from google.cloud.sql.connector import Connector
import pg8000

# Configuration
INSTANCE_CONNECTION_NAME = "jovial-evening-479108-e1:asia-southeast1:retailshelf-db"
DB_USER = "postgres"
DB_PASS = "RetailShelf2024"
DB_NAME = "retailshelf"

print("=" * 60)
print("🗄️  Clearing and Importing Cloud SQL Database")
print("=" * 60)
print()

# Initialize Cloud SQL connector
print("1️⃣  Connecting to Cloud SQL...")
connector = Connector()

try:
    conn = connector.connect(
        INSTANCE_CONNECTION_NAME,
        "pg8000",
        user=DB_USER,
        password=DB_PASS,
        db=DB_NAME
    )
    print("✅ Connected to Cloud SQL")
    print()

    cursor = conn.cursor()

    # Drop all tables
    print("2️⃣  Dropping all existing tables...")

    # Get all tables
    cursor.execute("""
        SELECT tablename FROM pg_tables
        WHERE schemaname = 'public'
    """)
    tables = [row[0] for row in cursor.fetchall()]

    if tables:
        print(f"   Found {len(tables)} tables to drop")
        for table in tables:
            try:
                cursor.execute(f'DROP TABLE IF EXISTS "{table}" CASCADE')
                print(f"   ✅ Dropped: {table}")
            except Exception as e:
                print(f"   ⚠️  Error dropping {table}: {e}")
        conn.commit()
    else:
        print("   No tables to drop")

    print("✅ All tables dropped")
    print()

    # Now import the PostgreSQL dump
    print("3️⃣  Importing data from SQL dump...")

    with open('/tmp/db_export/postgres_dump.sql', 'r') as f:
        sql_dump = f.read()

    # Split into individual statements and execute
    # Remove transaction commands as we'll handle them manually
    sql_dump = sql_dump.replace('BEGIN TRANSACTION;', '')
    sql_dump = sql_dump.replace('BEGIN;', '')
    sql_dump = sql_dump.replace('COMMIT;', '')

    # Split by semicolon but be careful with strings
    statements = []
    current_statement = []
    in_string = False

    for line in sql_dump.split('\n'):
        if not line.strip() or line.strip().startswith('--'):
            continue

        current_statement.append(line)

        # Simple check for statement end (this is basic, doesn't handle all edge cases)
        if ';' in line and not in_string:
            stmt = '\n'.join(current_statement)
            if stmt.strip():
                statements.append(stmt)
            current_statement = []

    print(f"   Found {len(statements)} SQL statements to execute")
    print()

    success_count = 0
    error_count = 0

    for i, stmt in enumerate(statements):
        if i % 100 == 0 and i > 0:
            print(f"   Progress: {i}/{len(statements)} statements executed...")

        try:
            cursor.execute(stmt)
            success_count += 1
        except Exception as e:
            error_count += 1
            # Only print first few errors
            if error_count <= 5:
                print(f"   ⚠️  Error in statement {i}: {str(e)[:100]}")

    conn.commit()

    print()
    print(f"✅ Import complete: {success_count} successful, {error_count} errors")
    print()

    # Verify data
    print("4️⃣  Verifying imported data...")

    tables_to_check = ['stores', 'users', 'scans', 'detections', 'actions', 'violations', 'sales_transactions']

    for table in tables_to_check:
        try:
            cursor.execute(f'SELECT COUNT(*) FROM {table}')
            count = cursor.fetchone()[0]
            print(f"   {table}: {count} rows")
        except Exception as e:
            print(f"   {table}: ❌ Error - {e}")

    print()

    cursor.close()
    conn.close()
    connector.close()

    print("=" * 60)
    print("✅ Cloud SQL Migration Complete!")
    print("=" * 60)
    print()

    sys.exit(0)

except Exception as e:
    print(f"❌ Error: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)
