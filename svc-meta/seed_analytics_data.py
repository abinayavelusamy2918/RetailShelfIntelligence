#!/usr/bin/env python3
"""
Seed Analytics Data Generator
Creates realistic historical data for stores, scans, violations, and actions
"""

import sqlite3
import json
import random
from datetime import datetime, timedelta
from pathlib import Path

# Configuration
DB_PATH = Path(__file__).parent / "metadata.db"
SEED_DATA_DIR = Path(__file__).parent / "seed_data"

# Data generation parameters
STORES = ["SG001", "SG002", "MY001"]
CATEGORIES = ["Cereals", "Snacks", "Beverages", "Dairy"]
AISLES = ["A1", "A2", "A3", "B1", "B2"]

VIOLATION_TYPES = [
    "missing_product",
    "insufficient_quantity",
    "misplaced",
    "wrong_position",
    "unexpected",
    "facings_short"
]

ACTION_TYPES = {
    "RESTOCK": 0.40,
    "MOVE": 0.20,
    "ADD_FACINGS": 0.25,
    "REMOVE_OR_RELOCATE": 0.10,
    "REPRINT_LABEL": 0.05
}

PRIORITIES = {"High": 0.30, "Medium": 0.50, "Low": 0.20}
SEVERITIES = {"high": 0.20, "medium": 0.50, "low": 0.30}

# Global counters for unique IDs
_scan_counter = 0
_violation_counter = 0
_action_counter = 0

def weighted_random_choice(choices_dict):
    """Select random item based on weights"""
    items = list(choices_dict.keys())
    weights = list(choices_dict.values())
    return random.choices(items, weights=weights)[0]

def generate_scan_id():
    """Generate unique scan ID"""
    global _scan_counter
    _scan_counter += 1
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
    return f"SCN{timestamp}{_scan_counter:06d}"

def generate_violation_id():
    """Generate unique violation ID"""
    global _violation_counter
    _violation_counter += 1
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
    return f"VIO{timestamp}{_violation_counter:06d}"

def generate_action_id():
    """Generate unique action ID"""
    global _action_counter
    _action_counter += 1
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
    return f"ACT{timestamp}{_action_counter:06d}"

def generate_scans(days=14, scans_per_day=4):
    """Generate historical scan data"""
    scans = []
    now = datetime.now()

    for store_id in STORES:
        for day in range(days):
            for scan_num in range(scans_per_day):
                # Random time during the day
                scan_date = now - timedelta(days=day)
                scan_hour = random.randint(8, 20)  # Business hours
                scan_minute = random.randint(0, 59)
                timestamp = scan_date.replace(hour=scan_hour, minute=scan_minute, second=0)

                category = random.choice(CATEGORIES)
                aisle = random.choice(AISLES)

                # Quality metrics
                quality_status = random.choices(
                    ["GOOD", "FAIR", "POOR"],
                    weights=[0.70, 0.20, 0.10]
                )[0]

                # Detection and violation counts based on quality
                if quality_status == "GOOD":
                    total_detections = random.randint(15, 25)
                    total_violations = random.randint(0, 2)
                elif quality_status == "FAIR":
                    total_detections = random.randint(10, 20)
                    total_violations = random.randint(1, 4)
                else:  # POOR
                    total_detections = random.randint(5, 15)
                    total_violations = random.randint(3, 8)

                scan = {
                    "scan_id": generate_scan_id(),
                    "store_id": store_id,
                    "aisle": aisle,
                    "category": category,
                    "timestamp": timestamp.isoformat(),
                    "image_url": f"/uploads/scans/{store_id}/{timestamp.strftime('%Y%m%d')}/scan_{scan_num}.jpg",
                    "thumbnail_url": f"/uploads/scans/{store_id}/{timestamp.strftime('%Y%m%d')}/scan_{scan_num}_thumb.jpg",
                    "quality_status": quality_status,
                    "quality_metrics": json.dumps({
                        "brightness": round(random.uniform(0.4, 0.9), 2),
                        "blur": round(random.uniform(0.05, 0.25), 2),
                        "coverage": round(random.uniform(0.75, 0.95), 2)
                    }),
                    "quality_hints": json.dumps([]) if quality_status == "GOOD" else json.dumps(["low_light"] if random.random() > 0.5 else ["partial_coverage"]),
                    "total_detections": total_detections,
                    "total_violations": total_violations,
                    "processing_status": "COMPLETED"
                }

                scans.append(scan)

    return scans

