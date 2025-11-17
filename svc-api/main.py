from fastapi import FastAPI, HTTPException, File, UploadFile, Form, Query, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from datetime import datetime
from typing import Optional, List
import os
import shutil
from pathlib import Path
import httpx
import tempfile
import json

# Import models and database
from models import (
    Scan, Action, Store, ScanListResponse, ActionListResponse,
    UpdateActionRequest, BulkUpdateActionsRequest,
    Detection, Violation, Recommendation, QualityMetrics, QualityStatus, ScanStatus
)
import mock_db

# Import authentication middleware
from auth import get_current_user, verify_store_access, get_store_filter, CurrentUser

app = FastAPI(
    title="Retail Shelf Intelligence API",
    description="Main API for shelf analytics and image processing",
    version="0.1.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class HealthResponse(BaseModel):
    status: str
    service: str
    timestamp: str
    version: str

@app.get("/")
def read_root():
    return {
        "message": "Retail Shelf Intelligence API",
        "version": "0.1.0",
        "docs": "/docs"
    }

@app.get("/health", response_model=HealthResponse)
def health_check():
    return HealthResponse(
        status="healthy",
        service="svc-api",
        timestamp=datetime.utcnow().isoformat(),
        version="0.1.0"
    )

@app.get("/api/v1/status")
def get_status():
    return {
        "api": "running",
        "database": "connected",
        "cv_service": "available",
        "rules_service": "available"
    }

# Create upload directory (relative path)
UPLOAD_DIR = Path(__file__).parent.parent / "data" / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

class ImageUploadResponse(BaseModel):
    success: bool
    message: str
    scan_id: str
    store_id: str
    photos: str  # Category name (was 'aisle')
    timestamp: str
    file_path: str
    detections_count: int = 0
    violations_count: int = 0
    recommendations_count: int = 0

@app.post("/api/v1/images/upload", response_model=ImageUploadResponse)
async def upload_image(
    file: UploadFile = File(...),
    photos: str = Form(...),  # Category name like "Cereals"
    timestamp: str = Form(...),
    current_user: CurrentUser = Depends(get_current_user)
):
    """
    Upload shelf image with metadata - SYNCHRONOUS PROCESSING!

    Expected form data:
    - file: Image file (JPEG/PNG)
    - photos: Category name (e.g., 'Cereals')
    - timestamp: ISO format timestamp

    Store is determined from authenticated user's token.
    Processes image immediately and returns complete results.

    Requires authentication.
    """
    print(f"🔵 UPLOAD REQUEST RECEIVED:")
    print(f"  - File: {file.filename if file else 'NONE'}, Type: {file.content_type if file else 'NONE'}")
    print(f"  - Photos (category): {photos}")
    print(f"  - Timestamp: {timestamp}")
    print(f"  - User: {current_user.email}, Store IDs: {current_user.store_ids}")

    try:
        # Get store from authenticated user (first store for staff/managers)
        if not current_user.store_ids:
            raise HTTPException(status_code=400, detail="User has no assigned stores")

        store_id = current_user.store_ids[0]  # Use first assigned store

        # Validate file type
        if not file.content_type or not file.content_type.startswith('image/'):
            raise HTTPException(status_code=400, detail="File must be an image")

        # Generate scan ID with format: YYYYMMDD_HHmmss_storeId
        # Use client timestamp (from mobile app) instead of server time
        # to avoid issues with incorrect server clock
        try:
            client_dt = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
        except Exception as e:
            print(f"⚠️  Failed to parse timestamp '{timestamp}', using server time: {e}")
            client_dt = datetime.utcnow()

        scan_id = f"{client_dt.strftime('%Y%m%d')}_{client_dt.strftime('%H%M%S')}_{store_id}"

        # Create filename
        file_extension = file.filename.split('.')[-1] if file.filename else 'jpg'
        filename = f"{scan_id}_{photos}.{file_extension}"
        file_path = UPLOAD_DIR / filename

        # Save file
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # Log the upload
        print(f"✅ Image uploaded: {filename} | Store: {store_id} | Category: {photos}")

        # Process image SYNCHRONOUSLY
        print(f"📸 Starting synchronous image processing for scan {scan_id}")

        detections = []
        quality_status = QualityStatus.GOOD
        quality_metrics = QualityMetrics(lighting=0.85, blur=0.15, coverage=0.95)
        quality_hints = None

        # Step 1: CV Detection
        print(f"🔍 Step 1: CV Detection")
        try:
            async with httpx.AsyncClient(timeout=180.0) as client:
                cv_payload = {
                    "scan_id": scan_id,
                    "store_id": store_id,
                    "category": "Cereals",
                    "image_url": str(file_path)
                }
                cv_response = await client.post('http://localhost:8002/predict', json=cv_payload)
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

                print(f"✅ CV detection complete: {len(detections)} products detected")
        except Exception as e:
            print(f"⚠️  CV service error: {str(e)}")
            # Continue with empty detections

        # Step 2: POG Validation
        print(f"📋 Step 2: POG Validation")
        violations = []
        try:
            async with httpx.AsyncClient(timeout=180.0) as client:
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
                pog_response = await client.post('http://localhost:8003/compare', json=pog_payload)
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

                print(f"✅ POG validation complete: {len(violations)} violations found")
        except Exception as e:
            print(f"⚠️  POG service error: {str(e)}")

        # Step 3: Compliance Check
        print(f"🔍 Step 3: Compliance Check")
        recommendations = []
        compliance_violations = []
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                compliance_payload = {
                    "scan_id": scan_id,
                    "store_id": store_id,
                    "aisle": photos,
                    "detections": [
                        {
                            "sku": det.sku,
                            "bbox": det.bbox,
                            "sku_confidence": det.conf,
                            "class_name": det.label
                        } for det in detections
                    ]
                }
                compliance_response = await client.post(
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

                print(f"✅ Compliance check complete: {len(compliance_violations)} violations, {len(recommendations)} recommendations")
        except Exception as e:
            print(f"⚠️  Planogram compliance check error: {str(e)}")

        # Use compliance violations if available, otherwise POG violations
        final_violations = compliance_violations if compliance_violations else violations

        # Step 4: Save to Database
        print(f"💾 Step 4: Saving results to svc-meta database")
        store_name = next((s.store_name for s in mock_db.STORES if s.store_id == store_id), f"Store {store_id}")

        new_scan = Scan(
            scan_id=scan_id,
            store_id=store_id,
            store_name=store_name,
            aisle=photos,
            category=photos,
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
            total_violations=len(final_violations),
            processing_status=ScanStatus.COMPLETED,
            task_id=None,
            progress=100,
            error_message=None
        )

        # Save scan to svc-meta database
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                # Prepare quality_hints
                hints_list = quality_hints if quality_hints else []

                # Save scan to svc-meta
                scan_form_data = {
                    'scan_id': scan_id,
                    'store_id': store_id,
                    'aisle': photos,
                    'category': photos,
                    'timestamp': timestamp,
                    'image_url': f"/images/{filename}",
                    'thumbnail_url': f"/images/{filename}",
                    'quality_status': quality_status.value,
                    'quality_metrics': json.dumps(quality_metrics.dict()),
                    'quality_hints': json.dumps(hints_list),
                    'total_detections': str(len(detections)),
                    'total_violations': str(len(final_violations)),
                    'processing_status': 'COMPLETED'
                }

                scan_response = await client.post('http://localhost:8001/scans', data=scan_form_data)
                scan_response.raise_for_status()
                print(f"✅ Scan saved to svc-meta database")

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
                            'details': json.dumps(violation.details) if isinstance(violation.details, dict) else str(violation.details)
                        }

                        violation_response = await client.post('http://localhost:8001/violations', data=violation_form_data)
                        violation_response.raise_for_status()
                    except Exception as viol_err:
                        print(f"⚠️  Failed to save violation {idx+1}: {str(viol_err)}")

                print(f"✅ Saved {len(final_violations)} violations to svc-meta database")

                # Save detections to svc-meta
                for idx, detection in enumerate(detections):
                    try:
                        # Generate unique detection ID
                        detection_id = f"{scan_id}_D{idx+1:03d}"

                        # Extract bbox if available
                        bbox = detection.bbox if detection.bbox else [None, None, None, None]

                        detection_form_data = {
                            'detection_id': detection_id,
                            'scan_id': scan_id,
                            'sku_id': detection.sku or 'UNKNOWN',
                            'label': detection.label or detection.sku,
                            'confidence': str(detection.conf),
                            'bbox_x1': str(bbox[0]) if bbox[0] is not None else None,
                            'bbox_y1': str(bbox[1]) if bbox[1] is not None else None,
                            'bbox_x2': str(bbox[2]) if bbox[2] is not None else None,
                            'bbox_y2': str(bbox[3]) if bbox[3] is not None else None,
                            'slot_id': f"slot_{idx+1}"
                        }

                        # Remove None values
                        detection_form_data = {k: v for k, v in detection_form_data.items() if v is not None}

                        detection_response = await client.post('http://localhost:8001/detections', data=detection_form_data)
                        detection_response.raise_for_status()
                    except Exception as det_err:
                        print(f"⚠️  Failed to save detection {idx+1}: {str(det_err)}")

                print(f"✅ Saved {len(detections)} detections to svc-meta database")

                # Save recommendations to svc-meta
                for idx, rec in enumerate(recommendations):
                    try:
                        # Generate unique recommendation ID
                        recommendation_id = f"{scan_id}_R{idx+1:03d}"

                        recommendation_form_data = {
                            'recommendation_id': recommendation_id,
                            'scan_id': scan_id,
                            'type': rec.type.upper(),
                            'priority': rec.priority.lower(),
                            'sku_id': rec.sku_id or 'UNKNOWN',
                            'product_name': rec.product_name or '',
                            'action': rec.action,
                            'details': json.dumps({'recommendation_type': rec.type, 'action': rec.action})
                        }

                        # Remove None values
                        recommendation_form_data = {k: v for k, v in recommendation_form_data.items() if v is not None}

                        recommendation_response = await client.post('http://localhost:8001/recommendations', data=recommendation_form_data)
                        recommendation_response.raise_for_status()
                    except Exception as rec_err:
                        print(f"⚠️  Failed to save recommendation {idx+1}: {str(rec_err)}")

                print(f"✅ Saved {len(recommendations)} recommendations to svc-meta database")

                # Convert recommendations to actions and save to svc-meta
                for idx, rec in enumerate(recommendations):
                    try:
                        from datetime import timedelta

                        # Generate unique action ID
                        action_id = f"{scan_id}_A{idx+1:03d}"

                        # Map recommendation type to action type
                        action_type_map = {
                            'restock': 'RESTOCK',
                            'move': 'MOVE',
                            'reorder': 'REORDER',
                            'add_facings': 'ADD_FACINGS',
                            'remove': 'REMOVE_OR_RELOCATE',
                            'remove_excess': 'REMOVE_EXCESS',
                            'relabel': 'REPRINT_LABEL'
                        }
                        action_type = action_type_map.get(rec.type.lower(), 'RESTOCK')

                        # Set priority based on recommendation priority
                        priority_map = {
                            'high': 'High',
                            'medium': 'Medium',
                            'low': 'Low'
                        }
                        priority = priority_map.get(rec.priority.lower(), 'Medium')

                        # Calculate due date (2 days from now for high priority, 5 days for others)
                        days_to_complete = 2 if priority == 'High' else 5
                        due_by = (datetime.now() + timedelta(days=days_to_complete)).isoformat()

                        action_form_data = {
                            'action_id': action_id,
                            'scan_id': scan_id,
                            'store_id': store_id,
                            'aisle': photos,
                            'action_type': action_type,
                            'priority': priority,
                            'status': 'OPEN',
                            'sku_id': rec.sku_id or 'UNKNOWN',
                            'slot_id': f"slot_{idx+1}",
                            'description': f"{rec.action} - {rec.product_name or rec.sku_id}",
                            'details': json.dumps({'recommendation_type': rec.type, 'action': rec.action}),
                            'due_by': due_by
                        }

                        # Add optional fields based on action type
                        if action_type == 'RESTOCK':
                            action_form_data['qty_estimate'] = '5'
                        elif action_type == 'ADD_FACINGS':
                            action_form_data['needed'] = '2'

                        action_response = await client.post('http://localhost:8001/actions', data=action_form_data)
                        action_response.raise_for_status()
                    except Exception as action_err:
                        print(f"⚠️  Failed to save action {idx+1}: {str(action_err)}")

                print(f"✅ Saved {len(recommendations)} actions to svc-meta database")

        except Exception as db_err:
            print(f"⚠️  Database save error: {str(db_err)}")
            # Still add to mock_db as fallback
            mock_db.MOCK_SCANS.insert(0, new_scan)

        print(f"✅ Processing complete for scan {scan_id}: {len(detections)} detections, {len(final_violations)} violations")

        # Return complete results
        return ImageUploadResponse(
            success=True,
            message="Upload and processing successful",
            scan_id=scan_id,
            store_id=store_id,
            photos=photos,
            timestamp=timestamp,
            file_path=str(file_path),
            detections_count=len(detections),
            violations_count=len(final_violations),
            recommendations_count=len(recommendations)
        )

    except HTTPException:
        raise
    except Exception as e:
        print(f"Upload error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")


@app.post("/api/v1/images/check-quality")
async def check_quality(file: UploadFile = File(...)):
    """
    Check image quality in real-time without saving.
    Returns quality metrics for camera preview feedback.
    """
    try:
        # Save uploaded file temporarily
        with tempfile.NamedTemporaryFile(delete=False, suffix='.jpg') as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_path = temp_file.name

        try:
            # Forward to CV service quality check
            async with httpx.AsyncClient(timeout=5.0) as client:
                with open(temp_path, 'rb') as f:
                    files = {'file': ('image.jpg', f, 'image/jpeg')}
                    response = await client.post(
                        'http://localhost:8002/quality',
                        files=files
                    )
                    response.raise_for_status()
                    return response.json()
        finally:
            # Clean up temp file
            os.unlink(temp_path)

    except httpx.TimeoutException:
        return {
            "status": "unknown",
            "message": "Quality check timeout",
            "metrics": {
                "blur": 0,
                "brightness": 0,
                "glare": 0,
                "coverage": 0
            }
        }
    except Exception as e:
        print(f"Quality check error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Quality check failed: {str(e)}")

@app.get("/api/v1/analytics")
async def get_analytics():
    return {
        "total_shelves": 0,
        "total_products": 0,
        "compliance_rate": 0.0
    }

class ComplianceCheckRequest(BaseModel):
    scan_id: str
    store_id: str
    aisle: str
    detections: List[dict]
    planogram_data: Optional[dict] = None

@app.post("/api/v1/planogram/compliance")
async def check_planogram_compliance(request: ComplianceCheckRequest):
    """
    Check shelf compliance against planogram expectations

    Body parameters:
    - scan_id: Scan identifier
    - store_id: Store identifier (e.g., 'SG001')
    - aisle: Aisle location (e.g., 'Cereals')
    - detections: List of detected products with SKUs and positions
    - planogram_data: Optional planogram layout (if not provided, uses defaults)

    Returns:
    - Compliance report with violations and recommendations
    """
    try:
        # Forward to CV service for planogram checking
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                'http://localhost:8002/planogram/check',
                json=request.dict()
            )
            response.raise_for_status()
            return response.json()
    except httpx.HTTPError as e:
        print(f"Planogram check error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Planogram compliance check failed: {str(e)}")


