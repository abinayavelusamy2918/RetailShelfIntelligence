"""
Brand Analytics Router
Provides analytics endpoints for brand managers to track brand performance
across stores, compliance, shelf share, OOS, pricing, and sales.
"""

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from typing import Optional, List, Dict, Any
from datetime import datetime, timedelta
from pydantic import BaseModel
from auth import get_current_user, CurrentUser
from database import Database, get_db

router = APIRouter(prefix="/brand", tags=["Brand Analytics"])


# Chatbot models - reuse from chatbot router
class ChatMessage(BaseModel):
    """Single chat message"""
    role: str  # "user" or "assistant"
    content: str


class ChatRequest(BaseModel):
    """Request to send a message to chatbot"""
    message: str
    conversation_history: Optional[List[ChatMessage]] = []


class ChatResponse(BaseModel):
    """Response from chatbot"""
    response: str
    data: Optional[Any] = None
    function_called: Optional[Any] = None
    suggestions: List[str] = []


def row_to_dict(cursor, row):
    """Convert pg8000 tuple result to dict using cursor.description"""
    if row is None:
        return None
    columns = [desc[0] for desc in cursor.description]
    return dict(zip(columns, row))


def rows_to_dicts(cursor, rows):
    """Convert list of pg8000 tuple results to list of dicts"""
    if not rows:
        return []
    columns = [desc[0] for desc in cursor.description]
    return [dict(zip(columns, row)) for row in rows]


def verify_brand_access(brand_id: str, current_user: CurrentUser):
    """Verify user has access to this brand's data"""
    # For MVP, allow all authenticated users to access brand data
    # In production, implement brand_manager role check
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return True


