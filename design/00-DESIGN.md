# Guided Trust Layer: design overview (v2.2, 3 Dec 2026)

Track 2, St Aloysius × RBIH FinTech Hackathon. Start here; detail lives in the linked files.

| File | What it holds |
|---|---|
| `../BOOTCAMP_PLAN.md` | 3-day scope, schedule, demo scenes, pitch outline |
| `01-uniqueness-and-moat.md` | What's unique, the moat, daily-life hooks, business model, risks |
| `02-experience.md` | Every screen, wording EN/KN/HI, accessibility, Ask Someone, comprehension test, design tokens |
| `03-build-spec.md` | Repo layout, data model, parser, API, decision engine + tests, envelope, seed data, security, build order |
| `research-upi-qr-spec.md` | UPI QR fields, how `sign` works, intent flow, what not to claim |
| `research-ondc-identity.md` | ONDC, business identity sources, competitor check |

## 1. What is unique (one sentence)

Today the payer sees **whose account** this is. Nobody tells them, before the PIN and in their own language, **who vouches for this payee at this place, whether it matches what they meant to pay, and whether it is the same account they always pay**. And nobody lets that vouching be withdrawn.

## 2. What makes it hard to replace

Features can be copied. These are the parts that can't be copied quickly:

1. **A neutral outlet registry shared across all payment apps** (the moat). Local issuers vouch for each outlet: market associations, housing societies, temples, colleges, city bodies. PhonePe won't adopt GPay's list, and the reverse is also true, so a neutral operator has a reason to exist.
2. **A data loop of place reports and revocations.** Every swapped-QR warning becomes an anonymous, place-level report. These reports trigger merchant alerts and revocations. No user profiles are kept and no data is sold.
3. **Built into payment-app SDKs and RBIH rails.** PSPs keep signature checks, because only they hold the NPCI keys. They then call our `verifyPayee` for place, intent and continuity. Pitch it as an extension of NPCI's QR spec that NPCI or RBIH could adopt.

## 3. Features (final for the boot camp)

| Feature | Daily-life hook | Status |
|---|---|---|
| Four-state Trust Signal with voice (EN, KN, HI) | Every scan | Build |
| Place check: is this QR registered here? | Parking, canteen, temple, fuel | Build |
| Intent check: "₹500 for parking" | Any payment | Build (AI parses, rules decide) |
| Coached-payment hold + Ask Someone | Seniors on "bank" calls | Build |
| **Payee Continuity** (new): regular payee with a changed account → hold until the issuer signs off | Rent, society maintenance, salaries, fees | Build |
| **Merchant QR plate check** (new): "Your QR plate is still yours" plus swap alerts | Shop's morning routine | Build |
| **Spoken issuer line in Tulu or Konkani** (new) | Local trust, Mangaluru jury | Pre-recorded clips |
| Verified shops near me (ONDC-shaped) | Finding a shop | Simulate |
| Bank staff evidence workbench | Disputes, grievances | Build (thin) |
| "Payment received, verified" | | Dropped as a headline: soundboxes already do this |

## 4. Decision rules (first match wins; full table and 17 tests are in 03)

STOP for revoked or flagged → HOLD on a payee account change → HOLD on coaching → CAUTION on wrong place → CAUTION on intent mismatch → CAUTION on the receive trick → VERIFIED fast lane → VERIFIED badge → NOT CONFIRMED nudge → NOT CONFIRMED confirm.

The legitimate test set must produce zero warnings.

## 5. Decisions made in this merge

- VERIFIED names the issuer ("Confirmed by {issuer} at this place"), never "the bank" and never "safe".
- The user-facing word for UNVERIFIED is **NOT CONFIRMED**; test both words on Day 1.
- The UPI signature shows as "present, not checked". We do not hold NPCI keys.
- Scene 4 ("scan to receive") is a person-to-person trick, because merchant collect requests are being phased out.
- ONDC, DigiLocker and Udyam appear as the production path. The demo uses mocks plus manual GST/Udyam lookups.
- Location never leaves the phone. Place reports carry only the outlet ID, the reason and the hour.

## 6. Open items (owner, when)

| Item | Owner | When |
|---|---|---|
| Kannada and Hindi text for the new screens; native-speaker check | Samhith | Day 1 |
| Tulu clip recorded by a local speaker | Either | Day 1 |
| Chrome Android support for Ed25519 WebCrypto and `kn-IN` speech | Samhith | Tonight |
| Recalibrate outlet GPS on the AIMIT campus | Parthiv | Day 1 morning |
| Ask mentors: signed-QR reality, DPIP lookup, PSP pilot | Both | Day 1 |
| Prior-art search before any "first" claim | After the boot camp | |

## 7. Unverified claims (don't present these as fact)

- The ~18% signed-QR share
- The ₹2,000 cap on payments to non-verified merchants
- Pricing figures (all assumptions)
- Current PSP behaviour on unsigned QRs
- Whether GPay, PhonePe, Paytm and BHIM accept intents from a non-merchant app
