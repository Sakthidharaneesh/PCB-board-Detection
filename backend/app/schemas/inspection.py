"""Pydantic API schemas shared by inspection routes."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class Detection(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: Optional[int] = None
    defect_type: str
    confidence: float
    severity: str
    x: float
    y: float
    width: float
    height: float


class InspectionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    board_id: str
    image_url: Optional[str] = None
    gradcam_url: Optional[str] = None
    passed: bool
    created_at: datetime
    defects: list[Detection]


class FeedbackRequest(BaseModel):
    defect_id: Optional[int] = None
    decision: str
    corrected_type: Optional[str] = None


class SummaryResponse(BaseModel):
    total_inspections: int
    passed_inspections: int
    yield_rate: float
    defect_counts: dict[str, int]
    trend: list[dict[str, object]]