def generate_violations(scans):
    """Generate violations for scans"""
    violations = []

    for scan in scans:
        num_violations = scan["total_violations"]

        for i in range(num_violations):
            violation_type = random.choice(VIOLATION_TYPES)
            severity = weighted_random_choice(SEVERITIES)

            # Generate SKU based on category
            category_prefix = {
                "Cereals": "SKU_CE",
                "Snacks": "SKU_SN",
                "Beverages": "SKU_BV",
                "Dairy": "SKU_DA"
            }
            prefix = category_prefix.get(scan["category"], "SKU")
            sku_id = f"{prefix}_{random.randint(100, 999):03d}"

            violation = {
                "violation_id": generate_violation_id(),
                "scan_id": scan["scan_id"],
                "violation_type": violation_type,
                "sku_id": sku_id,
                "slot_id": f"row{random.randint(1, 4)}-col{random.randint(1, 6)}",
                "severity": severity,
                "product_name": f"Product {sku_id.split('_')[2]}",
                "brand": random.choice(["Brand A", "Brand B", "Brand C", "Brand D"]),
                "details": json.dumps({
                    "expected_quantity": random.randint(5, 15) if violation_type in ["insufficient_quantity", "missing_product"] else None,
                    "detected_quantity": random.randint(0, 8) if violation_type in ["insufficient_quantity", "missing_product"] else None,
                    "message": f"{violation_type.replace('_', ' ').title()} detected"
                })
            }

            violations.append(violation)

    return violations

def generate_actions(scans, violations):
    """Generate actions from violations"""
    actions = []
    now = datetime.now()

    # Group violations by scan
    violations_by_scan = {}
    for v in violations:
        if v["scan_id"] not in violations_by_scan:
            violations_by_scan[v["scan_id"]] = []
        violations_by_scan[v["scan_id"]].append(v)

    for scan in scans:
        scan_violations = violations_by_scan.get(scan["scan_id"], [])

        for violation in scan_violations:
            # Map violation type to action type
            action_type_map = {
                "missing_product": "RESTOCK",
                "insufficient_quantity": "RESTOCK",
                "misplaced": "MOVE",
                "wrong_position": "MOVE",
                "unexpected": "REMOVE_OR_RELOCATE",
                "facings_short": "ADD_FACINGS"
            }

            action_type = action_type_map.get(violation["violation_type"], weighted_random_choice(ACTION_TYPES))
            priority = "High" if violation["severity"] == "high" else weighted_random_choice(PRIORITIES)

            # Determine status based on age of scan
            scan_timestamp = datetime.fromisoformat(scan["timestamp"])
            days_old = (now - scan_timestamp).days

            if days_old > 7:
                status = "DONE"
            elif days_old > 3:
                status = random.choices(["DONE", "OPEN"], weights=[0.70, 0.30])[0]
            else:
                status = random.choices(["OPEN", "IN_PROGRESS"], weights=[0.80, 0.20])[0]

            # Due date is 2-5 days after creation
            due_by = scan_timestamp + timedelta(days=random.randint(2, 5))

            # Completed date for DONE actions
            completed_at = None
            completed_by = None
            if status == "DONE":
                days_to_complete = random.randint(1, min(4, days_old))
                completed_at = (scan_timestamp + timedelta(days=days_to_complete)).isoformat()
                completed_by = random.choice([
                    "staff.sg001@retail.com",
                    "staff.sg002@retail.com",
                    "staff.my001@retail.com"
                ])

            action = {
                "action_id": generate_action_id(),
                "scan_id": scan["scan_id"],
                "store_id": scan["store_id"],
                "aisle": scan["aisle"],
                "action_type": action_type,
                "priority": priority,
                "status": status,
                "sku_id": violation["sku_id"],
                "slot_id": violation["slot_id"],
                "description": f"{action_type.replace('_', ' ').title()} {violation['sku_id']} at {violation['slot_id']}",
                "details": json.dumps({
                    "violation_type": violation["violation_type"],
                    "severity": violation["severity"]
                }),
                "qty_estimate": random.randint(1, 5) if action_type == "RESTOCK" else None,
                "needed": random.randint(1, 3) if action_type == "ADD_FACINGS" else None,
                "from_slot": violation["slot_id"] if action_type == "MOVE" else None,
                "to_slot": f"row{random.randint(1, 4)}-col{random.randint(1, 6)}" if action_type == "MOVE" else None,
                "due_by": due_by.isoformat(),
                "completed_at": completed_at,
                "completed_by": completed_by
            }

            actions.append(action)

    return actions