@router.get("/{brand_id}/dashboard")
async def get_brand_dashboard(
    brand_id: str,
    store_id: Optional[str] = Query(None, description="Filter by specific store"),
    days: int = Query(7, description="Number of days to analyze"),
    current_user: CurrentUser = Depends(get_current_user)
):
    """
    Get comprehensive brand dashboard with all key metrics

    Returns:
    - Brand info
    - Key metrics: share of shelf, overall compliance, restock compliance, planogram compliance, OOS rate, revenue
    - Top/bottom performing stores
    - Trend data

    Compliance Breakdown:
    - compliance_score_pct: Overall compliance percentage
    - restock_compliance_pct: Percentage of RESTOCK actions completed
    - planogram_compliance_pct: Percentage of planogram actions (MOVE, REMOVE_OR_RELOCATE, ADD_FACINGS) completed
    """
    verify_brand_access(brand_id, current_user)

    db = get_db()
    conn = db.connect()
    cursor = conn.cursor()

    try:
        # Get brand metadata - accept either brand_id or brand_name
        cursor.execute(
            """
            SELECT * FROM brand_metadata WHERE brand_id = %s OR brand_name = %s
            """,
            (brand_id, brand_id),
        )
        brand_info = row_to_dict(cursor, cursor.fetchone())

        if not brand_info:
            raise HTTPException(status_code=404, detail=f"Brand {brand_id} not found")

        # Use the actual brand_id from the database for subsequent queries
        actual_brand_id = brand_info["brand_id"]

        from_date = (datetime.now() - timedelta(days=days)).strftime("%Y-%m-%d")

        # Build store filter (Postgres-safe, parameterized)
        store_filter_sql = ""
        store_param = []
        if store_id:
            store_filter_sql = " AND store_id = %s"
            store_param = [store_id]

        # Get latest share of shelf
        cursor.execute(
            f"""
            SELECT AVG(share_of_shelf_pct) as avg_share_of_shelf
            FROM v_brand_share_of_shelf
            WHERE brand_id = %s AND scan_date >= %s{store_filter_sql}
            """,
            [actual_brand_id, from_date] + store_param,
        )
        share_data = row_to_dict(cursor, cursor.fetchone())

        # Get latest compliance score
        cursor.execute(
            f"""
            SELECT AVG(compliance_score_pct) as avg_compliance
            FROM v_brand_compliance
            WHERE brand_id = %s AND scan_date >= %s{store_filter_sql}
            """,
            [actual_brand_id, from_date] + store_param,
        )
        compliance_data = row_to_dict(cursor, cursor.fetchone())

        # Get restock compliance (RESTOCK action type only)
        restock_store_filter = ""
        restock_params = [brand_id, from_date]
        if store_id:
            restock_store_filter = " AND s.store_id = %s"
            restock_params.append(store_id)

        cursor.execute(
            f"""
            SELECT
                COUNT(*) as total_restock_actions,
                SUM(CASE WHEN a.status = 'DONE' THEN 1 ELSE 0 END) as completed_restock_actions
            FROM actions a
            INNER JOIN scans s ON a.scan_id = s.scan_id
            INNER JOIN products p ON a.sku_id = p.sku_id
            WHERE a.action_type = 'RESTOCK'
              AND p.brand = %s
              AND date(s.timestamp) >= %s
              {restock_store_filter}
        """,
            restock_params,
        )
        restock_result = row_to_dict(cursor, cursor.fetchone())
        total_restock = restock_result["total_restock_actions"] or 0
        completed_restock = restock_result["completed_restock_actions"] or 0
        restock_compliance = round(
            (completed_restock / total_restock * 100) if total_restock > 0 else 0, 1
        )

        # Get planogram compliance (MOVE, REPOSITION, REMOVE_OR_RELOCATE, ADD_FACINGS)
        planogram_store_filter = ""
        planogram_params = [brand_id, from_date]
        if store_id:
            planogram_store_filter = " AND s.store_id = %s"
            planogram_params.append(store_id)

        cursor.execute(
            f"""
            SELECT
                COUNT(*) as total_planogram_actions,
                SUM(CASE WHEN a.status = 'DONE' THEN 1 ELSE 0 END) as completed_planogram_actions
            FROM actions a
            INNER JOIN scans s ON a.scan_id = s.scan_id
            INNER JOIN products p ON a.sku_id = p.sku_id
            WHERE a.action_type IN ('MOVE', 'REPOSITION', 'REMOVE_OR_RELOCATE', 'ADD_FACINGS')
              AND p.brand = %s
              AND date(s.timestamp) >= %s
              {planogram_store_filter}
        """,
            planogram_params,
        )
        planogram_result = row_to_dict(cursor, cursor.fetchone())
        total_planogram = planogram_result["total_planogram_actions"] or 0
        completed_planogram = planogram_result["completed_planogram_actions"] or 0
        planogram_compliance = round(
            (completed_planogram / total_planogram * 100) if total_planogram > 0 else 0,
            1,
        )

        # Get sales metrics
        cursor.execute(
            f"""
            SELECT
                SUM(revenue) as total_revenue,
                SUM(units_sold) as total_units,
                SUM(transaction_count) as total_transactions,
                COUNT(DISTINCT store_id) as store_count
            FROM v_brand_sales
            WHERE brand_id = %s AND sales_date >= %s{store_filter_sql}
        """,
            [actual_brand_id, from_date] + store_param,
        )
        sales_data = row_to_dict(cursor, cursor.fetchone())

        # Get all stores for this brand to determine count
        cursor.execute(
            """
            SELECT COUNT(DISTINCT store_id) as store_count
            FROM v_brand_store_ranking
            WHERE brand_id = %s
        """,
            (actual_brand_id,),
        )
        store_count_result = row_to_dict(cursor, cursor.fetchone())
        total_stores = store_count_result["store_count"] if store_count_result else 0

        # Get brand products for OOS calculations
        cursor.execute("SELECT sku_id FROM products WHERE brand = %s", (brand_id,))
        brand_skus = [row["sku_id"] for row in rows_to_dicts(cursor, cursor.fetchall())]

        # Calculate overall OOS rate across all scans (scan-level, not store-level)
        overall_oos_pct = 0
        if brand_skus:
            oos_rates = []
            for sku_id in brand_skus:
                oos_store_filter_sql = ""
                oos_params = [sku_id, from_date]
                if store_id:
                    oos_store_filter_sql = " AND s.store_id = %s"
                    oos_params.append(store_id)

                cursor.execute(
                    f"""
                        SELECT
                            COUNT(DISTINCT s.scan_id) as total_scans,
                            COUNT(DISTINCT CASE WHEN d.detection_id IS NULL THEN s.scan_id END) as oos_scans
                        FROM scans s
                        LEFT JOIN detections d ON s.scan_id = d.scan_id AND d.sku_id = %s
                        WHERE date(s.timestamp) >= %s{oos_store_filter_sql}
                    """,
                    oos_params,
                )
                oos_data = row_to_dict(cursor, cursor.fetchone())
                total_scans = oos_data["total_scans"] if oos_data else 0
                oos_scans = oos_data["oos_scans"] if oos_data else 0
                if total_scans > 0:
                    oos_rates.append((oos_scans / total_scans) * 100)

            overall_oos_pct = round(
                sum(oos_rates) / len(oos_rates), 2
            ) if oos_rates else 0

        # Get top performing stores (limit to 1 for small datasets)
        top_limit = 1 if total_stores <= 3 else 5
        cursor.execute(
            f"""
            SELECT
                bsr.store_id,
                bsr.avg_compliance_score as compliance_score,
                0.0 as share_of_shelf,
                0 as oos_rate,
                COALESCE(
                    (SELECT SUM(revenue)
                     FROM v_brand_sales
                     WHERE brand_id = %s
                       AND store_id = bsr.store_id
                       AND sales_date >= %s),
                    0.0
                ) as revenue_7d,
                bsr.avg_compliance_score as overall_score,
                1 as compliance_rank
            FROM v_brand_store_ranking bsr
            WHERE bsr.brand_id = %s
            ORDER BY bsr.avg_compliance_score DESC
            LIMIT {top_limit}
        """,
            (actual_brand_id, from_date, actual_brand_id),
        )
        top_stores = rows_to_dicts(cursor, cursor.fetchall())

        # Calculate OOS rate per store for display (but not used in dashboard KPI)
        for store in top_stores:
            if brand_skus:
                store_oos_rates = []
                for sku_id in brand_skus:
                    cursor.execute(
                        """
                        SELECT
                            COUNT(DISTINCT s.scan_id) as total_scans,
                            COUNT(DISTINCT CASE WHEN d.detection_id IS NULL THEN s.scan_id END) as oos_scans
                        FROM scans s
                        LEFT JOIN detections d ON s.scan_id = d.scan_id AND d.sku_id = %s
                        WHERE s.store_id = %s AND date(s.timestamp) >= %s
                    """,
                        (sku_id, store["store_id"], from_date),
                    )
                    oos_data = row_to_dict(cursor, cursor.fetchone())
                    total_scans = oos_data["total_scans"] if oos_data else 0
                    oos_scans = oos_data["oos_scans"] if oos_data else 0
                    if total_scans > 0:
                        store_oos_rates.append((oos_scans / total_scans) * 100)

                store["oos_rate"] = (
                    round(sum(store_oos_rates) / len(store_oos_rates), 2)
                    if store_oos_rates
                    else 0
                )
            else:
                store["oos_rate"] = 0

        # Get bottom performing stores (limit to 1 for small datasets)
        # Show bottom performers if we have at least 2 stores
        if total_stores >= 2:
            bottom_limit = 1 if total_stores <= 3 else 5
            cursor.execute(
                f"""
                SELECT
                    bsr.store_id,
                    bsr.avg_compliance_score as compliance_score,
                    0.0 as share_of_shelf,
                    0 as oos_rate,
                    COALESCE(
                        (SELECT SUM(revenue)
                         FROM v_brand_sales
                         WHERE brand_id = %s
                           AND store_id = bsr.store_id
                           AND sales_date >= %s),
                        0.0
                    ) as revenue_7d,
                    bsr.avg_compliance_score as overall_score,
                    1 as compliance_rank
                FROM v_brand_store_ranking bsr
                WHERE bsr.brand_id = %s
                ORDER BY bsr.avg_compliance_score ASC
                LIMIT {bottom_limit}
            """,
                (actual_brand_id, from_date, actual_brand_id),
            )
            bottom_stores = rows_to_dicts(cursor, cursor.fetchall())

            # Calculate OOS rate per store for display (but not used in dashboard KPI)
            for store in bottom_stores:
                if brand_skus:
                    store_oos_rates = []
                    for sku_id in brand_skus:
                        cursor.execute(
                            """
                            SELECT
                                COUNT(DISTINCT s.scan_id) as total_scans,
                                COUNT(DISTINCT CASE WHEN d.detection_id IS NULL THEN s.scan_id END) as oos_scans
                            FROM scans s
                            LEFT JOIN detections d ON s.scan_id = d.scan_id AND d.sku_id = %s
                            WHERE s.store_id = %s AND date(s.timestamp) >= %s
                        """,
                            (sku_id, store["store_id"], from_date),
                        )
                        oos_data = row_to_dict(cursor, cursor.fetchone())
                        total_scans = oos_data["total_scans"] if oos_data else 0
                        oos_scans = oos_data["oos_scans"] if oos_data else 0
                        if total_scans > 0:
                            store_oos_rates.append((oos_scans / total_scans) * 100)

                    store["oos_rate"] = (
                        round(sum(store_oos_rates) / len(store_oos_rates), 2)
                        if store_oos_rates
                        else 0
                    )
                else:
                    store["oos_rate"] = 0

            # Filter out any stores that appear in top_stores
            top_store_ids = {store["store_id"] for store in top_stores}
            bottom_stores = [
                store for store in bottom_stores if store["store_id"] not in top_store_ids
            ]
        else:
            # Only 1 store or less, no bottom performers to show
            bottom_stores = []

        # Get daily trend data including revenue
        trend_store_filter = ""
        trend_params: List[Any] = [
            actual_brand_id,
            from_date,
            actual_brand_id,
            from_date,
            actual_brand_id,
            from_date,
            actual_brand_id,
            from_date,
        ]
        if store_id:
            trend_store_filter = " AND store_id = %s"
            # one store_id param for each subquery
            trend_params.extend([store_id, store_id, store_id, store_id])

        cursor.execute(
            f"""
            SELECT
                scan_date,
                AVG(share_of_shelf_pct) as avg_share,
                AVG(compliance_score_pct) as avg_compliance,
                AVG(oos_rate_pct) as avg_oos,
                SUM(revenue) as revenue
            FROM (
                SELECT scan_date, share_of_shelf_pct, NULL::numeric as compliance_score_pct, NULL::numeric as oos_rate_pct, NULL::numeric as revenue
                FROM v_brand_share_of_shelf
                WHERE brand_id = %s AND scan_date >= %s{trend_store_filter}

                UNION ALL

                SELECT scan_date, NULL::numeric, compliance_score_pct, NULL::numeric, NULL::numeric
                FROM v_brand_compliance
                WHERE brand_id = %s AND scan_date >= %s{trend_store_filter}

                UNION ALL

                SELECT scan_date, NULL::numeric, NULL::numeric, oos_rate_pct, NULL::numeric
                FROM v_brand_oos
                WHERE brand_id = %s AND scan_date >= %s{trend_store_filter}

                UNION ALL

                SELECT sales_date::date as scan_date, NULL::numeric, NULL::numeric, NULL::numeric, revenue
                FROM v_brand_sales
                WHERE brand_id = %s AND sales_date >= %s{trend_store_filter}
            ) t
            GROUP BY scan_date
            ORDER BY scan_date
        """,
            trend_params,
        )
        trends = rows_to_dicts(cursor, cursor.fetchall())

        # Get competitor shelf share data (average across date range)
        competitor_store_filter = ""
        competitor_params: List[Any] = [from_date]
        if store_id:
            competitor_store_filter = " AND store_id = %s"
            competitor_params.append(store_id)

        cursor.execute(
            f"""
            SELECT
                brand_name,
                AVG(share_of_shelf_pct) as avg_share_of_shelf_pct
            FROM v_brand_share_of_shelf
            WHERE scan_date >= %s{competitor_store_filter}
            GROUP BY brand_name
            ORDER BY avg_share_of_shelf_pct DESC
        """,
            competitor_params,
        )
        competitor_data = rows_to_dicts(cursor, cursor.fetchall())

        # Get violation breakdown
        violation_store_filter = ""
        violation_params: List[Any] = [actual_brand_id, from_date]
        if store_id:
            violation_store_filter = " AND s.store_id = %s"
            violation_params.append(store_id)

        cursor.execute(
            f"""
            SELECT
                v.violation_type,
                COUNT(*) as count
            FROM violations v
            JOIN scans s ON v.scan_id = s.scan_id
            JOIN products p ON v.sku_id = p.sku_id
            WHERE p.brand_id = %s
            AND date(s.timestamp) >= %s{violation_store_filter}
            GROUP BY v.violation_type
        """,
            violation_params,
        )
        violations = rows_to_dicts(cursor, cursor.fetchall())

        # Calculate violation percentages
        total_violations = sum(v["count"] for v in violations)
        violation_breakdown = {
            "missing_sku_pct": 0,
            "facing_loss_pct": 0,
            "misplaced_sku_pct": 0,
            "price_mismatch_pct": 0,
            "other_pct": 0,
        }

        if total_violations > 0:
            for v in violations:
                pct = round((v["count"] / total_violations) * 100, 1)
                if v["violation_type"] == "missing_product":
                    violation_breakdown["missing_sku_pct"] = pct
                elif v["violation_type"] == "insufficient_quantity":
                    violation_breakdown["facing_loss_pct"] = pct
                elif v["violation_type"] == "misplaced_product":
                    violation_breakdown["misplaced_sku_pct"] = pct
                elif v["violation_type"] == "price_mismatch":
                    violation_breakdown["price_mismatch_pct"] = pct
                else:
                    violation_breakdown["other_pct"] += pct

        return {
            "brand": dict(brand_info),
            "date_range": {
                "from": from_date,
                "to": datetime.now().strftime("%Y-%m-%d"),
                "days": days,
            },
            "store_filter": store_id,
            "summary_metrics": {
                "share_of_shelf_pct": round(share_data["avg_share_of_shelf"] or 0, 2),
                "compliance_score_pct": round(compliance_data["avg_compliance"] or 0, 2),
                "restock_compliance_pct": restock_compliance,
                "planogram_compliance_pct": planogram_compliance,
                "oos_rate_pct": overall_oos_pct,  # Use scan-level OOS calculation (single source of truth)
                "total_revenue": round(sales_data["total_revenue"] or 0, 2),
                "total_units_sold": sales_data["total_units"] or 0,
                "total_transactions": sales_data["total_transactions"] or 0,
                "store_count": sales_data["store_count"] or 0,
            },
            "top_performing_stores": top_stores,
            "bottom_performing_stores": bottom_stores,
            "competitor_shelf_share": competitor_data,
            "violation_breakdown": violation_breakdown,
            "trends": trends,
        }

    finally:
        conn.close()


