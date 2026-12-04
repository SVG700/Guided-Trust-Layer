# Guided Trust Layer: architecture

Simulated prototype. No real money moves, no real payees, no bank or NPCI connection.

## 1. System

```
 Payer phone (React PWA)            Merchant / Issuer / Bank consoles (React)
   │  QR text, intent, 2 booleans         │  role-based sessions
   ▼                                      ▼
 FastAPI  ── decision engine (pure function, rules R1–R9 + R1b)
   │      ── registry: issuers → merchants → outlets → destinations → credentials
   │      ── issuance (Ed25519, one key per issuer)       ── intent parser (regex; LLM optional later)
   │      ── payments: intent envelope, change control    ── mock PSP + webhook + reconciliation
   │      ── evidence packs                               ── hash-chained audit log
   ▼
 SQLite (default) or PostgreSQL via DATABASE_URL
```

- **Every trust answer is signed** with the server key `srv-1` (Ed25519 over canonical JSON). The browser checks it with the pinned public key (`web/src/lib/pubkey.ts`) through WebCrypto before showing "signed ✓".
- **Credentials** are signed by the issuer's own key. A credential counts only while the issuer is accredited, it is not expired or revoked, and its signature checks.
- **UPI QR signatures** (`sign=`) cannot be verified by a third-party app: the keys sit with the payment providers. We report absent / present (format only) / malformed, and never say "signature verified".

## 2. Data model (backend/app/models.py)

| Table | Holds |
|---|---|
| users, sessions | Demo users with roles customer / merchant / issuer / bank; server-side sessions (only the token hash is stored) |
| issuers | Associations, acquirers, institutions; public key; accredited flag |
| merchants, outlets | Business identity; outlets with names (en/kn/hi), geofence, store id (msid) |
| destinations | UPI address (VPA); `outlet_id` empty = one VPA shared by all outlets; status active/retired |
| credentials | Signed payload (vpa, merchant, outlet, level, issuer, plate number, expiry); active / superseded / revoked |
| change_requests | Merchant asks to move to a new VPA; issuer approves or rejects |
| checks | Every QR check: parsed QR, inputs, payee, signal, texts |
| payments | Intent envelope (nonce, 5-minute expiry, amount locked), override flag, PSP status, reconciliation |
| psp_events | Signed mock-PSP events; idempotent on event_id |
| place_reports | Anonymous: outlet + reason + hour. No user, no location |
| audit_events | Hash chain: each row stores the previous hash; `verify_chain` finds the first broken row |

PostGIS is not used: the location never leaves the phone, so there is nothing spatial to query on the server.

## 3. API (all under /api, OpenAPI at http://localhost:8000/docs)

| Area | Endpoints |
|---|---|
| Auth | POST auth/login, auth/logout, auth/register-issuer · GET auth/me |
| Payer | POST checks (alias verify-payee), intent, checks/{id}/approve, place-report · GET payments/{id}, directory, registry/{vpa} |
| Merchant | GET merchant/me, merchant/credits · POST merchant/screenshot-check, merchant/reports/{id}, merchant/revalidate, merchant/change-requests |
| Issuer | GET issuer/me, issuer/merchants, issuer/change-requests, issuer/history · POST issuer/merchants, …/outlets, …/destinations, credentials/{id}/renew, /replace-plate, /revoke, change-requests/{id} |
| Bank | GET bank/overview, bank/checks, bank/issuers, bank/audit, evidence/{check_id}, evidence/{check_id}.html · POST bank/issuers/{id}/accreditation, bank/merchants/{id}/flag |
| Mock PSP | POST psp/simulate, psp/webhook |

Errors are always `{"error": {"code", "detail"}}`, for example `HOLD_ACTIVE`, `CHANGE_VOIDS_APPROVAL`, `QR_INVALID`.

## 4. Decision rules (backend/app/engine.py)

