"""
PostgreSQL Database Connection for Cloud SQL
"""
import os
import psycopg2
from psycopg2.extras import RealDictCursor
from google.cloud.sql.connector import Connector
from contextlib import contextmanager

class PostgreSQLDatabase:
    """PostgreSQL database connection using Cloud SQL Python Connector"""

    def __init__(self):
        self.connector = Connector()
        self.connection = None
        self.instance_connection_name = os.getenv(
            'CLOUD_SQL_INSTANCE',
            'jovial-evening-479108-e1:asia-southeast1:retailshelf-db'
        )
        self.db_user = os.getenv('DB_USER', 'postgres')
        self.db_password = os.getenv('DB_PASSWORD', 'RetailShelf2024!')
        self.db_name = os.getenv('DB_NAME', 'retailshelf')

    def connect(self):
        """Create connection to Cloud SQL"""
        # Always create a new connection for each request to avoid connection sharing issues
        # This ensures each request has its own connection and errors don't affect other requests
        return self.connector.connect(
            self.instance_connection_name,
            "pg8000",
            user=self.db_user,
            password=self.db_password,
            db=self.db_name
        )

    def _convert_query(self, query):
        """Convert SQLite query syntax to PostgreSQL syntax"""
        # Replace ? placeholders with %s for PostgreSQL
        converted = query.replace('?', '%s')
        # Replace SQLite DATE('now') with PostgreSQL CURRENT_DATE
        converted = converted.replace("DATE('now')", "CURRENT_DATE")
        converted = converted.replace('DATE("now")', "CURRENT_DATE")
        # Replace SQLite datetime('now', '-N hours/days') with PostgreSQL NOW() - INTERVAL
        import re
        # Match datetime('now', '-24 hours') or datetime('now', '-7 days')
        converted = re.sub(
            r"datetime\('now',\s*'-(\d+)\s+(hours?|days?)'\)",
            r"(NOW() - INTERVAL '\1 \2')",
            converted
        )
        return converted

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
            conn.close()  # Always close the connection after use

    def execute_one(self, query, params=()):
        """Execute query and return one result"""
        # Ensure params is never None
        if params is None:
            params = ()
        # Convert SQLite syntax to PostgreSQL
        query = self._convert_query(query)
        with self.get_cursor() as cursor:
            cursor.execute(query, params)
            result = cursor.fetchone()
            if result:
                # Convert tuple to dict
                columns = [desc[0] for desc in cursor.description]
                return dict(zip(columns, result))
            return None

    def execute_all(self, query, params=()):
        """Execute query and return all results"""
        # Ensure params is never None
        if params is None:
            params = ()
        # Convert SQLite syntax to PostgreSQL
        query = self._convert_query(query)
        with self.get_cursor() as cursor:
            cursor.execute(query, params)
            results = cursor.fetchall()
            if results:
                # Convert tuples to dicts
                columns = [desc[0] for desc in cursor.description]
                return [dict(zip(columns, row)) for row in results]
            return []

    def execute_update(self, query, params=()):
        """Execute INSERT/UPDATE/DELETE query"""
        # Ensure params is never None
        if params is None:
            params = ()
        # Convert SQLite syntax to PostgreSQL
        query = self._convert_query(query)
        with self.get_cursor() as cursor:
            cursor.execute(query, params)
            return cursor.rowcount

    def execute_query(self, query, params=()):
        """Execute query and return all results (alias for execute_all for compatibility)

        Note: For INSERT/UPDATE/DELETE operations, use execute_update() instead.
        This method is primarily for SELECT queries.
        """
        # Ensure params is never None
        if params is None:
            params = ()
        return self.execute_all(query, params)

    def run_migration(self, migration_file):
        """Run a SQL migration file"""
        with open(migration_file, 'r') as f:
            sql = f.read()

        # Split on semicolons but be careful with CREATE TRIGGER statements
        statements = []
        current_statement = []
        in_trigger = False

        for line in sql.split('\n'):
            line = line.strip()
            if not line or line.startswith('--'):
                continue

            if 'CREATE TRIGGER' in line.upper():
                in_trigger = True

            current_statement.append(line)

            if line.endswith(';'):
                if in_trigger and 'END;' in line:
                    in_trigger = False
                    statements.append(' '.join(current_statement))
                    current_statement = []
                elif not in_trigger:
                    statements.append(' '.join(current_statement))
                    current_statement = []

        # Execute each statement
        with self.get_cursor() as cursor:
            for statement in statements:
                if statement.strip():
                    try:
                        cursor.execute(statement)
                    except Exception as e:
                        print(f"Error executing statement: {e}")
                        print(f"Statement: {statement[:100]}...")
                        raise

    def close(self):
        """Close database connection"""
        if self.connection:
            self.connection.close()
        if self.connector:
            self.connector.close()

# Global database instance
db = PostgreSQLDatabase()

def init_db():
    """Initialize database with schema"""
    import os
    from pathlib import Path

    # Check if tables already exist
    try:
        with db.get_cursor() as cursor:
            cursor.execute("""
                SELECT COUNT(*)
                FROM information_schema.tables
                WHERE table_schema = 'public' AND table_name = 'stores'
            """)
            result = cursor.fetchone()
            if result and result[0] > 0:
                print("✅ Database tables already exist, skipping schema initialization")
                return
    except Exception as e:
        print(f"⚠️  Could not check existing tables: {e}")
        # Continue with schema creation if check fails

    migrations_dir = Path(__file__).parent / 'migrations'
    postgres_schema = migrations_dir / '000_complete_schema_postgres.sql'

    if postgres_schema.exists():
        print("Running PostgreSQL schema...")
        db.run_migration(str(postgres_schema))
        print("✅ Database schema initialized successfully")
    else:
        print("⚠️  PostgreSQL schema file not found!")
