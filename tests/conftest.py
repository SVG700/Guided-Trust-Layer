"""Every test run uses its own throwaway SQLite database, seeded fresh."""
import pytest
import os
import pathlib
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
_db = pathlib.Path(tempfile.mkdtemp()) / "test.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_db}"
os.environ["GTL_IGNORE_DOTENV"] = "1"
os.environ["GTL_DIRECTORY_CACHE_S"] = "0"  # never send real e-mail from tests
os.environ["GTL_RATE_LIMIT_PER_MIN"] = os.environ["GTL_LOGIN_LIMIT_PER_MIN"] = "100000"
subprocess.run([sys.executable, str(ROOT / "seed/seed.py")], check=True, env=os.environ, capture_output=True)


@pytest.fixture(autouse=True)
def no_open_locks():
    """Each test starts with no call locks in force: an open lock holds the payer's whole account, and a released one
    vouches for its payee for a day."""
    from app.db import SessionLocal
    from app.models import CallLock
    with SessionLocal() as db:
        db.query(CallLock).filter(CallLock.status != "expired").update({"status": "expired"})
        db.commit()
