"""upi://pay parser. Keeps the raw string untouched (it is evidence).

We cannot verify UPI signatures: the keys sit on PSP servers (NPCI ListVae/ListKeys).
sign_status is informational only and never raises trust.
"""
import base64
import binascii
import re
from dataclasses import dataclass, field
from urllib.parse import parse_qsl, urlsplit


class ParseError(ValueError):
    def __init__(self, code: str, detail: str):
        super().__init__(detail)
        self.code, self.detail = code, detail


MCC_CATEGORY = {"7523": "parking", "5411": "grocery", "5814": "food", "5812": "food",
                "5912": "pharmacy", "5732": "electronics", "0000": "person"}
MODE_LABEL = {"01": "QR", "02": "Secure QR", "04": "Intent", "05": "Secure Intent"}
RECEIVE_WORDS = ("receive", "refund", "cashback", "prize", "मिलेगा", "ಬರುತ್ತೆ")
VPA = re.compile(r"^[A-Za-z0-9._-]{2,256}@[A-Za-z0-9]{2,64}$")
AMOUNT = re.compile(r"^[0-9]{1,7}(\.[0-9]{1,2})?$")  # ASCII digits only: "١٢" is not 12
ID20 = re.compile(r"^[A-Za-z0-9]{1,20}$")
CTRL = re.compile(r"[\x00-\x1f\x7f]")


@dataclass
class ParsedQR:
    raw: str
    pa: str
    pn: str | None = None
    mc: str | None = None
    category: str | None = None
    am_paise: int | None = None
    cu: str | None = None
    tr: str | None = None
    tn: str | None = None
    mode: str | None = None
    mode_label: str | None = None
    orgid: str | None = None
    mid: str | None = None
    msid: str | None = None
    mtid: str | None = None
    sign_status: str = "absent"
    receive_lure: bool = False
    extra: dict = field(default_factory=dict)


def _clean(v: str | None, n: int) -> str | None:
    return CTRL.sub("", v)[:n] if v else None


def parse(raw: str) -> ParsedQR:
    if len(raw) > 2048:
        raise ParseError("QR_INVALID", "too long")
    u = urlsplit(raw.strip())
    if u.scheme.lower() != "upi" or u.netloc.lower() != "pay":
        raise ParseError("QR_UNSUPPORTED", "not a upi://pay link")
    pairs = parse_qsl(u.query, keep_blank_values=True)
    keys = [k for k, _ in pairs]
    if len(keys) != len(set(keys)):
        raise ParseError("QR_INVALID", "repeated parameter")
    q = dict(pairs)

    pa = q.pop("pa", "")
    if not VPA.match(pa):
        raise ParseError("QR_INVALID", "bad or missing payee address")
    p = ParsedQR(raw=raw, pa=pa.lower())  # UPI IDs are case-insensitive; "@FAM" and "@fam" are one account
    p.pn = _clean(q.pop("pn", None), 99)
    p.tr = _clean(q.pop("tr", None), 35)
    p.tn = _clean(q.pop("tn", None), 80)

    if (am := q.pop("am", None)) is not None:
        if not AMOUNT.match(am) or float(am) <= 0:
            raise ParseError("QR_INVALID", "bad amount")
        rs, _, ps = am.partition(".")
        p.am_paise = int(rs) * 100 + int((ps + "00")[:2])
    if (cu := q.pop("cu", None)) is not None and cu != "INR":
        raise ParseError("QR_INVALID", "currency must be INR")
    p.cu = cu
    if (mc := q.pop("mc", None)):
        if not re.match(r"^\d{4}$", mc):
            raise ParseError("QR_INVALID", "bad merchant code")
        p.mc, p.category = mc, MCC_CATEGORY.get(mc)
    for k in ("mid", "msid", "mtid"):
        if (v := q.pop(k, None)):
            if not ID20.match(v):
                raise ParseError("QR_INVALID", f"bad {k}")
            setattr(p, k, v)
    p.mode, p.orgid = q.pop("mode", None), q.pop("orgid", None)
    p.mode_label = MODE_LABEL.get(p.mode, "other") if p.mode else None

    if "sign" in q:
        sig = q.pop("sign")
        try:
            ok = bool(sig) and keys[-1] == "sign" and bool(base64.b64decode(sig, validate=True))
        except (binascii.Error, ValueError):
            ok = False
        p.sign_status = "present_format_valid" if ok else "present_malformed"

    text = f"{p.pn or ''} {p.tn or ''}".lower()
    p.receive_lure = any(w in text for w in RECEIVE_WORDS)
    p.extra = q
    return p
