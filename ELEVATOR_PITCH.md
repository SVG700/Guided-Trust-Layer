# Guided Trust Layer: elevator pitch and business case

Track 2, Next-Generation Digital Banking Experience. Every number marked **(A)** is our assumption; every other number has a source at the end. Figures in ₹ use ₹89 = US$1.

---

## 1. The elevator pitch

### 60 seconds (say this)

> India makes about 824 million UPI payments a day. Before you type your PIN, UPI shows you one thing: a name. But a swapped QR sticker at a car park shows a perfectly real name: the mule's.
>
> **Guided Trust Layer tells you, before the PIN, who vouches for this payee, at this counter, for what you meant to pay, in your language.** A local body that already knows the shop, a traders' association, a campus, a temple trust, a bank, signs a digital credential. If the QR is not the one registered here, you see CAUTION, and the shop owner is alerted the same minute. If the issuer withdraws a shop, every payer sees it on the next scan.
>
> About 22 crore UPI users have primary education or less, by our estimate. For them we speak the verdict in Kannada or Hindi, and hold a coached payment for 30 seconds.
>
> Banks pay ₹0.05 per check, against ₹200–500 to handle one dispute. That is a ₹300 crore market we can reach, inside a US$1 billion fraud-prevention market growing 22% a year. It works today: 21 live scenarios, real signatures, real UPI hand-off. We are asking for ₹15 lakh to pilot 500 shops in Mangaluru with one bank.

### 15 seconds (corridor version)

> UPI shows you a name. We show you who vouches for that payee, at this counter, before you type the PIN, in your language. Banks pay paise per check instead of hundreds of rupees per dispute. Working prototype, Mangaluru pilot next.

**Unique selling point:** a neutral, cross-app record of *which payee belongs at which place*, signed by an accountable local body and withdrawable in seconds. Payment apps show names; banks score risk; nobody answers "does this QR belong here, and is this what I meant to pay?"

---

## 2. Problem and opportunity

| | Figure |
|---|---|
| UPI payments, Nov 2026 | 24.72 bn a month, ₹31.13 lakh crore, about 824 M a day |
| Person-to-merchant share | about 63% of volume |
| UPI users onboarded, June 2026 | 55.49 crore |
| UPI fraud, Apr–Nov FY26 | 10.64 lakh cases, ₹805 cr (about 1.33 lakh cases a month, up from about 1.05 lakh in FY25) |
| UPI QR codes in use | 709 M+ |

**Who is most exposed.** Our estimate (A) from World Bank Findex data: about **330 M** UPI users have secondary education or more, and about **225 M** (22 crore) have primary education or less. The second group reads names poorly, is easiest to coach over a call, and is who UPI's next growth comes from. India's literacy is 81.1%, 70% for rural women.

**Why now.** The bank-verified name rule (2025) did not stop the rise in cases. RBI is building shared intelligence (DPIP, MuleHunter.AI), but it is bank-facing. Nothing reaches the payer at the one moment that matters: before the PIN.

---

## 3. Feasibility

| Test | Status | Evidence |
|---|---|---|
| **Technical** | Proven | Working prototype: payer app (Android APK), shop owner app, issuer portal, bank trust desk. Ed25519-signed verdicts and credentials, hash-chained audit log, real hand-off to UPI apps. 99 automated tests. |
| **Economic** | Proven on paper | Our cost about ₹0.005 per check (A) against a ₹0.05 price: 90% gross margin. One avoided dispute pays for about 4,000–10,000 checks. |
| **Operational** | To prove in pilot | Issuers enrol shops in bulk: one market association is 200+ stalls (A). Revocation takes seconds. |
| **Regulatory** | Clear path | We are a technology service provider to regulated entities, not a payment system: no PIN, no money held. RBI On-Tap Regulatory Sandbox (via PRAVAAH) with a partner bank. DPDP Act: aggregates by place, no payer profiles, location never leaves the phone. |

