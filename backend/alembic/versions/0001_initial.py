"""Initial inspection and defect tables."""
from alembic import op
import sqlalchemy as sa

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("inspections", sa.Column("id", sa.Integer(), primary_key=True), sa.Column("board_id", sa.String(120), nullable=False), sa.Column("image_url", sa.Text()), sa.Column("gradcam_url", sa.Text()), sa.Column("passed", sa.Boolean(), nullable=False, server_default=sa.true()), sa.Column("created_at", sa.DateTime(), nullable=False))
    op.create_table("defects", sa.Column("id", sa.Integer(), primary_key=True), sa.Column("inspection_id", sa.Integer(), sa.ForeignKey("inspections.id")), sa.Column("defect_type", sa.String(80), nullable=False), sa.Column("confidence", sa.Float(), nullable=False), sa.Column("severity", sa.String(20), nullable=False), sa.Column("x", sa.Float(), nullable=False), sa.Column("y", sa.Float(), nullable=False), sa.Column("width", sa.Float(), nullable=False), sa.Column("height", sa.Float(), nullable=False), sa.Column("operator_feedback", sa.String(30)))


def downgrade():
    op.drop_table("defects")
    op.drop_table("inspections")