# ============================================================================
# WEB APP ENDPOINTS
# ============================================================================

@app.get("/api/stores", response_model=List[Store])
async def list_stores(current_user: CurrentUser = Depends(get_current_user)):
    """Get stores accessible to current user"""
    all_stores = mock_db.get_stores()
    accessible_store_ids = current_user.get_accessible_stores()

    if accessible_store_ids is None:  # Regional manager - all stores
        return all_stores

    # Filter to only accessible stores
    return [s for s in all_stores if s.store_id in accessible_store_ids]


@app.get("/api/scans", response_model=ScanListResponse)
async def list_scans(
    store_id: Optional[str] = Query(None, description="Filter by store ID"),
    from_date: Optional[str] = Query(None, alias="from", description="Start date (ISO format)"),
    to_date: Optional[str] = Query(None, alias="to", description="End date (ISO format)"),
    category: Optional[str] = Query(None, description="Filter by category"),
    current_user: CurrentUser = Depends(get_current_user)
):
    """
    Get list of scans with optional filtering

    Query parameters:
    - store_id: Filter by store (e.g., 'SG001')
    - from: Start date in ISO format
    - to: End date in ISO format
    - category: Filter by category (e.g., 'Snacks', 'Beverages')
    """
    try:
        # Get accessible stores for filtering
        accessible_stores = current_user.get_accessible_stores()

        # If user specified a store_id, verify they have access
        if store_id:
            await verify_store_access(store_id, current_user)

        scans = mock_db.get_scans(
            store_id=store_id,
            from_date=from_date,
            to_date=to_date,
            category=category
        )

        # Filter scans to only accessible stores
        if accessible_stores is not None:
            scans = [s for s in scans if s.store_id in accessible_stores]

        return ScanListResponse(
            scans=scans,
            total=len(scans)
        )
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error fetching scans: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch scans: {str(e)}")


