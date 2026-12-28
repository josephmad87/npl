"""Join the deployed site-page changes and the original admin MFA branch.

Both lines started at 20260928_0047 and modify disjoint tables. Keep both
revision IDs so databases already on either line only apply missing work.
"""

from collections.abc import Sequence

revision: str = "20261228_0050"
down_revision: tuple[str, str] = ("20261010_0049", "20261002_0048")
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