@router.get("/{brand_id}/sku-performance")
async def get_brand_sku_performance(
    brand_id: str,
    store_id: Optional[str] = Query(None, description="Filter by specific store"),
    days: int = Query(7, description="Number of days for revenue calculation"),
    sort_by: str = Query(
        "revenue", description="Sort by: revenue, facing_loss, oos_pct"
    ),
    current_user: CurrentUser = Depends(get_current_user),
):
    """
    Get SKU-level performance metrics for a brand

    Returns:
    - SKU name, expected facings, actual facings, facing loss
    - OOS percentage, price accuracy, revenue (7d default)
    """
    verify_brand_access(brand_id, current_user)

    db = get_db()
    conn = db.connect()
    cursor = conn.cursor()

    try:
        import json

        # Get brand metadata
        cursor.execute(
            """
            SELECT * FROM brand_metadata WHERE brand_id = %s OR brand_name = %s
        """,
            (brand_id, brand_id),
        )
        brand_info = row_to_dict(cursor, cursor.fetchone())

        if not brand_info:
            raise HTTPException(status_code=404, detail=f"Brand {brand_id} not found")

        actual_brand_id = brand_info["brand_id"]
        from_date = (datetime.now() - timedelta(days=days)).strftime("%Y-%m-%d")

        # Get all products for this brand
        cursor.execute(
            """
            SELECT sku_id, name, brand FROM products WHERE brand = %s
        """,
            (brand_id,),
        )
        brand_products = rows_to_dicts(cursor, cursor.fetchall())

        if not brand_products:
            return {"skus": []}

        # Get violations for expected facings calculation
        store_filter_sql = ""
        store_params: List[Any] = [actual_brand_id, from_date]
        if store_id:
            store_filter_sql = "AND s.store_id = %s"
            store_params.append(store_id)

        results = []

        for product in brand_products:
            sku_id = product["sku_id"]

            # Get violations to calculate expected vs actual facings
            cursor.execute(
                f"""
                SELECT
                    v.violation_type,
                    COUNT(*) as count
                FROM violations v
                JOIN scans s ON v.scan_id = s.scan_id
                WHERE v.sku_id = %s
                AND v.brand = %s
                AND date(s.timestamp) >= %s
                {store_filter_sql}
                GROUP BY v.violation_type
            """,
                [sku_id, brand_id, from_date] + ([store_id] if store_id else []),
            )
            violations = rows_to_dicts(cursor, cursor.fetchall())

            # Calculate metrics from violations
            missing_count = sum(
                v["count"]
                for v in violations
                if v["violation_type"] == "missing_product"
            )
            insufficient_count = sum(
                v["count"]
                for v in violations
                if v["violation_type"] == "insufficient_quantity"
            )

            # Get actual facings from detections table (count of detected items for this SKU)
            cursor.execute(
                f"""
                SELECT COUNT(*) as actual_facings
                FROM detections d
                JOIN scans s ON d.scan_id = s.scan_id
                WHERE d.sku_id = %s
                AND date(s.timestamp) >= %s
                {store_filter_sql}
            """,
                [sku_id, from_date] + ([store_id] if store_id else []),
            )
            actual_result = row_to_dict(cursor, cursor.fetchone())
            actual_facings = actual_result["actual_facings"] if actual_result else 0

            # Expected facings: heuristic
            if insufficient_count > 0:
                expected_facings = actual_facings + insufficient_count
            else:
                expected_facings = max(actual_facings, 2)

            # Facing loss: difference between expected and actual
            facing_loss = max(0, expected_facings - actual_facings)

            # Calculate OOS percentage
            cursor.execute(
                f"""
                SELECT
                    COUNT(DISTINCT s.scan_id) as total_scans,
                    COUNT(DISTINCT CASE WHEN d.detection_id IS NULL THEN s.scan_id END) as oos_scans
                FROM scans s
                LEFT JOIN detections d ON s.scan_id = d.scan_id AND d.sku_id = %s
                WHERE date(s.timestamp) >= %s
                {store_filter_sql}
            """,
                [sku_id, from_date] + ([store_id] if store_id else []),
            )
            oos_result = row_to_dict(cursor, cursor.fetchone())
            total_scans = oos_result["total_scans"] if oos_result else 0
            oos_scans = oos_result["oos_scans"] if oos_result else 0
            oos_pct = (oos_scans / total_scans * 100) if total_scans > 0 else 0

            # Get price accuracy from violations
            cursor.execute(
                f"""
                SELECT COUNT(*) as price_violations
                FROM violations v
                JOIN scans s ON v.scan_id = s.scan_id
                WHERE v.sku_id = %s
                AND v.violation_type = 'price_mismatch'
                AND date(s.timestamp) >= %s
                {store_filter_sql}
            """,
                [sku_id, from_date] + ([store_id] if store_id else []),
            )
            price_result = row_to_dict(cursor, cursor.fetchone())
            price_violations = price_result["price_violations"] if price_result else 0
            price_accuracy_pct = max(
                0, 100 - (price_violations / max(total_scans, 1) * 100)
            )

            # Get revenue from sales
            revenue_filter = ""
            revenue_params: List[Any] = [sku_id, from_date]
            if store_id:
                revenue_filter = " AND store_id = %s"
                revenue_params.append(store_id)

            cursor.execute(
                f"""
                SELECT COALESCE(SUM(total_revenue), 0) as revenue
                FROM daily_sales_summary
                WHERE sku_id = %s
                AND date >= %s
                {revenue_filter}
            """,
                revenue_params,
            )
            revenue_result = row_to_dict(cursor, cursor.fetchone())
            revenue_7d = revenue_result["revenue"] if revenue_result else 0

            results.append(
                {
                    "sku_id": sku_id,
                    "sku_name": product["name"],
                    "expected_facings": expected_facings,
                    "actual_facings": actual_facings,
                    "facing_loss": facing_loss,
                    "oos_pct": round(oos_pct, 1),
                    "price_accuracy_pct": round(price_accuracy_pct, 1),
                    "revenue_7d": round(revenue_7d, 2),
                }
            )

        # Sort results
        sort_columns = {
            "revenue": lambda x: x.get("revenue_7d", 0),
            "facing_loss": lambda x: x.get("facing_loss", 0),
            "oos_pct": lambda x: x.get("oos_pct", 0),
        }

        if sort_by in sort_columns:
            results.sort(key=sort_columns[sort_by], reverse=True)

        return {
            "brand_id": actual_brand_id,
            "brand_name": brand_info["brand_name"],
            "date_range": {
                "from": from_date,
                "to": datetime.now().strftime("%Y-%m-%d"),
                "days": days,
            },
            "store_filter": store_id,
            "sort_by": sort_by,
            "skus": results,
        }

    finally:
        conn.close()


