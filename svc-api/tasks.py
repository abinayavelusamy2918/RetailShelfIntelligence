"""
Celery tasks for async image processing
"""
from celery_app import celery_app
import httpx
from pathlib import Path
from models import Detection, Violation, Recommendation, QualityStatus, QualityMetrics, Scan
import mock_db
from datetime import datetime


@celery_app.task(bind=True, name='tasks.process_image_task', max_retries=3)
def process_image_task(self, scan_id: str, file_path: str, store_id: str, aisle: str, timestamp: str):
    """
    Process uploaded image asynchronously:
    1. Run CV detection
    2. Validate against planogram
    3. Check compliance
    4. Update database with results

    Args:
        self: Celery task instance (for retry)
        scan_id: Unique scan identifier
        file_path: Path to uploaded image
        store_id: Store identifier
        aisle: Aisle identifier
        timestamp: Upload timestamp
    """
    try:
        print(f"📸 [Task {self.request.id}] Starting image processing for scan {scan_id}")

        # Update task progress
        self.update_state(state='PROCESSING', meta={'progress': 0, 'step': 'starting'})

        # Step 1: CV Detection
        print(f"🔍 [Task {self.request.id}] Step 1: CV Detection")
        self.update_state(state='PROCESSING', meta={'progress': 10, 'step': 'cv_detection'})

        detections = []
        quality_status = QualityStatus.GOOD
        quality_metrics = QualityMetrics(lighting=0.85, blur=0.15, coverage=0.95)
        quality_hints = None

        try:
            with httpx.Client(timeout=180.0) as client:  # Synchronous client for Celery
                cv_payload = {
                    "scan_id": scan_id,
                    "store_id": store_id,
                    "category": "Cereals",
                    "image_url": str(file_path)
                }
                cv_response = client.post('http://localhost:8002/predict', json=cv_payload)
                cv_response.raise_for_status()
                cv_data = cv_response.json()

                # Extract detections
                for det in cv_data.get('detections', []):
                    detections.append(Detection(
                        sku=det.get('sku', 'UNKNOWN'),
                        bbox=det.get('bbox', [0, 0, 0, 0]),
                        conf=det.get('conf', 0.0),
                        label=det.get('class_name', det.get('sku', 'UNKNOWN'))
                    ))

                # Extract quality info
                quality_info = cv_data.get('quality', {})
                if not quality_info.get('ok', True):
                    quality_status = QualityStatus.POOR
                    quality_hints = quality_info.get('issues', [])
                    quality_metrics_data = quality_info.get('metrics', {})
                    quality_metrics = QualityMetrics(
                        lighting=quality_metrics_data.get('lighting', 0.85),
                        blur=quality_metrics_data.get('blur', 0.15),
                        coverage=quality_metrics_data.get('coverage', 0.95)
                    )

                print(f"✅ [Task {self.request.id}] CV detection complete: {len(detections)} products detected")
        except Exception as e:
            print(f"⚠️  [Task {self.request.id}] CV service error: {str(e)}")
            # Continue with empty detections

        self.update_state(state='PROCESSING', meta={'progress': 40, 'step': 'pog_validation'})

        # Step 2: POG Validation
        print(f"📋 [Task {self.request.id}] Step 2: POG Validation")
        violations = []

        try:
            with httpx.Client(timeout=180.0) as client:
                pog_payload = {
                    "scan_id": scan_id,
                    "store_id": store_id,
                    "category": "Cereals",
                    "detections": [
                        {
                            "sku": det.sku,
                            "bbox": det.bbox,
                            "conf": det.conf
                        } for det in detections
                    ]
                }
                pog_response = client.post('http://localhost:8003/compare', json=pog_payload)
                pog_response.raise_for_status()
                pog_data = pog_response.json()

                # Extract violations
                for viol in pog_data.get('violations', []):
                    violations.append(Violation(
                        type=viol.get('type', 'unknown'),
                        sku=viol.get('expected_sku') or viol.get('found_sku', 'UNKNOWN'),
                        slot_id=viol.get('slot_id', ''),
                        details=viol.get('details', {})
                    ))

                print(f"✅ [Task {self.request.id}] POG validation complete: {len(violations)} violations found")
        except Exception as e:
            print(f"⚠️  [Task {self.request.id}] POG service error: {str(e)}")

        self.update_state(state='PROCESSING', meta={'progress': 70, 'step': 'compliance_check'})

        # Step 3: Compliance Check
        print(f"🔍 [Task {self.request.id}] Step 3: Compliance Check")
        recommendations = []
        compliance_violations = []

        try:
            with httpx.Client(timeout=10.0) as client:
                compliance_payload = {
                    "scan_id": scan_id,
                    "store_id": store_id,
                    "aisle": aisle,
                    "detections": [
                        {
                            "sku": det.sku,
                            "bbox": det.bbox,
                            "sku_confidence": det.conf,
                            "class_name": det.label
                        } for det in detections
                    ]
                }
                compliance_response = client.post(
                    'http://localhost:8002/planogram/check',
                    json=compliance_payload
                )
                compliance_response.raise_for_status()
                compliance_data = compliance_response.json()

                # Extract violations
                for viol in compliance_data.get('violations', []):
                    compliance_violations.append(Violation(
                        type=viol.get('type', 'unknown'),
                        sku=viol.get('sku_id', 'UNKNOWN'),
                        slot_id=None,
                        details={
                            'product_name': viol.get('product_name'),
                            'brand': viol.get('brand'),
                            'severity': viol.get('severity'),
                            'message': viol.get('message'),
                            'expected_position': viol.get('expected_position'),
                            'actual_position': viol.get('actual_position'),
                            'expected_price': viol.get('expected_price'),
                            'actual_price': viol.get('actual_price'),
                            'count': viol.get('count')
                        }
                    ))

                # Extract recommendations
                for rec in compliance_data.get('recommendations', []):
                    recommendations.append(Recommendation(
                        type=rec.get('type', 'general'),
                        priority=rec.get('priority', 'medium'),
                        sku_id=rec.get('sku_id'),
                        product_name=rec.get('product_name'),
                        action=rec.get('action', '')
                    ))

                print(f"✅ [Task {self.request.id}] Compliance check complete: {len(compliance_violations)} violations, {len(recommendations)} recommendations")
        except Exception as e:
            print(f"⚠️  [Task {self.request.id}] Planogram compliance check error: {str(e)}")

        self.update_state(state='PROCESSING', meta={'progress': 90, 'step': 'saving_results'})

        # Step 4: Save to Database
        print(f"💾 [Task {self.request.id}] Step 4: Saving results to svc-meta database")
        final_violations = compliance_violations if compliance_violations else violations

        # Get filename from file_path
        filename = Path(file_path).name

        # Create scan record
        store_name = next((s.store_name for s in mock_db.STORES if s.store_id == store_id), f"Store {store_id}")
        new_scan = Scan(
            scan_id=scan_id,
            store_id=store_id,
            store_name=store_name,
            aisle=aisle,
            category="Cereals",
            timestamp=timestamp,
            image_url=f"/images/{filename}",
            thumbnail_url=f"/images/{filename}",
            quality_status=quality_status,
            quality_metrics=quality_metrics,
            quality_hints=quality_hints,
            detections=detections,
            violations=final_violations,
            recommendations=recommendations,
            total_detections=len(detections),
            total_violations=len(final_violations)
        )

        # Save scan to svc-meta database
        try:
            with httpx.Client(timeout=10.0) as client:
                # Prepare quality_hints
                hints_list = quality_hints if quality_hints else []

                # Save scan to svc-meta
                scan_form_data = {
                    'scan_id': scan_id,
                    'store_id': store_id,
                    'aisle': aisle,
                    'category': 'Cereals',
                    'timestamp': timestamp,
                    'image_url': f"/images/{filename}",
                    'thumbnail_url': f"/images/{filename}",
                    'quality_status': quality_status.value,
                    'quality_metrics': str(quality_metrics.dict()),
                    'quality_hints': str(hints_list),
                    'total_detections': str(len(detections)),
                    'total_violations': str(len(final_violations)),
                    'processing_status': 'COMPLETED'
                }

                scan_response = client.post('http://localhost:8001/scans', data=scan_form_data)
                scan_response.raise_for_status()
                print(f"✅ [Task {self.request.id}] Scan saved to svc-meta database")

                # Save violations to svc-meta
                for idx, violation in enumerate(final_violations):
                    try:
                        # Generate unique violation ID
                        violation_id = f"{scan_id}_V{idx+1:03d}"

                        # Extract slot_id from details if available
                        slot_id = violation.slot_id
                        if not slot_id and isinstance(violation.details, dict):
                            slot_id = violation.details.get('expected_position', f"slot_{idx+1}")
                        if not slot_id:
                            slot_id = f"slot_{idx+1}"

                        # Determine severity from details
                        severity = 'medium'
                        if isinstance(violation.details, dict):
                            severity = violation.details.get('severity', 'medium')

                        # Get product info
                        product_name = 'Unknown Product'
                        brand = 'Unknown Brand'
                        if isinstance(violation.details, dict):
                            product_name = violation.details.get('product_name', product_name)
                            brand = violation.details.get('brand', brand)

                        violation_form_data = {
                            'violation_id': violation_id,
                            'scan_id': scan_id,
                            'violation_type': violation.type,
                            'sku_id': violation.sku,
                            'slot_id': slot_id,
                            'severity': severity,
                            'product_name': product_name,
                            'brand': brand,
                            'details': str(violation.details)
                        }

                        violation_response = client.post('http://localhost:8001/violations', data=violation_form_data)
                        violation_response.raise_for_status()
                    except Exception as viol_err:
                        print(f"⚠️  [Task {self.request.id}] Failed to save violation {idx+1}: {str(viol_err)}")

                print(f"✅ [Task {self.request.id}] Saved {len(final_violations)} violations to svc-meta database")

                # Convert recommendations to actions and save to svc-meta
                for idx, rec in enumerate(recommendations):
                    try:
                        # Generate unique action ID
                        action_id = f"{scan_id}_A{idx+1:03d}"

                        # Map recommendation type to action type
                        action_type_map = {
                            'restock': 'RESTOCK',
                            'move': 'MOVE',
                            'reorder': 'REORDER',
                            'add_facings': 'ADD_FACINGS',
                            'remove': 'REMOVE',
                            'remove_excess': 'REMOVE_EXCESS',
                            'relabel': 'REPRINT_LABEL'
                        }
                        # Use lowercase recommendation type directly
                        action_type = action_type_map.get(rec.type.lower(), 'RESTOCK')
                        print(f"[Task] Mapping recommendation type '{rec.type}' -> action type '{action_type}'")

                        # Set priority based on recommendation priority
                        priority_map = {
                            'high': 'High',
                            'medium': 'Medium',
                            'low': 'Low'
                        }
                        priority = priority_map.get(rec.priority.lower(), 'Medium')

                        # Calculate due date (2 days from now for high priority, 5 days for others)
                        from datetime import datetime, timedelta
                        days_to_complete = 2 if priority == 'High' else 5
                        due_by = (datetime.now() + timedelta(days=days_to_complete)).isoformat()

                        action_form_data = {
                            'action_id': action_id,
                            'scan_id': scan_id,
                            'store_id': store_id,
                            'aisle': aisle,
                            'action_type': action_type,
                            'priority': priority,
                            'status': 'OPEN',
                            'sku_id': rec.sku_id or 'UNKNOWN',
                            'slot_id': f"slot_{idx+1}",
                            'description': f"{rec.action} - {rec.product_name or rec.sku_id}",
                            'details': str({'recommendation_type': rec.type, 'action': rec.action}),
                            'due_by': due_by
                        }

                        # Add optional fields based on action type
                        if action_type == 'RESTOCK':
                            action_form_data['qty_estimate'] = '5'
                        elif action_type == 'ADD_FACINGS':
                            action_form_data['needed'] = '2'

                        action_response = client.post('http://localhost:8001/actions', data=action_form_data)
                        action_response.raise_for_status()
                    except Exception as action_err:
                        print(f"⚠️  [Task {self.request.id}] Failed to save action {idx+1}: {str(action_err)}")

                print(f"✅ [Task {self.request.id}] Saved {len(recommendations)} actions to svc-meta database")

        except Exception as db_err:
            print(f"⚠️  [Task {self.request.id}] Database save error: {str(db_err)}")
            # Still add to mock_db as fallback
            mock_db.MOCK_SCANS.insert(0, new_scan)

        print(f"✅ [Task {self.request.id}] Processing complete for scan {scan_id}: {len(detections)} detections, {len(final_violations)} violations")

        self.update_state(
            state='SUCCESS',
            meta={
                'progress': 100,
                'step': 'completed',
                'scan_id': scan_id,
                'detections_count': len(detections),
                'violations_count': len(final_violations),
                'recommendations_count': len(recommendations)
            }
        )

        return {
            'scan_id': scan_id,
            'status': 'completed',
            'detections_count': len(detections),
            'violations_count': len(final_violations),
            'recommendations_count': len(recommendations)
        }

    except Exception as e:
        print(f"❌ [Task {self.request.id}] Processing failed for scan {scan_id}: {str(e)}")

        # Retry with exponential backoff
        try:
            raise self.retry(exc=e, countdown=2 ** self.request.retries)
        except self.MaxRetriesExceededError:
            # Max retries reached, mark as failed
            self.update_state(
                state='FAILURE',
                meta={
                    'progress': 0,
                    'step': 'failed',
                    'error': str(e),
                    'scan_id': scan_id
                }
            )
            raise
