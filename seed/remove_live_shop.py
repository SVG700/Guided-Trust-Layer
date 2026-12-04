"""Take a REAL UPI ID off the live demo shop: deletes its verification (credentials + registration), keeps the shop.

Run:  backend/.venv/bin/python seed/remove_live_shop.py 7619184333@fam
Afterwards add_live_shop.py can register a new (or the same) UPI ID for the stall.
Past payments and checks stay in the log; the audit log records the removal.
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app import audit  # noqa: E402
from app.db import SessionLocal  # noqa: E402
from app.models import Credential, Destination  # noqa: E402

if len(sys.argv) != 2:
    sys.exit("usage: remove_live_shop.py <upi-id>")
vpa = sys.argv[1].strip().lower()

with SessionLocal() as db:
    d = db.query(Destination).filter_by(vpa=vpa).first()
    if not d:
        sys.exit(f"{vpa} is not registered here")
    if d.merchant_id != "mer_live":
        sys.exit(f"{vpa} belongs to {d.merchant_id}, not the live demo shop; refusing")
    n = db.query(Credential).filter_by(destination_id=d.id).delete()
    db.delete(d)
    audit.record(db, "setup", "destination.removed", d.id, {"vpa": vpa, "credentials_deleted": n})
    db.commit()
print(f"removed {vpa} from the live shop ({n} credential(s) deleted). It now reads 'not confirmed'.")