@router.get("/{brand_id}/store-rankings")
async def get_brand_store_rankings(
    brand_id: str,
    days: int = Query(7, description="Number of days to analyze"),
    current_user: CurrentUser = Depends(get_current_user),
):
    """
    Get top and bottom performing stores for the brand.

    Returns top 5 and bottom 5 stores ranked by:
    - Revenue (last N days)
    - Compliance score
    - OOS rate
    """
    verify_brand_access(brand_id, current_user)

    db = get_db()
    conn = db.connect()
    cursor = conn.cursor()

    try:
        cursor.execute(
            """
            SELECT * FROM brand_metadata WHERE brand_id = %s OR brand_name = %s
            """,
            (brand_id, brand_id),
        )
        brand_info = row_to_dict(cursor, cursor.fetchone())

        if not brand_info:
            raise HTTPException(status_code=404, detail=f"Brand {brand_id} not found")

        actual_brand_id = brand_info["brand_id"]
        from_date = (datetime.now() - timedelta(days=days)).strftime("%Y-%m-%d")

        # Get all stores with brand data
        cursor.execute(
            """
            SELECT DISTINCT store_id
            FROM v_brand_store_ranking
            WHERE brand_id = %s
            """,
            (actual_brand_id,),
        )
        store_ids = [row["store_id"] for row in rows_to_dicts(cursor, cursor.fetchall())]

        if not store_ids:
            return {
                "brand_id": actual_brand_id,
                "brand_name": brand_info["brand_name"],
                "days": days,
                "top_by_revenue": [],
                "bottom_by_revenue": [],
                "top_by_compliance": [],
                "bottom_by_compliance": [],
                "top_by_oos": [],
                "bottom_by_oos": []
            }

        # Get revenue, compliance, and OOS for each store
        stores_data = []
        for store_id in store_ids:
            # Get store name
            cursor.execute("SELECT store_name FROM stores WHERE store_id = %s", (store_id,))
            store_row = row_to_dict(cursor, cursor.fetchone())
            store_name = store_row["store_name"] if store_row else store_id

            # Get revenue
            cursor.execute(
                """
                SELECT SUM(revenue) as revenue
                FROM v_brand_sales
                WHERE brand_id = %s AND store_id = %s AND sales_date >= %s
                """,
                (actual_brand_id, store_id, from_date),
            )
            revenue_row = row_to_dict(cursor, cursor.fetchone())
            revenue = float(revenue_row["revenue"]) if revenue_row and revenue_row["revenue"] else 0.0

            # Get compliance score
            cursor.execute(
                """
                SELECT AVG(compliance_score_pct) as compliance
                FROM v_brand_compliance
                WHERE brand_id = %s AND store_id = %s AND scan_date >= %s
                """,
                (actual_brand_id, store_id, from_date),
            )
            compliance_row = row_to_dict(cursor, cursor.fetchone())
            compliance = float(compliance_row["compliance"]) if compliance_row and compliance_row["compliance"] else 0.0

            # Calculate OOS rate
            cursor.execute("SELECT sku_id FROM products WHERE brand = %s", (brand_id,))
            brand_skus = [row["sku_id"] for row in rows_to_dicts(cursor, cursor.fetchall())]

            oos_rate = 0.0
            if brand_skus:
                oos_rates = []
                for sku_id in brand_skus:
                    cursor.execute(
                        """
                        SELECT
                            COUNT(DISTINCT s.scan_id) as total_scans,
                            COUNT(DISTINCT CASE WHEN d.detection_id IS NULL THEN s.scan_id END) as oos_scans
                        FROM scans s
                        LEFT JOIN detections d ON s.scan_id = d.scan_id AND d.sku_id = %s
                        WHERE s.store_id = %s AND date(s.timestamp) >= %s
                        """,
                        (sku_id, store_id, from_date),
                    )
                    oos_data = row_to_dict(cursor, cursor.fetchone())
                    total_scans = oos_data["total_scans"] if oos_data else 0
                    oos_scans = oos_data["oos_scans"] if oos_data else 0
                    if total_scans > 0:
                        oos_rates.append((oos_scans / total_scans) * 100)

                oos_rate = round(sum(oos_rates) / len(oos_rates), 2) if oos_rates else 0.0

            stores_data.append({
                "store_id": store_id,
                "store_name": store_name,
                "revenue": revenue,
                "compliance_score": compliance,
                "oos_rate": oos_rate
            })

        # Sort and get top/bottom 5 for each metric
        limit = min(5, len(stores_data))

        # By revenue
        by_revenue = sorted(stores_data, key=lambda x: x["revenue"], reverse=True)
        top_by_revenue = by_revenue[:limit]
        bottom_by_revenue = by_revenue[-limit:][::-1] if len(stores_data) > 1 else []

        # By compliance
        by_compliance = sorted(stores_data, key=lambda x: x["compliance_score"], reverse=True)
        top_by_compliance = by_compliance[:limit]
        bottom_by_compliance = by_compliance[-limit:][::-1] if len(stores_data) > 1 else []

        # By OOS rate (lower is better, so reverse the logic)
        by_oos = sorted(stores_data, key=lambda x: x["oos_rate"])
        top_by_oos = by_oos[:limit]  # Lowest OOS = best
        bottom_by_oos = by_oos[-limit:][::-1] if len(stores_data) > 1 else []  # Highest OOS = worst

        return {
            "brand_id": actual_brand_id,
            "brand_name": brand_info["brand_name"],
            "days": days,
            "top_by_revenue": top_by_revenue,
            "bottom_by_revenue": bottom_by_revenue,
            "top_by_compliance": top_by_compliance,
            "bottom_by_compliance": bottom_by_compliance,
            "top_by_oos": top_by_oos,
            "bottom_by_oos": bottom_by_oos
        }

    finally:
        conn.close()


