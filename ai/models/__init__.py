"""Model exports for PCB Defect Detection System."""
from ai.models.detector_interface import BaseDetector, Detection, DEFECT_CLASSES, SEVERITY_MAP
from ai.models.yolov11 import YOLOv11Detector
from ai.models.yolov8x import YOLOv8xDetector
from ai.models.yolov10 import YOLOv10Detector
from ai.models.faster_rcnn_senet import FasterRCNNSENetDetector
from ai.models.unet import UNet, UNetSegmenter
from ai.models.mask_rcnn import MaskRCNNSegmenter
from ai.models.patchcore import PatchCoreAnomalyDetector
from ai.models.autoencoder import ConvAutoencoder
from ai.models.cbam import CBAM
from ai.models.senet import SENet

__all__ = [
    "BaseDetector",
    "Detection",
    "DEFECT_CLASSES",
    "SEVERITY_MAP",
    "YOLOv11Detector",
    "YOLOv8xDetector",
    "YOLOv10Detector",
    "FasterRCNNSENetDetector",
    "UNet",
    "UNetSegmenter",
    "MaskRCNNSegmenter",
    "PatchCoreAnomalyDetector",
    "ConvAutoencoder",
    "CBAM",
    "SENet",
]