First match wins: R1 revoked or flagged → STOP ADVISED · R1b regular payee changed account without issuer confirmation → CAUTION + hold · R2 call or screen share while paying a new payee → CAUTION + 30 s hold · R3 wrong place, or a cloned store id → CAUTION · R4 amount or category differs from what you said → CAUTION · R5 collect request or "scan to receive" → direction warning · R6 verified at its own counter → fast lane · R7 verified → badge · R8 small and unknown → nudge · R9 otherwise → confirm.

## 5. Security: threat → control

| Threat | Control | Where |
|---|---|---|
| Sticker QR pasted over a shop's QR | Place Check: QR must be registered at the outlet you are standing at; anonymous place report alerts the owner | engine R3, merchant/me |
| Cloned QR text with a real shop's store id | msid must belong to the paying VPA's outlets | registry.lookup |
| Fake "verified" answer injected by a proxy or another app | Ed25519-signed results, key pinned in the app, checked in the browser | signing.py, lib/sig.ts |
| Forged issuer credential | Issuer-key signature checked on every lookup; suspended issuer → all its credentials stale at once | registry.credential_status |
| Coached payment (caller instructs victim) | Server-enforced 30 s hold; "Ask someone"; PIN/OTP warning | engine R2, payments.create |
| Amount changed after the check | Envelope locks amount; any change returns CHANGE_VOIDS_APPROVAL; one payment per check; 5-minute expiry | payments.create |
| Collect-request / "scan to receive" deception | Direction bar always says SENDING; R5 warning | upi.parse, engine R5 |
| Account-change fraud (bill/society payee) | Payee Continuity compares previous and new VPA; only issuer-approved changes pass | engine R1b, issuance.approve_change |
| Fake payment screenshot | Merchant checks for a real reconciled credit | merchant/screenshot-check |
| Forged or replayed PSP webhook | Signature check on events; idempotent on event_id; unsigned → UNVERIFIED | payments.ingest |
| Tampering with history | Hash-chained audit log; integrity shown on the bank console and in each evidence pack | audit.py |
| Credential stuffing / brute force | PBKDF2 (240k), login rate limit, failed logins audited | security.py, auth.py |
| Privilege escalation | Role dependency on every console route; issuer actions scoped to its own merchants; unaccredited issuers can only view and revoke | security.require, routers/issuer.py |
| Location tracking | Location is used on the phone only; server receives two booleans; place reports carry no user id | customer.SiteIn |
| Over-posting / injection | Pydantic models with `extra="forbid"`, length limits; SQLAlchemy parameters only | schemas.Strict |
| Clickjacking, sniffing, caching | nosniff, frame DENY, no-referrer, no-store, Permissions-Policy | security_middleware |

Known gaps (prototype): rate limiting is in-process (needs Redis with several workers); no CSRF token (Bearer tokens, not cookies, so not needed today); no key rotation or HSM; tables are created with `create_all`, not migrations; Kannada/Hindi text needs native review.

## 6. AI approach

- **Intent from voice or text** ("₹200 for groceries", in English, Kannada or Hindi): today a regex parser on the server (`services/intent.py`), so it works offline and costs nothing. Next step: a small LLM call with the regex as fallback, returning only `{category, amount, direction}`; the transcript is not stored.
- **Speech**: the browser's Web Speech API for the demo. For production, an Indian-language speech service (for example Bhashini or Sarvam) is the likely route; not evaluated yet.
- **Not using AI** for the trust decision itself: rules are explainable, testable and auditable, which a bank and a regulator need. AI later for ranking risky outlets from place-report patterns, always reviewed by the issuer.

## 7. Tests

`backend/.venv/bin/pytest -q` runs engine rules (T01–T18), QR parsing, intent parsing and `tests/test_api.py`: the 20 demo scenarios end to end through the API and database, plus roles, change control, PSP flows, evidence, audit tamper detection, issuer lifecycle, and security headers. Each run uses its own temporary database.
