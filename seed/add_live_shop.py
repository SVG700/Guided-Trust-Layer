"""Register a REAL UPI ID as a verified demo shop, so the APK can make a real ₹1 payment to it through GPay/PhonePe.

Run (after seed.py, which wipes it):  backend/.venv/bin/python seed/add_live_shop.py yourname@okaxis "Team Aegis Stall"
Writes seed/qr/live_shop.png: show it on a laptop screen or print it, then scan it with the app.
REAL MONEY: payments to this shop leave your bank account. Test with ₹1.
"""
import pathlib
import re
import sys
from urllib.parse import quote

import qrcode

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.db import SessionLocal  # noqa: E402
from app.models import Destination, Issuer, Merchant, Outlet  # noqa: E402
from app.services import issuance  # noqa: E402

if len(sys.argv) < 2 or not re.fullmatch(r"[\w.\-]{2,256}@[A-Za-z][\w]{1,63}", sys.argv[1]):
    sys.exit("usage: add_live_shop.py <real-upi-id> [shop name]   e.g. add_live_shop.py ravi@okaxis \"Team Aegis Stall\"")
vpa, name = sys.argv[1].lower(), (sys.argv[2] if len(sys.argv) > 2 else "Team Aegis Stall")

with SessionLocal() as db:
    if db.query(Destination).filter_by(vpa=vpa).first():
        sys.exit(f"{vpa} is already registered")
    m = db.get(Merchant, "mer_live")
    if not m:
        m = Merchant(id="mer_live", display_name=name, family="merchant", category="food", issuer_id="iss_bmta")
        db.add(m)
        db.add(Outlet(id="out_live", merchant_id=m.id, names={"en": name, "kn": name, "hi": name},
                      address="Boot camp stall, AIMIT, Beeri (live demo)", lat=12.8075, lon=74.8795, radius_m=60, msid="LIVE01"))
    else:
        for d in m.destinations:
            d.status = "retired"  # one live account at a time
    db.flush()
    dest = Destination(merchant_id=m.id, outlet_id="out_live", vpa=vpa)
    db.add(dest)
    db.flush()
    issuance.issue(db, db.get(Issuer, "iss_bmta"), dest, 3, "live-demo-setup")
    db.commit()

raw = f"upi://pay?pa={quote(vpa, safe='@.')}&pn={quote(name)}&cu=INR"
out = ROOT / "seed/qr/live_shop.png"
out.parent.mkdir(exist_ok=True)
qrcode.make(raw, box_size=10, border=4).save(out)
print(f"registered {vpa} as '{name}' (verified, level I3, Beeri Market Traders)\nQR: {raw}\nimage: {out}\nREAL MONEY: test with ₹1.")
