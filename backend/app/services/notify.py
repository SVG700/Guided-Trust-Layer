"""Delivers a fraud report packet by e-mail. In this demo the team's inbox stands in for the bank fraud desk and 1930."""
import html
import json
import smtplib
import ssl
import urllib.request
from email.message import EmailMessage
from urllib.parse import quote

from .. import config


def mask(addr: str) -> str:
    name, _, domain = addr.partition("@")
    return f"{name[:2]}…@{domain}"


def _rupees(paise: int) -> str:
    return f"₹{paise / 100:,.2f}"


def _rows(packet: dict) -> list[tuple[str, str]]:
    p, w = packet["payment"], packet["what_we_showed"]
    return [("Reference", packet["ref"]), ("Reason", packet["reason"]), ("Note", packet["note"] or "—"),
            ("Amount", _rupees(p["amount_paise"])), ("To UPI ID", p["to_vpa"]), ("Payee name", p["to_name"] or "—"),
            ("UTR", ", ".join(p["utr"]) or "not issued"), ("Our reference (tr)", p["tr"]), ("Approved at", p["approved_at"]),
            ("Bank status", f"{p['psp_status']} / {p['recon_status'] or '—'}"),
            ("Our verdict", f"{w['state']} (rule {w['rule']}): {w['headline']}"), ("Paid after warning", "yes" if w["user_override"] else "no"),
            ("Reported", f"{packet['minutes_after_payment']} min after payment"), ("Evidence SHA-256", packet["evidence_sha256"])]


def _subject(packet: dict) -> str:
    return f"[Guided Trust demo] Fraud report {packet['ref']}: {_rupees(packet['payment']['amount_paise'])} to {packet['payment']['to_vpa']}"


INTRO = "SIMULATED DEMO. This inbox stands in for the bank fraud desk and the 1930 complaint."


def draft_link(packet: dict) -> str | None:
    """mailto: link the phone opens in its own mail app (Gmail), pre-filled. Works with no mail password on the server."""
    if not config.REPORT_TO:
        return None
    body = INTRO + "\n\n" + "\n".join(f"{k}: {v}" for k, v in _rows(packet))
    return f"mailto:{config.REPORT_TO}?subject={quote(_subject(packet))}&body={quote(body)}"


def email_report(packet: dict) -> dict:
    """Returns {"channel", "to", "status"}; status is emailed | not_configured | failed. Never raises.
    Sends through the Apps Script webhook if set, else Gmail SMTP with an App Password."""
    webhook = config.MAIL_WEBHOOK and config.MAIL_SECRET
    if not (config.RESEND_API_KEY or webhook or (config.SMTP_USER and config.SMTP_PASS)) or not config.REPORT_TO:
        return {"channel": "email", "to": None, "status": "not_configured"}
    rows = _rows(packet)
    text = INTRO + "\n\n" + "\n".join(f"{k}: {v}" for k, v in rows)
    page = (f"<p><b>SIMULATED DEMO.</b> {html.escape(INTRO.split('. ', 1)[1])}</p><table cellpadding=6>"
            + "".join(f"<tr><td style='color:#666'>{html.escape(k)}</td><td><b>{html.escape(str(v))}</b></td></tr>" for k, v in rows)
            + "</table>")
    try:
        if config.RESEND_API_KEY:
            _post_json("https://api.resend.com/emails", {"from": "Guided Trust demo <onboarding@resend.dev>", "to": [config.REPORT_TO],
                                                         "subject": _subject(packet), "text": text, "html": page},
                       {"Authorization": f"Bearer {config.RESEND_API_KEY}"})
        elif webhook:
            _post_webhook({"secret": config.MAIL_SECRET, "to": config.REPORT_TO, "subject": _subject(packet), "text": text, "html": page})
        else:
            msg = EmailMessage()
            msg["Subject"], msg["From"], msg["To"] = _subject(packet), config.SMTP_USER, config.REPORT_TO
            msg.set_content(text)
            msg.add_alternative(page, subtype="html")
            with smtplib.SMTP_SSL(config.SMTP_HOST, config.SMTP_PORT, timeout=12, context=_tls()) as s:
                s.login(config.SMTP_USER, config.SMTP_PASS)
                s.send_message(msg)
        return {"channel": "email", "to": mask(config.REPORT_TO), "status": "emailed"}
    except (OSError, smtplib.SMTPException, ValueError) as e:
        return {"channel": "email", "to": mask(config.REPORT_TO), "status": "failed", "error": type(e).__name__}


def _tls() -> ssl.SSLContext:
    # python.org builds on macOS ship without CA roots; certifi (already a dependency of httpx) has them.
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def _post_json(url: str, payload: dict, headers: dict) -> dict:
    # Resend sits behind Cloudflare, which rejects Python's default User-Agent.
    req = urllib.request.Request(url, data=json.dumps(payload).encode(),
                                 headers={"Content-Type": "application/json", "User-Agent": "guided-trust-demo/1.0", **headers})
    with urllib.request.urlopen(req, timeout=20, context=_tls()) as r:
        return json.loads(r.read() or b"{}")


def _post_webhook(payload: dict) -> None:
    """Apps Script runs doPost, then 302-redirects to its output; urllib follows that as a GET, which is what we want."""
    req = urllib.request.Request(config.MAIL_WEBHOOK, data=json.dumps(payload).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=20, context=_tls()) as r:
        reply = r.read().decode(errors="replace").strip()
    if reply != "ok":
        raise ValueError(f"mail script said: {reply[:80]}")
