# Guided Trust Layer (boot camp prototype)

DEMO. Every demo payee is fictional and no money moves, except payments to a LIVE shop you register yourself (see Android app).

A trust layer for UPI: local associations, banks and institutions vouch for the shops they know; any UPI app can then check that a QR belongs to that shop, at that counter, for what the payer meant to pay.

Five apps in one bundle, all live on one backend: the payer app, the shop owner app, the issuer portal, the bank trust desk and **Sandbox UPI** (a demo UPI app with a pretend bank account, so the whole loop runs without real money). For a projector, open **`#/stage`**: the payer phone beside the bank, shop and issuer consoles, so one action (a swapped sticker, a revoked shop, a bank risk flag) visibly reaches every screen. Pitch notes: `JUDGES_BRIEF.md`.

One payment, layer by layer:

1. **Capture**: Scan & Pay (camera) or Tap to Pay (NFC tag carrying the same `upi://pay` link; Web NFC on Android Chrome, simulated taps elsewhere).
2. **Intent**: what it's for and how much (optional, voice works).
3. **Verify**: the server checks registry, place, situation and signs the verdict (Verified / Not confirmed / Caution / Stop).
4. **Hand-off**: amount and payee are locked; the phone's own UPI app opens (`upi://pay` deep link) and the PIN is typed there.
5. **Envelope**: every payment keeps a sealed, signed envelope with the gateway details (UTR, reference, status, reconciliation).
6. **Report**: one tap sends the envelope, the warning shown and the evidence hash to the bank fraud desk and a pre-filled 1930 complaint (simulated), with Call 1930 and cybercrime.gov.in links.

Light and dark themes follow the phone.

| App | URL | Demo user |
|---|---|---|
| Payer (mobile) | `#/` | asha, lakshmi (or no sign-in); sign in at `#/login` |
| Shop owner (incl. Money in → link bank account: every UPI payment from any app in one list, simulated Account Aggregator) | `#/merchant` | kirana, carpark, tiffin |
| Issuer portal | `#/issuer` | bmta, acquirer, greenview |
| Bank trust desk (incl. Intelligence: risk feed in, DPIP-style signals out, business case, AI case notes) | `#/bank` | bankadmin |
| Stage view (projector) | `#/stage` | signs each pane in by itself |
| Sandbox UPI | `#/sandbox` in a browser; its own launcher icon in the APK | no sign-in; demo PIN of your choice |

All demo users share the test password in `seed/scenes.json` (`demo_password`). The home page has one-click "Open as demo user" buttons.

Read next: `ARCHITECTURE.md` (system, data, API, security, AI), `BOOTCAMP_PLAN.md`, `design/00-DESIGN.md`.

## Run

One-time setup:

```bash
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && cd ..
```

```bash
backend/.venv/bin/python seed/seed.py
```

```bash
cd web && npm install && cd ..
```

`seed.py` resets the SQLite database (`backend/gtl.db`), creates the signing keys and pins the server key in `web/src/lib/pubkey.ts`. Run it again any time to reset the demo.

Every time, in two terminals:

```bash
cd backend && .venv/bin/uvicorn app.main:app --port 8000
```

```bash
cd web && npm run dev
```

Open `https://<laptop-ip>:5173` on the phone (same Wi-Fi; accept the self-signed certificate once; HTTPS is needed for camera, microphone and WebCrypto). For desktop-only testing, `GTL_HTTP=1 npx vite --port 5174` serves plain HTTP.

Printable demo QRs: `backend/.venv/bin/python seed/make_qrs.py`, then print `seed/qr/sheet.html`.

PostgreSQL: `docker compose up` (API on :8000, web on :5173). Not yet run end to end; SQLite is the tested path.

Tests: `backend/.venv/bin/pytest -q tests` (99 tests). Type check: `cd web && npx tsc`.

## Android app (APK) for the judges

The APK is the payer app. It talks to the backend on your laptop over Wi-Fi.

1. Laptop and phone on the same Wi-Fi or phone hotspot. Find the laptop IP: `ipconfig getifaddr en0`.
2. Run the API on the network (not only localhost):