@router.get("/{brand_id}/oos-impact")
async def get_brand_oos_impact(
    brand_id: str,
    days: int = Query(7, description="Number of days to analyze"),
    current_user: CurrentUser = Depends(get_current_user),
):
    """
    Get out-of-stock impact analysis showing revenue loss.

    Calculates estimated revenue loss due to OOS based on:
    - Number of OOS instances
    - Average product price
    - Historical sales velocity
    """
    verify_brand_access(brand_id, current_user)

    db = get_db()
    conn = db.connect()
    cursor = conn.cursor()

    try:
        cursor.execute(
            """
            SELECT * FROM brand_metadata WHERE brand_id = %s OR brand_name = %s
            """,
            (brand_id, brand_id),
        )
        brand_info = row_to_dict(cursor, cursor.fetchone())

        if not brand_info:
            raise HTTPException(status_code=404, detail=f"Brand {brand_id} not found")

        actual_brand_id = brand_info["brand_id"]
        from_date = (datetime.now() - timedelta(days=days)).strftime("%Y-%m-%d")

        # Get brand products
        cursor.execute("SELECT sku_id, product_name, price FROM products WHERE brand = %s", (brand_id,))
        brand_products = rows_to_dicts(cursor, cursor.fetchall())

        total_oos_count = 0
        total_estimated_loss = 0.0
        sku_oos_details = []

        for product in brand_products:
            sku_id = product["sku_id"]
            price = float(product["price"]) if product["price"] else 0.0

            # Count OOS instances (scans where product was not detected)
            cursor.execute(
                """
                SELECT
                    COUNT(DISTINCT s.scan_id) as total_scans,
                    COUNT(DISTINCT CASE WHEN d.detection_id IS NULL THEN s.scan_id END) as oos_scans
                FROM scans s
                LEFT JOIN detections d ON s.scan_id = d.scan_id AND d.sku_id = %s
                WHERE date(s.timestamp) >= %s
                """,
                (sku_id, from_date),
            )
            oos_data = row_to_dict(cursor, cursor.fetchone())
            total_scans = oos_data["total_scans"] if oos_data else 0
            oos_scans = oos_data["oos_scans"] if oos_data else 0

            if oos_scans > 0:
                # Estimate lost sales: assume 1 lost sale per OOS scan
                # (conservative estimate, actual loss could be higher)
                estimated_loss = oos_scans * price
                total_oos_count += oos_scans
                total_estimated_loss += estimated_loss

                sku_oos_details.append({
                    "sku_id": sku_id,
                    "product_name": product["product_name"],
                    "price": price,
                    "oos_instances": oos_scans,
                    "estimated_revenue_loss": round(estimated_loss, 2),
                    "oos_rate_pct": round((oos_scans / total_scans * 100) if total_scans > 0 else 0, 2)
                })

        # Sort by estimated loss descending
        sku_oos_details.sort(key=lambda x: x["estimated_revenue_loss"], reverse=True)

        return {
            "brand_id": actual_brand_id,
            "brand_name": brand_info["brand_name"],
            "days": days,
            "total_oos_instances": total_oos_count,
            "total_estimated_revenue_loss": round(total_estimated_loss, 2),
            "sku_details": sku_oos_details
        }

    finally:
        conn.close()


