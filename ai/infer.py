"""Unified inference runner for PCB defect detection models."""
import argparse
from typing import Dict, List, Optional, Union
import numpy as np
from ai.models.detector_interface import BaseDetector, Detection
from ai.models.yolov11 import YOLOv11Detector
from ai.models.yolov8x import YOLOv8xDetector
from ai.models.yolov10 import YOLOv10Detector
from ai.models.faster_rcnn_senet import FasterRCNNSENetDetector
from ai.models.patchcore import PatchCoreAnomalyDetector


MODEL_REGISTRY = {
    "yolov11": YOLOv11Detector,
    "yolov8x": YOLOv8xDetector,
    "yolov10": YOLOv10Detector,
    "faster_rcnn_senet": FasterRCNNSENetDetector,
}


class PCBInspectionPipeline:
    """End-to-end inspection pipeline combining object detection and anomaly detection."""

    def __init__(
        self,
        model_type: str = "yolov11",
        model_path: Optional[str] = None,
        conf_threshold: float = 0.25,
        enable_anomaly: bool = True,
    ):
        self.model_type = model_type.lower()
        detector_cls = MODEL_REGISTRY.get(self.model_type, YOLOv11Detector)
        self.detector: BaseDetector = detector_cls(model_path=model_path, confidence_threshold=conf_threshold)
        self.anomaly_detector = PatchCoreAnomalyDetector() if enable_anomaly else None

    def inspect(self, image: Union[str, np.ndarray]) -> Dict[str, object]:
        detections: List[Detection] = self.detector.predict(image)
        anomaly_info = (
            self.anomaly_detector.predict_anomaly(image)
            if self.anomaly_detector is not None
            else {"is_anomaly": False, "anomaly_score": 0.0}
        )

        passed = len(detections) == 0 and not anomaly_info.get("is_anomaly", False)

        return {
            "passed": passed,
            "defect_count": len(detections),
            "detections": [d.to_dict() for d in detections],
            "anomaly": anomaly_info,
            "model": self.model_type,
        }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run PCB Defect Detection Inference")
    parser.add_argument("--image", type=str, required=True, help="Path to input PCB image")
    parser.add_argument("--model", type=str, default="yolov11", choices=list(MODEL_REGISTRY.keys()))
    parser.add_argument("--conf", type=float, default=0.25, help="Confidence threshold")
    args = parser.parse_args()

    pipeline = PCBInspectionPipeline(model_type=args.model, conf_threshold=args.conf)
    results = pipeline.inspect(args.image)
    print("Inspection Results:", results)
