#!/usr/bin/env python3
"""
Seed initial users for authentication testing (SQLite version)
"""
import os
import sys
import sqlite3
import json
from uuid import uuid4
from dotenv import load_dotenv

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from auth_utils import hash_password

load_dotenv()


def get_db_path():
    """Get database path"""
    return os.path.join(os.path.dirname(__file__), 'metadata.db')


def create_users_table(conn):
    """Create users table if it doesn't exist"""
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            user_id TEXT PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            name TEXT NOT NULL,
            role TEXT NOT NULL CHECK (role IN ('store_staff', 'store_manager', 'regional_manager')),
            store_ids TEXT DEFAULT '[]',
            is_active INTEGER DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Create indexes
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_users_role ON users(role)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active)")

    conn.commit()
    print("✅ Users table created")


def seed_users(conn):
    """Seed initial users into database"""

    # Initial users with default password "password123"
    users = [
        {
            'user_id': f'USR{str(uuid4())[:8].upper()}',
            'email': 'staff.sg001@retail.com',
            'name': 'John Tan',
            'role': 'store_staff',
            'store_ids': ['SG001'],
            'password': 'password123'
        },
        {
            'user_id': f'USR{str(uuid4())[:8].upper()}',
            'email': 'staff.sg002@retail.com',
            'name': 'Mary Lim',
            'role': 'store_staff',
            'store_ids': ['SG002'],
            'password': 'password123'
        },
        {
            'user_id': f'USR{str(uuid4())[:8].upper()}',
            'email': 'staff.my001@retail.com',
            'name': 'Ahmad Hassan',
            'role': 'store_staff',
            'store_ids': ['MY001'],
            'password': 'password123'
        },
        {
            'user_id': f'USR{str(uuid4())[:8].upper()}',
            'email': 'manager@retail.com',
            'name': 'Sarah Wong',
            'role': 'store_manager',
            'store_ids': ['SG001', 'SG002'],  # Manager can see SG001 and SG002
            'password': 'password123'
        },
        {
            'user_id': f'USR{str(uuid4())[:8].upper()}',
            'email': 'regional@retail.com',
            'name': 'David Chen',
            'role': 'regional_manager',
            'store_ids': [],  # Regional manager can see all stores (empty array = all)
            'password': 'password123'
        },
    ]

    cursor = conn.cursor()

    print("=" * 60)
    print("👤 Seeding Users")
    print("=" * 60)

    for user_data in users:
        try:
            # Check if user already exists
            cursor.execute("SELECT user_id FROM users WHERE email = ?", (user_data['email'],))
            existing = cursor.fetchone()

            if existing:
                print(f"⏭️  User already exists: {user_data['email']}")
                continue

            # Hash password
            password_hash = hash_password(user_data['password'])

            # Convert store_ids list to JSON string for SQLite
            store_ids_json = json.dumps(user_data['store_ids'])

            # Insert user
            cursor.execute("""
                INSERT INTO users (user_id, email, password_hash, name, role, store_ids, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                user_data['user_id'],
                user_data['email'],
                password_hash,
                user_data['name'],
                user_data['role'],
                store_ids_json,
                1
            ))

            conn.commit()
            print(f"✅ Created user: {user_data['email']} ({user_data['role']})")

        except Exception as e:
            print(f"❌ Error creating user {user_data['email']}: {str(e)}")
            conn.rollback()
            continue

    print()
    print("=" * 60)
    print("✅ User seeding completed!")
    print("=" * 60)
    print()
    print("📋 Test Credentials (all passwords: password123):")
    print("-" * 60)
    print("  Store Staff:")
    print("    - staff.sg001@retail.com (Access: SG001 only)")
    print("    - staff.sg002@retail.com (Access: SG002 only)")
    print("    - staff.my001@retail.com (Access: MY001 only)")
    print()
    print("  Store Manager:")
    print("    - manager@retail.com (Access: SG001, SG002)")
    print()
    print("  Regional Manager:")
    print("    - regional@retail.com (Access: All stores)")
    print("=" * 60)


if __name__ == '__main__':
    try:
        db_path = get_db_path()
        print(f"📂 Using database: {db_path}")
        print()

        # Connect to database
        conn = sqlite3.connect(db_path)

        # Create users table
        create_users_table(conn)
        print()

        # Seed users
        seed_users(conn)

        conn.close()

    except Exception as e:
        print(f"❌ Error: {str(e)}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
