"""Exercise the migration graph without connecting to a deployed database."""

from pathlib import Path

from alembic.migration import MigrationContext
from alembic.operations import Operations
from alembic.script import ScriptDirectory
from sqlalchemy import create_engine, inspect, text


def test_both_original_upgrade_paths_converge_without_reapplying_their_own_changes():
    scripts = ScriptDirectory(str(Path(__file__).resolve().parents[1] / "alembic"))
    assert len(scripts.get_heads()) == 1
    merge = "20261228_0050"
    assert merge in {item.revision for item in scripts.walk_revisions()}
    for current, missing in (
        ("20261010_0049", {"20261002_0048"}),
        ("20261002_0048", {"20261006_0048", "20261010_0049"}),
    ):
        # Exclude all revisions in the history already installed on this line.
        installed = {rev.revision for rev in scripts.iterate_revisions(current, "base")}
        joined = {rev.revision for rev in scripts.iterate_revisions(merge, "base")}
        assert joined - installed == {merge, *missing}


def test_admin_mfa_upgrade_preserves_existing_users_and_requires_enrollment():
    scripts = ScriptDirectory(str(Path(__file__).resolve().parents[1] / "alembic"))
    migration = scripts.get_revision("20261002_0048").module
    with create_engine("sqlite://").begin() as connection:
        connection.execute(text("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL)"))
        connection.execute(text("INSERT INTO users VALUES (42, 'admin@example.com')"))
        with Operations.context(MigrationContext.configure(connection)):
            migration.upgrade()
            row = connection.execute(text(
                "SELECT id, email, mfa_enabled, mfa_secret_encrypted, mfa_recovery_codes, mfa_confirmed_at "
                "FROM users"
            )).one()
            assert tuple(row) == (42, "admin@example.com", 0, None, None, None)
            migration.downgrade()
            assert [c["name"] for c in inspect(connection).get_columns("users")] == ["id", "email"]
            assert connection.execute(text("SELECT id FROM users")).scalar_one() == 42