@router.get("/{brand_id}/compliance-breakdown")
async def get_brand_compliance_breakdown(
    brand_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    """
    Get detailed compliance breakdown by violation type.

    Returns:
    - Count of violations by type
    - Percentage distribution
    - Most common compliance issues
    """
    verify_brand_access(brand_id, current_user)

    db = get_db()
    conn = db.connect()
    cursor = conn.cursor()

    try:
        cursor.execute(
            """
            SELECT * FROM brand_metadata WHERE brand_id = %s OR brand_name = %s
            """,
            (brand_id, brand_id),
        )
        brand_info = row_to_dict(cursor, cursor.fetchone())

        if not brand_info:
            raise HTTPException(status_code=404, detail=f"Brand {brand_id} not found")

        actual_brand_id = brand_info["brand_id"]

        # Get violation counts by type for brand products
        cursor.execute(
            """
            SELECT
                v.violation_type,
                COUNT(*) as violation_count,
                COUNT(DISTINCT v.store_id) as affected_stores
            FROM violations v
            INNER JOIN products p ON v.sku_id = p.sku_id
            WHERE p.brand = %s
            GROUP BY v.violation_type
            ORDER BY violation_count DESC
            """,
            (brand_id,),
        )
        violations = rows_to_dicts(cursor, cursor.fetchall())

        # Calculate total violations
        total_violations = sum(v["violation_count"] for v in violations)

        # Add percentage to each violation type
        for violation in violations:
            violation["percentage"] = round(
                (violation["violation_count"] / total_violations * 100) if total_violations > 0 else 0,
                2
            )

        # Get overall compliance score
        cursor.execute(
            """
            SELECT AVG(compliance_score_pct) as avg_compliance
            FROM v_brand_compliance
            WHERE brand_id = %s
            """,
            (actual_brand_id,),
        )
        compliance_data = row_to_dict(cursor, cursor.fetchone())
        overall_compliance = float(compliance_data["avg_compliance"]) if compliance_data and compliance_data["avg_compliance"] else 0.0

        return {
            "brand_id": actual_brand_id,
            "brand_name": brand_info["brand_name"],
            "overall_compliance_score": round(overall_compliance, 2),
            "total_violations": total_violations,
            "violations_by_type": violations
        }

    finally:
        conn.close()


@router.get("/{brand_id}/ai-insights")
async def get_brand_ai_insights(
    brand_id: str,
    days: int = Query(7, description="Number of days to analyze"),
    current_user: CurrentUser = Depends(get_current_user),
):
    """
    Generate AI-powered insights about brand performance using GPT-4.

    IMPORTANT: This endpoint uses the EXACT SAME data source as the dashboard
    to ensure consistency between displayed metrics and AI insights.

    Returns actionable insights based on:
    - Overall brand performance trends
    - Store-level execution issues
    - SKU performance and opportunities
    - OOS impact and recommendations
    - Competitive positioning
    """

    try:
        import os

        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise HTTPException(
                status_code=503,
                detail="AI Insights service not available: OPENAI_API_KEY not configured",
            )

        # Use the exact same data fetching logic as get_brand_dashboard
        dashboard_data = await get_brand_dashboard(
            brand_id=brand_id, store_id=None, days=days, current_user=current_user
        )

        brand_info = dashboard_data["brand"]
        summary = dashboard_data["summary_metrics"]
        top_stores = dashboard_data["top_performing_stores"]
        bottom_stores = dashboard_data["bottom_performing_stores"]

        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=api_key)

        context_data = {
            "brand": brand_info["brand_name"],
            "days": days,
            "share_of_shelf": round(summary["share_of_shelf_pct"], 1),
            "compliance_score": round(summary["compliance_score_pct"], 1),
            "restock_compliance": round(summary["restock_compliance_pct"], 1),
            "planogram_compliance": round(summary["planogram_compliance_pct"], 1),
            "oos_rate": round(summary["oos_rate_pct"], 1),
            "total_revenue": round(summary["total_revenue"], 2),
            "total_units_sold": summary["total_units_sold"],
            "top_stores": top_stores[:3],
            "bottom_stores": bottom_stores[:3] if len(bottom_stores) > 0 else [],
            "total_stores": summary["store_count"],
        }

        prompt = f"""As a retail analytics AI, analyze this brand performance data and provide 3-4 concise, actionable insights for the brand manager.

CRITICAL RULE: You MUST use ONLY the exact numbers provided below. DO NOT calculate, estimate, or modify any percentages. These numbers are shown on the brand manager's dashboard and must match exactly.

Brand: {context_data['brand']}
Period: Last {days} days

Performance Metrics (EXACT VALUES from dashboard - DO NOT CHANGE):
- Share of Shelf: {context_data['share_of_shelf']}%
- Overall Compliance Score: {context_data['compliance_score']}%
- Restock Compliance: {context_data['restock_compliance']}%
- Planogram Compliance: {context_data['planogram_compliance']}%
- Out of Stock Rate: {context_data['oos_rate']}% (THIS IS THE CORRECT OOS RATE - USE THIS EXACT NUMBER)
- Total Revenue: ${context_data['total_revenue']:,.2f}
- Units Sold: {context_data['total_units_sold']:,}
- Stores: {context_data['total_stores']}

Top Performing Stores:
{chr(10).join([f"- Store {s['store_id']} (Overall Score: {s['overall_score']:.1f}, Compliance: {s['compliance_score']:.1f}%, Revenue: ${s['revenue_7d']:,.2f})" for s in context_data['top_stores']]) if context_data['top_stores'] else 'N/A'}

{f'''Bottom Performing Stores:
{chr(10).join([f"- Store {s['store_id']} (Overall Score: {s['overall_score']:.1f}, OOS Rate: {s['oos_rate']:.1f}%, Compliance: {s['compliance_score']:.1f}%)" for s in context_data['bottom_stores']])}''' if context_data['bottom_stores'] else ''}

Provide insights in this format:
1. Brief insight title
   → Specific metric or finding (COPY the exact numbers from above - do not recalculate)
   → Actionable recommendation

Focus on:
- Out-of-stock impact: If OOS rate is high (>10%), quantify lost revenue potential
- Compliance gaps: Highlight differences between restock vs planogram compliance
- Store performance variance: Identify patterns in top vs bottom performers
- Revenue opportunities: Connect compliance/OOS issues to revenue impact

Keep each insight to 2-3 sentences maximum. Be specific and actionable."""

        response = await client.chat.completions.create(
            model="gpt-4",
            messages=[
                {
                    "role": "system",
                    "content": "You are a retail analytics expert providing concise, data-driven insights to brand managers. Always use exact numbers from the provided data - never recalculate or estimate.",
                },
                {"role": "user", "content": prompt},
            ],
            temperature=0.7,
            max_tokens=800,
        )

        insights_text = response.choices[0].message.content

        # Parse insights into array format for frontend
        # Split by lines and filter out empty lines
        insights_lines = [line.strip() for line in insights_text.split('\n') if line.strip()]

        # Filter to get only the numbered insight lines (skip titles and extra content)
        insights_array = []
        current_insight = []
        for line in insights_lines:
            # Check if line starts with a number (insight title)
            if line and line[0].isdigit() and ('. ' in line or ') ' in line):
                # If we have a previous insight, save it
                if current_insight:
                    insights_array.append('\n'.join(current_insight))
                # Start new insight
                current_insight = [line]
            elif current_insight and line.startswith('→'):
                # Add detail line to current insight
                current_insight.append(line)

        # Don't forget the last insight
        if current_insight:
            insights_array.append('\n'.join(current_insight))

        return {
            "brand_id": brand_info["brand_id"],
            "brand_name": brand_info["brand_name"],
            "period_days": days,
            "generated_at": datetime.now().isoformat(),
            "insights": insights_array,
            "summary_metrics": context_data,
        }

    except Exception as e:
        print(f"[AI INSIGHTS ERROR] {str(e)}")
        import traceback

        traceback.print_exc()
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate AI insights: {str(e)}",
        )


