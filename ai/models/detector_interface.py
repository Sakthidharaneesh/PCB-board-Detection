"""Common Detector interface and standard Detection dataclass for PCB defect detection."""
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Union
import numpy as np


DEFECT_CLASSES = [
    "missing_hole",
    "mouse_bite",
    "open_circuit",
    "short_circuit",
    "spur",
    "spurious_copper",
    "missing_component",
    "misalignment",
]

SEVERITY_MAP = {
    "open_circuit": "critical",
    "short_circuit": "critical",
    "missing_component": "critical",
    "mouse_bite": "warning",
    "spur": "warning",
    "misalignment": "warning",
    "missing_hole": "minor",
    "spurious_copper": "minor",
}


@dataclass
class Detection:
    defect_type: str
    confidence: float
    bbox: List[float]  # [x1, y1, x2, y2]
    severity: str = "warning"
    area: Optional[float] = None
    mask: Optional[Any] = None
    metadata: Dict[str, Any] = field(default_factory=dict)

    def __post_init__(self):
        if not self.severity or self.severity not in {"minor", "warning", "critical"}:
            self.severity = SEVERITY_MAP.get(self.defect_type.lower(), "warning")

    def to_dict(self) -> Dict[str, Any]:
        return {
            "defect_type": self.defect_type,
            "confidence": round(float(self.confidence), 4),
            "bbox": [round(float(c), 2) for c in self.bbox],
            "severity": self.severity,
            "area": round(float(self.area), 2) if self.area is not None else None,
            "metadata": self.metadata,
        }


class BaseDetector(ABC):
    """Abstract base class for all PCB defect detection models."""

    def __init__(self, model_path: Optional[str] = None, confidence_threshold: float = 0.25):
        self.model_path = model_path
        self.confidence_threshold = confidence_threshold
        self.classes = DEFECT_CLASSES

    @abstractmethod
    def predict(self, image: Union[str, np.ndarray]) -> List[Detection]:
        """Perform object detection on an image path or numpy image array.
        
        Returns:
            List[Detection]: Detected bounding boxes, classes, confidences, and severity.
        """
        pass

    def get_model_name(self) -> str:
        return self.__class__.__name__