@app.get("/api/scans/{scan_id}", response_model=Scan)
async def get_scan_detail(scan_id: str, current_user: CurrentUser = Depends(get_current_user)):
    """
    Get detailed information about a specific scan

    Returns:
    - Full scan details including detections, violations, and quality metrics
    """
    scan = mock_db.get_scan_by_id(scan_id)

    if not scan:
        raise HTTPException(status_code=404, detail=f"Scan {scan_id} not found")

    # Verify user has access to this scan's store
    await verify_store_access(scan.store_id, current_user)

    return scan


@app.get("/api/actions", response_model=ActionListResponse)
async def list_actions(
    store_id: Optional[str] = Query(None, description="Filter by store ID"),
    status: Optional[str] = Query(None, description="Filter by status (PENDING, IN_PROGRESS, DONE)"),
    priority: Optional[str] = Query(None, description="Filter by priority (HIGH, MEDIUM, LOW)"),
    action_type: Optional[str] = Query(None, description="Filter by action type"),
    current_user: CurrentUser = Depends(get_current_user)
):
    """
    Get list of actions with optional filtering

    Query parameters:
    - store_id: Filter by store (e.g., 'SG001')
    - status: Filter by status (PENDING, IN_PROGRESS, DONE, CANCELLED)
    - priority: Filter by priority (HIGH, MEDIUM, LOW)
    - action_type: Filter by action type (RESTOCK, MOVE, etc.)
    """
    try:
        # Get accessible stores for filtering
        accessible_stores = current_user.get_accessible_stores()

        # If user specified a store_id, verify they have access
        if store_id:
            await verify_store_access(store_id, current_user)

        actions = mock_db.get_actions(
            store_id=store_id,
            status=status,
            priority=priority,
            action_type=action_type
        )

        # Filter actions to only accessible stores
        if accessible_stores is not None:
            actions = [a for a in actions if a.store_id in accessible_stores]

        return ActionListResponse(
            actions=actions,
            total=len(actions)
        )
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error fetching actions: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch actions: {str(e)}")