```bash
cd backend && .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
```

3. Install `apk/GuidedTrust-demo.apk` on the phone (allow "install unknown apps"). If the laptop IP changed since the build, set it in the app: Profile → Server → `http://<laptop-ip>:8000`.
4. Rebuild after code changes: `cd web && VITE_GTL_SERVER=http://<laptop-ip>:8000 npx vite build && npx cap sync android && cd android && ./gradlew assembleDebug` (needs JDK 21+, e.g. Android Studio's bundled one as JAVA_HOME).

**Real payment (LIVE shop).** `backend/.venv/bin/python seed/add_live_shop.py <your-real-upi-id> "Team Aegis Stall"` registers a real UPI ID as a verified shop and writes `seed/qr/live_shop.png`. In the APK, "Open UPI app" hands the locked amount to GPay/PhonePe/Paytm/BHIM; the PIN is typed there and **real money moves**. Test with ₹1. Some UPI apps refuse payments started by other apps to personal UPI IDs; if one refuses, try another app or a merchant UPI ID. Run `seed.py` again and the live shop is gone (re-add it).

**Fraud report e-mail.** Copy `backend/.env.example` to `backend/.env`, put in your Gmail address and a Gmail App Password (Google Account → Security → 2-Step Verification → App passwords), restart the API. Reports then arrive in that inbox, standing in for the bank fraud desk and 1930.

Between demo runs: the stage view's **Reset demo** button (or `backend/.venv/bin/python seed/reset_demo_moments.py`) clears bank risk flags and re-issues shops revoked during the demo, keeping history.

**Natural voice.** Verdicts are read aloud with the phone's own voice. For a natural human voice in Indian English, Hindi and Kannada (and the only voice in the Android app, whose web view has no speech), add `GTL_SARVAM_API_KEY=<key from sarvam.ai>` to `backend/.env` and restart the API. Optional: `GTL_SARVAM_SPEAKER` picks the voice. Only the verdict line is sent, never the payer's identity or location.

## The 21 demo scenarios

On the payer app, the panel to the right of the phone runs each one for real through the API.

| # | Scenario | Expected |
|---|---|---|
| 1 | Genuine shop at its own counter | Verified, fast lane, issuer named |
| 2 | Sticker pasted over the shop's QR | Caution: not registered here; owner gets an alert |
| 3 | Unknown street vendor | Not confirmed, small nudge |
| 4 | Credential revoked by its issuer | Stop advised, reason shown |
| 5 | Society moved bank, issuer confirmed | Verified; previous and new account compared |
| 6 | QR registered at another shop | Caution: belongs to Beeri Fresh Veg |
| 7 | QR asks more than you meant | Caution: amount |
| 8 | Payee is not what you came for | Caution: category |
| 9 | First payment to a new person | Not confirmed, extra confirm |
| 10 | On a call, someone coaching you (Kannada) | Caution, 30 s hold enforced by the server, Ask someone |
| 11 | "Scan to receive" money | Caution: you are SENDING |
| 12 | Regular payee, new account | Caution hold: previous vs new account side by side |
| 13 | Shop owner plate alert | Shop owner app: alert |
| 14 | Fake payment screenshot | Shop owner app: no credit found |
| 15 | Payment pending | Pending, reconciles later |
| 16 | Payment succeeds | Matched |
| 17 | Payment reversed | Reversed |
| 18 | Chain pharmacy, one VPA for all outlets | Verified; cloned store id → Caution |
| 19 | New merchant, no payment history | Verified on the issuer's word |
| 20 | No internet at the shop | Offline check against the saved, signed shop list |
| 21 | Bank flags a mule account | Not confirmed; after the bank pushes its risk feed (Intelligence), Stop advised |

Every check and payment is recorded with its evidence pack and audit trail (bank trust desk → Shop files: one file per shop with its checks, payments, owner and status; Network → Audit log).

## Deploy online
Render (app + API) and Supabase (database): see [DEPLOY.md](DEPLOY.md).
