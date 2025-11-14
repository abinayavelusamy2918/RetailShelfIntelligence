"""
Pydantic models for Planogram Matcher service
"""
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field
from datetime import datetime


class Detection(BaseModel):
    """Product detection from CV service"""
    sku: str = Field(..., description="SKU identifier")
    conf: float = Field(..., ge=0.0, le=1.0, description="Confidence score")
    bbox: List[float] = Field(..., description="Normalized bbox [x,y,w,h]")


class CompareRequest(BaseModel):
    """Request model for /compare endpoint"""
    scan_id: str = Field(..., description="Unique scan identifier")
    store_id: str = Field(..., description="Store identifier")
    category: str = Field(..., description="Product category")
    detections: List[Detection] = Field(..., description="List of detections from CV")


class Violation(BaseModel):
    """Planogram violation"""
    type: str = Field(..., description="Violation type: missing, misplaced, unexpected, facings_short")
    slot_id: Optional[str] = Field(None, description="Slot identifier")
    expected_sku: Optional[str] = Field(None, description="Expected SKU in slot")
    found_sku: Optional[str] = Field(None, description="Actually found SKU")
    details: Optional[Dict[str, Any]] = Field(default_factory=dict, description="Additional details")


class CompareResponse(BaseModel):
    """Response model for /compare endpoint"""
    scan_id: str
    planogram_id: str
    summary: Dict[str, int] = Field(..., description="Summary counts")
    violations: List[Violation] = Field(default_factory=list)
    metadata: Optional[Dict[str, Any]] = Field(default_factory=dict)


class Action(BaseModel):
    """Staff action to fix violation"""
    action_id: str = Field(..., description="Unique action identifier")
    type: str = Field(..., description="Action type: RESTOCK, MOVE, REMOVE_OR_RELOCATE, ADD_FACINGS, REPRINT_LABEL")
    priority: str = Field(..., description="Priority: High, Medium, Low")
    sku: Optional[str] = Field(None, description="SKU involved")
    slot_id: Optional[str] = Field(None, description="Target slot")
    from_slot: Optional[str] = Field(None, description="Source slot for MOVE actions")
    to_slot: Optional[str] = Field(None, description="Destination slot for MOVE actions")
    qty_estimate: Optional[int] = Field(None, description="Quantity estimate for RESTOCK")
    needed: Optional[int] = Field(None, description="Facings needed for ADD_FACINGS")
    due_by: str = Field(..., description="Due by timestamp (ISO format)")
    status: str = Field(default="OPEN", description="Status: OPEN, IN_PROGRESS, COMPLETED")
    details: Optional[Dict[str, Any]] = Field(default_factory=dict)


class ActionsRequest(BaseModel):
    """Request model for /actions endpoint"""
    scan_id: str = Field(..., description="Scan identifier")
    violations: List[Violation] = Field(..., description="List of violations to convert to actions")


class ActionsResponse(BaseModel):
    """Response model for /actions endpoint"""
    scan_id: str
    actions: List[Action] = Field(default_factory=list)
    summary: Optional[Dict[str, int]] = Field(default_factory=dict)


class HealthResponse(BaseModel):
    """Health check response"""
    status: str
    service: str
    meta_service_reachable: bool