def load_seed_data(conn):
    """Load all seed data into database"""
    cursor = conn.cursor()

    # 1. Load stores
    print("Loading stores...")
    with open(SEED_DATA_DIR / "stores.json") as f:
        stores = json.load(f)

    for store in stores:
        cursor.execute("""
            INSERT OR REPLACE INTO stores (store_id, store_name, location, region, is_active)
            VALUES (?, ?, ?, ?, ?)
        """, (store["store_id"], store["store_name"], store["location"], store["region"], store["is_active"]))

    print(f"  ✓ Loaded {len(stores)} stores")

    # 2. Generate and load scans
    print("Generating scans...")
    scans = generate_scans(days=14, scans_per_day=4)

    for scan in scans:
        cursor.execute("""
            INSERT INTO scans (
                scan_id, store_id, aisle, category, timestamp,
                image_url, thumbnail_url, quality_status, quality_metrics,
                quality_hints, total_detections, total_violations, processing_status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            scan["scan_id"], scan["store_id"], scan["aisle"], scan["category"], scan["timestamp"],
            scan["image_url"], scan["thumbnail_url"], scan["quality_status"], scan["quality_metrics"],
            scan["quality_hints"], scan["total_detections"], scan["total_violations"], scan["processing_status"]
        ))

    print(f"  ✓ Generated {len(scans)} scans")

    # 3. Generate and load violations
    print("Generating violations...")
    violations = generate_violations(scans)

    for violation in violations:
        cursor.execute("""
            INSERT INTO violations (
                violation_id, scan_id, violation_type, sku_id, slot_id,
                severity, product_name, brand, details
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            violation["violation_id"], violation["scan_id"], violation["violation_type"],
            violation["sku_id"], violation["slot_id"], violation["severity"],
            violation["product_name"], violation["brand"], violation["details"]
        ))

    print(f"  ✓ Generated {len(violations)} violations")

    # 4. Generate and load actions
    print("Generating actions...")
    actions = generate_actions(scans, violations)

    for action in actions:
        cursor.execute("""
            INSERT INTO actions (
                action_id, scan_id, store_id, aisle, action_type, priority, status,
                sku_id, slot_id, description, details, qty_estimate, needed,
                from_slot, to_slot, due_by, completed_at, completed_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            action["action_id"], action["scan_id"], action["store_id"], action["aisle"],
            action["action_type"], action["priority"], action["status"], action["sku_id"],
            action["slot_id"], action["description"], action["details"], action["qty_estimate"],
            action["needed"], action["from_slot"], action["to_slot"], action["due_by"],
            action["completed_at"], action["completed_by"]
        ))

    print(f"  ✓ Generated {len(actions)} actions")

    conn.commit()

    # Print summary statistics
    print("\n=== DATA SUMMARY ===")
    print(f"Stores: {len(stores)}")
    print(f"Scans: {len(scans)}")
    print(f"Violations: {len(violations)}")
    print(f"Actions: {len(actions)}")

    # Action status breakdown
    status_counts = {}
    for action in actions:
        status = action["status"]
        status_counts[status] = status_counts.get(status, 0) + 1

    print("\nAction Status Breakdown:")
    for status, count in sorted(status_counts.items()):
        print(f"  {status}: {count}")

    # Action type breakdown
    type_counts = {}
    for action in actions:
        action_type = action["action_type"]
        type_counts[action_type] = type_counts.get(action_type, 0) + 1

    print("\nAction Type Breakdown:")
    for action_type, count in sorted(type_counts.items()):
        print(f"  {action_type}: {count}")

def main():
    """Main execution"""
    print("=== ANALYTICS DATA SEED SCRIPT ===\n")

    # Check if database exists
    if not DB_PATH.exists():
        print(f"ERROR: Database not found at {DB_PATH}")
        print("Please run migrations first")
        return

    # Connect to database
    conn = sqlite3.connect(DB_PATH)

    try:
        # Run migration first
        print("Running migration 003...")
        with open(Path(__file__).parent / "migrations" / "003_create_analytics_tables.sql") as f:
            migration_sql = f.read()
        conn.executescript(migration_sql)
        print("✓ Migration completed\n")

        # Load seed data
        load_seed_data(conn)

        print("\n✓ All seed data loaded successfully!")

    except Exception as e:
        print(f"\n✗ Error: {e}")
        conn.rollback()
        raise
    finally:
        conn.close()

if __name__ == "__main__":
    main()
