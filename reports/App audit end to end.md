# Guided Trust Layer: end-to-end app audit

Date: 5 Dec 2026. Branch `team-push` (581fc25). Sources merged: backend audit (B-ids), frontend audit (F-ids), Android and deploy audit (A/D/K/P/C/H-ids), end-to-end API run (E2E #n), product review, and checks the coordinator ran in the browser and by reading code.
Paths are relative to the repo root. `backend/app/...` is shortened to `app/...` and `web/src/...` to `src/...` where the context is clear.

Evidence labels:
- **Confirmed by run**: reproduced by a test, script or browser session.
- **Confirmed by reading**: the full code path was read; not executed.
- **Plausible**: the code allows it; whether it happens depends on a device, network or data.

---

## 1. Verdict

The core engine works: 100 backend tests pass, `tsc` is clean, the production build succeeds, and the E2E run passed 405 of 422 checks, with all 21 demo scenarios giving the expected verdict and every signature verifying. The weak part is everything around the verdict: **who is allowed to say a payment succeeded**, and **who can sign in to the public site**. Today a payer, a merchant or any anonymous caller can make a payment look "paid, confirmed by the provider", and anyone who opens the public URL is signed in as the bank admin or an issuer.

Counts after de-duplication: **3 Critical, 10 High, 20 Medium, 29 Low (62 entries)**. 6 items were dropped or reclassified.

Fix these 5 before the next demo:
1. **BUG-03 + BUG-02**: one "public mode" flag that turns off demo auto-login, the one-tap "Open as" buttons, and unauthenticated `/api/psp/simulate` on the deployed URL.
2. **BUG-01**: the phone's "Yes, paid" must never write `psp_status`; the merchant screenshot check must require a signed, MATCHED PSP event (this also removes the 500).
3. **BUG-07**: re-running the same scenario does nothing (seen in the browser every time). 3-line fix.
4. **BUG-06**: `X-Frame-Options: DENY` blanks the Stage view whenever FastAPI serves the page (Render). Change to `SAMEORIGIN`.
5. **BUG-04**: a check made without an amount approves any amount with no rules applied; this is the normal web flow for static QRs.

Also before the demo (no code): press "Reset demo" (BUG-62), pin Python dependencies (BUG-32), and decide about the real UPI handle in the public repos (BUG-33).

---

## 2. What works (verified)

- Backend: 100 tests pass. Frontend: `tsc` clean; production build OK (one 554 kB chunk, BUG-45).
- All 21 scenarios return the expected verdict through the API, and every signed answer verifies: directory, checks, approve, envelope, evidence pack, merchant credits, merchant/me (E2E #1-#62).
- Role access control: every cross-role and anonymous request in the 200+ row access matrix got 401/403 as expected (E2E roles/access rows).
- Payment controls that work as designed: `409 HOLD_ACTIVE` during the 30 s hold, `409 CHANGE_VOIDS_APPROVAL` on a changed amount, `409 ALREADY_APPROVED` on a sequential second approve, `409 CHECK_EXPIRED` after 5 min, override recorded after the hold.
- Reconciliation: MATCHED, PENDING, REVERSED, MISMATCH (other VPA, over-amount), PARTIAL, UNVERIFIED (unknown `tr`, late event). Forged signatures are rejected (`sig_valid:false`, payment unchanged). Duplicate signed events are idempotent.
- A payer "cancelled" does not overwrite a PSP-confirmed success.
- Sandbox UPI: account creation, PIN check, pay reconciles the guided payment to MATCHED; NaN, Infinity, negative, zero, over-limit and text amounts are rejected.
- The real demo database's audit chain verifies intact.
- No keys, `.db`, `.apk`, `.env` or tokens are tracked in git, now or in history.
- JS ↔ Android plugin method names and arguments match; WebView debugging is off in release builds; CORS default matches the app origin; bearer tokens, not cookies.
- AI case notes send only the masked VPA and facts to Claude, with a template fallback.
- No UPI PIN is ever typed in the payer app.

---

## 3. Bugs and errors, ranked

### 3.1 Summary table

| ID | Sev | Area | Title | Sources | Evidence |
|---|---|---|---|---|---|
| BUG-01 | Critical | Payments | Payer's self-reported "success" overwrites PSP status; merchant screenshot check then says "confirmed by the provider" (or 500s) | B1 = A2 = F11 | Run |
| BUG-02 | Critical | Payments / Auth | `/api/psp/simulate` needs no login and signs with the real mock-PSP key | B2 = D1 (part) = E2E #299, #300 (summary #2); P2 | Run |
| BUG-03 | Critical | Deploy / Auth | Public URL signs anyone in as bank admin, issuer or shop owner (demo password in the JS bundle) | D1 = B10 = F12 | Reading |
| BUG-04 | High | Payments | A check with no amount approves any amount; amount rules never run | B4 = F6; E2E #70 (info) | Run |
| BUG-05 | High | Payer app | Failed or missing signature still shows green VERIFIED; UPI deep link opened unchecked | F1 (1-3); product claim 17 | Reading |
| BUG-06 | High | Deploy | Stage view iframes are blank when FastAPI serves the page (`X-Frame-Options: DENY`) | D2 | Run |
| BUG-07 | High | Payer app / demo | Clicking the same scenario again only returns the phone to home | F2 | Run (browser) |
| BUG-08 | High | Payments | A signed success that is MISMATCH / PARTIAL / late still sets `psp_status = success` | B3 | Run |
| BUG-09 | High | Payer app | Offline mode latches on, blocks payment until reload, and shows VERIFIED from a stale or unverified list | F3; product claim 12 | Reading |
| BUG-10 | High | Privacy / Auth | Merchants receive anonymous payers' payment ids, can read their call context and hijack their fraud report | B6 | Run |
| BUG-11 | High | Payments | An unsigned webhook can claim an `event_id` first, so the genuine PSP event is dropped | B7 = E2E #79 (summary #3) | Run |
| BUG-12 | High | Backend / Audit | Concurrent writes cause mass 500s ("database is locked") and a forked audit chain ("tampering" alarm) | B5 | Run |
| BUG-13 | High | Android | Sandbox UPI answers any app's real UPI request with `Status=SUCCESS` | A1 | Reading |
| BUG-14 | Medium | Payments | Two payments per check under concurrent approve | B8 | Run |
| BUG-15 | Medium | Issuer | `replace-plate` re-activates a revoked credential | B11 = E2E #148 (summary #5) | Run |
| BUG-16 | Medium | Payments | Out-of-order PSP events overwrite final states (success after reversal) | B12 = E2E #77 (summary #4) | Run |
| BUG-17 | Medium | Backend | Malformed webhook bodies give 500 (type confusion, 100k-deep JSON, no size limit; Postgres length errors) | B14 = E2E #370-#380, #422 (summary #1) = P1; B19 (body size) | Run |
| BUG-18 | Medium | Security | Login and API rate limits bypassed by spoofing `X-Forwarded-For`; limiter memory unbounded | B9 = D3 | Run |
| BUG-19 | Medium | Merchant | Anyone can flood a shop with false "wrong place" alerts via anonymous `/place-report` | B19 (part); product claim 5 | Reading |
| BUG-20 | Medium | Payer app | Hand-off screen traps the payer if the network call fails | F5 | Reading |
| BUG-21 | Medium | Backend | SQLite write lock held during an e-mail send of up to 20 s | B13 | Reading |
| BUG-22 | Medium | Payer app | Blank screens: no error boundary, non-JSON 200 crashes, blank page during cold start, corrupt local history | F9, F24 | Reading |
| BUG-23 | Medium | Deploy / Crypto | Pinned public key can drift between laptop, Render and APK, so every signature shows FAILED | K1 | Reading |
| BUG-24 | Medium | Android | Cleartext HTTP allowed in every build; server override persists | A3 (= F1 part 4) | Reading |
| BUG-25 | Medium | Payer app | False "wrong place" warnings: first matching circle, not nearest; GPS accuracy ignored | product claim 4 | Reading |
| BUG-26 | Medium | Engine | Intent parser misreads common phrases ("coffee 50" → fees; "2 kg … 150" → ₹2) | B15 | Run |
| BUG-27 | Medium | Payer app | Hold countdown uses the phone clock; 1.5 s unlock for CAUTION/STOP missing | F7 | Reading |
| BUG-28 | Medium | Payer app | "They said stop" and "Don't pay" outcomes are never recorded | F8 | Reading |
| BUG-29 | Medium | Payer app | Previous verdict's voice plays on the next screen; Replay overlaps clips | F10 | Reading |
| BUG-30 | Medium | Android | Voice-input button shown in the app but cannot work | A4 | Plausible |
| BUG-31 | Medium | Deploy | `create_all` with no migrations against the persistent Supabase DB | P3 | Reading |
| BUG-32 | Medium | Deploy | Python dependencies unpinned; Render builds not reproducible | C1 | Reading |
| BUG-33 | Medium | Privacy | A real UPI handle is committed in `seed/qr/live_shop.png` and pushed to two public repos | H1 | Reading |
| BUG-34 | Low | Crypto | Python and browser canonical JSON differ for some floats (latent) | B16 = F4 = E2E #98 (summary #6) | Run |
| BUG-35 | Low | Auth | Login timing reveals which usernames exist | B17 | Run |
| BUG-36 | Low | Bank | Negative `limit` returns the whole table (SQLite) or 500 (Postgres) | B18 | Run |
| BUG-37 | Low | Parsing | Unicode digits in QR `am` and `am=1e3` in Sandbox UPI are accepted | E2E #317, #108 (summary #7) | Run |
| BUG-38 | Low | Backend | `register-issuer` is unauthenticated, writes a key file per call, races on username; leftover test keys | B19 | Reading |
| BUG-39 | Low | Android | The APK handed out is a debug build | A5 | Reading |
| BUG-40 | Low | Android | A malicious UPI app can crash the app via the activity result | A6 | Reading |
| BUG-41 | Low | Android | `allowBackup=true`; unused FileProvider exposes external storage root | A7 | Reading |
| BUG-42 | Low | Web | Sandbox route computed once at load, not on hash change | coordinator | Run (browser) |
| BUG-43 | Low | Payer app | Hand-off screen polls every 2 s with no stop or backoff | coordinator | Observed |
| BUG-44 | Low | Performance | Consoles poll heavy endpoints every 4-8 s, even hidden; requests can pile up | P1 (frontend), F16 | Reading / Plausible |
| BUG-45 | Low | Performance | Single 554 kB JS chunk for every role | P2 (frontend), coordinator | Run |
| BUG-46 | Low | Payer app | Receipt never refreshes from "Waiting for your bank" | F21 | Reading |
| BUG-47 | Low | Merchant | Change-account form submits the retired VPA after an approved change | F15 | Reading |
| BUG-48 | Low | Issuer | Place-report time renders as a malformed ISO string | F13 | Reading |
| BUG-49 | Low | Payer app | "Protected this week" counts all stored checks | F14 | Reading |
| BUG-50 | Low | Web | Unhandled rejections on click handlers; `openPrintable` ignores the configured server | F17, F18 | Reading |
| BUG-51 | Low | Web | Evidence HTML opened as a same-origin blob without `noopener` | F19 | Reading |
| BUG-52 | Low | Payer app | Scan and NFC accept any text; repeat NFC reads fire twice | F20 | Reading |
| BUG-53 | Low | i18n | Kannada scenario: hold sheet and buttons stay English | F22 | Reading |
| BUG-54 | Low | Accessibility | Modal sheets don't move or trap focus; hold countdown not announced | F23 | Reading |
| BUG-55 | Low | Payer app | Voice blob URLs never revoked | F25 | Reading |
| BUG-56 | Low | Dev setup | `vite.config.js` shadows `vite.config.ts`; docker-compose proxy broken | C2 | Run |
| BUG-57 | Low | Deploy | Missing `DATABASE_URL` on Render silently falls back to throwaway SQLite | C3 | Reading |
| BUG-58 | Low | Sandbox | Sandbox client has no cold-start retry | C4 | Reading |
| BUG-59 | Low | Deploy | Health check never touches the DB; no `pool_pre_ping` | C5, P4 | Reading |
| BUG-60 | Low | Repo | `.gitignore` gaps (`*.pem`, keystores, `web/.env*`, the live QR); `.env.example` incomplete | H2 | Reading |
| BUG-61 | Low | UI | Decorative line crosses "Opening your UPI app" heading in light theme | coordinator | Observed |
| BUG-62 | Low | Demo ops | Local demo DB has active bank risk flags; scenario 21 starts at STOP | E2E #57 (summary #8) | Run |

### 3.2 Detail

#### BUG-01 (Critical): the payer's "Yes, paid" becomes provider-confirmed success
- **Where:** `app/routers/customer.py:215-216` (`upi_result`); `app/routers/merchant.py:85-90` (`screenshot_check`); UI `src/apps/merchant/MerchantApp.tsx:337-344`, `src/lib/upi.ts:25-31`.
- **What's wrong:** `upi_result` overwrites `psp_status` whenever it is `approved|pending|cancelled|failed`, so a phone report of "success" replaces a signed PSP failure or pending. The merchant screenshot check matches `psp_status == "success"` and answers "Payment received and confirmed by the provider", which is the fake-screenshot fraud the feature exists to stop. When there is no PSP event (the real Android flow), it reads `hit.events[-1]` and returns 500. `txnRef` from the UPI app is never compared with the payment's `tr`.
- **Reproduce:** check genuine_kirana for ₹123.45 → approve → PSP `failure` → `POST /api/payments/{id}/upi-result {"status":"success","source":"payer"}` → `psp_status` is `success` → merchant screenshot-check for 12345 returns `found:true, source:"provider"`. With no PSP event, the same check returns 500.
- **Evidence:** Confirmed by run (backend `test_F2`, `test_F3`); confirmed by reading (coordinator).
- **Fix:** store the phone's report in its own column (`payer_status`) and never write `psp_status` from it. `screenshot_check` must require a signed success event with `recon_status == "MATCHED"` and read the UTR from that event.

#### BUG-02 (Critical): `/api/psp/simulate` is open to anyone
- **Where:** `app/routers/bank.py:176-183`.
- **What's wrong:** no auth. Anyone with a payment id (payer, merchant via BUG-10) can mint a PSP-signed success, failure or reversal with any amount or VPA. "Only a signed PSP event can mark a payment MATCHED" means nothing on the deployed API. On Postgres, an unbounded `amount_paise` also overflows `Integer` (P2).
- **Reproduce:** `POST /api/psp/simulate {"payment_id":"<id>","kind":"success"}` with no token, or another customer's token → 200, MATCHED.
- **Evidence:** Confirmed by run (E2E #299, #300; backend `test_F4`).
- **Fix:** `Depends(bank_only)` or refuse unless `GTL_DEMO_PSP=1`; add `le=10_000_000_00` to `amount_paise`. Sandbox UPI calls `payments.simulate` in-process and is unaffected.

#### BUG-03 (Critical for the public URL): anyone is signed in as bank, issuer or merchant
- **Where:** `src/App.tsx:12,42-47`; `src/Home.tsx:75`; `seed/scenes.json:3` (bundled into `dist/assets/index-*.js`); `render.yaml`; DEPLOY.md seeding.
- **What's wrong:** `?pane=issuer#/issuer` (or bank/merchant) auto-signs in with the shared demo password, and "Open as" buttons do the same. From there: register an attacker VPA at the live stall that takes real money (it shows green VERIFIED), accredit a self-registered issuer, push or clear risk flags, `demo-reset`, read every check, payment and evidence pack, and trigger report e-mails to the team inbox.
- **Reproduce:** open `https://<render>/?pane=issuer#/issuer`.
- **Evidence:** Confirmed by reading (not run against the live URL).
- **Fix:** gate auto-login and "Open as" behind a build flag (`VITE_GTL_DEMO_LOGIN`) that the Render build leaves off; seed `bankadmin` and issuer users with a password from an env var; on the server, refuse the demo password for bank/issuer roles when `GTL_DEMO_LOGINS=0`.

#### BUG-04 (High): a check without an amount approves any amount
- **Where:** `app/services/payments.py:28` (`if check.amount_paise and ...`); `app/engine.py:52` (`amt = i.amount_paise or 0`); `src/apps/customer/Signal.tsx:26,46-49,78-82`.
- **What's wrong:** if the QR has no `am` and the payer hasn't typed one, the engine runs with 0, so HIGH_AMOUNT, R2 (call + high amount) and R4 never fire, and no hold is set. The payer then types any amount on the verdict screen and the server accepts it with `user_override:false`.
- **Reproduce:** street_chai (no `am`), `call_active=true`, intent "food ≤ ₹50" → NOT CONFIRMED, no hold → approve ₹9,99,999 → 200. Same check with the amount gives CAUTION + 30 s hold.
- **Evidence:** Confirmed by run (backend `test_F1`; E2E #70).
- **Fix:** in `payments.create`, return `409 AMOUNT_REQUIRED` when `check.amount_paise is None`; the client re-runs the check with the typed amount. (Better: re-run `decide()` at approve time and refuse if the state changes.)

#### BUG-05 (High): signature failures don't stop anything
- **Where:** `src/lib/api.ts:48-51`, `src/lib/sig.ts:16-23`, `src/apps/customer/Signal.tsx:48-50,106`, `src/apps/customer/Flow.tsx:245,281,328`, `Envelope.tsx:53,117`, `bank/Evidence.tsx:58`.
- **What's wrong:** `sigOk === false` only changes a faint footer to "signature FAILED"; the green shield and "Continue to pay" stay. A response with `sig` removed makes `verifySigned` throw and return `null`, shown as "not checkable in this browser". The approve response's `upi_deeplink` is opened without checking it starts with `upi://pay?` or that `pa`/`am` match the signed envelope.
- **Reproduce:** proxy the phone (cleartext, BUG-24), rewrite `/api/checks` to VERIFIED and drop `sig`; rewrite `upi_deeplink` to another `pa`. The phone shows green and opens the attacker's payee.
- **Evidence:** Confirmed by reading (MITM not run).
- **Fix:** `verifySigned` returns `false` when `sig` is missing or not base64 (`null` only if Ed25519 is unavailable). Treat `false` as "Result could not be verified, don't pay". In the hand-off, verify `envelope_sig` and refuse a link whose `pa`/`am` differ from the envelope.

#### BUG-06 (High for the demo): Stage view blank on Render
- **Where:** `app/security.py:88`; `app/main.py:23,57`; `src/Stage.tsx:56-64`.
- **What's wrong:** the security middleware adds `X-Frame-Options: DENY` to every response, including the static `index.html`, so the four same-origin iframes in `#/stage` refuse to load. Works locally only because Vite serves the HTML.
- **Reproduce:** `GET /?pane=payer` through FastAPI → `X-Frame-Options: DENY`.
- **Evidence:** Confirmed by run (TestClient) and by reading.
- **Fix:** `"X-Frame-Options": "SAMEORIGIN"` (or CSP `frame-ancestors 'self'`).

#### BUG-07 (High for the demo): same scenario twice does nothing
- **Where:** `src/apps/customer/CustomerApp.tsx:114-127,139-142`; `src/Stage.tsx:33-38`.
- **What's wrong:** `play(s)` calls `home()` (`setScene(null)`) then `setScene(s)`; React batches both, the value is unchanged, the `[scene]` effect never fires, and the phone just goes home. Breaks the stage cues "Revoke, then run it again", "Push, and run it again" and "Reset demo".
- **Reproduce:** run scenario 1, then click scenario 1 again. Happens every time.
- **Evidence:** Confirmed in the browser.
- **Fix:** a run counter: `const [run, setRun] = useState(0)`, `setRun(r => r + 1)` in `play`, effect deps `[scene, run]`.

#### BUG-08 (High): a wrong or partial payment still counts as "success"
- **Where:** `app/services/payments.py:127-128`; `app/routers/merchant.py:85-87`; `app/services/aa.py:48`.
- **What's wrong:** any signed event copies its type into `psp_status`, even when recon is MISMATCH (money went to another VPA), PARTIAL (₹1 of ₹333) or late UNVERIFIED. The screenshot check and AA ledger trust `psp_status == "success"` and the approved amount, not the paid amount.
- **Reproduce:** simulate `success` with `vpa:"thief@demo", amount_paise:1` → MISMATCH, `psp_status success` → screenshot check for the full amount finds it.
- **Evidence:** Confirmed by run (backend `test_F4`).
- **Fix:** set `psp_status = "success"` only when recon is MATCHED, else `"exception"`. Filter screenshot check and AA on `recon_status == "MATCHED"`.

#### BUG-09 (High): offline mode sticks and over-trusts
- **Where:** `src/apps/customer/CustomerApp.tsx:50-54,80,150,199-217`; `src/ui/shell.css:46`; `src/lib/local.ts:27-28`.
- **What's wrong:** any failed `/directory` fetch or check error (including a Render cold start) sets `offline=true`; on a phone the only reset is hidden, so "Continue to pay" stays disabled until reload. Offline checks return green VERIFIED (also when location is unknown), ignore `expires_at` and revocations, and use a list whose signature failed or was never re-verified from `localStorage`.
- **Reproduce:** open the payer app on a phone with the API down, then bring it up: every check stays "Offline". Or plant `gtl.directory` in localStorage with `sigOk:true`, go offline → VERIFIED.
- **Evidence:** Confirmed by reading.
- **Fix:** force offline only on `navigator.onLine === false` or an explicit toggle; clear it on the next success. Cache raw `{result, sig}`, re-verify on load, reject if expired. Offline hits show "Listed, not live-checked" (CAUTION style), never VERIFIED.

#### BUG-10 (High): merchants can reach anonymous payers' data and reports
- **Where:** `app/routers/merchant.py:69-70,89` (return `payment_id`); `app/routers/customer.py:169-174` (`_own_payment`: anonymous = anyone with the id), `:231-232` (first report wins); `app/routers/bank.py:144-147` (evidence).
- **What's wrong:** `/merchant/credits` and `/merchant/screenshot-check` hand out payment ids. With an id the shop can read the payer's evidence (`call_active`, `screen_share`, intent), post `upi-result`, call `psp/simulate`, and file the only fraud report for that payment; the payer's later report returns the merchant's.
- **Reproduce:** backend `test_F9`: kirana reads `call_active=true`, files "customer happy, ignore"; the payer's "scam" report then returns reason "other".
- **Evidence:** Confirmed by run.
- **Fix:** return only `tr`/UTR to merchants. Give anonymous payments a separate `payment_token` returned only to the approving client. Accept reports only from the payer (or key them per reporter).

#### BUG-11 (High): forged webhook suppresses the real one
- **Where:** `app/services/payments.py:118-119`.
- **What's wrong:** de-duplication on `event_id` runs before signature verification, and unsigned events are stored. An attacker who guesses the next PSP event id posts an unsigned event first; the genuine signed event is then answered as a "replay" and dropped.
- **Reproduce:** unsigned `failure` with `event_id=X`, then signed `success` with `X` → response is the forged row, payment stays `approved`.
- **Evidence:** Confirmed by run (E2E #79, backend `test_F5`).
- **Fix:** verify first; dedupe only against `sig_valid=True` rows; store unsigned events under `unsigned:<uuid>`; on replay compare body hashes.

#### BUG-12 (High): concurrent writes break the API and the audit chain
- **Where:** `app/audit.py:27-34`, and every route that `flush()`es before `audit.record`.
- **What's wrong:** lock-order inversion between the process lock and SQLite's write lock gives "database is locked" 500s. If the lock isn't acquired in 10 s, `record` continues unlocked, two rows chain to the same `prev_hash`, and the bank console and every evidence pack show "audit chain intact: false" for good.
- **Reproduce:** 20 threads mixing place-reports, check+approve and failed logins → 43 of 66 requests 500; `verify_chain` = `(False, 17)`.
- **Evidence:** Confirmed by run on a temp DB (`test_conc.py`, `test_conc2.py`). The real demo DB's chain is intact.
- **Fix:** hash in a `before_commit` listener while holding the lock for the commit only; never continue unlocked; `BEGIN IMMEDIATE` on SQLite; `SELECT … FOR UPDATE` on a chain-head row on Postgres.

#### BUG-13 (High): Sandbox UPI says SUCCESS to real apps
- **Where:** `web/android/.../AndroidManifest.xml:29-47`; `UpiPlugin.java:59-68`; `src/apps/sandbox/SandboxApp.tsx:157-160`; `app/routers/sandbox.py:149`.
- **What's wrong:** `SandboxUpiActivity` is exported with a VIEW/BROWSABLE `upi://pay` filter, so it appears in the chooser for every app's UPI intent and returns a well-formed `Status=SUCCESS` with a plausible approval ref for demo money. If a judge picks "Always", every real UPI payment opens the sandbox.
- **Evidence:** Confirmed by reading.
- **Fix:** in `finishWithResult`, return `RESULT_CANCELED`/`Status=FAILURE` when `getCallingPackage()` is not this app; drop the BROWSABLE category.

#### BUG-14 (Medium): two payments for one check
- **Where:** `app/services/payments.py:34-35`; `app/models.py:149`.
- **What's wrong:** "one payment per check" is check-then-insert with no unique constraint. A double tap or retry can create two.
- **Reproduce:** 4 parallel approves per check → 15 of 15 checks got more than one payment (`test_F10`).
- **Evidence:** Confirmed by run.
- **Fix:** `unique=True` on `Payment.check_id`; catch `IntegrityError` → 409 `ALREADY_APPROVED`.

#### BUG-15 (Medium): revoked credential revived by "replace plate"
- **Where:** `app/routers/issuer.py:181-188` (`renew` at :174 has the check).
- **Reproduce:** revoke → renew 409 → replace-plate 200 `status:"active"`; the STOP payee shows VERIFIED again with no "reinstated" audit action.
- **Evidence:** Confirmed by run (E2E #148, `test_F8`).
- **Fix:** `if c.status == "revoked": raise 409`.

#### BUG-16 (Medium): PSP events applied in any order
- **Where:** `app/services/payments.py:127-128`.
- **Reproduce:** reversal then success → `recon MATCHED, psp success`.
- **Evidence:** Confirmed by run (E2E #77, `test_F6`).
- **Fix:** allow only approved→pending→success|failed and success→reversed; store other events but don't change status.

#### BUG-17 (Medium): malformed webhook bodies crash with 500
- **Where:** `app/routers/bank.py:186-190` (`body: dict`); `app/services/payments.py:112-125`; `app/signing.py` (`verify` catches only InvalidSignature/ValueError).
- **What's wrong:** `event` as string/list, `type` as list, `event_id` as object, `sig` as int, string `amount_paise` with a valid signature, and 100k-deep nested JSON all give 500. No request-size limit. On Postgres, over-length strings also 500.
- **Reproduce:** `POST /api/psp/webhook {"event":"x","sig":""}` → 500. 7 server 500s logged in the E2E run.
- **Evidence:** Confirmed by run (E2E #370-#380, #422; `test_F7`).
- **Fix:** a Pydantic `PspEventIn` model with types, `max_length`, `le` on amount and `extra="forbid"`; a body-size limit in the middleware.

#### BUG-18 (Medium): rate limits bypassed with a fake `X-Forwarded-For`
- **Where:** `backend/Dockerfile:21` (`--forwarded-allow-ips='*'`); `app/security.py:96`.
- **What's wrong:** uvicorn takes the leftmost XFF entry, which the client controls, so every request can claim a new IP. `_hits` grows without bound.
- **Reproduce:** with a limit of 2/min, same IP gets 401,401,429,429; spoofed XFF gets 401 ×6.
- **Evidence:** Confirmed by run (D3) and by reading uvicorn source (B9).
- **Fix:** key on the last XFF hop (Render's), or restrict `--forwarded-allow-ips`; prune empty deques.

#### BUG-19 (Medium): anyone can flood a shop with false alerts
- **Where:** `app/routers/customer.py:268-275`; `app/security.py:75-98`; `src/apps/customer/Signal.tsx:33-34`.
- **What's wrong:** `/place-report` needs no login and no check id, limited only per IP (which BUG-18 defeats). One client can keep every shop on ALERT.
- **Evidence:** Confirmed by reading.
- **Fix:** require the id of a real check that returned R3 for that outlet; dedupe per check and hour.

#### BUG-20 (Medium): hand-off screen can trap the payer
- **Where:** `src/apps/customer/CustomerApp.tsx:98-112`; `src/apps/customer/Flow.tsx:267,292`.
- **What's wrong:** `go()` sets `left.current` and `busy` before `onOutcome`; `outcome()` awaits `/psp/simulate` with no catch. If it rejects, the stage never reaches `receipt`, buttons stay disabled, and ✕ returns early.
- **Reproduce:** approve, take the API offline, tap "Paid".
- **Evidence:** Confirmed by reading.
- **Fix:** `try/catch` around the simulate call and `setStage("receipt")` in `finally`.

#### BUG-21 (Medium): one slow e-mail blocks every write
- **Where:** `app/routers/customer.py:250-254`.
- **What's wrong:** the fraud report is flushed (SQLite write lock held), then `notify.email_report` runs with 12-20 s timeouts; other writes wait and then fail.
- **Evidence:** Confirmed by reading (failure mode shown in BUG-12).
- **Fix:** commit first, send the e-mail via `BackgroundTasks`, update the status in a second short transaction.

#### BUG-22 (Medium): blank screens
- **Where:** `src/App.tsx:35-37`; `src/lib/api.ts:40-42`; `src/apps/customer/Signal.tsx:18`; `src/apps/customer/Tabs.tsx:39`.
- **What's wrong:** a 200 with a non-JSON body (captive portal) becomes `{}` and `Signal` throws on `signal.state`; no error boundary around the payer app, so it goes white. `App` renders nothing until `me()` settles, which on a sleeping Render instance can take 90 s. A corrupt `gtl.activity` value blanks Home and History.
- **Evidence:** Confirmed by reading; triggers depend on network (Plausible).
- **Fix:** throw in `call()` on non-JSON 200 and in `signed()` when `result` is missing; wrap `CustomerApp` in the existing `Guard`; show "waking the server"; use `read()` from `lib/local.ts` in `activity()`.

#### BUG-23 (Medium): pinned key drift
- **Where:** `app/signing.py:42-57`; `seed/seed.py:72-75`; `src/lib/pubkey.ts`.
- **What's wrong:** every seed run rewrites the committed `pubkey.ts` with whatever key that machine's DB holds. A teammate's local seed, committed, makes the Render build and APK pin a key the Supabase server doesn't have, so every envelope says "signature FAILED". The APK can also point at either server.
- **Evidence:** Confirmed by reading.
- **Fix:** Supabase `srv-1` is canonical; seed writes `pubkey.ts` only for Postgres; export that PEM to laptops. Optionally show the key fingerprint on `/api/health` and warn on mismatch.

#### BUG-24 (Medium): cleartext traffic everywhere
- **Where:** `web/android/.../res/xml/network_security_config.xml:4`; `capacitor.config.json:5-6`; `src/lib/api.ts:12`; `src/apps/customer/Tabs.tsx:101`.
- **What's wrong:** cleartext is allowed for every host in release builds too; bearer tokens and sandbox PINs travel in clear on venue Wi-Fi; a `gtl.server` override in localStorage survives upgrades, so an APK switched to Render keeps calling an old laptop IP. Enables the MITM in BUG-05.
- **Evidence:** Confirmed by reading.
- **Fix:** restrict cleartext with `<domain-config>` to the demo LAN, or drop it once Render (HTTPS) is the default; show the active server on screen.

#### BUG-25 (Medium): false "wrong place" in dense markets
- **Where:** `src/lib/local.ts:41-48`.
- **What's wrong:** `nearestOutlet` returns the first circle that contains the fix, not the nearest, and ignores `coords.accuracy`. With overlapping circles, a genuine QR at shop B reads as "registered at A, not here": false CAUTION plus a false alert to B.
- **Evidence:** Confirmed by reading.
- **Fix:** pick the minimum distance among containing circles; return "" (place unknown, no warning) when accuracy exceeds the radius.

#### BUG-26 (Medium): intent parser misreads common phrases
- **Where:** `app/services/intent.py:24-25`.
- **What's wrong:** substring category match and first-number-wins: "coffee 50" → `fees` (false CATEGORY_MISMATCH at a food shop); "current bill 900" → `rent`; "2 kg vegetables for 150 rupees" → max ₹2 (false AMOUNT_ABOVE_INTENT).
- **Evidence:** Confirmed by run (`test_F11`).
- **Fix:** whole-word matching; prefer numbers next to ₹/rs/rupees; skip numbers followed by units.

#### BUG-27 (Medium): hold countdown and unlock timing
- **Where:** `src/apps/customer/Signal.tsx:20-29,90,95`.
- **What's wrong:** `hold_until - Date.now()` mixes server and phone clocks; a fast phone enables "Pay anyway" early (server then answers 409), a slow one over-waits. The ring is hard-coded to 30 s. The spec's 1.5 s unlock delay for CAUTION/STOP is missing.
- **Evidence:** Confirmed by reading; clock skew Plausible.
- **Fix:** count down `Date.parse(hold_until) - Date.parse(issued_at)` from receipt time; add a 1.5 s minimum for warnings.

#### BUG-28 (Medium): heeded warnings are never recorded
- **Where:** `src/apps/customer/Signal.tsx:118`.
- **What's wrong:** "They said stop" and "Don't pay" unmount the screen without sending anything, so the evidence and the bank's "warnings payers acted on" undercount.
- **Evidence:** Confirmed by reading.
- **Fix:** add `POST /checks/{id}/outcome` (`asked_stop` | `dont_pay`), fire and forget before `onBack`.

#### BUG-29 (Medium): wrong verdict spoken on the next screen
- **Where:** `src/lib/voice.ts:18-43`; `src/apps/customer/Signal.tsx:23,31-36`.
- **What's wrong:** `speak()` stops, then awaits the mp3 fetch (up to 12 s); if the screen unmounts meanwhile, the clip plays later on the next check. Two quick Replays play two clips.
- **Evidence:** Confirmed by reading.
- **Fix:** a module-level generation counter checked before `play()`.

#### BUG-30 (Medium, Plausible): voice input can't work in the APK
- **Where:** `AndroidManifest.xml` (no `RECORD_AUDIO`); `src/lib/voice.ts:77-91`; `src/apps/customer/Flow.tsx:185`.
- **What's wrong:** the mic button shows whenever `webkitSpeechRecognition` exists; Android WebView has no recogniser and no mic permission, so it fails with "Microphone permission was refused" / "Could not hear that".
- **Evidence:** Plausible (needs a device).
- **Fix:** hide the button when `isApp()`, or add a native speech plugin plus `RECORD_AUDIO`.

#### BUG-31 (Medium): no database migrations
- **Where:** `app/main.py:20`.
- **What's wrong:** `create_all` never alters existing tables. After a deploy that adds a column (the unique constraint in BUG-14, `payer_status` in BUG-01), Supabase raises `UndefinedColumn` until a reseed, which wipes demo data.
- **Evidence:** Confirmed by reading.
- **Fix:** Alembic, or a documented "reseed after model change" step until then.

#### BUG-32 (Medium): unpinned dependencies
- **Where:** `backend/requirements.txt`.
- **What's wrong:** no versions; a Render rebuild on demo day can pull a breaking FastAPI/SQLAlchemy/pydantic/uvicorn release.
- **Evidence:** Confirmed by reading.
- **Fix:** `pip freeze > requirements.txt` from the tested venv.

#### BUG-33 (Medium, privacy): real UPI handle in public repos
- **Where:** `seed/qr/live_shop.png` (commits 577a4f8, 6d29af7), pushed to `origin` and `team` GitHub remotes.
- **What's wrong:** the QR decodes to a real personal UPI handle (likely phone-number based). It is public in two repos and their history.
- **Evidence:** Confirmed by reading (decoded).
- **Fix:** `git rm --cached` and ignore it; ask the owner whether to rewrite history on both remotes; regenerate the stall QR from an env value at seed time.

#### BUG-34 to BUG-62 (Low)

| ID | file:line | What's wrong | How to reproduce | Evidence | Minimal fix |
|---|---|---|---|---|---|
| BUG-34 | `app/signing.py:14` vs `src/lib/sig.ts:5-9`; `app/routers/customer.py:237` | Python writes `13.0`, `1e-07`; JS writes `13`, `1e-7`. Latent: seed coordinates are non-integral, and the web app does not verify the fraud-report packet (`minutes_after_payment` float). An issuer adding an outlet at lat `13` would break `/directory` verification for every payer. | Add outlet lat 13 / lon 75; open Shops → "signature failed". | Run | Sign coordinates as micro-degree ints or strings; make `minutes_after_payment` an int or string. |
| BUG-35 | `app/routers/auth.py:27-28` | PBKDF2 runs only for existing users (30 ms vs 3 ms). | Time logins. | Run | Verify against a dummy hash when the user is missing. |
| BUG-36 | `app/routers/bank.py:41-42,136-138` | `min(-1, 500)` = -1: SQLite returns everything, Postgres 500. Bank login required. | `GET /api/bank/checks?limit=-1`. | Run (SQLite) | `limit: int = Query(100, ge=1, le=500)`. |
| BUG-37 | `app/services/upi.py` (AMOUNT regex); sandbox pay | `\d` matches Unicode digits (`am=١٢` → ₹12); Sandbox accepts `am=1e3` as ₹1,000. | E2E #317, #108. | Run | `[0-9]` / `re.ASCII`; reject exponents. |
| BUG-38 | `app/routers/auth.py` (register-issuer); sandbox signup | Unauthenticated, writes one PEM per call (disk growth), username race → 500; about 58 test key files left in `backend/keys` (gitignored); sandbox VPA collision 1 in 10⁴ → 500. | Call `register-issuer` in a loop. | Reading | Rate-limit/auth it; store keys in DB; catch `IntegrityError`; retry VPA. Delete leftover keys. |
| BUG-39 | `app/build.gradle:25-30`; DEPLOY.md:41 | Debug APK handed out: debuggable, WebView inspectable, per-laptop keys force uninstall on update. | `chrome://inspect` on a judge's phone. | Reading | Shared release keystore (outside git) and `assembleRelease`. |
| BUG-40 | `UpiPlugin.java:74-78` | Unparcels every extra from a foreign activity result; a custom Parcelable crashes the app. | Malicious UPI app returning a custom Parcelable. | Reading | Wrap in `try/catch (RuntimeException)`. |
| BUG-41 | `AndroidManifest.xml:5,50-58`; `res/xml/file_paths.xml:3` | `allowBackup=true` backs up WebView storage; unused FileProvider with `external-path "."`. | n/a | Reading | `allowBackup=false`; remove the provider. |
| BUG-42 | `src/App.tsx:15,27` | Sandbox route computed once in a `useState` initializer, never on `hashchange`. If "Pay with Sandbox UPI" opens in the same tab, the payer flow stays. | Open the link in the same tab. | Run (browser) | Listen to `hashchange` and recompute. |
| BUG-43 | `src/apps/customer/Flow.tsx:250-256` | Hand-off polls `GET /api/payments/{id}` every 2 s with no stop or backoff while open. | Leave the hand-off open. | Observed | Stop on a final status; back off after 1 min. |
| BUG-44 | `src/apps/bank/BankApp.tsx:35-38`; `src/ui/kit.tsx:85-98` | Bank console polls `/bank/overview` (full audit re-verify), `/bank/intel`, 500 checks every 8 s on every page; hidden Stage iframes keep polling; no in-flight guard, old replies can overwrite new ones. | Open `#/stage`, watch the network. | Reading / Plausible | Pause on `document.hidden`; skip a tick while a request is pending. |
| BUG-45 | `src/App.tsx`; `dist/assets/index-*.js` | One 554 kB chunk: every role downloads jsQR, Capacitor, all consoles and `scenes.json`. | `npm run build`. | Run | `React.lazy` per app; `await import("jsqr")` in `startScan`. |
| BUG-46 | `src/apps/customer/Envelope.tsx:48-55` | Receipt stays "Waiting for your bank" until reopened. | Approve, leave pending, then succeed. | Reading | Poll every 3 s while approved/pending. |
| BUG-47 | `src/apps/merchant/MerchantApp.tsx:381` | `old` initialised once; after an approved change the form submits the retired VPA. | Request change, approve, request again. | Reading | Reset `old` when it leaves the active list. |
| BUG-48 | `src/apps/issuer/IssuerApp.tsx:130` | Shows `around 2026-12-05T14:00Z:00`. | Open an issuer place report. | Reading | `when(r.hour)`. |
| BUG-49 | `src/apps/customer/HomeTab.tsx:59` | "Protected this week" counts every stored check. | n/a | Reading | Sum `perDay`. |
| BUG-50 | `src/apps/bank/Intel.tsx:30`, `Stage.tsx:30-34`, `Envelope.tsx:14`, `bank/common.tsx:35`, `SandboxApp.tsx:123`, `CustomerApp.tsx:90` | Unhandled rejections: nothing shown, or a blank popup stays open; `openPrintable` fetches `/api/...` directly, breaking a configured server. | Click with API down. | Reading | try/catch + toast; close the window on error; use `apiUrl()`. |
| BUG-51 | `src/apps/bank/common.tsx:34-38`; `Envelope.tsx:16` | Evidence opened as a same-origin blob without `noopener`; window inherits the session token. No current XSS (server escapes). | n/a | Reading | `noopener` or sandboxed iframe; revoke blob URLs. |
| BUG-52 | `src/apps/customer/Flow.tsx:39-43,96-100` | Any QR/NFC text accepted (error only at check); stale closure lets repeat NFC reads call `onCode` several times. | Scan a URL QR. | Reading | Accept only `/^upi:\/\/pay\?/i`; guard with a ref. |
| BUG-53 | `Flow.tsx`, `Signal.tsx`, `Envelope.tsx`, `TrustBadge` | Scenario 10 (Kannada) shows a Kannada headline but English hold sheet and buttons. | Run scenario 10. | Reading | Move strings into `i18n.ts`, Signal and hold first. |
| BUG-54 | `src/ui/kit.tsx:53-72` | `Sheet` doesn't focus, trap or restore focus; countdown not announced. | Keyboard / screen reader. | Reading | Focus first control; restore on close; polite live region. |
| BUG-55 | `src/lib/voice.ts:9,35` | Blob URLs never revoked; map grows one mp3 per check. | n/a | Reading | Cap about 5; revoke evicted. |
| BUG-56 | `web/vite.config.js` vs `vite.config.ts`; `docker-compose.yml:18-19` | Vite loads the `.js`; the `GTL_API` proxy in `.ts` is dead, so compose's web container proxies to itself. Compose also never seeds Postgres. | `docker compose up`. | Run | Delete `vite.config.js`; add a seed step. |
| BUG-57 | `app/config.py:18`; `render.yaml:12-13` | Missing `DATABASE_URL` on Render silently uses container SQLite: data and keys reset on every sleep. | Deploy without the var. | Reading | Fail at startup when `RENDER` is set and the URL is SQLite. |
| BUG-58 | `src/apps/sandbox/SandboxApp.tsx:16-24` | `sbx()` parses the cold-start 503 page as `{}` → "request failed". | Open Sandbox on a sleeping server. | Reading | Reuse `call()`'s waking retry. |
| BUG-59 | `app/main.py:49-51`; `app/db.py:6` | `/api/health` never touches the DB; no `pool_pre_ping`, default pool 5+10 behind Supabase's pooler. | Pause Supabase; health still OK. | Reading / Plausible | `select 1` in health; `pool_pre_ping=True, pool_size=3, max_overflow=2`. |
| BUG-60 | `.gitignore`; `backend/.env.example` | Missing `*.pem`, `*.jks`, `*.keystore`, `web/.env*`, the live QR; about 60 `deck/art/tmp/*.html` committed; `.env.example` lacks vars DEPLOY.md uses. | n/a | Reading | Add patterns; list all env vars. |
| BUG-61 | hand-off header CSS (`Flow.tsx` hand-off block) | Decorative line crosses "Opening your UPI app" in light theme. | Light theme, approve. | Observed | Adjust z-index/margin of the decoration. |
| BUG-62 | local `backend/gtl.db` (gitignored) | Demo DB left mid-demo with active risk flags on the scenario-21 VPAs; scenario 21 starts at STOP instead of NOT CONFIRMED. | Run scenario 21. | Run | Press "Reset demo" before presenting. |

---

## 4. Security and privacy

**Who can mark a payment as paid** (the central weakness): BUG-01 (payer report), BUG-02 (open simulate), BUG-08 (mismatch counted), BUG-11 (webhook squatting), BUG-16 (order), BUG-10 (merchant gets ids). Root-cause fix: one status-transition function, used by `ingest`, `upi_result` and sandbox, where only a signed, MATCHED PSP event can set `success`.

**Who can sign in**: BUG-03 (public auto-login), BUG-18 (rate-limit bypass), BUG-35 (username timing), BUG-38 (open issuer registration).

**Integrity shown to the payer**: BUG-05 (signature not enforced), BUG-24 (cleartext), BUG-09 (offline cache poisoning), BUG-23 (key drift), BUG-34 (canonical JSON).

**Android**: BUG-13 (sandbox answers real apps), BUG-39 (debug APK), BUG-40, BUG-41. Two notes, not bugs: the Guided Trust and Sandbox UPI "apps" share one WebView origin and localStorage (A8), so don't describe the sandbox as an independent PSP; `targetSdkVersion` is implicit (A9). An app that registers as a UPI handler and fakes payments will likely be flagged by Play policy: keep Sandbox UPI out of any Play build.

**Availability**: BUG-12, BUG-17, BUG-19, BUG-21.

**Privacy (security-only items)**:
- BUG-33: real UPI handle public in two repos.
- BUG-10: merchant reads payer call/screen-share context.
- DPIP-style feed: payee ids are an unkeyed, truncated SHA-256 of the VPA (`app/services/intel.py:85-86,100-101`). VPAs are often phone numbers, so a dictionary attack reverses them. Fix: HMAC with a key shared with the receiving platform. (Confirmed by reading.)
- "Location never leaves the phone" is true for coordinates, but for a signed-in payer the server stores "user X at outlet Y at time T" (`customer.py:131-133`), and place reports send the outlet id with an IP. Restate the claim, or drop `user_id` from checks with outlet presence.
- Trust boundary: every context input (site, call, first-time, continuity) is client-asserted with no device attestation. A modified client can obtain a signed VERIFIED for anything; the signature proves only that the server said it. Play Integrity is the eventual fix.
- The server generates and holds every issuer's private key (`issuance.py:18`, marked shortcut). An issuer signature adds no trust beyond trusting the operator.

---

## 5. Where the app is weak (product)

### 5.1 Claims overstated versus code

| Claim (where) | Reality in code | Verdict |
|---|---|---|
| "Server enforces a 30 s hold" (README:61, JUDGES_BRIEF:22) | The hold is real, but its triggers (`call_active`, `screen_share`) come only from demo checkboxes; the APK has no call or screen-share sensing. It gates only GTL's own deep link; the payer can pay the same QR in GPay or re-check with flags off. BUG-04 skips it entirely for amount-less checks. | Partial |
| "A pause they cannot be talked out of" (JUDGES_BRIEF:22) | "Ask someone" is a self-reported tap; "Pay anyway" unlocks after 30 s. | Overstated |
| "Coaching signals override VERIFIED" (ELEVATOR:180, design/01 "always") | R2 needs coaching AND (first-time OR high amount); test T07 asserts VERIFIED for a known payee on a call. | Overstated |
| Sticker swap → Caution + owner alert (README:59) | Only at enrolled outlets, with a GPS fix in 5 s, using GTL; first-circle matching (BUG-25). | Partial |
| Owner alerted "the same minute" | Only while the console is open (4 s poll); no push/SMS; anyone can spam it (BUG-19). | Partial |
| Wrong amount or purpose → Caution (README:60) | Amount rule only when the QR carries `am`; for static QRs the typed amount is sent as both values, so they can't differ. | Partial |
| Every trust answer signed and checked (ARCH:20) | Signing is real; a failure changes nothing visible (BUG-05). | Partial |
| Credentials "signed by each issuer's own key" (README:169) | The server holds all issuer keys. | Partial |
| Tamper-evident audit log (README:55) | Unkeyed chain in the same DB, never anchored; single-process lock; forks under load (BUG-12). | Partial |
| Works offline (README:65) | Client-only, ignores revocations and expiry, shows VERIFIED (BUG-09); payment disabled offline anyway. | Partial |
| Voice intent: "Claude API when a key is set" (JUDGES_BRIEF:34) | Intent parsing is regex only; `ANTHROPIC_API_KEY` is used only for case notes. | Overstated |
| Plate number and issuer signature defend against GPS spoofing (deck notes:84); credential binds plate and GPS radius (notes:22) | Plate is only displayed; engine never uses it; radius is not in the signed payload. | Overstated |
| High amount = "far above the payer's usual" (casenote.py:20) | Client never sends `typical_amount_paise`; "high" is a flat ₹5,000. | Overstated |
| DPIP signals carry "no raw UPI IDs" (JUDGES_BRIEF:23,112) | Reversible unkeyed hash. | Overstated |
| "Location never leaves the phone" (README:170) | Server learns outlet-level presence. | Partial |
| Fake screenshot → "no credit found" (README scen. 14) | Matches amount and time only, not UTR; simulated AA credits often "confirm" a fake ₹50/₹100; BUG-01 and BUG-08 make it trust non-provider data. | Partial |
| Evidence sent to the bank and a pre-filled 1930 complaint (README:133) | E-mails the team inbox; labelled "Demo", but the animation still says "Filing the 1930 cybercrime complaint". | Simulated, partly unlabelled |
| "Every simulated integration is labelled on screen" (JUDGES_BRIEF:5) | Exceptions: coached-call verdict on the phone; 1930 animation; "heeded warnings" count assumes the payer didn't pay elsewhere. | Mostly true |
| Checks only first-time or changed payees (pricing, JUDGES_BRIEF:64) | The app checks every scan; no "known payee, skip". | Not in product |
| "99 automated tests" / "20 scenarios" | 100 tests collected and passing; 21 scenarios. | Inconsistent; fix documents |
| Tulu / Konkani issuer clips (design/00) | "Tulu is planned next." | Missing (honest in brief) |

Correct as claimed: cloned store id → Caution; revoked/flagged → STOP (advisory); issuer revocation reaches every online scan; PIN never typed; real hand-off to UPI apps (with the stated caveat); AI case notes; branch QR.

Correction to the product review: it says the APK hides the mic button. It does not; the button is gated only on `webkitSpeechRecognition` existing (`Flow.tsx:185`), which is why BUG-30 exists.

### 5.2 Fraud pattern coverage (real inputs, demo checkboxes count as not covered)

| Pattern | Today | Why | Smallest closing feature | Impact / effort |
|---|---|---|---|---|
| QR sticker swap | Partly | Enrolled outlets only; payer must use GTL; GPS first-circle false positives | Nearest circle + accuracy; plate code bound to credential | High / S |
| Mule accounts (payee) | Partly | Only via a simulated, manually pushed bank feed | Real feed via partner bank (DoT FRI, I4C registry); network-wide "first seen" counter | High / M |
| "Scan to receive" / refund lure | Partly | Keyword match on QR text or speech only | One-tap "Expecting to receive money?" → R5 | Medium / S |
| Digital arrest / authority impersonation | Not covered | `call_active` never set outside the demo | Native call/screen-share plugin; authority lexicon; hold released only after call ends + off-call approval | Very high / M |
| Fake payment screenshots (shop) | Partly | Amount + time only; trusts payer reports (BUG-01) | Match on UTR from PSP/AA | Low / S |
| Remote access / screen-share apps | Not covered | Demo checkbox | Same plugin: Accessibility services, remote-control packages, screen capture → CAUTION + hold | High / S-M |
| SIM swap / account takeover | Out of scope | Issuer's device binding | Don't build | n/a |
| Phishing links (KYC, bill, parcel) | Not covered | No link intake; `link` channel unused | Android share target; decode QR from image; lookalike domains | Medium / S-M |
| Fake customer-care numbers | Not covered | Fresh P2P VPA + call + remote app, none detected | Call sensing + signed official-helpline registry | Medium / S after sensors |
| Refund / cashback | Partly | Keywords only when spoken or in QR | "Expecting to receive?" tap | Medium / S |
| Loan-app extortion | Not covered | Looks like a normal new P2P payment | Velocity rule on new payees | Medium / S |
| Investment / task scams | Not covered, slightly worse | After payment 1 the payee is "known", so bigger follow-ups look safer | Velocity + escalation rule; "investment / unlock withdrawal" purpose → CAUTION | High / S |

---

## 6. Features to add (impact vs effort)

1. **Native call and screen-share sensing (`CallContextPlugin`)** wired into existing `sensors`: turns R2 from a checkbox into a real control against digital arrest, remote access and fake customer care. M.
2. **Velocity and escalation rule for new payees** (`first_seen_at`, running total, 2× jump → CAUTION; send real `typical_amount_paise`): the only defence against task, investment and extortion scams. S.
3. **One-tap direction and purpose questions** ("Expecting to receive money?", "Did someone on a call ask you to pay?") plus an authority/scam lexicon: closes refund and lure scripts cheaply. S.
4. **Hold that can't be reset**: persist per VPA and device; release only on call ended plus approval; "please don't open GPay" copy. S.
5. **Signature and offline hardening** (BUG-05, BUG-09): failed signature forces NOT CONFIRMED with a red banner; offline never VERIFIED. Protects credibility in Q&A. S.
6. **Place-check accuracy and plate binding** (BUG-25): fewer false positives, and makes the plate claim true. S.
7. **Real-time shop alerts with anti-griefing** (push/SMS/WhatsApp; signed check id on `/place-report`): makes "same minute" true and fixes BUG-19. S.
8. **Share-target intake** (check a WhatsApp image, link or UPI ID): makes `QR_FROM_IMAGE` and the `link` channel real. S-M.
9. **Report any UPI payment (UTR + VPA) and feed reports back** as payee risk signals; UTR-based screenshot matching. S-M.
10. **Real trusted-contact approval** (signed one-time link by SMS/WhatsApp, cooling-off on contact change). M.

Not now: SIM-swap features (issuer's job), Tulu clips (low fraud impact), Merchant Echo (soundboxes exist).

---

## 7. Fix plan

### Batch 1: before the next demo (about 1 day)
1. BUG-03 + BUG-02 + BUG-38: "public mode" env flag (off on Render): no demo auto-login, no "Open as", `/psp/simulate` bank-only or off, issuer registration off.
2. BUG-01 (+ screenshot 500), BUG-08: `payer_status` column; screenshot check and AA only on signed MATCHED events.
3. BUG-07: run counter in `play()`.
4. BUG-06: `X-Frame-Options: SAMEORIGIN`.
5. BUG-04: `409 AMOUNT_REQUIRED`; client re-checks with the typed amount.
6. BUG-05: signature failure blocks "Continue"; deep link checked against the envelope.
7. BUG-15: one-line revoked check in `replace-plate`.
8. BUG-20, BUG-22 (error boundary only): no stuck or white screens on stage.
9. BUG-62: press "Reset demo". BUG-32: pin requirements. BUG-23: confirm the Render key matches `pubkey.ts` and the APK.
10. BUG-33: decide with the owner on removing the live QR and rewriting history.
11. Fix the documents: test count, scenario count, "Claude parses intent", "always overrides", plate claim.

### Batch 2: before real users
- Payment state: BUG-11, BUG-16, BUG-14 (with BUG-31 migrations first), BUG-17, BUG-10.
- Concurrency: BUG-12, BUG-21.
- Abuse: BUG-18, BUG-19, BUG-35, BUG-36, BUG-37.
- Client trust: BUG-09, BUG-24, BUG-13, BUG-39, BUG-40, BUG-41.
- Correctness: BUG-25, BUG-26, BUG-27, BUG-28, BUG-29, BUG-30, BUG-34.
- Deploy: BUG-57, BUG-59, BUG-60.
- Privacy: keyed DPIP hashes; outlet presence not tied to `user_id`.
- Add tests for every Batch 1-2 fix (the backend repro tests `test_F1`…`test_F13` can be inverted into regression tests); a CI job against `postgres:16`.

### Batch 3: later
- BUG-42 to BUG-56, BUG-58, BUG-61 (UI polish, performance, accessibility, i18n, dev setup).
- Issuer keys in KMS or on issuer devices; external anchoring of the audit chain; device attestation.

---

## 8. Dropped or reclassified

| Source | Reason |
|---|---|
| E2E #57 / summary #8 "shipped DB has active risk flags" | `backend/gtl.db` is gitignored, so nothing is shipped. Kept only as a demo-prep step (BUG-62). |
| E2E observation "`limit=-1` capped correctly" | False negative: the test tables were smaller than the default limit. The backend repro shows `LIMIT -1` returns the whole table (BUG-36). |
| Product review "the APK hides the mic" (claim 13) | Wrong: the button is gated only on the SpeechRecognition constructor. BUG-30 stands. |
| F1 part 4 (cleartext MITM) | Not dropped; merged into BUG-24 to avoid double counting. |
| A8 (shared WebView origin), A9 (implicit targetSdk) | Informational, no defect; noted in section 4. |
| E2E #98 as a separate bug | Real but latent (web app doesn't verify the report packet); merged into BUG-34. |

---

## 9. Not checked

- The live Render URL was not probed; BUG-03 and BUG-02 on the deployed site are from code and local runs.
- The Postgres path (Supabase) was never run end to end; P-items and the Postgres halves of BUG-17 and BUG-36 are from reading.
- No MITM was run (BUG-05, BUG-24). No Android device tests (BUG-13, BUG-30, BUG-40); native plugin code only partly read.
- Rate limiting was disabled in the E2E run; BUG-18 was shown in a separate run.
- Voice/TTS (Sarvam), e-mail delivery (Resend) and the Claude case-note call were off.
- Layout on real phones, colour contrast, and screen-reader behaviour were not tested beyond reading.
- Load beyond 20 concurrent threads, and multi-worker uvicorn.
- Native-speaker check of Hindi and Kannada texts.
