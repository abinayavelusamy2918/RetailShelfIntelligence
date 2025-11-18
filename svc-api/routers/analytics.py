"""
Analytics Router
Handles KPIs, trends, and analytics dashboards
"""
from typing import Optional
from fastapi import APIRouter, HTTPException, Query, Depends
from database import Database, get_db
from auth import CurrentUser, get_current_user, verify_store_access

router = APIRouter(prefix="/analytics", tags=["analytics"])


# ============================================================================
# ANALYTICS ENDPOINTS
# ============================================================================

@router.get("/kpis")
async def get_analytics_kpis(
    store_id: Optional[str] = Query(None),
    from_date: Optional[str] = Query(None),
    to_date: Optional[str] = Query(None),
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Get KPI metrics for dashboard cards

    Query parameters:
    - store_id: Optional filter by store
    - from_date: Optional start date (YYYY-MM-DD)
    - to_date: Optional end date (YYYY-MM-DD)

    Returns:
    - total_actions: Total number of actions
    - pending_actions: Actions with status OPEN or IN_PROGRESS
    - completed_actions: Actions with status DONE
    - compliance_score: Percentage of scans without violations
    """
    try:
        # Build WHERE clauses
        where_actions = []
        where_scans = []
        params_actions = []
        params_scans = []

        # Filter by accessible stores
        accessible_stores = current_user.get_accessible_stores()
        if accessible_stores is not None:
            # User has limited store access
            if store_id:
                # Verify user can access the requested store
                await verify_store_access(store_id, current_user)
                where_actions.append("s.store_id = ?")
                params_actions.append(store_id)
                where_scans.append("s.store_id = ?")
                params_scans.append(store_id)
            else:
                # Filter to user's accessible stores
                if len(accessible_stores) == 1:
                    where_actions.append("s.store_id = ?")
                    params_actions.append(accessible_stores[0])
                    where_scans.append("s.store_id = ?")
                    params_scans.append(accessible_stores[0])
                else:
                    placeholders = ','.join('?' * len(accessible_stores))
                    where_actions.append(f"s.store_id IN ({placeholders})")
                    params_actions.extend(accessible_stores)
                    where_scans.append(f"s.store_id IN ({placeholders})")
                    params_scans.extend(accessible_stores)
        else:
            # Regional manager - can access all stores
            if store_id:
                where_actions.append("s.store_id = ?")
                params_actions.append(store_id)
                where_scans.append("s.store_id = ?")
                params_scans.append(store_id)

        if from_date:
            where_actions.append("DATE(s.timestamp) >= ?")
            params_actions.append(from_date)
            where_scans.append("DATE(s.timestamp) >= ?")
            params_scans.append(from_date)

        if to_date:
            where_actions.append("DATE(s.timestamp) <= ?")
            params_actions.append(to_date)
            where_scans.append("DATE(s.timestamp) <= ?")
            params_scans.append(to_date)

        where_actions_str = " AND " + " AND ".join(where_actions) if where_actions else ""
        where_scans_str = " AND " + " AND ".join(where_scans) if where_scans else ""

        # Query actions metrics (join with scans to filter by scan timestamp)
        actions_query = f"""
            SELECT
                COUNT(*) as total_actions,
                SUM(CASE WHEN a.status IN ('OPEN', 'IN_PROGRESS') THEN 1 ELSE 0 END) as pending_actions,
                SUM(CASE WHEN a.status = 'DONE' THEN 1 ELSE 0 END) as completed_actions
            FROM actions a
            INNER JOIN scans s ON a.scan_id = s.scan_id
            WHERE 1=1 {where_actions_str}
        """

        actions_result = db.execute_one(actions_query, tuple(params_actions) if params_actions else None)

        # Get action counts directly from actions table
        total_actions = actions_result['total_actions'] or 0
        pending_actions = actions_result['pending_actions'] or 0
        completed_actions = actions_result['completed_actions'] or 0

        # Query compliance score (% of scans with no violations)
        compliance_query = f"""
            SELECT
                COUNT(*) as total_scans,
                SUM(CASE WHEN s.total_violations = 0 THEN 1 ELSE 0 END) as compliant_scans
            FROM scans s
            WHERE 1=1 {where_scans_str}
        """

        compliance_result = db.execute_one(compliance_query, tuple(params_scans) if params_scans else None)

        # Calculate compliance score
        total_scans = compliance_result['total_scans'] or 0
        compliant_scans = compliance_result['compliant_scans'] or 0
        compliance_score = round((compliant_scans / total_scans * 100) if total_scans > 0 else 0, 1)

        return {
            "total_actions": total_actions,
            "pending_actions": pending_actions,
            "completed_actions": completed_actions,
            "compliance_score": compliance_score
        }

    except Exception as e:
        print(f"❌ Analytics KPIs error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch KPIs: {str(e)}")


@router.get("/trends")
async def get_analytics_trends(
    store_id: Optional[str] = Query(None),
    days: int = Query(7, ge=1, le=30),
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Get daily action trends for the last N days

    Query parameters:
    - store_id: Optional filter by store
    - days: Number of days to include (default 7, max 30)

    Returns list of:
    - date: Date string (YYYY-MM-DD)
    - completed: Number of completed actions
    - pending: Number of pending actions
    - total: Total actions
    """
    try:
        where_clause = ""
        params = [days]

        # Filter by accessible stores
        accessible_stores = current_user.get_accessible_stores()
        if accessible_stores is not None:
            # User has limited store access
            if store_id:
                # Verify user can access the requested store
                await verify_store_access(store_id, current_user)
                where_clause = "AND store_id = ?"
                params.append(store_id)
            else:
                # Filter to user's accessible stores
                if len(accessible_stores) == 1:
                    where_clause = "AND store_id = ?"
                    params.append(accessible_stores[0])
                else:
                    placeholders = ','.join('?' * len(accessible_stores))
                    where_clause = f"AND store_id IN ({placeholders})"
                    params.extend(accessible_stores)
        else:
            # Regional manager - can access all stores
            if store_id:
                where_clause = "AND store_id = ?"
                params.append(store_id)

        query = f"""
            SELECT
                DATE(created_at) as date,
                SUM(CASE WHEN status = 'DONE' THEN 1 ELSE 0 END) as completed,
                SUM(CASE WHEN status IN ('OPEN', 'IN_PROGRESS') THEN 1 ELSE 0 END) as pending,
                COUNT(*) as total
            FROM actions
            WHERE DATE(created_at) >= DATE('now', '-' || ? || ' days')
            {where_clause}
            GROUP BY DATE(created_at)
            ORDER BY date ASC
        """

        results = db.execute_query(query, tuple(params))

        return results

    except Exception as e:
        print(f"❌ Analytics trends error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch trends: {str(e)}")


@router.get("/actions-by-type")
async def get_analytics_actions_by_type(
    store_id: Optional[str] = Query(None),
    from_date: Optional[str] = Query(None),
    to_date: Optional[str] = Query(None),
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Get action counts grouped by type

    Query parameters:
    - store_id: Optional filter by store
    - from_date: Optional start date (YYYY-MM-DD)
    - to_date: Optional end date (YYYY-MM-DD)

    Returns list of:
    - type: Display name
    - typeKey: Action type key
    - count: Number of actions
    """
    try:
        where_clauses = []
        params = []

        # Filter by accessible stores
        accessible_stores = current_user.get_accessible_stores()
        if accessible_stores is not None:
            # User has limited store access
            if store_id:
                # Verify user can access the requested store
                await verify_store_access(store_id, current_user)
                where_clauses.append("store_id = ?")
                params.append(store_id)
            else:
                # Filter to user's accessible stores
                if len(accessible_stores) == 1:
                    where_clauses.append("store_id = ?")
                    params.append(accessible_stores[0])
                else:
                    placeholders = ','.join('?' * len(accessible_stores))
                    where_clauses.append(f"store_id IN ({placeholders})")
                    params.extend(accessible_stores)
        else:
            # Regional manager - can access all stores
            if store_id:
                where_clauses.append("store_id = ?")
                params.append(store_id)

        if from_date:
            where_clauses.append("DATE(created_at) >= ?")
            params.append(from_date)

        if to_date:
            where_clauses.append("DATE(created_at) <= ?")
            params.append(to_date)

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        query = f"""
            SELECT
                action_type as typeKey,
                COUNT(*) as count
            FROM actions
            WHERE 1=1 {where_str}
            GROUP BY action_type
            ORDER BY count DESC
        """

        results = db.execute_query(query, tuple(params) if params else None)

        # Map type keys to display names
        type_names = {
            'RESTOCK': 'Restock',
            'MOVE': 'Move',
            'REMOVE_OR_RELOCATE': 'Remove',
            'ADD_FACINGS': 'Add Facings',
            'REPRINT_LABEL': 'Reprint Label'
        }

        # Add display names
        for row in results:
            row['type'] = type_names.get(row['typeKey'], row['typeKey'])

        return results

    except Exception as e:
        print(f"❌ Analytics actions by type error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch actions by type: {str(e)}")


@router.get("/compliance")
async def get_analytics_compliance(
    store_id: Optional[str] = Query(None),
    from_date: Optional[str] = Query(None),
    to_date: Optional[str] = Query(None),
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Get compliance distribution for pie chart based on violation severity

    Query parameters:
    - store_id: Optional filter by store
    - from_date: Optional start date (YYYY-MM-DD)
    - to_date: Optional end date (YYYY-MM-DD)

    Returns list of:
    - name: Category name (Low Priority, Medium Priority, High Priority)
    - value: Percentage of violations by severity
    """
    try:
        where_clauses = []
        params = []

        # Filter by accessible stores
        accessible_stores = current_user.get_accessible_stores()
        if accessible_stores is not None:
            # User has limited store access
            if store_id:
                # Verify user can access the requested store
                await verify_store_access(store_id, current_user)
                where_clauses.append("s.store_id = ?")
                params.append(store_id)
            else:
                # Filter to user's accessible stores
                if len(accessible_stores) == 1:
                    where_clauses.append("s.store_id = ?")
                    params.append(accessible_stores[0])
                else:
                    placeholders = ','.join('?' * len(accessible_stores))
                    where_clauses.append(f"s.store_id IN ({placeholders})")
                    params.extend(accessible_stores)
        else:
            # Regional manager - can access all stores
            if store_id:
                where_clauses.append("s.store_id = ?")
                params.append(store_id)

        if from_date:
            where_clauses.append("DATE(s.timestamp) >= ?")
            params.append(from_date)

        if to_date:
            where_clauses.append("DATE(s.timestamp) <= ?")
            params.append(to_date)

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        # Count violations by severity
        query = f"""
            SELECT
                COUNT(CASE WHEN v.severity = 'low' THEN 1 END) as low_count,
                COUNT(CASE WHEN v.severity = 'medium' THEN 1 END) as medium_count,
                COUNT(CASE WHEN v.severity = 'high' THEN 1 END) as high_count,
                COUNT(*) as total_violations
            FROM violations v
            JOIN scans s ON v.scan_id = s.scan_id
            WHERE 1=1 {where_str}
        """

        result = db.execute_one(query, tuple(params) if params else None)

        total = result['total_violations'] or 0

        # If no violations, return zeros
        if total == 0:
            return [
                {"name": "Low Priority", "value": 0},
                {"name": "Medium Priority", "value": 0},
                {"name": "High Priority", "value": 0}
            ]

        # Calculate percentages and ensure they sum to exactly 100
        low_count = result['low_count'] or 0
        medium_count = result['medium_count'] or 0
        high_count = result['high_count'] or 0

        # Calculate exact percentages
        low_pct_exact = (low_count / total * 100)
        medium_pct_exact = (medium_count / total * 100)
        high_pct_exact = (high_count / total * 100)

        # Round to integers
        low_pct = round(low_pct_exact)
        medium_pct = round(medium_pct_exact)
        high_pct = round(high_pct_exact)

        # Calculate the difference from 100
        total_pct = low_pct + medium_pct + high_pct
        diff = 100 - total_pct

        # Adjust the largest segment to absorb the rounding difference
        if diff != 0:
            # Find which segment has the largest count
            if high_count >= medium_count and high_count >= low_count:
                high_pct += diff
            elif medium_count >= low_count:
                medium_pct += diff
            else:
                low_pct += diff

        # Return in order: Low (green), Medium (orange), High (red)
        return [
            {"name": "Low Priority", "value": low_pct},
            {"name": "Medium Priority", "value": medium_pct},
            {"name": "High Priority", "value": high_pct}
        ]

    except Exception as e:
        print(f"❌ Analytics compliance error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch compliance: {str(e)}")


@router.get("/store-performance")
async def get_analytics_store_performance(
    from_date: Optional[str] = Query(None),
    to_date: Optional[str] = Query(None),
    current_user: CurrentUser = Depends(get_current_user),
    db: Database = Depends(get_db)
):
    """
    Get performance metrics for all stores (Regional Manager only)

    Query parameters:
    - from_date: Optional start date (YYYY-MM-DD)
    - to_date: Optional end date (YYYY-MM-DD)

    Returns list of:
    - store: Store ID
    - store_name: Store name
    - compliance: Compliance score (percentage)
    - violations: Total violations count
    """
    try:
        # Only regional managers can access store performance comparison
        if current_user.role != "regional_manager":
            raise HTTPException(status_code=403, detail="Access denied: Regional Manager role required")

        where_clauses = []
        params = []

        if from_date:
            where_clauses.append("DATE(s.timestamp) >= ?")
            params.append(from_date)

        if to_date:
            where_clauses.append("DATE(s.timestamp) <= ?")
            params.append(to_date)

        where_str = " AND " + " AND ".join(where_clauses) if where_clauses else ""

        query = f"""
            SELECT
                st.store_id as store,
                st.store_name,
                COUNT(DISTINCT s.scan_id) as total_scans,
                SUM(s.total_violations) as violations,
                ROUND(
                    CAST(SUM(CASE WHEN s.total_violations = 0 THEN 1 ELSE 0 END) AS FLOAT) /
                    COUNT(DISTINCT s.scan_id) * 100,
                    1
                ) as compliance
            FROM stores st
            LEFT JOIN scans s ON st.store_id = s.store_id
            WHERE st.is_active = 1 {where_str}
            GROUP BY st.store_id, st.store_name
            ORDER BY compliance DESC
        """

        results = db.execute_query(query, tuple(params) if params else None)

        # Ensure violations is not None
        for row in results:
            row['violations'] = row['violations'] or 0
            row['compliance'] = row['compliance'] or 0

        return results

    except Exception as e:
        print(f"❌ Analytics store performance error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch store performance: {str(e)}")
