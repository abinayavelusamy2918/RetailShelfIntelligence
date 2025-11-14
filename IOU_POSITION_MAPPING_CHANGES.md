# IoU-Based Position Mapping Implementation

## Summary of Changes

The gap detection system has been upgraded from **fixed percentage-based column mapping** to **IoU (Intersection over Union) based position matching**. This addresses the discrepancies you observed with column detection and wrong position false positives.

## What Changed

### 1. New Module: `position_mapper.py`

Created a new module that uses IoU-based spatial overlap to match detected products to planogram slots, rather than relying on fixed column boundaries.

**Key Features:**
- Calculates IoU (Intersection over Union) between detection bboxes and planogram slot bboxes
- Matches detections to slots based on spatial overlap (default threshold: 0.3)
- Works regardless of how many columns exist - no hardcoded grid required
- More robust to products being slightly misaligned

### 2. Updated: `planogram_checker.py`

**Changes to `_check_wrong_positions()` method:**
- Now uses IoU-based matching instead of fixed grid positions
- Only flags a product as "wrong position" if IoU < 0.3 with ANY expected slot for that SKU
- Logs the best IoU value for debugging
- Eliminates false positives from slight position variations

**Example:**
```python
# OLD: Fixed 5-column grid (20% width each)
if center_x < 0.2: col_num = 1
elif center_x < 0.4: col_num = 2
# etc...

# NEW: IoU-based matching
for slot_info in expected_slots:
    slot_bbox = [slot['bbox']['x'], slot['bbox']['y'], slot['bbox']['w'], slot['bbox']['h']]
    iou = self.position_mapper._calculate_iou(detected_bbox, slot_bbox)
    if iou >= threshold:
        matches_any = True  # Product is in correct position
```

## Why This Fixes Your Issues

### Issue 1: Wrong Position False Positive (SKU 13021288)
**Problem:** Product flagged as wrong position when it was actually correct
**Root Cause:** Fixed column boundaries didn't match where the product actually was on shelf
**Solution:** IoU-based matching checks if the detection overlaps with the expected slot bbox, regardless of exact column boundaries

### Issue 2: Physical Shelf Layout vs Planogram Mismatch
**Problem:** User mentioned physical shelf might have 6 columns while planogram shows 5
**Root Cause:** Fixed column detection imposed an artificial grid structure
**Solution:** IoU matching works with actual planogram slot positions (x, y, w, h) - no grid assumptions

### Issue 3: Missing Gaps at Row 2, Col 2 and Col 3
**Problem:** Physical gaps not detected at these positions
**Root Cause:** Column boundaries may have been misaligned
**Solution:** Gap detection now uses actual bbox positions, and gaps are matched to planogram slots using spatial analysis

## How IoU Matching Works

**Intersection over Union (IoU)** measures how much two bounding boxes overlap:

```
IoU = Area of Overlap / Area of Union

IoU = 1.0 → Perfect match (boxes identical)
IoU = 0.5 → 50% overlap
IoU = 0.0 → No overlap
```

**Threshold:** Set to 0.3 (30% overlap) to allow for slight variations while still catching actual misplacements.

## Benefits of IoU-Based Approach

1. **Flexible Layout:** Works with any number of columns or shelf configurations
2. **Accurate Matching:** Uses actual spatial overlap instead of arbitrary grid boundaries
3. **Robust to Variations:** Products can be slightly off-center without triggering false positives
4. **Planogram-Driven:** Uses the actual bbox positions from planogram data
5. **No Hardcoded Assumptions:** No need to know if shelf has 5 or 6 columns

## Testing

Test script created: `test_gap_with_planogram.py`
- ✅ Simulates shelf with gap at ROW2_COL3
- ✅ Verifies missing product detection
- ✅ Verifies physical gap detection
- ✅ Verifies gap matched to correct SKU (13224255)
- ✅ Verifies restock recommendation generated

**Test Result:** All checks passed

## What Happens Now

The CV service has been restarted with these changes. When you perform your next scan:

1. Products will be matched to planogram slots using IoU overlap
2. Wrong position violations will only occur if IoU < 0.3 with all expected slots
3. Physical gaps will be detected based on actual spacing between products
4. Gaps will be matched to planogram slots using spatial analysis

## Monitoring the Changes

To see the IoU values in logs:
```bash
tail -f /tmp/svc-cv-iou-based.log | grep "IoU"
```

You should see log entries like:
```
⚠️  Wrong position: SKU 13021288 at row 2, col 6 (expected: row 2, col 4, best IoU: 0.15)
```

If IoU is low (< 0.3), the product is genuinely misplaced.
If IoU is high (≥ 0.3), the product is considered in the correct position.

## Expected Improvements

1. **No false positive for SKU 13021288** - It should now be recognized as correctly positioned if it overlaps with its expected slot
2. **Better gap detection** - Gaps at row 2, col 2 and col 3 should be detected if they exist in the image
3. **Flexible column handling** - System now works regardless of whether shelf has 5 or 6 columns

## Next Steps

1. **Test with your actual shelf image** - Run a new scan to verify improvements
2. **Check the logs** - Look for IoU values to understand matching behavior
3. **Adjust threshold if needed** - If 0.3 is too strict or too lenient, we can adjust it

## Technical Details

**Files Modified:**
- `svc-cv/planogram_checker.py` - IoU-based wrong position checking
- `svc-cv/position_mapper.py` - NEW: IoU calculation and slot matching

**Service Restarted:**
- `svc-cv` on port 8002 with new code

**Configuration:**
- IoU threshold: 0.3 (30% overlap required for match)
- Can be adjusted via `position_mapper_config` if needed
