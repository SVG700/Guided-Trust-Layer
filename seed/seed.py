"""Reset and seed the database with demo issuers, merchants, outlets, credentials and users.

Run: backend/.venv/bin/python seed/seed.py   (deletes backend/gtl.db when using the default SQLite)
Demo logins: every user in scenes.json, password = scenes.json "demo_password" (test values only).
"""
import json
import os
from datetime import timedelta
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.config import DATABASE_URL  # noqa: E402

if DATABASE_URL.startswith("sqlite"):
    pathlib.Path(DATABASE_URL.removeprefix("sqlite:///")).unlink(missing_ok=True)

from app.db import Base, SessionLocal, engine  # noqa: E402
from app.models import ChangeRequest, Destination, Issuer, Merchant, Outlet, TrustedLink, User, now  # noqa: E402
from app.security import hash_password  # noqa: E402
from app.services import issuance  # noqa: E402
from app.signing import load_or_create, public_b64  # noqa: E402

# Keep signing_keys: on Postgres they are the server's identity (pinned in the web app), not demo data.
Base.metadata.drop_all(engine, tables=[t for t in Base.metadata.sorted_tables if t.name != "signing_keys"])
Base.metadata.create_all(engine)
S = json.loads((ROOT / "seed/scenes.json").read_text())

with SessionLocal() as db:
    iss = {}
    for i in S["issuers"]:
        row = Issuer(id=f"iss_{i['key']}", name=i["name"], kind=i["kind"], about=i["about"], contact=i["contact"],
                     public_key_b64=public_b64(load_or_create(f"iss_{i['key']}")))
        db.add(row)
        iss[i["key"]] = row
    db.flush()
    mer, outs = {}, {}
    for m in S["merchants"]:
        row = Merchant(id=f"mer_{m['key']}", display_name=m["name"], family=m.get("family", "merchant"), mcc=m.get("mcc"),
                       category=m.get("category"), gstin=m.get("gstin"), udyam=m.get("udyam"),
                       issuer_id=iss[m["issuer"]].id if m.get("issuer") else None, partner_flag=m.get("partner_flag", False))
        db.add(row)
        db.flush()
        mer[m["key"]] = row
        for o in m["outlets"]:
            orow = Outlet(id=o["key"], merchant_id=row.id, names=o["names"], address=o["address"], lat=o["lat"],
                          lon=o["lon"], radius_m=o["radius_m"], msid=o.get("msid"))
            db.add(orow)
            outs[o["key"]] = orow
        db.flush()
        for d in m["destinations"]:
            dest = Destination(merchant_id=row.id, outlet_id=d["outlet"], vpa=d["vpa"])
            db.add(dest)
            db.flush()
            if m.get("issuer") and d["level"] >= 2:
                c = issuance.issue(db, iss[m["issuer"]], dest, d["level"], "seed")
                if d.get("revoke"):
                    issuance.revoke(db, c, d["revoke"], "seed")
        if ch := m.get("approved_change"):
            req = ChangeRequest(merchant_id=row.id, old_vpa=m["destinations"][0]["vpa"], new_vpa=ch["new_vpa"], reason=ch["reason"])
            db.add(req)
            db.flush()
            issuance.approve_change(db, req, iss[m["issuer"]], "seed")
    pw = hash_password(S["demo_password"])  # one hash reused: demo only
    # A public deploy (GTL_DEMO_LOGINS=0) refuses the demo password for staff: give them this one instead.
    staff_pw = hash_password(os.environ["GTL_STAFF_PASSWORD"]) if os.getenv("GTL_STAFF_PASSWORD") else pw
    for u in S["users"]:
        db.add(User(username=u["username"], display_name=u["display_name"], role=u["role"], lang=u.get("lang", "en"),
                    password_hash=staff_pw if u["role"] in ("bank", "issuer", "merchant") else pw,
                    trusted_contact=u.get("trusted_contact"),
                    merchant_id=mer[u["merchant"]].id if u.get("merchant") else None,
                    issuer_id=iss[u["issuer"]].id if u.get("issuer") else None))
    db.flush()
    users = {u.username: u for u in db.query(User)}
    for u in S["users"]:  # trusted person for the call lock, set long ago so it can release locks now
        if who := u.get("trusted_for"):
            db.add(TrustedLink(user_id=users[who].id, contact_user_id=users[u["username"]].id, relation=u.get("relation"),
                               set_at=now() - timedelta(days=90)))
    db.commit()

srv = public_b64(load_or_create("srv-1"))
web = ROOT / "web/src/lib"
web.mkdir(parents=True, exist_ok=True)
(web / "pubkey.ts").write_text(f'// written by seed/seed.py\nexport const SERVER_KEY_ID = "srv-1";\nexport const SERVER_PUBLIC_KEY_B64 = "{srv}";\n')
print(f"seeded {len(S['issuers'])} issuers, {len(S['merchants'])} merchants, {len(S['users'])} users into {DATABASE_URL.split('@')[-1]}")  # host only: never print the password
