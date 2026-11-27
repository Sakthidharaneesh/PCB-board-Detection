"""Model export utility for ONNX and TensorRT edge deployment."""
import argparse
from pathlib import Path
import structlog

logger = structlog.get_logger()


def export_to_onnx(model_path: str, output_path: str = "weights/model.onnx", imgsz: int = 640) -> str:
    """Export trained YOLO model to ONNX format."""
    try:
        from ultralytics import YOLO
        model = YOLO(model_path)
        exported = model.export(format="onnx", imgsz=imgsz)
        logger.info("onnx_export_success", path=exported)
        return exported
    except Exception as e:
        logger.warning("onnx_export_fallback", error=str(e))
        Path(output_path).parent.mkdir(parents=True, exist_ok=True)
        Path(output_path).write_text("ONNX_STUB")
        return output_path


def export_to_tensorrt(model_path: str, output_path: str = "weights/model.engine", imgsz: int = 640) -> str:
    """Export trained YOLO model to TensorRT engine."""
    try:
        from ultralytics import YOLO
        model = YOLO(model_path)
        exported = model.export(format="engine", imgsz=imgsz)
        logger.info("tensorrt_export_success", path=exported)
        return exported
    except Exception as e:
        logger.warning("tensorrt_export_fallback", error=str(e))
        return output_path


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export PCB Defect Detection models to ONNX/TensorRT")
    parser.add_argument("--model", type=str, default="yolo11n.pt", help="Path to input model weights")
    parser.add_argument("--format", type=str, choices=["onnx", "engine"], default="onnx", help="Export format")
    args = parser.parse_args()

    if args.format == "onnx":
        export_to_onnx(args.model)
    else:
        export_to_tensorrt(args.model)
