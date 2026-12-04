# 01 — Uniqueness and Moat (Guided Trust Layer)

Written 3 Dec 2026. Every number marked (A) is an assumption. Anything marked UNVERIFIED was not confirmed against a primary source in this session.

## 1. Uniqueness statement

**What nothing in India does today:** it tells the payer, in one cross-app signal, that *this* payee is vouched for by a named, accountable issuer *at this physical place* and *for what I said I am paying*, and it can withdraw that statement (revoke it) within minutes. Today's tools answer "who owns this account?" (name) or "is this number risky?" (risk score). Nobody answers "does this QR belong here, and is this what I meant?"

| Existing feature | What it does | What it does not do | Source |
|---|---|---|---|
| Bank-verified payee name (NPCI OC-101A, 2025) | Shows the bank-registered name of the payee | Says nothing about place or intent. A mule named "Ramesh Kumar" passes. A swapped sticker in a car park shows a real name. | [Angel One](https://www.angelone.in/news/economy/upi-appsto-to-show-only-real-beneficiary-names-from-june-30-2025) |
| UPI 2.0 signed QR/intent | Signature field; "source could not be verified" warning when missing | No outlet binding, no revocation status, no standard user signal. Production behaviour and adoption share UNVERIFIED (the ~18% figure is unconfirmed). | NPCI linking spec v1.6 (2017 draft), per design doc |
| UPI Circle | Delegated payments with caps; primary user monitors | Does not judge the payee. Controls *who may pay*, not *whom*. | [Business Today](https://www.businesstoday.in/personal-finance/news/story/bhim-introduces-upi-circle-delegation-for-seniors-young-users-to-transact-independently-within-preset-limits-503697-2025-11-25) |
| Hello! UPI | Voice payments in English and Hindi (regional languages "to follow") | Voice *initiates* payment; nothing speaks a trust verdict. No Kannada, Tulu or Konkani confirmed. | [NPCI FAQ](https://npci.org.in/what-we-do/hello-upi/faqs) |
| BHIM 3.0 | Low-network mode, family mode, bill reminders | I found no payee-trust or fraud-signal feature (UNVERIFIED). | [NPCI release](https://www.npci.org.in/PDF/npci/press-releases/2025/NPCI-Press-release-NBSL-Launches-Bharat-Interface-for-Money-BHIM-3.pdf) |
| DoT Financial Fraud Risk Indicator | Scores *mobile numbers* Medium/High/Very High; PhonePe Protect blocks Very High | Negative list only: it cannot vouch for an honest payee, has no place or intent, and covers only numbers already reported. Paytm and GPay usage UNVERIFIED. | [Sanchar Saathi PDF](https://www.sancharsaathi.gov.in/SancharSaathiDocuments/ImportantDocuments/DoT%20Introduces%20Financial%20Fraud%20Risk%20Indicator%20(FRI)%20to%20strengthen%20Cyber%20Fraud%20Prevention.pdf), [Moneylife](https://www.moneylife.in/article/new-fraud-indicator-flags-risky-mobile-numbers-in-realtime-to-thwart-upi-scams/77200.html) |
| Google on-device scam detection | Gemini Nano call analysis (Pixel 9+); alert on screen-share plus a payment app (pilot: GPay, Navi, Paytm) | Covers the coaching context only, not the payee. Not available on most phones yet. | [TechCrunch](https://techcrunch.com/2025/11/20/google-steps-up-ai-scam-protection-in-india-but-gaps-remain) |
| MuleHunter.AI (26–29 banks) | Bank-side mule account detection | Invisible to the payer, runs after the account exists, and gives no pre-PIN signal | [Entrepreneur](https://india.entrepreneur.com/news-and-trends/rbi-launched-mulehunterai-to-curb-financial-digital-frauds/483939) |
| DPIP / IDPIC (pilot, 7–8 banks) | Shared bank-side intelligence. The bank decides whether to allow, delay or stop a payment. | Bank-facing, not user-facing. Has no positive "vouched at this place" record. It is a natural *consumer* of our signal, not a substitute. | [Business Standard](https://www.business-standard.com/finance/news/fin-min-pushes-rbi-to-expedite-launch-of-platform-to-curb-digital-frauds-125093000979_1.html) |
| Soundbox / merchant app | Announces credits from the provider. Paytm tells merchants to trust it, not screenshots. | **Already solves fake screenshots for soundbox merchants.** Our "payment received, verified" is *not* unique there. It only adds value for vendors without a soundbox (share UNVERIFIED). | [Paytm](https://paytm.com/blog/paytm-help/how-merchants-can-verify-payment-receipts) |

**Blunt correction to the pitch:** drop "defeats fake screenshots" as a headline. Soundboxes do that. Our unique merchant value is *"your QR plate is still yours"*: replacement alerts plus a verified-at-place badge.

## 2. Moat analysis

Each feature can be copied in a sprint by GPay, PhonePe or NPCI. That includes the four states, the voice line, intent capture, the hold, the direction guard and the evidence pack. They are table stakes and give no protection.

| Rank | Asset | Copyable? | Why |
|---|---|---|---|
| 1 | **Neutral cross-PSP outlet registry fed by accredited local issuers** (market associations, RWAs, mandi committees, temples, colleges, municipal bodies) | Hard | This is field work plus relationships. The structural point: PhonePe will not consume GPay's "verified merchant" list, and vice versa. A payee-trust record is only useful if every app reads it, so it needs a neutral operator, the way credit bureaus exist because banks won't share with each other directly. Every outlet we bind, with the issuer's signature and the site, is an asset that compounds. |
| 2 | **Revocation and report flywheel** (CAUTION outcomes, user reports, issuer revocations feed status lists) | Medium-hard | Cross-app reports about *places* ("QR at Hampankatta parking lot 2 doesn't match") build up only where usage is dense. Keep it to aggregate, place-level signals: no user profiles, nothing sold. |
| 3 | **Embedding in PSP SDKs and RBIH/DPIP rails** | Medium | Once a PSP logs our signed verifyPayee result in its dispute flow, and a bank's grievance team relies on the evidence pack, switching becomes costly. This only holds if we get there before NPCI ships a native version. |
| 4 | **The four-state signal as a public "padlock"** | Not a moat by itself | A standard is free to copy *by design*. The value is being the reference implementation and the accreditation operator behind it, like a certificate authority rather than the padlock icon. |
| 5 | **Two-sided merchant and payer network effects** | Weak early, strong late | Merchants enrol only if payers see the badge, and payers care only if local shops carry it. This only works district by district. |

**Build first:** asset 1, in one district (Mangaluru), with 3 issuer types: a market association, an RWA, and a college or temple. Publish the verifyPayee spec openly at the same time, so the registry is the thing others plug into. Everything else rides on the registry's coverage.

## 3. Daily-life hooks (used without thinking about fraud)

| # | Moment | Feature serving it |
|---|---|---|
| 1 | Kirana owner opens shop at 7am; the app confirms "your counter QR plate is still yours" from overnight scan data | Merchant Trust Kit, replacement alert |
| 2 | Monthly society maintenance via the noticeboard QR | RWA as local issuer; VERIFIED fast lane |
| 3 | Rent to landlord on the 5th | Payee Continuity (feature A below) |
| 4 | College or school fee before a deadline | Institution record plus bill-reference intent match |
| 5 | Mall and hospital parking QR | Site binding; swapped sticker gets CAUTION |
| 6 | Restaurant table QR after dinner | Outlet and terminal binding |
| 7 | Temple or church donation QR (Mangaluru: Kudroli, Milagres) | Verified institution record, spoken in Kannada/Konkani |
| 8 | Salary to the cook, maid or driver | P2P known payee; account-change alert |
| 9 | Fish or vegetable market vendor with no soundbox | Market-association issuer; vendor sees credit confirmed from the PSP, not a screenshot |
| 10 | Finding an electrician or tiffin service nearby | "Verified shops near me" (ONDC-shaped discovery) |
| 11 | Parent's phone: a senior pays a new payee during a call | Hold plus Ask Someone, linked to their UPI Circle primary |
| 12 | Fuel pump | Dynamic or terminal-bound QR, fast lane |

Habit-forming ones: 1, 2, 3, 8. They recur monthly or daily, involve the same payee, and the user values *continuity*, not fraud alerts.

## 4. New feature ideas

**A. Payee Continuity with issuer-attested change notices.** For recurring payees (rent, society, fees, staff, suppliers), the app remembers the bound payee. If the account behind "Sunrise Apartments RWA" changes, payment is held until the *issuer* (the RWA secretary's signed key) attests the change. This also covers invoice and bank-detail-change fraud.
*Hard to clone:* a PSP can alert on "new account" from history. It cannot get a *signed* change notice without the issuer network (asset 1).
*3-day effort:* **Build** (about 4 hours: one registry field, one rule, one screen).

**B. Spoken issuer line in local languages.** One standard sentence, spoken: "You are SENDING ₹500 to Ramesh Parking. Mangaluru City Corporation confirms this payee at this place." It names the accountable issuer aloud in Kannada, Tulu, Konkani and Hindi, with a pictogram.
*Hard to clone:* GPay can add TTS in a week. It cannot say "*Mangaluru City Corporation* confirms" without the issuer relationship. Tulu and Konkani are not in Hello! UPI.
*3-day effort:* **Build** using pre-recorded clips for Tulu and Konkani, and TTS for Kannada, Hindi and English.

**C. Verified Lane discovery.** A map or list of enrolled outlets where payment is VERIFIED with zero friction, shown as an ONDC-shaped catalogue. This gives the merchant a reason to enrol: discovery and a badge. That turns the two-sided loop on.
*Hard to clone:* the list is only as good as the registry's density, so it inherits asset 1.
*3-day effort:* **Simulate**: mock catalogue, 15 to 20 seeded outlets. Real ONDC integration goes on a slide.

## 5. Business model

Users pay nothing, ever. No user data is sold, profiled or shared beyond aggregate place-level signals.

| Payer | Pays for | Pricing logic (all A) |
|---|---|---|
| PSPs/TPAPs | SDK plus verifyPayee calls | ₹0.01–0.03 per verification (A). Benchmark: cheaper than one fraud dispute (₹200–500 handling cost, A) per ~10,000 checks. At 5% of ~16bn monthly P2M transactions and ₹0.02, that is ≈ ₹1.6 cr per month (A). |
| Acquiring banks | "Verified at place" merchant tier, bulk outlet binding | ₹100–300 per outlet per year (A) |
| Banks/grievance teams | Evidence-pack API per dispute | ₹20–50 per pack (A), against manual investigation cost |
| Merchants (optional) | Premium kit: plate alerts, multi-outlet, dynamic QR | ₹29–49 per month (A). The basic badge stays free. |
| Local issuers | Receive (not pay) ₹10–20 per verified outlet (A) | Pays for their onboarding effort. Without this, issuers won't do the work. |

**Path:**
1. **Companion app (Dec 2026–Q2 2027):** no revenue. Proves comprehension, coverage and detection in one district.
2. **PSP or bank SDK pilot (2027):** one partner, ideally Karnataka Bank (headquartered in Mangaluru) or a TPAP met through RBIH. Per-call fees start.
3. **Shared verifyPayee registry (2028+):** acquirer- or NPCI-level, with us as operator, technology service provider, or accredited issuer aggregator.

**Honest problem:** UPI P2M runs at zero MDR, so PSPs fight every paisa of cost. Revenue depends on regulatory pull (RBI's April 2026 paper pushing toward friction) more than on PSP goodwill.

## 6. Top 5 risks to "irreplaceable"

| Risk | Response |
|---|---|
| 1. **NPCI builds outlet binding plus a trust signal natively** into signed QR | Most likely outcome, so plan for it. Build as an extension of NPCI's spec, not a rival. Pitch to be *adopted*: the open spec plus reference implementation handed to NPCI, IDPIC or RBIH. We keep the part they won't run: accrediting and operating long-tail local issuers, as an accredited issuer aggregator or TSP. An acqui-hire or tech contract is a valid exit. |
| 2. **GPay or PhonePe ship in-house "verified merchant" badges** | Those badges only cover their own acquired merchants, and users see different badges in different apps. Push the "one signal across apps" standard through RBIH. Neutrality is the counter. |
| 3. **Cold start: merchants don't enrol** | Bulk enrolment through issuers (one market association = 200+ stalls, A). Win density in one district before going wide. Give merchants discovery (C) and plate alerts as the reason to enrol. |
| 4. **PSPs won't pay** under zero MDR | Make the case as an alternative to RBI's blanket one-hour delay. Get the signal consumed by DPIP so banks pay for fraud-loss reduction. Apply for an RBI sandbox cohort. |
| 5. **A mis-issued VERIFIED makes the news** and kills trust in the signal | Wording ("issuer confirms payee here", never "safe"). Issuer accountability and revocation SLAs. Transparency log. Coaching signals always override VERIFIED. Show issuer names so blame lands on the right issuer. |

**Bottom line:** the product is not the moat. The **neutral, issuer-backed outlet registry** is. Pitch it to RBIH as public digital infrastructure that a startup operates and NPCI can absorb, not as an app that competes with GPay.
