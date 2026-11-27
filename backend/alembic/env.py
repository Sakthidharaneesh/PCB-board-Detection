"""Alembic environment for inspection schema migrations."""
from backend.app.core.db import Base
from backend.app.models.inspection import Inspection, Defect

target_metadata = Base.metadata
