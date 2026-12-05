# Fix board

Started 6 Dec 2026, overnight sweep before the demo. Every row is either **fixed** (with how it was checked), **won't fix** (with why), or **open**.
Sources: the 5 Dec audit (`reports/App audit end to end.md`, BUG-01 to BUG-62) plus a fresh pass over the call lock and a walk through every screen (NEW-ids).

Owners: Backend = `backend/`, `tests/`. Payer app = `web/src/apps/customer/`, `web/src/lib/`. Consoles + Stage = bank, merchant, issuer, sandbox apps, `App.tsx`, `Home.tsx`, `Stage.tsx`, `ui/`. Android + deploy = `web/android/`, `render.yaml`, `docker-compose.yml`, `.gitignore`, `DEPLOY.md`, requirements.

| ID | Sev | Area | Title | Owner | Status |
|---|---|---|---|---|---|
| BUG-01 | Critical | Payments | Payer's self-reported "success" overwrites PSP status; merchant screenshot check then says "confirmed by the provider" (or 500s) | Backend | fixed: payer_status separate; screenshot check needs signed MATCHED success (test_bug01) |
| BUG-02 | Critical | Payments / Auth | `/api/psp/simulate` needs no login and signs with the real mock-PSP key | Backend | fixed: bank login or GTL_DEMO_PSP (test_bug02) |
| BUG-03 | Critical | Deploy / Auth | Public URL signs anyone in as bank admin, issuer or shop owner (demo password in the JS bundle) | Consoles + Stage | fixed: VITE_GTL_DEMO_LOGIN=0 build has no one-tap logins (bundle checked); server refuses demo password |
| BUG-04 | High | Payments | A check with no amount approves any amount; amount rules never run | Backend | already fixed: 409 AMOUNT_REQUIRED (test_10d) |
| BUG-05 | High | Payer app | Failed or missing signature still shows green VERIFIED; UPI deep link opened unchecked | Payer app | fixed: bad/missing signature never VERIFIED; link checked before opening |
| BUG-06 | High | Deploy | Stage view iframes are blank when FastAPI serves the page (`X-Frame-Options: DENY`) | Backend | fixed: SAMEORIGIN (header test, live server checked) |
| BUG-07 | High | Payer app / demo | Clicking the same scenario again only returns the phone to home | Payer app | already fixed (browser checked) |
| BUG-08 | High | Payments | A signed success that is MISMATCH / PARTIAL / late still sets `psp_status = success` | Backend | fixed: becomes "exception" (test_bug08) |
| BUG-09 | High | Payer app | Offline mode latches on, blocks payment until reload, and shows VERIFIED from a stale or unverified list | Payer app | fixed: signed, expiring directory; offline never VERIFIED |
| BUG-10 | High | Privacy / Auth | Merchants receive anonymous payers' payment ids, can read their call context and hijack their fraud report | Backend | fixed: merchants get tr, never the payment id |
| BUG-11 | High | Payments | An unsigned webhook can claim an `event_id` first, so the genuine PSP event is dropped | Backend | fixed: signature checked before de-dup (test_bug11) |
| BUG-12 | High | Backend / Audit | Concurrent writes cause mass 500s ("database is locked") and a forked audit chain ("tampering" alarm) | Backend | fixed: audit lock before every write, 503 BUSY after 30 s (parallel test) |
| BUG-13 | High | Android | Sandbox UPI answers any app's real UPI request with `Status=SUCCESS` | Android + deploy | fixed: other apps always get FAILURE; not BROWSABLE (build checked; device test pending) |
| BUG-14 | Medium | Payments | Two payments per check under concurrent approve | Backend | fixed: unique index, 409 ALREADY_APPROVED (parallel test) |
| BUG-15 | Medium | Issuer | `replace-plate` re-activates a revoked credential | Backend | fixed: 409 on revoked (test_bug15) |
| BUG-16 | Medium | Payments | Out-of-order PSP events overwrite final states (success after reversal) | Backend | fixed: rule-based transitions (test_bug16) |
| BUG-17 | Medium | Backend | Malformed webhook bodies give 500 (type confusion, 100k-deep JSON, no size limit; Postgres length errors) | Backend | fixed: strict model, 64 KB cap (10 malformed bodies → 4xx) |
| BUG-18 | Medium | Security | Login and API rate limits bypassed by spoofing `X-Forwarded-For`; limiter memory unbounded | Backend | fixed: proxy's XFF entry, idle keys forgotten (test_bug18) |
| BUG-19 | Medium | Merchant | Anyone can flood a shop with false "wrong place" alerts via anonymous `/place-report` | Backend | partly: one open report per shop per hour (test_bug19) |
| BUG-20 | Medium | Payer app | Hand-off screen traps the payer if the network call fails | Payer app | fixed |
| BUG-21 | Medium | Backend | SQLite write lock held during an e-mail send of up to 20 s | Backend | fixed: e-mail sent with no lock held |
| BUG-22 | Medium | Payer app | Blank screens: no error boundary, non-JSON 200 crashes, blank page during cold start, corrupt local history | Payer app | partly: error boundary, non-JSON handled; cold-start text open |
| BUG-23 | Medium | Deploy / Crypto | Pinned public key can drift between laptop, Render and APK, so every signature shows FAILED | Android + deploy | partly: DEPLOY.md says which key to keep; code fix pending |
| BUG-24 | Medium | Android | Cleartext HTTP allowed in every build; server override persists | Android + deploy | fixed for release builds (HTTPS only); debug keeps cleartext for the laptop demo |
| BUG-25 | Medium | Payer app | False "wrong place" warnings: first matching circle, not nearest; GPS accuracy ignored | Payer app | fixed: GPS accuracy respected |
| BUG-26 | Medium | Engine | Intent parser misreads common phrases ("coffee 50" → fees; "2 kg … 150" → ₹2) | Backend | fixed: whole words, rupee-marked numbers, quantities skipped |
| BUG-27 | Medium | Payer app | Hold countdown uses the phone clock; 1.5 s unlock for CAUTION/STOP missing | Payer app | fixed: countdown from result arrival, 1.5 s minimum |
| BUG-28 | Medium | Payer app | "They said stop" and "Don't pay" outcomes are never recorded | Payer app | open: needs a backend outcome endpoint |
| BUG-29 | Medium | Payer app | Previous verdict's voice plays on the next screen; Replay overlaps clips | Payer app | partly: late clips stopped; Replay overlap is in the voice files |
| BUG-30 | Medium | Android | Voice-input button shown in the app but cannot work | Android + deploy | fixed: mic permission and recogniser query in the manifest |
| BUG-31 | Medium | Deploy | `create_all` with no migrations against the persistent Supabase DB | Android + deploy | documented: rebuild Supabase with seed.py after model changes |
| BUG-32 | Medium | Deploy | Python dependencies unpinned; Render builds not reproducible | Android + deploy | fixed: pinned to installed versions |
| BUG-33 | Medium | Privacy | A real UPI handle is committed in `seed/qr/live_shop.png` and pushed to two public repos | Android + deploy | **user decision**: untrack the file, edit seed/remove_live_shop.py, decide on history rewrite |
| BUG-34 | Low | Crypto | Python and browser canonical JSON differ for some floats (latent) | Backend | fixed: whole floats as integers (test_bug34) |
| BUG-35 | Low | Auth | Login timing reveals which usernames exist | Backend | fixed: dummy hash for unknown users (test_bug35) |
| BUG-36 | Low | Bank | Negative `limit` returns the whole table (SQLite) or 500 (Postgres) | Backend | fixed: limits clamped (test_bug36) |
| BUG-37 | Low | Parsing | Unicode digits in QR `am` and `am=1e3` in Sandbox UPI are accepted | Backend | fixed: ASCII digits only (test_bug37) |
| BUG-38 | Low | Backend | `register-issuer` is unauthenticated, writes a key file per call, races on username; leftover test keys | Backend | fixed: 5/h per IP, 409 on race |
| BUG-39 | Low | Android | The APK handed out is a debug build | Android + deploy | fixed: release signing from keystore.properties (user must create the keystore) |
| BUG-40 | Low | Android | A malicious UPI app can crash the app via the activity result | Android + deploy | fixed: reply read inside try/catch |
| BUG-41 | Low | Android | `allowBackup=true`; unused FileProvider exposes external storage root | Android + deploy | fixed: allowBackup=false, FileProvider removed |
| BUG-42 | Low | Web | Sandbox route computed once at load, not on hash change | Consoles + Stage | fixed: route follows hash changes (browser checked) |
| BUG-43 | Low | Payer app | Hand-off screen polls every 2 s with no stop or backoff | Payer app | fixed: backs off, stops, pauses when hidden |
| BUG-44 | Low | Performance | Consoles poll heavy endpoints every 4-8 s, even hidden; requests can pile up | Consoles + Stage | fixed: no overlap, skips hidden tabs/panes (0 calls in 15 s hidden) |
| BUG-45 | Low | Performance | Single 554 kB JS chunk for every role | Consoles + Stage | fixed: one chunk per app (Customer 228 kB, Bank 42 kB …) |
| BUG-46 | Low | Payer app | Receipt never refreshes from "Waiting for your bank" | Payer app | fixed: polls 2 min; payer's answer shown apart |
| BUG-47 | Low | Merchant | Change-account form submits the retired VPA after an approved change | Consoles + Stage | fixed: falls back to an active VPA (read, not run) |
| BUG-48 | Low | Issuer | Place-report time renders as a malformed ISO string | Consoles + Stage | fixed: renders as "5 Dec, 07:30 pm" |
| BUG-49 | Low | Payer app | "Protected this week" counts all stored checks | Payer app | fixed: last 7 days |
| BUG-50 | Low | Web | Unhandled rejections on click handlers; `openPrintable` ignores the configured server | Consoles + Stage | fixed in consoles (toasts); payer side with payer helper |
| BUG-51 | Low | Web | Evidence HTML opened as a same-origin blob without `noopener` | Consoles + Stage | fixed: noopener, blob freed after 60 s |
| BUG-52 | Low | Payer app | Scan and NFC accept any text; repeat NFC reads fire twice | Payer app | fixed: upi://pay only, once |
| BUG-53 | Low | i18n | Kannada scenario: hold sheet and buttons stay English | Payer app | fixed: en/kn/hi complete (362 keys each) |
| BUG-54 | Low | Accessibility | Modal sheets don't move or trap focus; hold countdown not announced | Payer app | fixed in payer app: focus moves into sheets |
| BUG-55 | Low | Payer app | Voice blob URLs never revoked | Payer app | won't fix now: in the voice files (feature switched off) |
| BUG-56 | Low | Dev setup | `vite.config.js` shadows `vite.config.ts`; docker-compose proxy broken | Consoles + Stage | fixed: vite.config.js removed |
| BUG-57 | Low | Deploy | Missing `DATABASE_URL` on Render silently falls back to throwaway SQLite | Backend | fixed: Render refuses to start without DATABASE_URL |
| BUG-58 | Low | Sandbox | Sandbox client has no cold-start retry | Consoles + Stage | fixed: retries a sleeping server for 90 s |
| BUG-59 | Low | Deploy | Health check never touches the DB; no `pool_pre_ping` | Backend | fixed: health runs select 1; pool_pre_ping |
| BUG-60 | Low | Repo | `.gitignore` gaps (`*.pem`, keystores, `web/.env*`, the live QR); `.env.example` incomplete | Android + deploy | fixed |
| BUG-61 | Low | UI | Decorative line crosses "Opening your UPI app" heading in light theme | Consoles + Stage | fixed: silver theme hand-off |
| BUG-62 | Low | Demo ops | Local demo DB has active bank risk flags; scenario 21 starts at STOP | Backend | manual: press Reset demo before presenting |

