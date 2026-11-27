"""Active Learning pipeline for ingesting operator-corrected defect feedback into retraining datasets."""
from datetime import datetime
import json
from pathlib import Path
from typing import Dict, List, Optional

try:
    import structlog
    logger = structlog.get_logger()
except ImportError:
    import logging
    logger = logging.getLogger("pcb_active_learning")
    logging.basicConfig(level=logging.INFO)


class ActiveLearningPipeline:
    """Manages retraining queues and annotations from operator feedback."""

    def __init__(self, storage_dir: str = "data/active_learning"):
        self.storage_dir = Path(storage_dir)
        self.storage_dir.mkdir(parents=True, exist_ok=True)
        self.queue_file = self.storage_dir / "retrain_queue.jsonl"

    def record_feedback(
        self,
        inspection_id: int,
        image_path: str,
        original_defect: str,
        operator_decision: str,  # 'confirm', 'reject_false_positive', 'corrected'
        corrected_defect: Optional[str] = None,
        bbox: Optional[List[float]] = None,
        notes: str = "",
    ) -> Dict[str, object]:
        """Record verified defect or operator correction into retraining queue."""
        entry = {
            "timestamp": datetime.utcnow().isoformat(),
            "inspection_id": inspection_id,
            "image_path": str(image_path),
            "original_defect": original_defect,
            "operator_decision": operator_decision,
            "corrected_defect": corrected_defect or original_defect,
            "bbox": bbox,
            "notes": notes,
        }

        with open(self.queue_file, "a", encoding="utf-8") as f:
            f.write(json.dumps(entry) + "\n")

        logger.info("feedback_recorded_for_retraining: inspection %s decision %s", inspection_id, operator_decision)
        return {"status": "queued", "entry": entry}

    def get_pending_samples_count(self) -> int:
        if not self.queue_file.exists():
            return 0
        with open(self.queue_file, "r", encoding="utf-8") as f:
            return sum(1 for line in f if line.strip())


if __name__ == "__main__":
    al = ActiveLearningPipeline()
    res = al.record_feedback(
        inspection_id=101,
        image_path="data/uploads/sample.jpg",
        original_defect="spur",
        operator_decision="corrected",
        corrected_defect="mouse_bite",
        bbox=[100, 100, 150, 150],
        notes="Operator confirmed edge defect",
    )
    print("Recorded Active Learning feedback:", res)
    print("Pending retraining count:", al.get_pending_samples_count())
