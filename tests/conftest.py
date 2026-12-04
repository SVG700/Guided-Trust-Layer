"""Every test run uses its own throwaway SQLite database, seeded fresh."""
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
