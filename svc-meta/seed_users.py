#!/usr/bin/env python3
"""
Seed initial users for authentication testing
"""
import os
import sys
from uuid import uuid4
from dotenv import load_dotenv

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import db
from auth_utils import hash_password

load_dotenv()


def seed_users():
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

    print("=" * 60)
    print("👤 Seeding Users")
    print("=" * 60)

    for user_data in users:
        try:
            # Check if user already exists
            check_query = "SELECT user_id FROM users WHERE email = %s"
            existing = db.execute_one(check_query, (user_data['email'],))

            if existing:
                print(f"⏭️  User already exists: {user_data['email']}")
                continue

            # Hash password
            password_hash = hash_password(user_data['password'])

            # Insert user
            insert_query = """
                INSERT INTO users (user_id, email, password_hash, name, role, store_ids, is_active)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING user_id, email, name, role
            """

            result = db.execute_insert(
                insert_query,
                (
                    user_data['user_id'],
                    user_data['email'],
                    password_hash,
                    user_data['name'],
                    user_data['role'],
                    user_data['store_ids'],
                    True
                )
            )

            if result:
                print(f"✅ Created user: {result['email']} ({result['role']})")

        except Exception as e:
            print(f"❌ Error creating user {user_data['email']}: {str(e)}")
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
        # Run migration first
        migration_file = os.path.join(
            os.path.dirname(__file__),
            'migrations',
            '002_create_users_table.sql'
        )

        if os.path.exists(migration_file):
            print("📦 Running users table migration...")
            db.run_migration(migration_file)
            print()

        # Seed users
        seed_users()

    except Exception as e:
        print(f"❌ Error: {str(e)}")
        sys.exit(1)
    finally:
        db.close()
