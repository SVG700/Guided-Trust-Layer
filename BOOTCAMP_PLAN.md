# Guided Trust Layer — Boot Camp Build Plan (Track 2)

St Aloysius × RBIH FinTech Innovation Hackathon · Boot camp 4–6 Dec 2026 · AIMIT, Mangaluru
Team: Parthiv, Samhith · Written 3 Dec 2026

## 1. One-line pitch

Before every UPI payment, every Indian hears in their own language who they are paying, whether that payee belongs where they're standing, and whether this is what they meant to pay. It's instant when everything matches and slows down only when something is wrong.

Track 2 framing: this is a **banking experience** product (voice, vernacular, seniors, first-time users, verified-business discovery). Fraud prevention is the backing, not the headline.

## 2. Scope freeze (what we build in 3 days)

| Build (must) | Fake honestly (labelled "simulated") | Do not build |
|---|---|---|
| QR scan + `upi://pay` parser | Context signals: call active, screen share (browser can't see them → demo toggles) | Real payments / real PSP integration |
| Mock registry: payees, outlets, trust levels, issuer | PSP "payment received" events (mock PSP) | Transparency Merkle log (one slide) |
| Ed25519-signed registry entries + Intent Envelope | ONDC network (local mock catalogue, ONDC-shaped) | NFC / dynamic QR (P3–P4) |
| Decision engine (fixed rules) → 4 states | Kannada TTS if device has no voice → pre-recorded clips | ML risk model |
| Voice intent: "₹500 for parking" (AI parses, rules decide) | | Native Android app |
| Trust Signal screen: English + Kannada + Hindi, voice line, pictogram | | |
| "Ask Someone" hold screen | | |
| Merchant view: "Your QR plate is still yours" + swap alert from anonymous place reports | | "Payment received, verified" as a headline (soundboxes already do this) |
| Payee Continuity: hold when a regular payee's account changes without issuer sign-off | | |
| Spoken issuer line in Kannada (+ Tulu clip) | | |
| "Verified shops near me" list | | |
| Bank staff workbench: evidence pack per payment | | |

**Cut order if behind:** Hindi → scene 4 → bank workbench → near-me list → merchant view. Never cut: parser, decision engine, the 4-state screen with voice, the coached-payment hold.

## 3. Stack (chosen for speed on a 2-person, 3-day build)

- **Frontend:** React + Vite PWA, opened on an Android phone in Chrome. QR via `BarcodeDetector` (Chrome Android) with `html5-qrcode` fallback. Voice via Web Speech API (`hi-IN`, `kn-IN`, `en-IN`).
- **Backend:** FastAPI + SQLite (shortcut: SQLite for demo, Postgres in production). Ed25519 via `cryptography`.
- **AI:** LLM call only to turn speech into `{category, max_amount}` and to phrase the explanation, with strict JSON schema. **Offline regex fallback** for conference Wi-Fi. The AI never decides the signal.
- **Handoff:** after approval, show the `upi://pay` deep link (would open the user's UPI app) but route the demo to the mock PSP so no real money moves.

> Why not Kotlin: the v2 doc says Kotlin Android. Switch only if one of you already ships Kotlin fast; the demo is identical and the web version runs on any judge's phone.

## 4. Architecture (demo)

```
Phone (PWA)                                   FastAPI
 scan QR → parse upi:// fields ─────────────▶ POST /verify-payee  (registry lookup, signed result)
 voice "₹500 parking" → intent JSON ─────────▶ POST /intent       (LLM or regex)
 context toggles (simulated)                    decision engine (rules, pure function)
 ◀──────────── signal + reasons + voice line
 approve → signed Intent Envelope ───────────▶ POST /envelope
 mock PSP event ─────────────────────────────▶ POST /psp/event → reconcile → receipt
 merchant screen polls /merchant/{id}/credits   (verified credit vs screenshot)
 near-me list ◀──────────────────────────────  GET /directory?lat&lon (mock ONDC catalogue)
 bank workbench ◀────────────────────────────  GET /evidence/{envelope_id}
```

## 5. Decision engine (the core; write tests first)

Inputs: identity level I0–I3, presence P0–P2, outlet enrolled?, intent (category, max amount) vs payee category and amount, context (call active, screen share, first-time payee, amount ≫ normal, QR from image), direction (pay vs collect), partner flag, revoked.

| Rule (first match wins) | State | Action |
|---|---|---|
| Revoked credential or partner fraud flag | STOP ADVISED | Advise stop |
| Regular payee, but a different account and no issuer sign-off (Payee Continuity) | CAUTION | Hold until checked |
| Coaching signals (call/screen share) + (first-time payee or high amount) | CAUTION | **Hold**: 30 s cooling-off + Ask Someone |
| Enrolled outlet, but this QR is unsigned / not this outlet's (downgrade) | CAUTION | "This QR is not registered for this place" |
| Category or amount differs from stated intent | CAUTION | Explain, confirm |
| Collect request / "scan to receive" | CAUTION | "You are SENDING ₹X, not receiving" |
| I ≥ 2, P ≥ 2, intent matches, normal context | VERIFIED | **Fast lane, no friction** |
| I = 2, intent matches | VERIFIED | Pass with badge |
| No record (I0/I1), small amount, no risk signals | UNVERIFIED | One-line nudge, never "fraud" |

Wording rule: VERIFIED = "the issuer confirms this payee at this place", never "safe".

## 6. Demo: five scenes + one staff view (≈5 min)

1. **Verified shops near me → pay → VERIFIED, zero friction.** Shows it's not all warnings. *(ONDC discovery, everyday use)*
2. **Car park, swapped sticker.** QR not registered for this place → CAUTION in voice. *(urban everyday)*
3. **Senior on a "bank call", in Kannada.** First-time payee + call active → hold + Ask Someone. *(seniors, vernacular)*
4. **"Scan to receive" trick.** Direction guard: "You are SENDING ₹2,000." *(first-time users)*
5. **Kirana owner, morning.** "Your QR plate is still yours", then the alert "A QR at your counter is not yours", fed by the warnings from scene 2. *(small business)*
6. **Society maintenance.** Same payee label, new account, no sign-off → hold: "This is not the account you usually pay." *(everyday recurring payment)*
7. **Bank staff workbench (30 s).** Open the evidence pack for scene 3: envelope, signal, reasons, reconciliation. *(role-based workbench)*

Close on the four states, the measured numbers (below) and the ask. Full details: `design/00-DESIGN.md`.

## 7. Day-by-day

**Tonight (3 Dec):** read this, decide stack, set up repo + FastAPI + Vite skeletons, seed registry JSON for the 6 scenes, print 4–5 test QR codes (genuine, swapped, collect, unregistered).

| | Parthiv | Samhith |
|---|---|---|
| **Day 1 (Launch)** — mentoring | Backend: parser, registry, `/verify-payee`, decision engine + tests | Frontend: scan screen, Trust Signal screen (4 states, pictograms), language switch |
| Mentor slots | Ask the questions in §8 | Show the 4-state wording to 3–5 people incl. an older person; note who understood |
| **Day 2 (Build)** — technical clinics | Voice intent (LLM + regex fallback), envelope signing, mock PSP + reconcile, evidence endpoint | Voice output (TTS / clips), hold + Ask Someone, merchant screen, near-me list, workbench page |
| Evening | Run all 6 scenes end to end twice; fix; record a backup video | Pitch deck draft |
| **Day 3 (Pitch)** | Mid-term review fixes only, no new features | Rehearse 3×, timed |

## 8. Questions to ask mentors (Day 1, write answers down)

1. Do PSP apps today show anything different for signed vs unsigned QRs? How common are signed QRs?
2. Would RBIH's DPIP / MuleHunter ever expose a payee-risk lookup to a user-facing app or PSP SDK?
3. Which PSP or acquirer would pilot a "verified at this place" tier? (Perfios, ICICI are partners here.)
4. ONDC: is there a sandbox or seller-verification signal a buyer app can use?
5. Would a bank's grievance team use a per-payment evidence pack?

## 9. Numbers to show (measure on Day 2 evening)

- Comprehension: of the people you tested, how many correctly explained each of the 4 states (target ≥ 90%).
- Added time: median seconds from scan to signal (target < 3 s; fast lane adds none).
- Scenario matrix: attacks caught / legitimate payments wrongly warned (target 100% / < 5% on the seeded set).
State plainly: small sample, seeded scenarios.

## 10. Pitch outline (8–10 slides)

1. A real story (QR swap / coached senior). 2. The gap: UPI shows a *name*, not *trust*. 3. The product in one screen: 4 states, voice. 4. Live demo. 5. How it decides (layers, fixed rules, AI only explains). 6. Built secure + private (location stays on phone, no PIN/OTP ever). 7. Results (§9). 8. How it reaches everyone: companion app → PSP SDK → shared `verifyPayee` registry; plugs into RBIH signals. 9. Business model: PSP SDK/API per verification, verified-merchant tier for acquirers, merchant kit, bank evidence API; users free, data never sold. 10. Ask: a pilot with one PSP/bank in Dakshina Kannada.

## 11. Claim discipline

Say: "builds on UPI's existing signed QR", "sandbox prototype; production needs an authorised PSP partner", "verified means the issuer confirms this payee here".
Do not say: "eliminates fraud", "first in India", "verifies live settlement", "verified means safe".

## 12. Research status

- Done: `design/research-upi-qr-spec.md`, `design/research-ondc-identity.md`. Key limit: we cannot truly verify UPI signatures (keys sit with PSP servers) → say "signature present", never "verified".
- Still unverified: signed-QR adoption share (~18% figure unconfirmed), PSP willingness to pay, prior art.
