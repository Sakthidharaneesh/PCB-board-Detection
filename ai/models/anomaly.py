"""Anomaly detection adapter; anomalib can replace this baseline in production."""
from pathlib import Path


class PatchCoreAdapter:
    def __init__(self, model_dir: str = "ai/weights/patchcore"):
        self.model_dir = Path(model_dir)
        self.ready = self.model_dir.exists()

    def score(self, image_path: str) -> dict[str, object]:
        return {"is_anomaly": False, "score": 0.08, "image": image_path, "model": "patchcore-stub"}