## New findings

| ID | Sev | Area | Title | Owner | Status |
|---|---|---|---|---|---|
| NEW-A1 | Medium | Privacy | Real UPI handle in plain text in seed/remove_live_shop.py | Android + deploy | **user decision** (same as BUG-33) |
| NEW-A2 | Low | Deploy | DEPLOY.md never said to add the Render host to GTL_WEBAUTHN_RP_IDS | Android + deploy | fixed in docs |
| NEW-B1 | High | Call lock | Call-back code brute force by sending guesses in parallel | Backend | fixed: tries counted atomically (30 parallel guesses → declined) |
| NEW-B2 | Medium | Call lock | Same fingerprint proof accepted twice; second overwrote the call-back code | Backend | fixed: challenge spent atomically |
| NEW-B3 | Low | Call lock | Malformed passkey client data gave 500 | Backend | fixed: 403 MALFORMED_PROOF |
| NEW-B4 | Low | Merchant | Forged unsigned events listed in shop credits; UTR from unmatched event | Backend | fixed |
| NEW-C1 | Medium | Stage | Narrow console nav hid sections in stage panes | Consoles + Stage | fixed: nav wraps, icons drop under 640 px |
| NEW-C2 | Medium | Stage | Pane auto-login hitting 429 showed the landing page inside a pane | Consoles + Stage | fixed: "Retrying…", retry after 12 s |
| NEW-C3 | Medium | Issuer | History showed "[object Object]" and raw codes | Consoles + Stage | fixed |
| NEW-C4 | Medium | Web | No error boundary: a crash left a white pane | Consoles + Stage | fixed: message + Reload |
| NEW-C5 | Low | Issuer / Stage | Duplicate Register button, stray cue "|", wrapping Reset button, no favicon, "F&" initials | Consoles + Stage | fixed |
| NEW-C6 | Medium | Demo ops | Reset demo left old call locks on Asha's and Ravi's phones | Coordinator | fixed: reset expires all locks (test) |
| NEW-C7 | Low | Evidence | Evidence pack lacked what the payer's phone reported | Coordinator | fixed: payer_status in the pack |
| NEW-C8 | Low | Demo ops | Junk merchant and a real-looking UPI ID in the local demo database | — | **user decision**: reseed the local DB before presenting |
| NEW-P1 | **Critical** | Call lock | Fingerprint stopped working: setting up a key on any device switched off every other key | Coordinator | fixed: each device keeps its own key (test_10h; virtual-fingerprint run; your Touch ID key reactivated) |
| NEW-P2 | High | Payer app | 360 px phones: Check button and Tap tile cut off | Payer app | fixed |
| NEW-P3 | Medium | Payer app | Hindi greeting said "Hello"; ~200 strings were English only | Payer app | fixed |
| NEW-P4 | Medium | Call lock | A stopped lock showed step 2 as done; pop-up lost after Later; code card off screen | Payer app + coordinator | fixed |
| NEW-P5 | Medium | Payer app | Voice navigation switched off at the user's request | Coordinator | done: files kept, not in the app |
| NEW-P6 | Low | Tests | Shop-hours test failed at night | Coordinator | fixed |
