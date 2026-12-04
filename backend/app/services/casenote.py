"""Case note for the bank fraud desk: four plain lines from an evidence pack.

The rules already decided the verdict; this only writes it up. Claude drafts the note when the server has Anthropic
credentials; otherwise (and on any error or timeout) a fixed template writes it, so the desk never waits on the network.
Only masked identifiers, the verdict, reasons and amounts are sent; no payer identity.
"""
import json
import logging

from .notify import mask

log = logging.getLogger(__name__)
MODEL = "claude-opus-5-5"
LABEL = {"VERIFIED": "VERIFIED", "UNVERIFIED": "NOT CONFIRMED", "CAUTION": "CAUTION", "STOP_ADVISED": "STOP ADVISED"}
REASON_WORDS = {
    "REVOKED": "the vouching issuer withdrew this payee", "PARTNER_FLAG": "a partner bank flagged this payee",
    "BANK_RISK_FLAG": "a bank intelligence feed flagged this UPI ID", "QR_NOT_REGISTERED_HERE": "the QR is not registered at this shop",
    "QR_REGISTERED_ELSEWHERE": "the QR belongs to a different shop", "MSID_MISMATCH": "the QR names a store this account is not registered to",
    "COACHING_CALL": "the payer was on a call", "COACHING_SCREEN_SHARE": "the payer was sharing their screen",
    "FIRST_TIME_PAYEE": "first payment to this payee", "HIGH_AMOUNT": "the amount is far above the payer's usual",
    "QR_FROM_IMAGE": "the QR came from an image, not a counter", "CATEGORY_MISMATCH": "the payee is not what the payer said they were paying for",
    "AMOUNT_ABOVE_INTENT": "the amount is above what the payer meant to pay", "PAYEE_ACCOUNT_CHANGED": "a regular payee's account changed",
    "COLLECT_REQUEST": "it was a collect request", "DIRECTION_SENDING": "the payer expected to receive money", "NO_RECORD": "no registry record",
    "ISSUER_CONFIRMED_HERE": "issuer-confirmed at this place", "ISSUER_CONFIRMED": "issuer-confirmed",
}


def _facts(pack: dict) -> dict:
    c, p = pack["check"], pack["payment"] or {}
    return {"verdict": c["signal"]["state"], "rule": c["signal"]["rule_id"], "reasons": c["signal"]["reasons"],
            "payee": mask(c["parsed"]["pa"]), "registry_name": c["payee"].get("display_name"),
            "vouched_by": (c["payee"].get("issuer") or {}).get("name"), "channel": c["channel"],
            "amount_rupees": (p.get("amount_paise") or c.get("amount_paise") or 0) / 100 if p else None,
            "paid": bool(p), "override": p.get("user_override"), "hold_outcome": p.get("hold_outcome"),
            "gateway": p.get("psp_status"), "recon": p.get("recon_status"),
            "utr": [e["utr"] for e in p.get("events", [])], "audit_intact": pack["audit_chain_intact"]}


def template(pack: dict) -> str:
    f = _facts(pack)
    why = "; ".join(REASON_WORDS[r] for r in f["reasons"] if r in REASON_WORDS) or "no risk reasons"
    who = f["registry_name"] or "an unregistered payee"
    paid = (f"Payer approved ₹{f['amount_rupees']:,.2f}" + (" despite the warning" if f["override"] else "") +
            f"; gateway says {f['gateway']}" + (f" ({f['recon']})" if f["recon"] else "") +
            (f", UTR {', '.join(f['utr'])}." if f["utr"] else ".")) if f["paid"] else "Payer did not go ahead; no money moved."
    action = {"STOP_ADVISED": "Freeze-request the beneficiary account and file on 1930 / NCRP within the golden hour.",
              "CAUTION": "Call the payer back to confirm intent; if they did not mean this payment, raise a 1930 complaint.",
              }.get(f["verdict"], "No action needed unless the payer reports a problem.")
    return (f"1. What: {LABEL.get(f['verdict'], f['verdict'])} (rule {f['rule']}) on {who} ({f['payee']}) via {f['channel']}"
            + (f", vouched by {f['vouched_by']}." if f["vouched_by"] else ".") + "\n"
            f"2. Why: {why}.\n3. Money: {paid}\n4. Next: {action}"
            + ("" if f["audit_intact"] else " Audit chain is broken: escalate."))


def draft(pack: dict) -> dict:
    """{'note': str, 'by': 'claude' | 'template'}"""
    try:
        import anthropic
        client = anthropic.Anthropic(timeout=12.0, max_retries=0)  # fails fast when no credentials are set up
        r = client.beta.messages.create(
            model=MODEL, max_tokens=1000, output_config={"effort": "low"},
            betas=["server-side-fallback-2026-07-01"], fallbacks="default",
            system=("You write case notes for an Indian bank's UPI fraud desk. Exactly four numbered lines: 1. What, "
                    "2. Why, 3. Money, 4. Next (one concrete action). Plain English, no speculation beyond the facts, "
                    "never call anyone a fraudster. The verdict was decided by fixed rules; explain it, don't change it."),
            messages=[{"role": "user", "content": "Facts (JSON):\n" + json.dumps(_facts(pack), ensure_ascii=False)}],
        )
        text = "".join(b.text for b in r.content if b.type == "text").strip()
        if r.stop_reason == "end_turn" and text:
            return {"note": text, "by": "claude"}
    except Exception as e:  # no key, offline, timeout, refusal: the template is always good enough
        log.info("case note: template fallback (%s)", type(e).__name__)
    return {"note": template(pack), "by": "template"}
