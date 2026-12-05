"""Evidence pack: everything about one check and its payment, signed, for disputes and the 1930 helpline."""
import html

from sqlalchemy.orm import Session as DB

from ..audit import verify_chain
from ..models import AuditEvent, Check, Payment
from ..signing import load_or_create, public_b64, verify


def build(db: DB, check: Check) -> dict:
    p = db.query(Payment).filter_by(check_id=check.id).first()
    ids = [check.id] + ([p.id] + [e.id for e in p.events] if p else [])
    trail = db.query(AuditEvent).filter(AuditEvent.object_id.in_(ids)).order_by(AuditEvent.seq).all()
    chain_ok, _ = verify_chain(db)
    timeline = [{"at": check.created_at.isoformat() + "Z", "what": f"Checked: {check.signal['state']} ({check.signal['rule_id']})"}]
    if p:
        timeline.append({"at": p.created_at.isoformat() + "Z",
                         "what": "Approved" + (" despite warning (user override)" if p.user_override else "")})
        timeline += [{"at": e.received_at.isoformat() + "Z", "what": f"PSP {e.type}: {e.recon_status}"} for e in p.events]
    return {
        "evidence_id": f"evd_{check.id}", "simulated": True,
        "check": {"id": check.id, "at": check.created_at.isoformat() + "Z", "channel": check.channel,
                  "qr_raw": check.qr_raw, "parsed": check.parsed, "inputs": check.inputs, "payee": check.payee,
                  "signal": check.signal, "shown_to_user": check.text},
        "payment": p and {"id": p.id, "vpa": p.vpa, "amount_paise": p.amount_paise, "tr": p.tr,
                          "envelope": p.envelope, "envelope_sig_valid": verify(public_b64(load_or_create("srv-1")), p.envelope, p.envelope_sig),
                          "user_override": p.user_override, "hold_outcome": p.hold_outcome,
                          "psp_status": p.psp_status, "payer_status": p.payer_status, "recon_status": p.recon_status,
                          "events": [{"type": e.type, "vpa": e.vpa, "amount_paise": e.amount_paise, "utr": e.utr,
                                      "sig_valid": e.sig_valid, "recon_status": e.recon_status,
                                      "at": e.received_at.isoformat() + "Z"} for e in p.events]},
        "timeline": timeline,
        "audit": [{"seq": a.seq, "at": a.at.isoformat() + "Z", "actor": a.actor, "action": a.action, "hash": a.hash} for a in trail],
        "audit_chain_intact": chain_ok,
    }


def as_html(pack: dict, sig: str) -> str:
    """Printable report (browser 'Save as PDF')."""
    e = lambda v: html.escape(str(v))
    c, p = pack["check"], pack["payment"]
    rows = [("Evidence ID", pack["evidence_id"]), ("Checked at", c["at"]), ("Payee VPA", c["parsed"]["pa"]),
            ("Name on QR", c["parsed"].get("pn")), ("Registry name", c["payee"].get("display_name")),
            ("Who vouches", (c["payee"].get("issuer") or {}).get("name")),
            ("Trust signal", f'{c["signal"]["state"]} (rule {c["signal"]["rule_id"]})'),
            ("Reasons", ", ".join(c["signal"]["reasons"])), ("Shown to user", c["shown_to_user"].get("line")),
            ("Stated intent", c["inputs"].get("intent")), ("Context (simulated)", c["inputs"].get("context"))]
    if p:
        rows += [("Approved amount", f'₹{p["amount_paise"] / 100:,.2f}'), ("Transaction ref", p["tr"]),
                 ("User override", p["user_override"]), ("Hold outcome", p["hold_outcome"]),
                 ("Envelope signature valid", p["envelope_sig_valid"]), ("PSP status", p["psp_status"]),
                 ("Reconciliation", p["recon_status"])]
    rows.append(("Audit chain intact", pack["audit_chain_intact"]))
    tl = "".join(f"<li>{e(t['at'])}: {e(t['what'])}</li>" for t in pack["timeline"])
    body = "".join(f"<tr><th>{e(k)}</th><td>{e(v)}</td></tr>" for k, v in rows)
    return (f"<!doctype html><meta charset=utf-8><title>{e(pack['evidence_id'])}</title>"
            "<style>body{font-family:system-ui;max-width:800px;margin:24px auto}th{text-align:left;width:220px;vertical-align:top}"
            "td,th{border-bottom:1px solid #ddd;padding:6px}code{word-break:break-all}</style>"
            f"<h1>Evidence pack</h1><p><b>SIMULATED PROTOTYPE</b>: not a legal record.</p><table>{body}</table>"
            f"<h2>Timeline</h2><ol>{tl}</ol><h2>Signature</h2><p>Ed25519 over the canonical JSON, key srv-1:</p><code>{e(sig)}</code>")
