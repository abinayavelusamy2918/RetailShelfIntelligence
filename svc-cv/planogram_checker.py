"""
Planogram Compliance Checker

Compares detected shelf state against expected product placement metadata.
Identifies violations, missing products, wrong positions, price mismatches, and physical gaps.
"""
import logging
from typing import List, Dict, Optional, Tuple
from gap_detector import GapDetector
from position_mapper import PositionMapper

logger = logging.getLogger(__name__)


class PlanogramChecker:
    """Check shelf compliance against planogram metadata"""

    def __init__(self, product_catalog: List[Dict], gap_detector_config: Optional[Dict] = None):
        """
        Initialize planogram checker with product catalog

        Args:
            product_catalog: List of product metadata dicts from svc-meta
            gap_detector_config: Optional config for gap detection
        """
        self.product_catalog = {p['sku_id']: p for p in product_catalog}
        self.gap_detector = GapDetector(gap_detector_config or {})
        # Use lower IoU threshold (0.1 = 10% overlap) since real detections won't perfectly match slots
        self.position_mapper = PositionMapper({'iou_threshold': 0.1})
        logger.info(f"✅ PlanogramChecker initialized with {len(self.product_catalog)} products")

    def check_compliance(
        self,
        detections: List[Dict],
        store_id: str,
        aisle: str,
        planogram_data: Optional[Dict] = None
    ) -> Dict:
        """
        Check shelf compliance against expected planogram

        Args:
            detections: List of detected products with SKUs and positions
            store_id: Store identifier
            aisle: Aisle identifier
            planogram_data: Expected planogram layout (optional)

        Returns:
            Compliance report with violations and recommendations
        """
        logger.info(f"Checking compliance for {store_id}/{aisle} with {len(detections)} detections")

        # If no planogram data provided, use default expected products for aisle
        if planogram_data is None:
            planogram_data = self._get_default_planogram(store_id, aisle)

        violations = []
        recommendations = []

        # ENHANCED COMPLIANCE: Check quantity, order, and price
        # Intelligently detects real misplacements vs gap-caused shifts

        # Check 1: Missing products (expected but not detected) - RESTOCK RECOMMENDATION
        missing_violations, missing_recs = self._check_missing_products(detections, planogram_data)
        violations.extend(missing_violations)
        recommendations.extend(missing_recs)

        # Check 2: Sequential order validation - DETECT SWAPS/INVERSIONS
        order_violations, order_recs = self._check_sequential_order(detections, planogram_data)
        violations.extend(order_violations)
        recommendations.extend(order_recs)

        # Check 3: Price mismatches (displayed price != expected price)
        price_violations, price_recs = self._check_price_mismatches(detections)
        violations.extend(price_violations)
        recommendations.extend(price_recs)

        # Calculate compliance score (based only on missing products)
        total_expected = len(planogram_data.get('expected_products', []))
        total_violations = len(violations)
        compliance_score = self._calculate_compliance_score(total_expected, total_violations)

        report = {
            'store_id': store_id,
            'aisle': aisle,
            'compliance_score': compliance_score,
            'total_detections': len(detections),
            'total_expected': total_expected,
            'total_violations': total_violations,
            'violations': violations,
            'recommendations': recommendations,
            'summary': {
                'missing_products': len([v for v in violations if v['type'] == 'missing_product']),
                'insufficient_quantity': len([v for v in violations if v['type'] == 'insufficient_quantity']),
                'excess_quantity': len([v for v in violations if v['type'] == 'excess_quantity']),
                'out_of_order': len([v for v in violations if v['type'] == 'out_of_order']),
                'price_mismatches': len([v for v in violations if v['type'] == 'price_mismatch']),
            }
        }

        logger.info(f"✅ Compliance check completed: {compliance_score:.1f}% compliant ({total_violations} violations)")
        return report

    def _check_missing_products(self, detections: List[Dict], planogram_data: Dict) -> Tuple[List[Dict], List[Dict]]:
        """Check for products expected in planogram but not detected AND quantity mismatches"""
        violations = []
        recommendations = []

        expected_products = planogram_data.get('expected_products', [])

        # Count expected quantities per SKU
        from collections import Counter
        expected_counts = Counter(ep['sku_id'] for ep in expected_products)

        # Count detected quantities per SKU
        detected_counts = Counter(d['sku'] for d in detections if d.get('sku') and d.get('sku') != 'UNKNOWN')

        logger.info(f"Checking product quantities: {len(expected_counts)} unique expected SKUs")
        logger.debug(f"Expected quantities: {dict(expected_counts)}")
        logger.debug(f"Detected quantities: {dict(detected_counts)}")

        # Check each expected SKU
        for sku, expected_qty in expected_counts.items():
            detected_qty = detected_counts.get(sku, 0)
            product_info = self.product_catalog.get(sku, {})
            product_name = product_info.get('name', 'Unknown')

            if detected_qty == 0:
                # Completely missing - HIGH priority
                logger.warning(f"⚠️  MISSING PRODUCT: SKU {sku} ({product_name}) - Expected {expected_qty}, Found 0")

                violations.append({
                    'type': 'missing_product',
                    'severity': 'high',
                    'sku_id': sku,
                    'product_name': product_name,
                    'brand': product_info.get('brand', 'Unknown'),
                    'expected_quantity': expected_qty,
                    'detected_quantity': 0,
                    'message': f"Product {product_name} is missing from shelf - Restock needed ({expected_qty} units expected)"
                })
                recommendations.append({
                    'type': 'restock',
                    'priority': 'high',
                    'sku_id': sku,
                    'product_name': product_name,
                    'action': f"Restock {product_name} ({expected_qty} units needed)"
                })

            elif detected_qty < expected_qty:
                # Insufficient quantity - MEDIUM priority
                shortage = expected_qty - detected_qty
                logger.warning(f"⚠️  INSUFFICIENT QUANTITY: SKU {sku} ({product_name}) - Expected {expected_qty}, Found {detected_qty} (short by {shortage})")

                violations.append({
                    'type': 'insufficient_quantity',
                    'severity': 'medium',
                    'sku_id': sku,
                    'product_name': product_name,
                    'brand': product_info.get('brand', 'Unknown'),
                    'expected_quantity': expected_qty,
                    'detected_quantity': detected_qty,
                    'shortage': shortage,
                    'message': f"Product {product_name} has insufficient quantity - Expected {expected_qty}, found {detected_qty} (restock {shortage} more)"
                })
                recommendations.append({
                    'type': 'restock',
                    'priority': 'medium',
                    'sku_id': sku,
                    'product_name': product_name,
                    'action': f"Restock {product_name} ({shortage} more units needed to reach {expected_qty})"
                })

            elif detected_qty > expected_qty:
                # Excess quantity - LOW priority
                excess = detected_qty - expected_qty
                logger.warning(f"⚠️  EXCESS QUANTITY: SKU {sku} ({product_name}) - Expected {expected_qty}, Found {detected_qty} (excess of {excess})")

                violations.append({
                    'type': 'excess_quantity',
                    'severity': 'low',
                    'sku_id': sku,
                    'product_name': product_name,
                    'brand': product_info.get('brand', 'Unknown'),
                    'expected_quantity': expected_qty,
                    'detected_quantity': detected_qty,
                    'excess': excess,
                    'message': f"Product {product_name} has excess quantity - Expected {expected_qty}, found {detected_qty} (remove {excess} extra)"
                })
                recommendations.append({
                    'type': 'remove_excess',
                    'priority': 'low',
                    'sku_id': sku,
                    'product_name': product_name,
                    'action': f"Remove {excess} extra unit(s) of {product_name} (expected {expected_qty}, found {detected_qty})"
                })
            else:
                # Exact match - no violation
                logger.debug(f"✅ CORRECT QUANTITY: SKU {sku} ({product_name}) - {detected_qty} units as expected")

        # Count violations by type
        missing_count = sum(1 for v in violations if v['type'] == 'missing_product')
        insufficient_count = sum(1 for v in violations if v['type'] == 'insufficient_quantity')
        excess_count = sum(1 for v in violations if v['type'] == 'excess_quantity')

        logger.info(f"✅ Quantity check: {missing_count} missing, {insufficient_count} insufficient, {excess_count} excess")
        return violations, recommendations

    def _check_sequential_order(self, detections: List[Dict], planogram_data: Dict) -> Tuple[List[Dict], List[Dict]]:
        """Check if products are in correct sequential order (left-to-right, top-to-bottom)

        Intelligently distinguishes between:
        - Real misplacements: Products swapped or out of sequence
        - Gap-caused shifts: Products shifted due to missing items (not a violation)
        """
        violations = []
        recommendations = []

        expected_products = planogram_data.get('expected_products', [])
        if not expected_products:
            return violations, recommendations

        # Group expected products by row
        rows_expected = {}
        for ep in expected_products:
            position = ep.get('position', {})
            row_num = position.get('row_num', 1)
            if row_num not in rows_expected:
                rows_expected[row_num] = []
            rows_expected[row_num].append({
                'sku': ep['sku_id'],
                'col': position.get('column_num', 0),
                'row': row_num
            })

        # Sort each row by column number to get expected left-to-right order
        for row_num in rows_expected:
            rows_expected[row_num].sort(key=lambda x: x['col'])

        # Group detections by row (using y-coordinate clustering)
        rows_detected = self._group_detections_by_row(detections)

        logger.info(f"Checking sequential order: {len(rows_expected)} expected rows, {len(rows_detected)} detected rows")

        # For each expected row, check if detected order matches
        for row_num in sorted(rows_expected.keys()):
            expected_sequence = [p['sku'] for p in rows_expected[row_num]]

            # Find corresponding detected row (by y-coordinate range)
            detected_sequence = []
            if row_num in rows_detected:
                detected_sequence = [d['sku'] for d in rows_detected[row_num] if d['sku'] != 'UNKNOWN']

            logger.info(f"🔍 Row {row_num} - Expected: {expected_sequence}, Detected: {detected_sequence}")

            # Detect order violations using Longest Common Subsequence (LCS) approach
            # If detected order has same relative sequence (ignoring gaps), it's OK
            # If detected order breaks the sequence, it's a violation

            order_violations = self._find_order_violations(expected_sequence, detected_sequence, row_num)

            for violation_info in order_violations:
                sku = violation_info['sku']
                product_info = self.product_catalog.get(sku, {})
                product_name = product_info.get('name', 'Unknown')

                violations.append({
                    'type': 'out_of_order',
                    'severity': 'medium',
                    'sku_id': sku,
                    'product_name': product_name,
                    'brand': product_info.get('brand', 'Unknown'),
                    'expected_position': f"Row {row_num}, Column {violation_info['expected_col']}",
                    'actual_position': f"Row {row_num}, Column {violation_info['actual_col']}",
                    'row': row_num,
                    'expected_col': violation_info['expected_col'],
                    'actual_col': violation_info['actual_col'],
                    'message': f"Product {product_name} is out of order - Expected at column {violation_info['expected_col']}, found at column {violation_info['actual_col']}"
                })

                recommendations.append({
                    'type': 'reorder',
                    'priority': 'medium',
                    'sku_id': sku,
                    'product_name': product_name,
                    'action': f"Move {product_name} to correct position (Row {row_num}, Column {violation_info['expected_col']})"
                })

        logger.info(f"✅ Sequential order check: {len(violations)} out-of-order violations found")
        return violations, recommendations

    def _group_detections_by_row(self, detections: List[Dict]) -> Dict[int, List[Dict]]:
        """Group detections into rows based on y-coordinate clustering"""
        if not detections:
            return {}

        # Sort detections by y-coordinate (top to bottom)
        sorted_dets = sorted(detections, key=lambda d: d['bbox'][1])

        rows = {}
        current_row = 1
        row_threshold = 0.15  # 15% vertical distance = different row

        for i, det in enumerate(sorted_dets):
            y_center = det['bbox'][1] + det['bbox'][3] / 2

            # Check if this detection belongs to current row or new row
            if i == 0:
                rows[current_row] = []
            else:
                prev_y = sorted_dets[i-1]['bbox'][1] + sorted_dets[i-1]['bbox'][3] / 2
                if abs(y_center - prev_y) > row_threshold:
                    current_row += 1
                    rows[current_row] = []

            # Add detection to current row
            rows[current_row].append({
                'sku': det['sku'],
                'x': det['bbox'][0],  # Left edge for sorting
                'y': det['bbox'][1],
                'bbox': det['bbox']
            })

        # Sort each row left-to-right
        for row_num in rows:
            rows[row_num].sort(key=lambda d: d['x'])

        return rows

    def _find_order_violations(self, expected_sequence: List[str], detected_sequence: List[str], row_num: int) -> List[Dict]:
        """Find products that are out of their expected sequential order

        Uses intelligent logic to ignore gaps (missing products) but flag inversions/swaps
        """
        violations = []

        if not detected_sequence:
            return violations  # No detections = missing products, not order violations

        # Build position maps
        expected_positions = {sku: idx + 1 for idx, sku in enumerate(expected_sequence)}  # 1-indexed columns
        detected_positions = {sku: idx + 1 for idx, sku in enumerate(detected_sequence)}  # 1-indexed positions

        # Track which SKUs we've already flagged to avoid duplicates
        flagged_skus = set()

        # For each pair of detected products, check if their relative order matches expected order
        for i, sku_i in enumerate(detected_sequence):
            if sku_i not in expected_positions:
                continue  # Unexpected product, handled by other checks

            for j, sku_j in enumerate(detected_sequence):
                if i >= j:  # Only check each pair once
                    continue

                if sku_j not in expected_positions:
                    continue  # Unexpected product, handled by other checks

                # Get expected positions
                expected_pos_i = expected_positions[sku_i]
                expected_pos_j = expected_positions[sku_j]

                # Check if relative order is violated
                # In detected: sku_i comes before sku_j (i < j)
                # In expected: if sku_i should come AFTER sku_j (expected_pos_i > expected_pos_j)
                # Then we have a violation
                if expected_pos_i > expected_pos_j:
                    # sku_i appears before sku_j but should appear after
                    # Flag both products as out of order
                    if sku_i not in flagged_skus:
                        violations.append({
                            'sku': sku_i,
                            'expected_col': expected_pos_i,
                            'actual_col': i + 1,  # 1-indexed
                            'row': row_num
                        })
                        flagged_skus.add(sku_i)

                    if sku_j not in flagged_skus:
                        violations.append({
                            'sku': sku_j,
                            'expected_col': expected_pos_j,
                            'actual_col': j + 1,  # 1-indexed
                            'row': row_num
                        })
                        flagged_skus.add(sku_j)

        return violations

    def _check_wrong_positions(self, detections: List[Dict], planogram_data: Dict) -> Tuple[List[Dict], List[Dict]]:
        """Check for products detected at unexpected locations using IoU-based matching"""
        violations = []
        recommendations = []

        # Build a map of SKU -> list of expected slots with bboxes
        expected_slots_map = {}
        for ep in planogram_data.get('expected_products', []):
            sku = ep['sku_id']
            position = ep.get('position', {})

            # Only add if we have bbox data
            if 'bbox' in position:
                if sku not in expected_slots_map:
                    expected_slots_map[sku] = []
                expected_slots_map[sku].append({
                    'position': position,
                    'bbox': position['bbox']
                })

        for det in detections:
            sku = det['sku']
            if sku == 'UNKNOWN':
                continue

            detected_bbox = det['bbox']  # [x, y, w, h] normalized

            if sku in expected_slots_map:
                expected_slots = expected_slots_map[sku]

                # Use IoU-based matching to check if detection overlaps with ANY expected slot for this SKU
                matches_any = False
                best_iou = 0
                best_slot = None

                for slot_info in expected_slots:
                    # Debug: Log slot_info structure
                    bbox_data = slot_info.get('bbox', {})
                    if not bbox_data:
                        logger.warning(f"⚠️  SKU {sku}: No bbox data in slot_info! slot_info keys: {slot_info.keys()}")
                        logger.warning(f"⚠️  SKU {sku}: Full slot_info = {slot_info}")
                        continue

                    slot_bbox = [
                        bbox_data.get('x', 0),
                        bbox_data.get('y', 0),
                        bbox_data.get('w', 0),
                        bbox_data.get('h', 0)
                    ]

                    # Check if slot_bbox has all zeros
                    if slot_bbox == [0, 0, 0, 0]:
                        logger.warning(f"⚠️  SKU {sku}: Slot bbox is all zeros! bbox_data = {bbox_data}")

                    iou = self.position_mapper._calculate_iou(detected_bbox, slot_bbox)

                    if iou == 0 and slot_bbox != [0, 0, 0, 0]:
                        logger.warning(f"⚠️  SKU {sku}: Zero IoU but bbox not zero! detected={detected_bbox}, slot={slot_bbox}")

                    if iou > best_iou:
                        best_iou = iou
                        best_slot = slot_info

                    # If IoU is above threshold, consider it a match
                    if iou >= self.position_mapper.iou_threshold:
                        matches_any = True
                        break

                if not matches_any:
                    product_info = self.product_catalog.get(sku, {})

                    # Get detected position for reporting
                    detected_position = self._bbox_to_position(detected_bbox)

                    # Format all expected positions
                    expected_pos_strs = [self._format_position(s['position']) for s in expected_slots]
                    expected_pos_str = ", ".join(expected_pos_strs) if len(expected_pos_strs) > 1 else expected_pos_strs[0]

                    logger.warning(f"⚠️  Wrong position: SKU {sku} at {self._format_position(detected_position)} "
                                  f"(expected: {expected_pos_str}, best IoU: {best_iou:.3f})")

                    violations.append({
                        'type': 'wrong_position',
                        'severity': 'medium',
                        'sku_id': sku,
                        'product_name': product_info.get('name', 'Unknown'),
                        'brand': product_info.get('brand', 'Unknown'),
                        'expected_position': expected_pos_str,
                        'actual_position': self._format_position(detected_position),
                        'message': f"Product {product_info.get('name', sku)} is at wrong position"
                    })
                    from_pos = self._format_position(detected_position)
                    recommendations.append({
                        'type': 'reposition',
                        'priority': 'medium',
                        'sku_id': sku,
                        'product_name': product_info.get('name', 'Unknown'),
                        'action': f"Move {product_info.get('name', sku)} from {from_pos} to expected position {expected_pos_str}"
                    })

        return violations, recommendations

    def _check_price_mismatches(self, detections: List[Dict]) -> Tuple[List[Dict], List[Dict]]:
        """Check for products with displayed price different from expected price"""
        violations = []
        recommendations = []

        for det in detections:
            sku = det['sku']
            if sku == 'UNKNOWN':
                continue

            # Get detected price from VLM
            detected_price = det.get('visible_price')
            if detected_price is None:
                continue  # No price detected, skip

            # Get expected price from catalog
            product_info = self.product_catalog.get(sku, {})
            expected_price = product_info.get('price')
            if expected_price is None:
                continue  # No expected price in catalog, skip

            # Compare prices (allow small floating point differences)
            if abs(float(detected_price) - float(expected_price)) > 0.01:
                violations.append({
                    'type': 'price_mismatch',
                    'severity': 'high',
                    'sku_id': sku,
                    'product_name': product_info.get('name', 'Unknown'),
                    'brand': product_info.get('brand', 'Unknown'),
                    'expected_price': expected_price,
                    'actual_price': detected_price,
                    'currency': det.get('currency', 'SGD'),
                    'message': f"Price mismatch for {product_info.get('name', sku)}: expected {expected_price}, found {detected_price}"
                })
                recommendations.append({
                    'type': 'update_price',
                    'priority': 'high',
                    'sku_id': sku,
                    'product_name': product_info.get('name', 'Unknown'),
                    'action': f"Update price tag for {product_info.get('name', sku)} from ${detected_price} to ${expected_price}"
                })

        return violations, recommendations

    def _bbox_to_position(self, bbox: List[float], planogram_data: Optional[Dict] = None) -> Dict:
        """Convert normalized bbox to shelf position (row, column)"""
        x, y, w, h = bbox
        center_x = x + w / 2
        center_y = y + h / 2

        # Determine row based on vertical position
        # Row 1: y center in range [0.0, 0.5) - top section
        # Row 2: y center in range [0.5, 1.0] - bottom section
        # Use 0.5 as threshold since typical planograms have ~48% for row 1, ~48% for row 2, with ~4% gap
        if center_y < 0.5:
            row_num = 1
        else:
            row_num = 2

        # Determine column - use planogram's column count if available
        # Default to 5 columns (20% width each) to match POG_SG001_CEREAL_001
        # Column boundaries for 5 cols: 0.2, 0.4, 0.6, 0.8
        if center_x < 0.2:
            col_num = 1
        elif center_x < 0.4:
            col_num = 2
        elif center_x < 0.6:
            col_num = 3
        elif center_x < 0.8:
            col_num = 4
        else:
            col_num = 5

        return {
            'row': f"row_{row_num}",
            'row_num': row_num,
            'column': f"col_{col_num}",
            'column_num': col_num,
            'bbox': bbox
        }

    def _positions_match(self, pos1: Dict, pos2: Dict, tolerance: int = 1) -> bool:
        """Check if two positions match within tolerance"""
        # If expected position is empty dict, skip check
        if not pos2:
            return True

        # Compare row and column numbers with tolerance
        row_match = abs(pos1.get('row_num', 0) - pos2.get('row_num', 0)) <= tolerance
        col_match = abs(pos1.get('column_num', 0) - pos2.get('column_num', 0)) <= tolerance

        return row_match and col_match

    def _format_position(self, position: Dict) -> str:
        """Format position dict as human-readable string"""
        if not position:
            return 'unknown'

        # Support both formats: 'row'/'column' and 'row_num'/'column_num'
        row = position.get('row_num') or position.get('row', 'unknown')
        col = position.get('column_num') or position.get('column', 'unknown')

        if row == 'unknown' or col == 'unknown':
            return 'unknown position'

        return f"row {row}, column {col}"

    def _calculate_compliance_score(self, total_expected: int, total_violations: int) -> float:
        """Calculate compliance score as percentage"""
        if total_expected == 0:
            return 100.0

        # Compliance = (1 - violations/expected) * 100
        # But cap at 0% minimum and 100% maximum
        score = max(0.0, min(100.0, (1 - total_violations / total_expected) * 100))
        return round(score, 1)

    def _is_center_inside_bbox(self, det_bbox: List[float], expected_bbox: List[float]) -> bool:
        """
        Check if detection center point is inside expected bbox.
        Fallback matching method when IoU is too low (e.g., small refined bboxes).

        Args:
            det_bbox: Detected product bbox [x, y, w, h] (normalized 0-1)
            expected_bbox: Expected slot bbox [x, y, w, h] (normalized 0-1)

        Returns:
            True if detection center is inside expected bbox
        """
        # Calculate center of detected product
        det_center_x = det_bbox[0] + det_bbox[2] / 2
        det_center_y = det_bbox[1] + det_bbox[3] / 2

        # Calculate bounds of expected slot
        expected_x1 = expected_bbox[0]
        expected_x2 = expected_bbox[0] + expected_bbox[2]
        expected_y1 = expected_bbox[1]
        expected_y2 = expected_bbox[1] + expected_bbox[3]

        # Check if center is inside
        is_inside = (expected_x1 <= det_center_x <= expected_x2 and
                    expected_y1 <= det_center_y <= expected_y2)

        if is_inside:
            logger.debug(f"✅ Center-point match: det_center=({det_center_x:.3f}, {det_center_y:.3f}) inside expected=[{expected_x1:.3f}-{expected_x2:.3f}, {expected_y1:.3f}-{expected_y2:.3f}]")

        return is_inside

    def _get_default_planogram(self, store_id: str, aisle: str) -> Dict:
        """Get planogram for store/aisle combination from svc-meta API"""
        import requests
        import os

        try:
            # Get svc-meta API base URL from environment or use default
            meta_api_url = os.getenv('SVC_META_URL', 'http://localhost:8001')

            # Map aisle to category
            # This mapping should ideally come from the store configuration
            category_map = {
                'a1': 'Cereals',
                'aisle1': 'Cereals',
                'cereals': 'Cereals',
                'a2': 'Snacks',
                'aisle2': 'Snacks',
                'snacks': 'Snacks',
            }

            category = category_map.get(aisle.lower(), aisle)

            # Query svc-meta for the store-planogram mapping
            logger.info(f"Fetching planogram for store={store_id}, category={category}")
            response = requests.get(
                f"{meta_api_url}/meta/store-planogram",
                params={'store_id': store_id, 'category': category},
                timeout=5
            )

            if response.status_code != 200:
                logger.warning(f"Failed to fetch store-planogram mapping: {response.status_code}")
                return {'expected_products': []}

            mapping = response.json()
            planogram_id = mapping.get('planogram_id')

            if not planogram_id:
                logger.warning(f"No planogram_id found for store={store_id}, category={category}")
                return {'expected_products': []}

            # Fetch the actual planogram data
            logger.info(f"Fetching planogram data for planogram_id={planogram_id}")
            response = requests.get(
                f"{meta_api_url}/meta/planograms/{planogram_id}",
                timeout=5
            )

            if response.status_code != 200:
                logger.warning(f"Failed to fetch planogram {planogram_id}: {response.status_code}")
                return {'expected_products': []}

            planogram = response.json()
            slots = planogram.get('slots', [])

            # Infer rows and columns from slots if not provided
            total_rows = planogram.get('rows')
            total_cols = planogram.get('columns')

            # Calculate per-row column counts (CRITICAL FIX for non-uniform grids)
            row_col_counts = {}
            if total_rows is None or total_cols is None:
                # Calculate from slot row_number and column_number
                max_row = 0
                max_col = 0
                for slot in slots:
                    row = slot.get('row_number')
                    col = slot.get('column_number')
                    if row:
                        max_row = max(max_row, row)
                        # Track max column per row
                        row_col_counts[row] = max(row_col_counts.get(row, 0), col or 0)
                    if col:
                        max_col = max(max_col, col)

                total_rows = total_rows or max_row or 2  # fallback to 2
                total_cols = total_cols or max_col or 5  # fallback to 5
                logger.info(f"✅ Inferred planogram dimensions: {total_rows} rows x {total_cols} columns (max)")
                logger.info(f"✅ Per-row column counts: {row_col_counts}")
            else:
                # Still calculate per-row counts even if totals are provided
                for slot in slots:
                    row = slot.get('row_number')
                    col = slot.get('column_number')
                    if row and col:
                        row_col_counts[row] = max(row_col_counts.get(row, 0), col)
                logger.info(f"✅ Per-row column counts: {row_col_counts}")

            # Convert slots to expected_products format
            expected_products = []
            logger.debug(f"Processing {len(slots)} planogram slots")

            for slot in slots:
                expected_sku = slot.get('expected_sku')
                slot_id = slot.get('slot_id', '')

                # Log all slots for debugging
                logger.debug(f"Slot {slot_id}: expected_sku={expected_sku}")

                if expected_sku and expected_sku != 'null' and expected_sku is not None:
                    # Priority 1: Check for explicit row_number and column_number keys
                    row_num = slot.get('row_number')
                    col_num = slot.get('column_number')

                    # Priority 2: Parse slot_id if explicit keys not found
                    if row_num is None or col_num is None:
                        # Parse slot_id to get row and column numbers
                        # Format: "A1_R1_S1" (Aisle_Row_Slot) or "ROW1_COL1"
                        parts = slot_id.split('_')

                        if len(parts) >= 3:
                            # Format: A1_R1_S1
                            try:
                                row_num = int(parts[1].replace('R', ''))
                                col_num = int(parts[2].replace('S', ''))
                            except (ValueError, AttributeError):
                                logger.warning(f"Could not parse slot_id (format A_R_S): {slot_id}")
                        elif len(parts) >= 2:
                            # Format: ROW1_COL1
                            try:
                                row_num = int(parts[0].replace('ROW', ''))
                                col_num = int(parts[1].replace('COL', ''))
                            except (ValueError, AttributeError):
                                logger.warning(f"Could not parse slot_id (format ROW_COL): {slot_id}")
                                continue

                    if row_num and col_num:
                        # Get slot position from JSON or calculate from row/column
                        slot_position = slot.get('position')

                        position_data = {
                            'row_num': row_num,
                            'column_num': col_num
                        }

                        # If position coordinates are provided, use them
                        if slot_position and isinstance(slot_position, dict):
                            position_data['bbox'] = slot_position  # Store the entire position dict as bbox
                            position_data['x'] = slot_position.get('x')
                            position_data['y'] = slot_position.get('y')
                            position_data['w'] = slot_position.get('w')
                            position_data['h'] = slot_position.get('h')
                        else:
                            # Calculate coordinates from row/column numbers
                            # Use PER-ROW column counts for non-uniform grids

                            # Safety check - ensure total_rows is not None
                            if total_rows is None or total_rows == 0:
                                total_rows = 2
                                logger.warning(f"total_rows was None/0, defaulting to 2")

                            # Get column count for THIS specific row (not global max!)
                            cols_in_this_row = row_col_counts.get(row_num, total_cols or 5)
                            if cols_in_this_row == 0:
                                cols_in_this_row = total_cols or 5
                                logger.warning(f"cols_in_this_row was 0 for row {row_num}, using {cols_in_this_row}")

                            # Calculate slot dimensions using per-row column count
                            col_width = 1.0 / cols_in_this_row
                            row_height = 1.0 / total_rows

                            # Calculate position (0-indexed, so subtract 1)
                            x = (col_num - 1) * col_width
                            y = (row_num - 1) * row_height

                            # Create bbox
                            calculated_bbox = {
                                'x': x,
                                'y': y,
                                'w': col_width,
                                'h': row_height
                            }

                            position_data['bbox'] = calculated_bbox
                            position_data['x'] = x
                            position_data['y'] = y
                            position_data['w'] = col_width
                            position_data['h'] = row_height

                            logger.info(f"✅ Calculated bbox for {slot_id} (Row {row_num} has {cols_in_this_row} cols): x={x:.3f}, y={y:.3f}, w={col_width:.3f}, h={row_height:.3f}")

                        expected_products.append({
                            'sku_id': str(expected_sku),
                            'position': position_data
                        })
                        logger.debug(f"✅ Added expected product: SKU {expected_sku} at row {row_num}, col {col_num}")
                else:
                    logger.debug(f"Skipped slot {slot_id} (empty or null SKU)")

            logger.info(f"✅ Loaded planogram with {len(expected_products)} expected products from {len(slots)} slots")
            return {'expected_products': expected_products}

        except requests.RequestException as e:
            logger.error(f"Error fetching planogram from svc-meta: {e}")
            return {'expected_products': []}
        except Exception as e:
            logger.error(f"Unexpected error in _get_default_planogram: {e}")
            return {'expected_products': []}
