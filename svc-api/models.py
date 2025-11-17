from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime
from enum import Enum


class QualityStatus(str, Enum):
    GOOD = "GOOD"
    FAIR = "FAIR"
    POOR = "POOR"


class ScanStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class ActionType(str, Enum):
    RESTOCK = "RESTOCK"
    MOVE = "MOVE"
    REMOVE_OR_RELOCATE = "REMOVE_OR_RELOCATE"
    ADD_FACINGS = "ADD_FACINGS"
    REPRINT_LABEL = "REPRINT_LABEL"


class Priority(str, Enum):
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"


class ActionStatus(str, Enum):
    PENDING = "PENDING"
    IN_PROGRESS = "IN_PROGRESS"
    DONE = "DONE"
    CANCELLED = "CANCELLED"


# Detection model
class Detection(BaseModel):
    sku: str
    bbox: List[float]  # [x, y, w, h] normalized
    conf: float
    label: Optional[str] = None


# Violation model
class Violation(BaseModel):
    type: str
    sku: Optional[str] = None
    slot_id: Optional[str] = None
    details: Optional[Dict[str, Any]] = None


# Quality metrics
class QualityMetrics(BaseModel):
    lighting: float
    blur: float
    coverage: float


# Recommendation model
class Recommendation(BaseModel):
    type: str
    priority: str
    sku_id: Optional[str] = None
    product_name: Optional[str] = None
    action: str

# Scan model
class Scan(BaseModel):
    scan_id: str
    store_id: str
    store_name: str
    aisle: str
    category: str
    timestamp: str
    image_url: str
    thumbnail_url: Optional[str] = None
    quality_status: QualityStatus
    quality_metrics: Optional[QualityMetrics] = None
    quality_hints: Optional[List[str]] = None
    detections: List[Detection]
    violations: Optional[List[Violation]] = None
    recommendations: Optional[List[Recommendation]] = None
    total_detections: int
    total_violations: int
    # Async processing fields
    processing_status: Optional[ScanStatus] = ScanStatus.COMPLETED  # Default to COMPLETED for backward compatibility
    task_id: Optional[str] = None  # Celery task ID
    progress: Optional[int] = 100  # 0-100, default to 100 for completed
    error_message: Optional[str] = None  # Error details if failed


# Action model
class Action(BaseModel):
    action_id: str
    scan_id: str
    store_id: str
    store_name: str
    aisle: str
    action_type: ActionType
    priority: Priority
    status: ActionStatus
    sku: Optional[str] = None
    slot_id: Optional[str] = None
    description: str
    details: Optional[Dict[str, Any]] = None
    created_at: str
    due_at: Optional[str] = None
    completed_at: Optional[str] = None
    completed_by: Optional[str] = None


# Store model
class Store(BaseModel):
    store_id: str
    store_name: str
    location: str
    region: str


# Request/Response models
class UpdateActionRequest(BaseModel):
    status: Optional[ActionStatus] = None
    completed_by: Optional[str] = None
    completed_at: Optional[str] = None


class BulkUpdateActionsRequest(BaseModel):
    action_ids: List[str]
    status: Optional[ActionStatus] = None
    completed_by: Optional[str] = None
    completed_at: Optional[str] = None


class ScanListResponse(BaseModel):
    scans: List[Scan]
    total: int


class ActionListResponse(BaseModel):
    actions: List[Action]
    total: int