@router.get("/{brand_id}/shelf-analytics")
async def get_brand_shelf_analytics(
    brand_id: str,
    start_date: str = Query(..., description="Start date (YYYY-MM-DD)"),
    end_date: str = Query(..., description="End date (YYYY-MM-DD)"),
    store_id: Optional[str] = Query(None, description="Filter by specific store"),
    current_user: CurrentUser = Depends(get_current_user)
):
    """
    Get shelf analytics for a specific brand across stores.

    Returns sales performance data grouped by shelf position (Eye Level, Top, Bottom).
    Includes:
    - Position summary (total sales by position)
    - Detailed breakdown by aisle, shelf, and position
    - Growth percentages vs previous period
    """
    try:
        verify_brand_access(brand_id, current_user)
        conn = get_db()

        try:
            # Parse dates
            start_dt = datetime.strptime(start_date, "%Y-%m-%d")
            end_dt = datetime.strptime(end_date, "%Y-%m-%d")

            # Calculate previous period for growth comparison
            period_days = (end_dt - start_dt).days + 1
            prev_start_dt = start_dt - timedelta(days=7)
            prev_end_dt = end_dt - timedelta(days=7)

            # Get brand info
            brand_row = conn.execute_one(
                "SELECT * FROM products WHERE brand = %s LIMIT 1",
                (brand_id,)
            )

            if not brand_row:
                raise HTTPException(status_code=404, detail=f"Brand '{brand_id}' not found")

            # SQL query to get shelf performance for this brand
            query = """
            WITH latest_positions AS (
                -- Get most recent position for each SKU of this brand
                SELECT
                    d.sku_id,
                    d.slot_id,
                    sc.shelf_id,
                    sc.aisle,
                    sc.category,
                    sc.store_id
                FROM detections d
                JOIN scans sc ON d.scan_id = sc.scan_id
                JOIN products p ON d.sku_id = p.sku_id
                WHERE p.brand = %s
                    AND d.slot_id IS NOT NULL
                    AND sc.shelf_id IS NOT NULL
                    AND d.detection_id IN (
                        SELECT MAX(d2.detection_id)
                        FROM detections d2
                        JOIN scans sc2 ON d2.scan_id = sc2.scan_id
                        WHERE d2.sku_id = d.sku_id
                            AND (CAST(%s AS TEXT) IS NULL OR sc2.store_id = %s)
                        GROUP BY d2.sku_id
                    )
            ),
            shelf_info AS (
                -- Get shelf metadata
                SELECT
                    shelf_id,
                    aisle,
                    category,
                    rows as total_rows
                FROM shelves
            ),
            slot_positions AS (
                -- Extract slot positions from planogram JSON
                SELECT
                    p.shelf_id,
                    slot->>'slot_id' as slot_id,
                    CAST(slot->>'row' AS INTEGER) as row_num
                FROM planograms p,
                jsonb_array_elements(CAST(p.slots AS JSONB)) as slot
                WHERE slot->>'slot_id' IS NOT NULL
            ),
            current_sales AS (
                -- Current period sales
                SELECT
                    lp.sku_id,
                    lp.shelf_id,
                    si.aisle,
                    si.category,
                    sp.row_num,
                    si.total_rows,
                    lp.store_id,
                    SUM(dss.quantity_sold) as units_sold,
                    SUM(dss.total_revenue) as sales_amount
                FROM daily_sales_summary dss
                JOIN latest_positions lp ON dss.sku_id = lp.sku_id AND dss.store_id = lp.store_id
                JOIN slot_positions sp ON lp.slot_id = sp.slot_id AND lp.shelf_id = sp.shelf_id
                JOIN shelf_info si ON lp.shelf_id = si.shelf_id
                WHERE dss.date BETWEEN %s AND %s
                    AND (CAST(%s AS TEXT) IS NULL OR dss.store_id = %s)
                GROUP BY lp.sku_id, lp.shelf_id, si.aisle, si.category, sp.row_num, si.total_rows, lp.store_id
            ),
            previous_sales AS (
                -- Previous period sales for growth calculation
                SELECT
                    lp.sku_id,
                    lp.shelf_id,
                    lp.store_id,
                    SUM(dss.quantity_sold) as prev_units_sold,
                    SUM(dss.total_revenue) as prev_sales_amount
                FROM daily_sales_summary dss
                JOIN latest_positions lp ON dss.sku_id = lp.sku_id AND dss.store_id = lp.store_id
                WHERE dss.date BETWEEN %s AND %s
                    AND (CAST(%s AS TEXT) IS NULL OR dss.store_id = %s)
                GROUP BY lp.sku_id, lp.shelf_id, lp.store_id
            )
            SELECT
                cs.aisle,
                cs.shelf_id,
                cs.row_num,
                cs.total_rows,
                cs.category,
                cs.store_id,
                SUM(cs.units_sold) as units_sold,
                SUM(cs.sales_amount) as sales_amount,
                COALESCE(SUM(ps.prev_units_sold), 0) as prev_units_sold,
                COALESCE(SUM(ps.prev_sales_amount), 0) as prev_sales_amount
            FROM current_sales cs
            LEFT JOIN previous_sales ps ON cs.sku_id = ps.sku_id AND cs.shelf_id = ps.shelf_id AND cs.store_id = ps.store_id
            GROUP BY cs.aisle, cs.shelf_id, cs.row_num, cs.total_rows, cs.category, cs.store_id
            ORDER BY cs.aisle, cs.shelf_id, cs.row_num
            """

            rows = conn.execute_all(query, (
                brand_id,                          # WHERE p.brand = %s
                store_id,                          # AND (%s IS NULL OR sc2.store_id = %s)
                store_id,
                start_dt.strftime("%Y-%m-%d"),     # WHERE dss.date BETWEEN %s AND %s
                end_dt.strftime("%Y-%m-%d"),
                store_id,                          # AND (%s IS NULL OR dss.store_id = %s)
                store_id,
                prev_start_dt.strftime("%Y-%m-%d"),  # WHERE dss.date BETWEEN %s AND %s
                prev_end_dt.strftime("%Y-%m-%d"),
                store_id,                          # AND (%s IS NULL OR dss.store_id = %s)
                store_id
            ))

            # Process results
            from services.shelf_position import ShelfPositionService
            position_service = ShelfPositionService()

            # Add position labels
            rows_with_positions = []
            for row in rows:
                row_num = row.get('row_num')
                total_rows = row.get('total_rows')
                position = position_service.get_position_label(row_num, total_rows)
                rows_with_positions.append({
                    **row,
                    'position': position
                })

            # Aggregate by aisle, shelf_id, and position
            aggregated = {}
            for row in rows_with_positions:
                key = (row['aisle'], row['shelf_id'], row['position'], row['category'])

                if key not in aggregated:
                    aggregated[key] = {
                        'aisle': row['aisle'],
                        'shelf': row['shelf_id'],
                        'position': row['position'],
                        'category': row['category'],
                        'units_sold': 0,
                        'sales_amount': 0.0,
                        'prev_units_sold': 0,
                        'prev_sales_amount': 0.0
                    }

                aggregated[key]['units_sold'] += row.get('units_sold', 0) or 0
                aggregated[key]['sales_amount'] += row.get('sales_amount', 0.0) or 0.0
                aggregated[key]['prev_units_sold'] += row.get('prev_units_sold', 0) or 0
                aggregated[key]['prev_sales_amount'] += row.get('prev_sales_amount', 0.0) or 0.0

            # Calculate growth percentages
            shelf_analytics = []
            for data in aggregated.values():
                units_growth = 0
                if data['prev_units_sold'] > 0:
                    units_growth = ((data['units_sold'] - data['prev_units_sold']) / data['prev_units_sold']) * 100

                sales_growth = 0
                if data['prev_sales_amount'] > 0:
                    sales_growth = ((data['sales_amount'] - data['prev_sales_amount']) / data['prev_sales_amount']) * 100

                shelf_analytics.append({
                    "aisle": data['aisle'],
                    "shelf": data['shelf'],
                    "position": data['position'],
                    "category": data['category'],
                    "units_sold": int(data['units_sold']),
                    "units_sold_change_pct": round(units_growth, 1),
                    "sales_amount": round(data['sales_amount'], 2),
                    "sales_amount_change_pct": round(sales_growth, 1)
                })

            # Sort by aisle, shelf, then position
            position_order = {'Eye Level': 0, 'Top': 1, 'Bottom': 2}
            shelf_analytics.sort(key=lambda x: (x['aisle'], x['shelf'], position_order.get(x['position'], 99)))

            # Calculate position summary
            position_summary = {}
            for item in shelf_analytics:
                position = item["position"]
                if position not in position_summary:
                    position_summary[position] = {
                        "position": position,
                        "total_units_sold": 0,
                        "total_sales_amount": 0.0,
                        "shelf_count": 0
                    }

                position_summary[position]["total_units_sold"] += item["units_sold"]
                position_summary[position]["total_sales_amount"] += item["sales_amount"]
                position_summary[position]["shelf_count"] += 1

            # Convert to list and sort
            summary_list = list(position_summary.values())
            summary_list.sort(key=lambda x: position_order.get(x["position"], 999))

            # Calculate totals
            total_units = sum(item["units_sold"] for item in shelf_analytics)
            total_sales = sum(item["sales_amount"] for item in shelf_analytics)

            return {
                "brand_id": brand_id,
                "brand_name": brand_row["brand"],
                "start_date": start_date,
                "end_date": end_date,
                "store_id": store_id,
                "shelf_performance": shelf_analytics,
                "position_summary": summary_list,
                "totals": {
                    "total_units_sold": total_units,
                    "total_sales_amount": round(total_sales, 2)
                }
            }

        except HTTPException:
            raise
        except Exception as e:
            print(f"[BRAND SHELF ANALYTICS ERROR] {str(e)}")
            import traceback
            traceback.print_exc()
            raise HTTPException(
                status_code=500,
                detail=f"Failed to fetch shelf analytics: {str(e)}"
            )
    except HTTPException:
        raise
    except Exception as e:
        print(f"[BRAND SHELF ANALYTICS ERROR] {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch shelf analytics: {str(e)}"
        )


