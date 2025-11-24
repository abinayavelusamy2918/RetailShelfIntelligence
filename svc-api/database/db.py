"""
SQLite database connection (no PostgreSQL needed for development)
"""
import os
import sqlite3
from contextlib import contextmanager
from typing import Optional, List, Dict, Any
import json
from dotenv import load_dotenv

load_dotenv()


class Database:
    def __init__(self):
        self.db_path = os.getenv('SQLITE_PATH', 'retail_shelf.db')
        self._connection = None

    def connect(self):
        """Establish database connection"""
        if self._connection is None:
            self._connection = sqlite3.connect(self.db_path, check_same_thread=False)
            self._connection.row_factory = sqlite3.Row
        return self._connection

    def close(self):
        """Close database connection"""
        if self._connection:
            self._connection.close()
            self._connection = None

    @contextmanager
    def get_cursor(self):
        """Context manager for database cursor"""
        conn = self.connect()
        cursor = conn.cursor()
        try:
            yield cursor
            conn.commit()
        except Exception as e:
            conn.rollback()
            raise e
        finally:
            cursor.close()

    def run_migration(self, migration_file: str):
        """Run SQL migration file"""
        with open(migration_file, 'r') as f:
            sql = f.read()

        with self.get_cursor() as cursor:
            cursor.executescript(sql)

        print(f"✅ Migration completed: {migration_file}")

    def execute_query(self, query: str, params: tuple = None) -> List[Dict[str, Any]]:
        """Execute SELECT query and return results"""
        with self.get_cursor() as cursor:
            cursor.execute(query, params or ())
            rows = cursor.fetchall()
            return [dict(row) for row in rows]

    def execute_one(self, query: str, params: tuple = None) -> Optional[Dict[str, Any]]:
        """Execute SELECT query and return single result"""
        with self.get_cursor() as cursor:
            cursor.execute(query, params or ())
            row = cursor.fetchone()
            return dict(row) if row else None

    def execute_insert(self, query: str, params: tuple = None) -> Optional[Dict[str, Any]]:
        """Execute INSERT query and return inserted row"""
        with self.get_cursor() as cursor:
            cursor.execute(query, params or ())
            row_id = cursor.lastrowid
            # Get the inserted row
            table_name = query.split('INSERT INTO')[1].split()[0].strip()
            cursor.execute(f"SELECT * FROM {table_name} WHERE rowid = ?", (row_id,))
            row = cursor.fetchone()
            return dict(row) if row else None

    def execute_update(self, query: str, params: tuple = None) -> int:
        """Execute UPDATE/DELETE query and return affected rows"""
        with self.get_cursor() as cursor:
            cursor.execute(query, params or ())
            return cursor.rowcount


# Global database instance
db = Database()


def init_db():
    """Initialize database with schema - use consolidated schema for new databases"""
    # Check if database is already initialized
    try:
        with db.get_cursor() as cursor:
            cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='scans'")
            if cursor.fetchone():
                print("✅ Database already initialized, skipping migrations")
                return
    except Exception as e:
        print(f"Database not initialized, running schema creation: {e}")

    migrations_dir = os.path.join(os.path.dirname(__file__), 'migrations')

    # For fresh databases, use the consolidated schema
    consolidated_schema = os.path.join(migrations_dir, '000_complete_schema_sqlite.sql')
    if os.path.exists(consolidated_schema):
        print("Running consolidated SQLite schema...")
        db.run_migration(consolidated_schema)
        print("✅ Database schema initialized successfully")
    else:
        # Fallback to individual migrations (for development/existing databases)
        print("⚠️  Consolidated schema not found, using individual migrations")
        migration_files = sorted([
            f for f in os.listdir(migrations_dir)
            if f.endswith('.sql') and f[0].isdigit() and f != '001_init_schema.sql'
        ])

        for migration_file in migration_files:
            migration_path = os.path.join(migrations_dir, migration_file)
            if os.path.exists(migration_path):
                try:
                    db.run_migration(migration_path)
                    print(f"✅ Applied migration: {migration_file}")
                except Exception as e:
                    print(f"⚠️  Migration {migration_file} failed: {e}")


def get_db():
    """Dependency for FastAPI"""
    return db
