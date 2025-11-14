"""
Database connection and utilities
"""
import os
import psycopg2
from psycopg2.extras import RealDictCursor, execute_batch
from contextlib import contextmanager
from typing import Optional, List, Dict, Any
import json
from dotenv import load_dotenv

load_dotenv()


class Database:
    def __init__(self):
        self.connection_params = {
            'host': os.getenv('DATABASE_HOST', 'localhost'),
            'port': os.getenv('DATABASE_PORT', '5432'),
            'database': os.getenv('DATABASE_NAME', 'retail_shelf_meta'),
            'user': os.getenv('DATABASE_USER', 'postgres'),
            'password': os.getenv('DATABASE_PASSWORD', 'postgres'),
        }
        self._connection = None

    def connect(self):
        """Establish database connection"""
        if self._connection is None or self._connection.closed:
            self._connection = psycopg2.connect(**self.connection_params)
        return self._connection

    def close(self):
        """Close database connection"""
        if self._connection and not self._connection.closed:
            self._connection.close()
            self._connection = None

    @contextmanager
    def get_cursor(self, dict_cursor=True):
        """Context manager for database cursor"""
        conn = self.connect()
        cursor_factory = RealDictCursor if dict_cursor else None
        cursor = conn.cursor(cursor_factory=cursor_factory)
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

        with self.get_cursor(dict_cursor=False) as cursor:
            cursor.execute(sql)

        print(f"✅ Migration completed: {migration_file}")

    def execute_query(self, query: str, params: tuple = None) -> List[Dict[str, Any]]:
        """Execute SELECT query and return results"""
        with self.get_cursor() as cursor:
            cursor.execute(query, params)
            return cursor.fetchall()

    def execute_one(self, query: str, params: tuple = None) -> Optional[Dict[str, Any]]:
        """Execute SELECT query and return single result"""
        with self.get_cursor() as cursor:
            cursor.execute(query, params)
            return cursor.fetchone()

    def execute_insert(self, query: str, params: tuple = None) -> Optional[Dict[str, Any]]:
        """Execute INSERT query and return inserted row"""
        with self.get_cursor() as cursor:
            cursor.execute(query, params)
            return cursor.fetchone()

    def execute_update(self, query: str, params: tuple = None) -> int:
        """Execute UPDATE/DELETE query and return affected rows"""
        with self.get_cursor() as cursor:
            cursor.execute(query, params)
            return cursor.rowcount

    def execute_batch_insert(self, query: str, params_list: List[tuple]) -> int:
        """Execute batch INSERT and return count"""
        with self.get_cursor(dict_cursor=False) as cursor:
            execute_batch(cursor, query, params_list)
            return len(params_list)


# Global database instance
db = Database()


def init_db():
    """Initialize database with schema"""
    migration_path = os.path.join(os.path.dirname(__file__), 'migrations', '001_init_schema.sql')
    if os.path.exists(migration_path):
        db.run_migration(migration_path)
    else:
        print(f"⚠️  Migration file not found: {migration_path}")


def get_db():
    """Dependency for FastAPI"""
    return db
