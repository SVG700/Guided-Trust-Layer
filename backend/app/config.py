"""Environment-based settings. Defaults run with zero setup (SQLite); set DATABASE_URL for PostgreSQL."""
import os
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]

# shortcut: tiny .env reader (KEY=VALUE lines) instead of python-dotenv; real env vars win.
_env = ROOT / "backend" / ".env"
if _env.exists() and not os.getenv("GTL_IGNORE_DOTENV"):
    for line in _env.read_text().splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())
# Values pasted into a hosting dashboard often carry a trailing newline or space: strip them.
for _k, _v in list(os.environ.items()):
    if (_k == "DATABASE_URL" or _k.startswith("GTL_")) and _v != _v.strip():
        os.environ[_k] = _v.strip()
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{ROOT / 'backend' / 'gtl.db'}")
if os.getenv("RENDER") and DATABASE_URL.startswith("sqlite"):  # Render sets RENDER; its disk is wiped on every sleep
    raise RuntimeError("DATABASE_URL is not set: refusing to run on a throwaway SQLite file")
for _p in ("postgres://", "postgresql://"):  # Supabase/Render hand out plain URLs; SQLAlchemy needs the psycopg driver named
    if DATABASE_URL.startswith(_p):
        DATABASE_URL = "postgresql+psycopg://" + DATABASE_URL[len(_p):]
SESSION_HOURS = int(os.getenv("GTL_SESSION_HOURS", "12"))
ENVELOPE_TTL_S = 300
HOLD_S = 30
LOCK_COOLING_S = int(os.getenv("GTL_LOCK_COOLING_S", "86400"))  # call lock with no trusted person: a day after hanging up (a scammer can wait out minutes)
CONTACT_CHANGE_S = 24 * 3600
# A newly enrolled approval key (or a replaced one) cannot release locks for this long: someone who stole the trusted
# person's password cannot enrol their own fingerprint and approve. The live demo sets 0 so a key enrolled on stage works.
APPROVER_KEY_COOLING_S = int(os.getenv("GTL_APPROVER_KEY_COOLING_S", str(24 * 3600)))
WEBAUTHN_RP_IDS = os.getenv("GTL_WEBAUTHN_RP_IDS", "localhost").split(",")  # the web hosts passkeys are made for
CHALLENGE_TTL_S = 120
CALLBACK_TRIES = 5  # a newly set trusted person can release locks only after this
RATE_LIMIT_PER_MIN = int(os.getenv("GTL_RATE_LIMIT_PER_MIN", "120"))
LOGIN_LIMIT_PER_MIN = int(os.getenv("GTL_LOGIN_LIMIT_PER_MIN", "10"))
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")  # optional: LLM intent parsing; regex fallback otherwise
# Optional natural voice (Sarvam Bulbul, sarvam.ai). Without a key the app uses the phone's own voice.
SARVAM_API_KEY = os.getenv("GTL_SARVAM_API_KEY") or None
SARVAM_MODEL = os.getenv("GTL_SARVAM_MODEL", "bulbul:v3")
SARVAM_SPEAKER = os.getenv("GTL_SARVAM_SPEAKER") or None  # None: the model's default voice
# Fraud report e-mail (demo stand-in for the bank fraud desk + 1930). Gmail needs an App Password, not the account password.
SMTP_HOST = os.getenv("GTL_SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("GTL_SMTP_PORT", "465"))
SMTP_USER = os.getenv("GTL_SMTP_USER")
SMTP_PASS = (os.getenv("GTL_SMTP_PASS") or "").replace(" ", "") or None  # Gmail shows app passwords with spaces
REPORT_TO = os.getenv("GTL_REPORT_TO") or SMTP_USER
# No App Password? A Google Apps Script web app (seed/gmail_sender.gs) sends from the owner's Gmail instead.
MAIL_WEBHOOK = os.getenv("GTL_MAIL_WEBHOOK") or None
MAIL_SECRET = os.getenv("GTL_MAIL_SECRET") or None
# Or Resend (resend.com, free): with no own domain it may only mail the address the Resend account was made with.
RESEND_API_KEY = os.getenv("GTL_RESEND_API_KEY") or None
DIRECTORY_CACHE_S = int(os.getenv("GTL_DIRECTORY_CACHE_S", "300"))  # tests set 0
# "0" on a public deploy: staff roles (bank, issuer, shop) cannot sign in with the shared demo password.
DEMO_LOGINS = os.getenv("GTL_DEMO_LOGINS", "1") != "0"
# "1": anyone may drive the simulated payment gateway (/api/psp/simulate), as the local demo and Stage do; "0": bank only.
DEMO_PSP = os.getenv("GTL_DEMO_PSP", "1") != "0"
SIMULATED = True  # every response is stamped; no real money moves
