"""Undo the live demo moments without wiping the database (history, checks and the audit log stay):
clear every bank risk flag and re-issue credentials revoked during the demo. Same as the stage view's Reset button.

Run: backend/.venv/bin/python seed/reset_demo_moments.py
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "backend"))

from app.db import SessionLocal  # noqa: E402
from app.routers.intel import reset_demo_moments  # noqa: E402

with SessionLocal() as db:
    print(reset_demo_moments(db, "demo-reset"))