---

## 4. Market size (bottom-up approach)

**Why bottom-up.** Our revenue is per check, and UPI volume is published by NPCI every month, so a bottom-up count is verifiable. Top-down reports on India's fraud-prevention market disagree with each other (US$1.0 bn to US$1.7 bn) and do not separate payments. We use top-down only as a cross-check.

| | Build | Per year |
|---|---|---|
| **TAM**: every shop payment checked, every shop onboarded | 187 bn shop payments × ₹0.05 = ₹935 cr; plus 65 M shops × ₹150 one-time, over 3 years = ₹325 cr | **₹1,260 cr (US$140 M)** |
| **SAM**: what we can sell | Checks on new or changed payees only, 20% of shop payments (A): 37 bn × ₹0.04 = ₹150 cr. Place-bound small shops, 30 M (A) × ₹150 over 3 years = ₹150 cr. Evidence packs: 13 lakh cases × ₹30 = ₹4 cr | **₹300 cr (US$34 M)** |
| **SOM**: what we plan to win | Year 3: 50 M checks a month, issuers, outlets = **₹2.9 cr** (1% of SAM). Year 5: 3–5% of SAM | **₹10–15 cr by Year 5** |

**Top-down cross-check.** India's fraud detection and prevention market is about US$1.0 bn in 2026 (₹8,900 cr), growing about 22% a year. Our TAM is about 14% of it: a believable slice, not an inflated one.

**Growth.** UPI volume grows 25–30% a year. Even with our price falling to ₹0.03, the checks part of the TAM reaches about **₹1,700 cr by 2031** (A).

---

## 5. Competition

| Who | What they do | What they don't do | Our position |
|---|---|---|---|
| Bank-verified payee name (NPCI) | Shows the account holder's real name | Says nothing about place or purpose; a mule's real name passes | We add place and purpose on top |
| Google Pay, PhonePe, Paytm warnings | In-app risk alerts; PhonePe blocks very-high-risk numbers | Each covers its own app; no rival reads another's merchant list | Neutral: one signal every app can read |
| DoT Financial Fraud Risk Indicator | Scores risky mobile numbers | Negative list only; cannot vouch for an honest shop | We vouch for good payees, not only flag bad ones |
| Soundboxes (Paytm, PhonePe, BharatPe) | Announce received payments | Already solve fake screenshots for their merchants; nothing for the payer | We serve vendors without a soundbox, and alert owners to swapped plates |
| RBI's MuleHunter.AI, DPIP | Bank-side mule detection and shared intelligence | Invisible to the payer; no "vouched at this place" record | They are customers of our signal: risk feed in, signals out |
| Bank fraud engines (FRM vendors) | Score transactions inside the bank | Act after the PIN, inside one bank | We act before the PIN, across banks |
| Truecaller-style caller ID | Names unknown callers | Not tied to UPI payees or places | Different moment, different data |

**Moat.** The features can be copied in a sprint. The **issuer network and outlet registry** cannot: it is field work and local relationships, and it compounds district by district, like a credit bureau that exists because banks won't share with each other directly.

---

## 6. SWOT

| **Strengths** | **Weaknesses** |
|---|---|
| Works today across apps; signed, auditable verdicts | No bank or issuer signed up yet |
| Verdict comes from fixed rules, not AI: explainable to RBI | Cold start: merchants enrol only if payers see the badge |
| Built for low-literacy users: voice, 3 languages, 4 colours | Revenue depends on banks paying under zero MDR |
| 90% gross margin (A); no money or PIN handled | Student team; no compliance staff yet |
| **Opportunities** | **Threats** |
| RBI pushing pre-payment friction and shared intelligence (DPIP) | NPCI builds place-binding into signed QR natively |
| 225 M less-educated UPI users underserved by name-only checks (A) | Google Pay or PhonePe ship their own "verified merchant" badges |
| ONDC: the verified registry doubles as shop discovery | A wrongly VERIFIED shop makes the news |
| Shop owners want one list of payments from every app (built: bank link) | Data-protection or outsourcing rules slow bank partnerships |

