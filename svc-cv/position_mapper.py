"""
Position Mapper - Maps detected products to planogram slots using actual positions
"""
import logging
from typing import List, Dict, Optional

logger = logging.getLogger(__name__)


class PositionMapper:
    """Maps detected products to planogram slots based on IoU overlap"""

    def __init__(self, config: Dict = None):
        config = config or {}
        self.iou_threshold = config.get('iou_threshold', 0.3)
        logger.info(f"PositionMapper initialized with iou_threshold={self.iou_threshold}")

    def map_detection_to_slot(
        self,
        detection_bbox: List[float],
        planogram_slots: List[Dict]
    ) -> Optional[Dict]:
        """
        Map a detection to the planogram slot it overlaps with most

        Args:
            detection_bbox: [x, y, w, h] normalized bbox of detection
            planogram_slots: List of slot dicts with 'position' bbox

        Returns:
            Best matching slot dict or None
        """
        best_slot = None
        best_iou = 0

        for slot in planogram_slots:
            slot_pos = slot.get('position', {})
            if not isinstance(slot_pos, dict) or 'x' not in slot_pos:
                continue

            # Calculate IoU between detection and slot
            slot_bbox = [
                slot_pos['x'],
                slot_pos['y'],
                slot_pos['w'],
                slot_pos['h']
            ]

            iou = self._calculate_iou(detection_bbox, slot_bbox)

            if iou > best_iou and iou >= self.iou_threshold:
                best_iou = iou
                best_slot = slot

        if best_slot:
            slot_id = best_slot.get('slot_id', 'unknown')
            logger.debug(f"Detection mapped to slot {slot_id} (IoU: {best_iou:.3f})")

        return best_slot

    def _calculate_iou(self, bbox1: List[float], bbox2: List[float]) -> float:
        """Calculate IoU between two bboxes in [x, y, w, h] format"""
        # Convert to [x1, y1, x2, y2]
        x1_1, y1_1 = bbox1[0], bbox1[1]
        x2_1, y2_1 = bbox1[0] + bbox1[2], bbox1[1] + bbox1[3]

        x1_2, y1_2 = bbox2[0], bbox2[1]
        x2_2, y2_2 = bbox2[0] + bbox2[2], bbox2[1] + bbox2[3]

        # Calculate intersection
        x1_i = max(x1_1, x1_2)
        y1_i = max(y1_1, y1_2)
        x2_i = min(x2_1, x2_2)
        y2_i = min(y2_1, y2_2)

        if x2_i < x1_i or y2_i < y1_i:
            return 0.0

        intersection = (x2_i - x1_i) * (y2_i - y1_i)

        # Calculate union
        area1 = bbox1[2] * bbox1[3]
        area2 = bbox2[2] * bbox2[3]
        union = area1 + area2 - intersection

        if union <= 0:
            return 0.0

        return intersection / union

    def get_slot_position(self, slot: Dict) -> Dict:
        """
        Extract row and column from slot_id

        Args:
            slot: Slot dict with 'slot_id' like "ROW1_COL3"

        Returns:
            Dict with row_num and column_num
        """
        slot_id = slot.get('slot_id', '')
        parts = slot_id.split('_')

        row_num = None
        col_num = None

        if len(parts) >= 2:
            # Format: ROW1_COL3
            try:
                row_num = int(parts[0].replace('ROW', ''))
                col_num = int(parts[1].replace('COL', ''))
            except (ValueError, AttributeError):
                logger.warning(f"Could not parse slot_id: {slot_id}")

        return {
            'row_num': row_num,
            'column_num': col_num,
            'slot_id': slot_id
        }