@app.patch("/api/actions/{action_id}", response_model=Action)
async def update_action(
    action_id: str,
    request: UpdateActionRequest,
    current_user: CurrentUser = Depends(get_current_user)
):
    """
    Update an action's status or completion details

    Body parameters:
    - status: New status (PENDING, IN_PROGRESS, DONE, CANCELLED)
    - completed_by: User who completed the action
    - completed_at: Completion timestamp (ISO format)
    """
    try:
        # First, get the action to check its store
        action = mock_db.get_action_by_id(action_id)
        if not action:
            raise HTTPException(status_code=404, detail=f"Action {action_id} not found")

        # Verify user has access to this action's store
        await verify_store_access(action.store_id, current_user)

        # Build updates dict
        updates = {}
        if request.status is not None:
            updates["status"] = request.status
        if request.completed_by is not None:
            updates["completed_by"] = request.completed_by
        if request.completed_at is not None:
            updates["completed_at"] = request.completed_at

        updated_action = mock_db.update_action(action_id, updates)

        print(f"Action {action_id} updated: {updates}")
        return updated_action

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error updating action: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to update action: {str(e)}")


@app.post("/api/actions/bulk-update")
async def bulk_update_actions(
    request: BulkUpdateActionsRequest,
    current_user: CurrentUser = Depends(get_current_user)
):
    """
    Update multiple actions at once

    Body parameters:
    - action_ids: List of action IDs to update
    - status: New status to apply
    - completed_by: User who completed the actions
    - completed_at: Completion timestamp (ISO format)
    """
    try:
        # Verify user has access to all actions' stores
        for action_id in request.action_ids:
            action = mock_db.get_action_by_id(action_id)
            if action:
                await verify_store_access(action.store_id, current_user)

        # Build updates dict
        updates = {}
        if request.status is not None:
            updates["status"] = request.status
        if request.completed_by is not None:
            updates["completed_by"] = request.completed_by
        if request.completed_at is not None:
            updates["completed_at"] = request.completed_at

        updated_count = mock_db.bulk_update_actions(request.action_ids, updates)

        print(f"Bulk updated {updated_count} actions: {updates}")

        return {
            "success": True,
            "updated_count": updated_count,
            "action_ids": request.action_ids
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error in bulk update: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to bulk update actions: {str(e)}")


# Mount static files AFTER all routes (important for FastAPI)
app.mount("/images", StaticFiles(directory=str(UPLOAD_DIR)), name="images")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