---

## 7. The 4 Ps (marketing mix)

| P | Ours |
|---|---|
| **Product** | Payer check (Pay), issuer portal and shop owner app (Vouch), bank trust desk (Protect). One open verifyPayee spec any app can call. |
| **Price** | Payers and shops: free. Banks and payment apps: ₹0.05 per check, falling to ₹0.03. Evidence pack ₹30. Acquirers ₹150 per outlet once. Issuers ₹12k a year for the portal. |
| **Place** | Inside the payer's existing bank or payment app as an SDK; our own app only for the pilot. Shops reached through issuers, not one by one. |
| **Promotion** | District-first: a visible "verified here" plate at every enrolled counter. Bank co-branding. RBIH and hackathon credibility. Local press around temples, markets and campuses. |

---

## 8. Market strategy

1. **Beachhead: Mangaluru, 500 outlets around Hampankatta** (none contacted yet).
   - Issuers: St Aloysius campus, Central Market association, an RWA federation, Kudroli temple and Milagres church donation QRs, Smart City parking.
   - Bank: Karnataka Bank (headquartered in Mangaluru), SCDCC Bank or an urban co-operative bank.
2. **Density before breadth.** Win one district so payers see the badge everywhere they shop, then copy the playbook district by district.
3. **Sell to banks on cost, not fear.** One avoided dispute (₹200–500 to handle) pays for thousands of checks.
4. **Be adopted, not fight.** Publish the spec openly and offer it to NPCI and RBIH. We keep what they won't run: accrediting and operating thousands of local issuers.

---

## 9. Financials (assumptions)

| | Year 1 (pilot) | Year 2 (district) | Year 3 (state, one large app) |
|---|---|---|---|
| Checks a month | 0.1 M | 2 M | 50 M (0.2% of UPI volume) |
| Revenue | ₹12–16 L (mostly grants) | ₹33 L | ₹2.9 cr |
| Costs | ₹15 L | ₹60 L | ₹1.8 cr |
| Result | about break-even on the grant | –₹27 L (seed round) | +₹1.1 cr |
| Team | 4 | 6 | 10 |

**Year 1 costs (the ₹15 L ask), all (A):**
- team stipends ₹6 L;
- security audit and DPDP review ₹4 L;
- field work and issuer onboarding ₹3 L;
- cloud ₹1 L;
- sandbox application and legal ₹1 L.

**Year 3 costs, all (A):** team ₹1.2 cr; infrastructure about ₹30 L (₹0.005 × 600 M checks); field and compliance ₹30 L.

**Funding path (A):**
- ₹15 L now: grant or pre-seed.
- About ₹2 cr seed in Year 2, after a bank pilot shows results.
- Break-even in Year 3.

### Future valuation (scenarios, not forecasts)

A typical early fintech software range of 8–15× yearly revenue (A):

| Stage | Revenue a year | Valuation |
|---|---|---|
| Today, pre-seed (₹15 L for 5–10%) | 0 | ₹1.5–3 cr |
| Year 3 | ₹2.9 cr | ₹25–45 cr |
| Year 5 | ₹10–15 cr | ₹80–225 cr |

---

## 10. Roadmap

| When | Milestone | Proof point |
|---|---|---|
| Dec 2026 | Hackathon prototype (done) | 21 scenarios live; APK; 99 tests |
| Q1 2027 | Mangaluru pilot: 500 outlets, 3 issuers, 1 bank | Payers understand the verdict in a 30-second test; warnings heeded |
| Q2 2027 | RBI sandbox application with the partner bank; security audit | Sandbox admission |
| Q3–Q4 2027 | SDK inside one bank or payment app; paid checks begin | First per-check revenue |
| 2028 | District to state; one large payment app | 50 M checks a month |
| 2029+ | Registry operator for NPCI, IDPIC or RBIH; ONDC verified-shop feed | National standard |

