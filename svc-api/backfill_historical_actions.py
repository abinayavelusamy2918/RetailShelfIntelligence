#!/usr/bin/env python3
"""
Backfill historical action data for trend comparison
Generates actions for the previous week (7-14 days ago) to enable trend calculations
"""
import sqlite3
import random
from datetime import datetime, timedelta
import uuid

DB_PATH = "metadata.db"

# Action types and their relative frequencies
ACTION_TYPES = {
    "restock": 0.35,
    "planogram_fix": 0.25,
    "price_update": 0.15,
    "shelf_clean": 0.10,
    "product_rotation": 0.10,
    "display_setup": 0.05
}

PRIORITIES = {
    "low": 0.20,
    "medium": 0.40,
    "high": 0.30,
    "critical": 0.10
}

AISLES = [
    "A1", "A2", "A3", "A4", "A5", "B1", "B2", "B3", "C1", "C2"
]

def generate_weighted_choice(weights_dict):
    """Choose random item based on weights"""
    items = list(weights_dict.keys())
    weights = list(weights_dict.values())
    return random.choices(items, weights=weights)[0]

def generate_actions_for_date(date, num_actions, store_id="SG001"):
    """Generate actions for a specific date"""
    actions = []

    for _ in range(num_actions):
        action_type = generate_weighted_choice(ACTION_TYPES)
        priority = generate_weighted_choice(PRIORITIES)
        aisle = random.choice(AISLES)
        
        # 70% completion rate for historical data
        is_completed = random.random() < 0.70
        status = "completed" if is_completed else "pending"
        
        # Generate timestamps
        created_at = date + timedelta(
            hours=random.randint(8, 18),
            minutes=random.randint(0, 59)
        )
        
        completed_at = None
        if is_completed:
            # Complete within 1-48 hours
            completed_at = created_at + timedelta(
                hours=random.randint(1, 48)
            )
        
        # Generate description
        descriptions = {
            "restock": f"Restock Aisle {aisle} - Low stock detected",
            "planogram_fix": f"Aisle {aisle} planogram compliance issue",
            "price_update": f"Update prices in Aisle {aisle}",
            "shelf_clean": f"Clean and organize Aisle {aisle}",
            "product_rotation": f"Rotate stock in Aisle {aisle} - FIFO",
            "display_setup": f"Set up promotional display for Aisle {aisle}"
        }
        
        action = {
            "action_id": str(uuid.uuid4())[:8].upper(),
            "scan_id": f"SCN{random.randint(10000, 99999)}",
            "store_id": store_id,
            "aisle": aisle,
            "action_type": action_type,
            "priority": priority,
            "description": descriptions[action_type],
            "status": status,
            "created_at": created_at.isoformat(),
            "completed_at": completed_at.isoformat() if completed_at else None,
            "completed_by": "SYSTEM" if is_completed else None
        }
        actions.append(action)
    
    return actions

def main():
    print("🔄 Backfilling historical action data...")
    
    # Connect to database
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # Calculate date range: 7-14 days ago
    today = datetime.now()
    end_date = today - timedelta(days=7)  # 7 days ago
    start_date = today - timedelta(days=14)  # 14 days ago
    
    print(f"📅 Generating actions from {start_date.date()} to {end_date.date()}")
    
    # Generate actions for each day
    # More actions on weekdays, fewer on weekends
    total_actions = 0
    current_date = start_date
    
    while current_date < end_date:
        # Weekday = 5-10 actions, Weekend = 2-4 actions
        is_weekend = current_date.weekday() >= 5
        num_actions = random.randint(2, 4) if is_weekend else random.randint(5, 10)
        
        print(f"  Generating {num_actions} actions for {current_date.date()}")
        
        actions = generate_actions_for_date(current_date, num_actions)
        
        # Insert into database
        for action in actions:
            cursor.execute("""
                INSERT INTO actions (
                    action_id, scan_id, store_id, aisle, action_type, priority,
                    description, status, created_at, completed_at, completed_by
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                action["action_id"],
                action["scan_id"],
                action["store_id"],
                action["aisle"],
                action["action_type"],
                action["priority"],
                action["description"],
                action["status"],
                action["created_at"],
                action["completed_at"],
                action["completed_by"]
            ))
        
        total_actions += len(actions)
        current_date += timedelta(days=1)
    
    conn.commit()
    
    # Verify the data
    cursor.execute("""
        SELECT COUNT(*) 
        FROM actions 
        WHERE store_id = 'SG001'
        AND DATE(created_at, 'localtime') >= DATE('now', '-14 days')
        AND DATE(created_at, 'localtime') < DATE('now', '-7 days')
    """)
    
    inserted_count = cursor.fetchone()[0]
    
    conn.close()
    
    print(f"\n✅ Successfully backfilled {total_actions} actions")
    print(f"✅ Verified: {inserted_count} actions in previous week window")
    print("\n📊 Dashboard should now show trend data instead of 'Insufficient data'")

if __name__ == "__main__":
    main()
