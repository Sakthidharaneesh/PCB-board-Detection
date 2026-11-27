"""Celery tasks for batch inspection and retraining triggers."""
from celery import Celery
from backend.app.core.config import settings

celery_app = Celery("pcb_worker", broker=settings.redis_url, backend=settings.redis_url)


@celery_app.task(name="pcb.batch_inspection")
def process_batch(image_paths: list[str]) -> dict[str, object]:
    return {"queued": len(image_paths), "status": "ready_for_inference"}


@celery_app.task(name="pcb.retrain")
def trigger_retraining(config_path: str = "ai/configs/train.yaml") -> dict[str, str]:
    return {"status": "queued", "config": config_path}