@router.post("/{brand_id}/chat", response_model=ChatResponse)
async def brand_chat(
    brand_id: str,
    request: ChatRequest,
    req: Request,
    current_user=Depends(get_current_user)
):
    """
    Chat with AI assistant about brand analytics.

    The chatbot can answer questions about brand-specific:
    - Share of shelf and competitive positioning
    - Compliance scores (overall, restock, planogram)
    - Store performance and comparisons
    - OOS rates and revenue impact
    - SKU-level performance metrics

    **Example queries:**
    - "What is my brand's share of shelf?"
    - "Show me stores with compliance issues"
    - "How much revenue am I losing to OOS?"
    - "Which SKUs need attention?"
    - "Compare my top and bottom stores"
    """

    try:
        # Verify brand access
        verify_brand_access(brand_id, current_user)

        # Get access token from request header
        auth_header = req.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            print(f"[BRAND CHATBOT ERROR] Missing or invalid authorization header")
            raise HTTPException(status_code=401, detail="Missing or invalid authorization header")

        access_token = auth_header.replace("Bearer ", "")

        print(f"[BRAND CHATBOT] Request for brand '{brand_id}' from user: {current_user.email} ({current_user.role})")
        print(f"[BRAND CHATBOT] Message: {request.message[:100]}...")

        # Initialize brand chatbot service
        from services.chatbot.brand_chatbot import BrandChatbotService
        chatbot = BrandChatbotService(current_user, access_token, brand_id)

        # Convert Pydantic models to dicts for the service
        history = [{"role": msg.role, "content": msg.content} for msg in request.conversation_history]

        # Process the message
        response = await chatbot.process_message(
            message=request.message,
            conversation_history=history
        )

        return ChatResponse(**response)

    except ValueError as e:
        # OpenAI API key not configured
        print(f"[BRAND CHATBOT ERROR] Service not available: {str(e)}")
        raise HTTPException(
            status_code=503,
            detail=f"Chatbot service not available: {str(e)}"
        )
    except HTTPException:
        # Re-raise HTTP exceptions (like 401)
        raise
    except Exception as e:
        print(f"[BRAND CHATBOT ERROR] Unexpected error: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=500,
            detail=f"An error occurred while processing your request: {str(e)}"
        )