---

## 11. Worst-case scenarios

| If this happens | Impact | What we do |
|---|---|---|
| **NPCI builds place-binding into signed QR** | Our check becomes a standard feature | Most likely long-term outcome, so we plan for it. Our spec is built to extend NPCI's. We stay the accredited operator for local issuers, or exit by tech contract or acqui-hire. |
| **Banks and payment apps won't pay** (zero MDR) | No per-check revenue | Sell the evidence pack and the bank trust desk to dispute teams instead. Sell the shop owner tier to acquirers. Push for DPIP to consume our signal. |
| **Issuers don't sign up** | No registry, no VERIFIED | Start with acquiring banks as issuers: they already do merchant checks (KYC). Pay issuers ₹10–20 per verified outlet (A). |
| **A wrongly VERIFIED shop makes the news** | Trust in the signal drops | Wording is always "issuer X confirms", never "safe". The issuer is named and can revoke in seconds. Coaching signals override VERIFIED. Signed records show who claimed what. |
| **Regulation slows bank partnerships** | Pilot delayed 6–12 months | Run inside the RBI sandbox. Hold no money, see no PIN, keep no payer profiles. |
| **Financial downside** | Year 3 revenue about ₹40 L instead of ₹2.9 cr | Keep the team at 5, stay on grants and pilot fees, and do not raise seed until a bank renews. |

---

## 12. The ask

**₹15 lakh for 12 months:**
- a 500-outlet, 3-issuer pilot with one bank;
- a security audit and DPDP review;
- the RBI sandbox application.

**Success in 12 months:**
- one bank renews;
- payers understand the verdict;
- warnings are heeded at counters.

**Do not claim:** "eliminates fraud", "safe", "first in India", any count of QR-sticker swaps, or any signed-QR mandate.

---

### Sources

- UPI volume, Nov 2026: [Inc42](https://inc42.com/?p=582846), [Business Today](https://www.businesstoday.in/latest/trends/photo/upi-in-november-about-9500-payments-every-second-and-a-record-824-million-a-day-570538-2026-12-01)
- Person-to-merchant share: [IANS/Worldline](https://ianslive.in/upi-payments-surge-33-pc-to-2285-billion-transactions-in-2025-bharat-billpay-up-40-pc--20260406141107)
- UPI users onboarded: [IBEF](https://www.ibef.org/news/upi-onboarded-55-49-crore-users-by-june-2026-transactions-reach-us-3-56-trillion-in-fy26)
- UPI fraud cases: [IANS](https://ianslive.in/upi-frauds-worth-rs-805-crore-witnessed-this-fiscal-so-far-minister--20251215175703), [YourStory](https://yourstory.com/2025/12/upi-frauds-peak-in-fy24-show-signs-of-decline-parliament-data)
- QR codes: [Business Today](https://www.businesstoday.in/personal-finance/news/story/upi-on-fast-track-payments-jump-34-as-qr-codes-cross-709-million-in-india-says-report-507192-2025-12-18)
- Education and digital payments: [World Bank Global Findex 2025, India microdata](https://microdata.worldbank.org/index.php/catalog/7916)
- Literacy: [PIB, PLFS 2025](https://pib.gov.in/PressReleasePage.aspx?PRID=2316357)
- Fraud-prevention market: [MarketsandMarkets](https://www.marketsandmarkets.com/Market-Reports/geography/fraud-detection-prevention-market/India), [IMARC](https://www.imarcgroup.com/india-fraud-detection-prevention-market)
- Acquirer incentive per QR: [Inc42](https://inc42.com/buzz/npci-unveils-new-mdr-funded-scheme-to-promote-upi-among-small-merchants/)
- Competitor details: `design/01-uniqueness-and-moat.md`
