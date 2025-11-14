from fastapi import FastAPI, HTTPException, File, UploadFile, Form, Query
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

# Import models and database
from models import (
    Scan, Action, Store, ScanListResponse, ActionListResponse,
    UpdateActionRequest, BulkUpdateActionsRequest,
    Detection, Violation, Recommendation, QualityMetrics, QualityStatus
)
import mock_db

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
    aisle: str
    timestamp: str
    file_path: str

@app.post("/api/v1/images/upload", response_model=ImageUploadResponse)
async def upload_image(
    file: UploadFile = File(...),
    store_id: str = Form(...),
    aisle: str = Form(...),
    timestamp: str = Form(...)
):
    """
    Upload shelf image with metadata.

    Expected form data:
    - file: Image file (JPEG/PNG)
    - store_id: Store identifier (e.g., 'SG001')
    - aisle: Aisle location (e.g., 'A1')
    - timestamp: ISO format timestamp
    """
    try:
        # Validate file type
        if not file.content_type or not file.content_type.startswith('image/'):
            raise HTTPException(status_code=400, detail="File must be an image")

        # Generate scan ID with format: YYYYMMDD_HHmmss_storeId
        now = datetime.utcnow()
        scan_id = f"{now.strftime('%Y%m%d')}_{now.strftime('%H%M%S')}_{store_id}"

        # Create filename
        file_extension = file.filename.split('.')[-1] if file.filename else 'jpg'
        filename = f"{scan_id}_{aisle}.{file_extension}"
        file_path = UPLOAD_DIR / filename

        # Save file
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # Log the upload
        print(f"Image uploaded: {filename} | Store: {store_id} | Aisle: {aisle}")

        # Process image through CV detection service
        print(f"🔍 Processing image through CV service...")
        detections = []
        quality_status = QualityStatus.GOOD
        quality_metrics = QualityMetrics(lighting=0.85, blur=0.15, coverage=0.95)
        quality_hints = None

        try:
            async with httpx.AsyncClient(timeout=180.0) as client:  # Increased to 180s for VLM debugging
                # CV service expects JSON with image_url (can be http://, s3://, or absolute local path)
                cv_payload = {
                    "scan_id": scan_id,
                    "store_id": store_id,
                    "category": "Cereals",
                    "image_url": str(file_path)  # Absolute local path
                }
                cv_response = await client.post('http://localhost:8002/predict', json=cv_payload)
                cv_response.raise_for_status()
                cv_data = cv_response.json()

                # Extract detections from response
                for det in cv_data.get('detections', []):
                    detections.append(Detection(
                        sku=det.get('sku', 'UNKNOWN'),
                        bbox=det.get('bbox', [0, 0, 0, 0]),
                        conf=det.get('conf', 0.0),
                        label=det.get('class_name', det.get('sku', 'UNKNOWN'))
                    ))

                # Extract quality check info if available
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

        # Validate against planogram using POG service
        print(f"📋 Validating against planogram...")
        violations = []

        try:
            async with httpx.AsyncClient(timeout=180.0) as client:  # Increased to 180s for VLM debugging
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
                    # Map POG service violation format to our Violation model
                    violations.append(Violation(
                        type=viol.get('type', 'unknown'),
                        sku=viol.get('expected_sku') or viol.get('found_sku', 'UNKNOWN'),
                        slot_id=viol.get('slot_id', ''),
                        details=viol.get('details', {})
                    ))

                print(f"✅ POG validation complete: {len(violations)} violations found")
        except Exception as e:
            print(f"⚠️  POG service error: {str(e)}")

        # Check planogram compliance and get recommendations
        print(f"🔍 Checking planogram compliance...")
        recommendations = []
        compliance_violations = []

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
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
                compliance_response = await client.post(
                    'http://localhost:8002/planogram/check',
                    json=compliance_payload
                )
                compliance_response.raise_for_status()
                compliance_data = compliance_response.json()

                # Extract enhanced violations with more details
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

        # Merge POG violations with compliance violations (prefer compliance violations if available)
        final_violations = compliance_violations if compliance_violations else violations

        # Add scan to database with real detections, violations, and recommendations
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
        mock_db.MOCK_SCANS.insert(0, new_scan)
        print(f"✅ Added scan {scan_id} to database: {len(detections)} detections, {len(violations)} violations")

        return ImageUploadResponse(
            success=True,
            message="Upload successful",
            scan_id=scan_id,
            store_id=store_id,
            aisle=aisle,
            timestamp=timestamp,
            file_path=str(file_path)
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
async def list_stores():
    """Get all stores"""
    return mock_db.get_stores()


@app.get("/api/scans", response_model=ScanListResponse)
async def list_scans(
    store_id: Optional[str] = Query(None, description="Filter by store ID"),
    from_date: Optional[str] = Query(None, alias="from", description="Start date (ISO format)"),
    to_date: Optional[str] = Query(None, alias="to", description="End date (ISO format)"),
    category: Optional[str] = Query(None, description="Filter by category")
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
        scans = mock_db.get_scans(
            store_id=store_id,
            from_date=from_date,
            to_date=to_date,
            category=category
        )

        return ScanListResponse(
            scans=scans,
            total=len(scans)
        )
    except Exception as e:
        print(f"Error fetching scans: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch scans: {str(e)}")


@app.get("/api/scans/{scan_id}", response_model=Scan)
async def get_scan_detail(scan_id: str):
    """
    Get detailed information about a specific scan

    Returns:
    - Full scan details including detections, violations, and quality metrics
    """
    scan = mock_db.get_scan_by_id(scan_id)

    if not scan:
        raise HTTPException(status_code=404, detail=f"Scan {scan_id} not found")

    return scan


@app.get("/api/actions", response_model=ActionListResponse)
async def list_actions(
    store_id: Optional[str] = Query(None, description="Filter by store ID"),
    status: Optional[str] = Query(None, description="Filter by status (PENDING, IN_PROGRESS, DONE)"),
    priority: Optional[str] = Query(None, description="Filter by priority (HIGH, MEDIUM, LOW)"),
    action_type: Optional[str] = Query(None, description="Filter by action type")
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
        actions = mock_db.get_actions(
            store_id=store_id,
            status=status,
            priority=priority,
            action_type=action_type
        )

        return ActionListResponse(
            actions=actions,
            total=len(actions)
        )
    except Exception as e:
        print(f"Error fetching actions: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch actions: {str(e)}")


@app.patch("/api/actions/{action_id}", response_model=Action)
async def update_action(action_id: str, request: UpdateActionRequest):
    """
    Update an action's status or completion details

    Body parameters:
    - status: New status (PENDING, IN_PROGRESS, DONE, CANCELLED)
    - completed_by: User who completed the action
    - completed_at: Completion timestamp (ISO format)
    """
    try:
        # Build updates dict
        updates = {}
        if request.status is not None:
            updates["status"] = request.status
        if request.completed_by is not None:
            updates["completed_by"] = request.completed_by
        if request.completed_at is not None:
            updates["completed_at"] = request.completed_at

        updated_action = mock_db.update_action(action_id, updates)

        if not updated_action:
            raise HTTPException(status_code=404, detail=f"Action {action_id} not found")

        print(f"Action {action_id} updated: {updates}")
        return updated_action

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error updating action: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to update action: {str(e)}")


@app.post("/api/actions/bulk-update")
async def bulk_update_actions(request: BulkUpdateActionsRequest):
    """
    Update multiple actions at once

    Body parameters:
    - action_ids: List of action IDs to update
    - status: New status to apply
    - completed_by: User who completed the actions
    - completed_at: Completion timestamp (ISO format)
    """
    try:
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

    except Exception as e:
        print(f"Error in bulk update: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to bulk update actions: {str(e)}")


# Mount static files AFTER all routes (important for FastAPI)
app.mount("/images", StaticFiles(directory=str(UPLOAD_DIR)), name="images")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
