<p align="center">
  <img src="design/brand/png/lockup-silver-2400.png" alt="Guided Trust Layer" width="420">
</p>

<h3 align="center">Know who you're paying, before you pay.</h3>

<p align="center">
UPI shows you a name. Guided Trust Layer shows you <b>who vouches for that payee, at this counter, for what you meant to pay, in your language</b>, before you type the PIN.
</p>

<p align="center"><i>Boot camp prototype by Team Aegis · demo payees are fictional · money is simulated unless you register a live shop</i></p>

![Stage view: payer phone, bank trust desk and shop owner console on one backend](docs/screenshots/stage-view.png)

---

## Contents

- [Team](#team)
- [The problem](#the-problem)
- [What it does: Pay, Vouch, Protect](#what-it-does-pay-vouch-protect)
- [Screenshots](#screenshots)
- [How one payment flows](#how-one-payment-flows)
- [Apps and demo users](#apps-and-demo-users)
- [Architecture](#architecture)
- [Repository layout](#repository-layout)
- [Research: digital-arrest scams](#research-digital-arrest-scams)
- [Run](#run) · [Android app](#android-app-apk-for-the-judges) · [Call lock](#digital-arrest-call-lock) · [24 demo scenarios](#the-24-demo-scenarios) · [Deploy](#deploy-online)

---

## Team

Team Aegis. Both members are credited equally: each is the main author of half the commits, and every commit names the other as `Co-authored-by`.

| Member | GitHub |
|---|---|
| Parthiv | [@Parthiv307](https://github.com/Parthiv307) |
| Samhith V Gupta | [@SVG700](https://github.com/SVG700) |

---

## The problem

A UPI payment today shows the payer one thing before the PIN: the account holder's name. That name is real even when the payee is a fraud: a mule account behind a sticker pasted over a shop's QR, a "bank officer" coaching a senior on a call, a "scan to receive" QR that actually sends money. Banks find mule accounts after the fact, and local bodies that know which shops are genuine have no way to say so inside a UPI app.

Guided Trust Layer adds one check between the scan and the PIN, and makes the answer signed, explainable, spoken and auditable.

## What it does: Pay, Vouch, Protect

| Part | Who | What |
|---|---|---|
| **Pay** | Payer | Scan, tap (NFC) or type a UPI ID. Say what it's for and how much (voice works). Get a clear signed verdict (Verified, Not confirmed, Caution, Stop advised) read aloud in English, Hindi or Kannada. Then pay in your own UPI app; the PIN is never typed here. Every payment keeps a sealed, signed receipt (Intent Envelope). |
| **Vouch** | Issuers and shop owners | Local associations, acquirers and institutions register shops, sign credentials for each UPI ID at each counter, approve account changes and revoke in seconds. Shop owners see warnings raised at their counter and every UPI payment in one list (simulated Account Aggregator). |
| **Protect** | Banks | A trust desk with every check, its evidence and the money's outcome: shop files, reconciliation, a hash-chained audit log, AI case notes, and an intelligence desk that pushes bank risk flags (mule accounts) to every payer app and shares privacy-safe signals out. |

Key protections in the payer app:

- **Wrong place**: a QR registered to a different counter, or a sticker over the real one, gives Caution, and the shop owner is alerted.
- **Wrong amount or purpose**: the QR asks more than you said, or the payee isn't the kind of shop you came for.
- **Coaching**: on a call or sharing your screen with a new payee or a large amount, the server enforces a hold and offers "Ask someone".
- **Direction**: "scan to receive" lures are shown as SENDING.
- **Changed account**: a regular payee's new account is shown side by side with the old one until the issuer confirms it.
- **Revoked or flagged**: revoked shops and bank-flagged mule accounts give Stop advised before the UPI app opens.
- **Offline**: no internet at the shop still checks against a saved, signed shop list.

---

## Screenshots

All screenshots are taken from the running prototype (dark theme).

### Payer app

| Home | Verified | Swapped sticker | Coached on a call (Kannada) |
|:---:|:---:|:---:|:---:|
| ![Payer home](docs/screenshots/payer-home.png) | ![Verified](docs/screenshots/payer-verified.png) | ![Swapped sticker](docs/screenshots/payer-swapped-sticker.png) | ![Coached call](docs/screenshots/payer-coached-call.png) |
| Scan, tap or type a UPI ID | Issuer named, signed result | QR not registered at this counter | Kannada voice, server-enforced hold |

| Revoked shop | Scan to receive lure | Regular payee, new account | Amount above what you said | Offline check |
|:---:|:---:|:---:|:---:|:---:|
| ![Revoked](docs/screenshots/payer-revoked.png) | ![Scan to receive](docs/screenshots/payer-scan-to-receive.png) | ![New account](docs/screenshots/payer-new-account.png) | ![Amount](docs/screenshots/payer-amount.png) | ![Offline](docs/screenshots/payer-offline.png) |
| Stop advised | You are SENDING | Before and after accounts | Caution: amount | Saved, signed shop list |

The desktop view puts the 21 runnable demo scenarios next to the phone:

![Payer app with the demo scenario panel](docs/screenshots/payer-demo-panel.png)

### Consoles

**Bank trust desk (Protect)**: checks by trust state, reconciliation, audit chain, live business case.

![Bank trust desk](docs/screenshots/bank-trust-desk.png)

**Shop owner (Vouch)**: warnings raised at your counter, payments received, plate checks.

![Shop owner console](docs/screenshots/shop-owner.png)

**Issuer portal (Vouch)**: merchants, credentials, account changes, place reports.

![Issuer portal](docs/screenshots/issuer-portal.png)

**Sign-in page**: the three parts, with one-click demo users.

![Sign-in page](docs/screenshots/home-login.png)

**Sandbox UPI**: a demo UPI app with a pretend bank account, so the whole loop runs without real money.

<p align="center"><img src="docs/screenshots/sandbox-upi.png" alt="Sandbox UPI" width="300"></p>

### Brand and investor deck

| Verified | Not confirmed | Caution | Stop advised |
|:---:|:---:|:---:|:---:|
| <img src="design/brand/png/state-verified-512.png" width="96"> | <img src="design/brand/png/state-unverified-512.png" width="96"> | <img src="design/brand/png/state-caution-512.png" width="96"> | <img src="design/brand/png/state-stop-512.png" width="96"> |

| | | | |
|:---:|:---:|:---:|:---:|
| ![Slide 1](deck/render/render.001.png) | ![Slide 2](deck/render/render.002.png) | ![Slide 3](deck/render/render.003.png) | ![Slide 4](deck/render/render.004.png) |
| ![Slide 5](deck/render/render.005.png) | ![Slide 6](deck/render/render.006.png) | ![Slide 7](deck/render/render.007.png) | ![Slide 8](deck/render/render.008.png) |

Full deck: [`deck/GuidedTrustLayer-Investor-Deck.pptx`](deck/GuidedTrustLayer-Investor-Deck.pptx). Brand files: [`design/brand`](design/brand), logo explorations: [`design/logo`](design/logo).

---

## How one payment flows

1. **Capture**: Scan & Pay (camera) or Tap to Pay (NFC tag carrying the same `upi://pay` link; Web NFC on Android Chrome, simulated taps elsewhere), or type a UPI ID.
2. **Intent**: what it's for and how much (optional, voice works).
3. **Verify**: the server checks registry, place and situation and signs the verdict (Verified / Not confirmed / Caution / Stop).
4. **Hand-off**: amount and payee are locked; the phone's own UPI app opens (`upi://pay` deep link) and the PIN is typed there.
5. **Envelope**: every payment keeps a sealed, signed envelope with the gateway details (UTR, reference, status, reconciliation).
6. **Report**: one tap sends the envelope, the warning shown and the evidence hash to the bank fraud desk and a pre-filled 1930 complaint (simulated), with Call 1930 and cybercrime.gov.in links.

Light and dark themes follow the phone. For a projector, open **`#/stage`**: the payer phone beside the bank, shop and issuer consoles, so one action (a swapped sticker, a revoked shop, a bank risk flag) visibly reaches every screen. The five-minute demo script is in [`JUDGES_BRIEF.md`](JUDGES_BRIEF.md).

## Apps and demo users

| App | URL | Demo user |
|---|---|---|
| Payer (mobile) | `#/` | asha, lakshmi (or no sign-in); sign in at `#/login` |
| Trusted person (same payer app: requests appear on Home) | `#/` | ravi (for asha), meera (for lakshmi) |
| Shop owner (incl. Money in → link bank account: every UPI payment from any app in one list, simulated Account Aggregator) | `#/merchant` | kirana, carpark, tiffin |
| Issuer portal | `#/issuer` | bmta, acquirer, greenview |
| Bank trust desk (incl. Intelligence: risk feed in, DPIP-style signals out, business case, AI case notes) | `#/bank` | bankadmin |
| Stage view (projector) | `#/stage` | signs each pane in by itself (payer = asha, Trusted person tab = ravi) |
| Sandbox UPI | `#/sandbox` in a browser; its own launcher icon in the APK | no sign-in; demo PIN of your choice |

All demo users share the test password in `seed/scenes.json` (`demo_password`). The home page has one-click "Open as demo user" buttons.

---

## Architecture

```
 Payer phone (React + Capacitor)       Shop owner / Issuer / Bank consoles (React)
   │  QR text, intent, context            │  role-based sessions
   ▼                                      ▼
 FastAPI  ── decision engine (pure function, rules R1–R9 + R1b)
   │      ── registry: issuers → merchants → outlets → destinations → credentials
   │      ── issuance (Ed25519, one key per issuer)    ── intent parser (voice or text)
   │      ── payments: intent envelope, holds           ── mock PSP + webhook + reconciliation
   │      ── evidence packs, AI case notes              ── hash-chained audit log
   │      ── voice verdicts (Sarvam, optional)          ── fraud reports (bank + 1930, simulated)
   ▼
 SQLite (default) or PostgreSQL via DATABASE_URL
```

- **Every trust answer is signed** (Ed25519 over canonical JSON) and checked in the browser with the pinned public key before "signed ✓" is shown.
- **Credentials** are signed by each issuer's own key and count only while the issuer is accredited and the credential is unexpired and unrevoked.
- **Location never leaves the phone**: the phone sends two booleans ("at a registered shop", "QR registered here").
- **UPI QR signatures** cannot be verified by a third-party app, so we never claim they are.

Details: [`ARCHITECTURE.md`](ARCHITECTURE.md) (system, data, API, security, AI). Plan: [`BOOTCAMP_PLAN.md`](BOOTCAMP_PLAN.md). Design: [`design/00-DESIGN.md`](design/00-DESIGN.md).

## Repository layout

| Path | What |
|---|---|
| `backend/app` | FastAPI app: `engine.py` (decision rules), `routers/` (customer, merchant, issuer, bank, intel), `services/` (payments, evidence, issuance, registry, intent, tts, casenote, aa, notify), `audit.py`, `signing.py` |
| `web/src` | React app: `apps/customer`, `apps/merchant`, `apps/issuer`, `apps/bank`, `apps/sandbox`, `Stage.tsx`, shared `ui/` and `lib/` |
| `web/android` | Capacitor Android app (payer app + Sandbox UPI, native UPI hand-off plugin) |
| `seed` | Demo data, printable QRs, live-shop and reset scripts |
| `tests` | Backend tests (engine rule table, API, payments, audit) |
| `design` | Design docs, brand system, logo explorations |
| `deck` | Investor deck source, art and rendered slides |
| `docs/screenshots` | The screenshots in this README |
| `reports`, `research_notes` | Research on digital-arrest scams and a call-aware authentication layer |
| `ELEVATOR_PITCH.md`, `PITCH_SHEET.html`, `JUDGES_BRIEF.md` | Pitch material |

---

## Research: digital-arrest scams

The next layer under study: making a live scam call part of payment authentication, aimed at "digital arrest" and authority-impersonation scams (callers posing as RBI, CBI, police, customs or TRAI who demand payment).

- Report: [`reports/Digital arrest voice auth layer.md`](reports/Digital%20arrest%20voice%20auth%20layer.md): scam anatomy and scale, every Indian and global defense and its gap, the technical options on Android and iOS, Indian law (DPDP Act, interception, Play policy), a proposed Call-Context Authentication Factor, and the regulatory path to make it a mandate.
- Precision design: [`reports/High precision scam lock engine.md`](reports/High%20precision%20scam%20lock%20engine.md): signals, base rates and how to prove 95% precision before a lock goes live.
- Prior art: [`reports/Indian prior art scam call lock.md`](reports/Indian%20prior%20art%20scam%20call%20lock.md): every Indian and global feature close to the call lock, and what is new in ours.
- Notes and fact checks: [`research_notes/Digital arrest voice auth layer`](research_notes/Digital%20arrest%20voice%20auth%20layer): source notes, a source-by-source check of all 72 citations (`verification_batch_1–3.md`), a feature-by-feature comparison with existing products (`feature_vs_existing_tech.md`) and an Android/iOS API feasibility check (`android_api_feasibility.md`). Corrections from the fact checks are not yet folded into the report; read them together.

---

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

Open `https://<laptop-ip>:5173` on the phone (same Wi-Fi; accept the self-signed certificate once; HTTPS is needed for camera, microphone and WebCrypto). For desktop-only testing, `GTL_HTTP=1 npx vite --port 5174` serves plain HTTP (passkeys and Touch ID work on `localhost` over HTTP). Main demo pages: `/#/stage` (every scenario with the bank and shop consoles) and `/#/lock-demo` (Asha's and Ravi's phones side by side for the call lock).

Printable demo QRs: `backend/.venv/bin/python seed/make_qrs.py`, then print `seed/qr/sheet.html`.

PostgreSQL: `docker compose up` (API on :8000, web on :5173). Not yet run end to end; SQLite is the tested path.

Tests: `backend/.venv/bin/pytest -q tests` (169 tests). Type check: `cd web && npx tsc`. Browser end-to-end test of the call lock: see [Digital-arrest call lock](#digital-arrest-call-lock).

## Android app (APK) for the judges

The APK is the payer app. It talks to the backend on your laptop over Wi-Fi.

1. Laptop and phone on the same Wi-Fi or phone hotspot. Find the laptop IP: `ipconfig getifaddr en0`.
2. Run the API on the network (not only localhost):

```bash
cd backend && .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
```

3. Install the APK on the phone (`apk/GuidedTrust-final.apk` when built locally; `apk/` is not in git) (allow "install unknown apps"). If the laptop IP changed since the build, set it in the app: Profile → Server → `http://<laptop-ip>:8000`.
4. Rebuild after code changes: `cd web && VITE_GTL_SERVER=http://<laptop-ip>:8000 npx vite build && npx cap sync android && cd android && ./gradlew assembleDebug` (needs JDK 21+, e.g. Android Studio's bundled one as JAVA_HOME).

**The call lock on phones.** The app has no scenario list (it looks like a real payment app); the lock is triggered by the real situation. On Asha's phone: be on a real call, pay a new payee such as `cbi.verify.cell@demo` ₹10,000 or more, and add one scam sign (tap "An officer or bank asked me to pay", then "Yes, they did"; or share the screen). Ravi's phone (Android 11+, a fingerprint enrolled) gets the pop-up. The phone senses the hang-up itself. For a reliable stage demo use `/#/lock-demo` in a laptop browser.

**Real payment (LIVE shop).** `backend/.venv/bin/python seed/add_live_shop.py <your-real-upi-id> "Team Aegis Stall"` registers a real UPI ID as a verified shop and writes `seed/qr/live_shop.png`. In the APK, "Open UPI app" hands the locked amount to GPay/PhonePe/Paytm/BHIM; the PIN is typed there and **real money moves**. Test with ₹1. Some UPI apps refuse payments started by other apps to personal UPI IDs; if one refuses, try another app or a merchant UPI ID. Run `seed.py` again and the live shop is gone (re-add it).

**Fraud report e-mail.** Copy `backend/.env.example` to `backend/.env`, put in your Gmail address and a Gmail App Password (Google Account → Security → 2-Step Verification → App passwords), restart the API. Reports then arrive in that inbox, standing in for the bank fraud desk and 1930.

Between demo runs: the stage view's **Reset demo** button (or `backend/.venv/bin/python seed/reset_demo_moments.py`) clears bank risk flags and re-issues shops revoked during the demo, keeping history.

**Natural voice.** Verdicts are read aloud with the phone's own voice. For a natural human voice in Indian English, Hindi and Kannada (and the only voice in the Android app, whose web view has no speech), add `GTL_SARVAM_API_KEY=<key from sarvam.ai>` to `backend/.env` and restart the API. Optional: `GTL_SARVAM_SPEAKER` picks the voice. Only the verdict line is sent, never the payer's identity or location.

## Digital-arrest call lock

Banking apps warn during a call, but the warning can be tapped past while the "officer" is still talking. This lock has no button on the payer's phone.

**When it fires (rule R2a, `backend/app/engine.py`).** Built for precision: a call alone never locks. A lock needs all four of:
- **call context:** on a call, sharing the screen, a call that ended under 30 minutes ago, or a payee first entered during a call in the last 72 hours (so "hang up, wait, then pay" doesn't escape it);
- **a new account:** not an established payee. The server decides this from history, not the phone: a payment made off any call more than a day ago, or an issuer-verified shop, makes a payee established. Tranches paid during a scam never count;
- **₹10,000 or more;**
- **one scam pattern:**
  1. the payer confirms twice (tap, then "Yes") that police, CBI, RBI, customs, a court or a bank asked for this, and the payee is not a government account;
  2. the screen is shared or recorded, or a remote-control app (AnyDesk, TeamViewer...) was installed in the last 24 hours, during a live call;
  3. a pause told them to hang up, and they tried again while still on the call.

Everything else that looks like coaching gets the 30-second pause (R2): a new account on a call with more than ₹5,000, an internet call, screen sharing or an officer claim. After the pause they can pay, except that ₹10,000 or more while still on the call locks (pattern 3). Each pattern is meant to be proven at 95% precision in shadow mode before it locks for real: see `reports/High precision scam lock engine.md`.

**What happens.** STOP, read aloud in English, Hindi or Kannada: no police, CBI or RBI officer asks for money on a call, and "digital arrest" does not exist. There is no "Pay anyway". The lock opens only when all three of these are proven:

1. **The call has ended.** The Android app reads the phone's audio mode (metadata only, no audio, no phone permission). The server refuses to approve while the phone reports a call. The trusted person can also confirm it: after ringing the payer themselves, Ravi taps "Asha has hung up. I called them myself", which ticks her first step (if her phone later sees the call again, the lock goes back to "on the call").
2. **The trusted person approved with their fingerprint or face, on their own phone.** A tap is not enough:
   - **Enrol once.** Ravi's phone makes a P-256 key that only signs after a fingerprint or face check, and the private key never leaves the phone. In a browser this is a passkey (WebAuthn, e.g. Touch ID). In the Android app it is an Android Keystore key unlocked by BiometricPrompt. The server stores only the public key.
   - **Approve.** The server sends a one-time challenge, valid for 2 minutes, that names this lock, the amount and the payee. Ravi's phone shows the payment, checks his fingerprint, and signs. The server verifies the signature against his enrolled key, plus the passkey's "user verified" flag and signature counter.
   - **Why it holds.** Ravi's password alone can't approve. Neither can someone else's phone, an old signature, or Asha herself.
   - **One key per device.** Each phone or browser keeps its own key (up to 5 per person); setting up a second device never switches off the first. Stop and Approve always show; a device with no key of its own sets one up on the first tap (one fingerprint to set up, one to decide). In a browser the key is bound to the device's own sensor (Touch ID), so Chrome does not offer to save it elsewhere.
   - **Keys need time.** A new or replaced key can't approve for 24 hours, so someone who steals Ravi's password can't enrol their own fingerprint. The demo sets this to 0 with `GTL_APPROVER_KEY_COOLING_S`.
3. **They actually spoke.** After approving, Ravi's screen shows a 4-digit code that only he sees. He calls Asha and reads it out, and she types it to unlock. Five wrong codes close the lock.

**Unlocking frees the account; the blocked payment never goes out.** After the code, Asha's phone says the payment was cancelled and her account is free again, then returns to Home by itself: no "Continue to pay". The server refuses that payment (`LOCKED_PAYMENT_CANCELLED`). If it really was genuine she starts a new payment: for one hour after Ravi's approval, and only off any call, that payee does not lock again; on a call it still locks, so a replayed scam stops.

**A lock holds the whole account.** While any lock is open (on the call, waiting for the trusted person, approved but the code not typed, cooling off, or for 30 minutes after a stop), no payment leaves the account, even to a verified shop (`ACCOUNT_ON_HOLD`). Scammers often push a second account straight after the first is stopped.

Saying **stop** needs the same fingerprint, so someone who stole the trusted person's login cannot answer for them either way. Stop works even while the payer is still on the call. The decision is inside the signed statement (`gtl-approve|…` or `gtl-decline|…`), so a fingerprint given to stop can never be reused to say yes.

**Choosing the trusted person.** Profile → Trusted person: type their username and tap "Ask them". They accept on their own phone (a pop-up and a card on their Home). The new person can decide only 24 hours after accepting; until then the old one still decides and sees the change coming, so a scammer on the line gains nothing by being named. The payer sees "waiting" or "can decide from …" and can cancel. The seeded pairs (Asha → Ravi, Lakshmi → Meera) work straight away. API: `GET/POST /api/trusted-person`, `POST /api/trusted-person/cancel`, `POST /api/trusted-person/requests/{id}`.

With no trusted person, the lock lifts 24 hours after the call ends (`GTL_LOCK_COOLING_S`): minutes are easy for a scammer to wait out. A newer check by the same payer replaces their older open lock. Every step goes into the tamper-evident audit log, and the approval proof (statement, signature, key) goes into the signed payment envelope (`call_lock.approval_proof`), so a bank or the 1930 helpline can see who released the lock and for which exact payment.

| Piece | Where |
|---|---|
| Rule and tests | `backend/app/engine.py` (R2a), `tests/test_engine.py` T05–T06, T19–T26, L01–L10 |
| Lock, call state, approvals API | `backend/app/routers/lock.py`: `GET /api/locks/mine`, `GET /api/locks/{id}`, `POST /api/locks/{id}/call-state`, `POST /api/locks/{id}/callback`, `POST /api/locks/{id}/ask-again`, `GET /api/approvals`, `POST /api/approvals/{id}/call-ended`, `POST /api/approvals/{id}/challenge`, `POST /api/approvals/{id}`, `POST /api/approvals/{id}/reopen`, `POST /api/approver-keys/begin`, `POST /api/approver-keys` |
| Fingerprint proof check | `backend/app/services/approval_proof.py` (passkey and Android Keystore signatures), `web/src/lib/approverKey.ts`, `web/android/.../ApproverKeyPlugin.java` |
| Enforcement | `backend/app/services/payments.py` (`CALL_ACTIVE`, `LOCK_ACTIVE`, `LOCK_DECLINED`, `LOCKED_PAYMENT_CANCELLED`, `ACCOUNT_ON_HOLD`, `AMOUNT_REQUIRED`) |
| Android call sensing | `web/android/.../CallContextPlugin.java` (audio mode, last call end, Android 15+ screen recording), `web/src/lib/callctx.ts` |
| Payer and trusted-person screens | `web/src/apps/customer/Lock.tsx` |

**End-to-end test.** `node web/e2e/lock.e2e.mjs http://localhost:5175` drives the lock, fingerprint stop/reopen/approve, Ravi confirming the call ended, the call-back code, the return to Home with the blocked payment refused, Ask again, scene 10, a second device and choosing a trusted person (accept and decline) in headless Chrome with virtual fingerprint sensors; it prints PASS/FAIL per step (37 steps). Point it only at a throwaway backend seeded with `seed/seed.py` and started with `GTL_APPROVER_KEY_COOLING_S=0` (its Vite proxied there: `cd web && GTL_HTTP=1 GTL_API=http://localhost:8001 npx vite --config vite.e2e.config.ts --port 5175`, which keeps its own module cache so it never disturbs the dev server on :5174).

**Regulation.** RBI's Authentication Directions 2025 already let a bank add risk-based checks like this on top of two-factor authentication. RBI's November 2026 draft (Trusted Person Mechanism and Stop Switch, from July 2027) matches the consent, 24-hour wait and no-balances parts; it differs on the trigger (a customer-set amount, not a scam call), excludes UPI, and cancels a payment the trusted person does not answer within an hour. Prior art in India and abroad: [`reports/Indian prior art scam call lock.md`](reports/Indian%20prior%20art%20scam%20call%20lock.md).

Voice navigation ("pay 240 to …" by voice) is in the code but switched off in the app for now.

Limits of the prototype:
- The server trusts the phone's call reports; Play Integrity attestation is the next step.
- Passkeys are accepted with attestation "none", and Android keys without checking the Key Attestation chain.
- Passkeys work on `localhost` out of the box; for a deployed host, add it to `GTL_WEBAUTHN_RP_IDS`.
- The Kannada and Hindi wording needs a native-speaker check.

---

## The 24 demo scenarios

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
| 10 | On a call, someone coaching you (Kannada) | ₹25,000 to a new account on a call: a 30-second pause that says hang up first. Pay while still on the call and it locks |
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
| 22 | "CBI officer" on a WhatsApp video call | Locked: hang up, Ravi (Trusted person tab) approves with his fingerprint, he reads Asha a code, she types it |
| 23 | "Hang up and pay now", 2 minutes later | A pause: the call just ended. ₹8,000 is under ₹10,000, so it never locks |
| 24 | Caller asks you to share your screen | Locked: new account, ₹25,000, screen shared on a live call |

Every check and payment is recorded with its evidence pack and audit trail (bank trust desk → Shop files: one file per shop with its checks, payments, owner and status; Network → Audit log).

## Deploy online
Render (app + API) and Supabase (database): see [DEPLOY.md](DEPLOY.md).
