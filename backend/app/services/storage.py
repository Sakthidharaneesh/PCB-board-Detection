"""S3-compatible image storage with a local filesystem fallback."""
from pathlib import Path


class ImageStorage:
    def __init__(self, bucket: str = "pcb-inspections"):
        self.bucket = bucket
        self.local_root = Path("data/storage")
        self.local_root.mkdir(parents=True, exist_ok=True)

    def put(self, key: str, content: bytes, content_type: str = "image/jpeg") -> str:
        try:
            from minio import Minio
            from io import BytesIO
            from backend.app.core.config import settings
            client = Minio(settings.minio_endpoint, settings.minio_access_key, settings.minio_secret_key, secure=False)
            if not client.bucket_exists(self.bucket):
                client.make_bucket(self.bucket)
            client.put_object(self.bucket, key, BytesIO(content), len(content), content_type=content_type)
            return f"s3://{self.bucket}/{key}"
        except Exception:
            target = self.local_root / key
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)
            return str(target)
