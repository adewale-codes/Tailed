"""feedback.use_case: the optional answer to "What would you use Tallied for?"

Revision ID: c4d8e2f6a913
Revises: 7b2e4c91d0a5
Create Date: 2026-11-29 10:00:00.000000

Free text, up to 200 characters, kept with the feedback (which outlives the report). Never logged.
Existing feedback has no answer (NULL).
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c4d8e2f6a913'
down_revision: Union[str, Sequence[str], None] = '7b2e4c91d0a5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('feedback', sa.Column('use_case', sa.String(length=200), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('feedback', 'use_case')
