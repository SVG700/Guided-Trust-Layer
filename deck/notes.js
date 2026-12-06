// Speaker notes: ~75 s per slide, with method and sources. Kept off the slides on purpose.
module.exports = ({ M, B, fmt, cr }) => [
`[0:00–1:15] Problem and market context.

Open: UPI now carries 824 million payments a day: 24.72 billion in November 2026, worth ₹31.13 lakh crore. About 63% of that volume is paid to merchants, and over a billion static QR codes sit on counters across India.

At the moment the payer decides, they see one thing: a name. Since June 2025 NPCI requires that name to be the bank-verified account holder. That proves who owns the account. It does not prove the account belongs at this counter. A mule account has a real name too.

And the money is moving. UPI fraud cases ran at about 1.33 lakh a month in April to November FY26, up from about 1.05 lakh in FY25. RBI's April 2026 discussion paper says most fraud is now authorised push payment: the payer presses send themselves. That is why the check has to happen before the PIN.

Method: monthly rates = annual or part-year cases divided by months (FY24 13.42 lakh/12; FY25 12.64 lakh/12; FY26 10.64 lakh/8). A Rajya Sabha reply reported FY26 to 15 March at 16.29 lakh cases / ₹1,226 cr (about 1.42 lakh a month); one outlet reported it, so the chart uses the Lok Sabha figure.
Caveat: there is no official national count of QR-swap fraud. We do not quote one.
Sources: NPCI monthly data (Business Today, Inc42, 1 Dec 2026); Worldline India Digital Payments Report 2025 in Review (6 Apr 2026) for 62.9% P2M; PwC Indian Payments Handbook 2026–31 for 72% by FY31; RBI Payment System Indicators Oct 2026 for 1,008.7 million static QR codes; Lok Sabha unstarred Q.2481 (15 Dec 2025); RBI "Exploring safeguards in digital payments to curb frauds" (9 Apr 2026).`,
`[1:15–2:30] Solution and architecture.

Guided Trust Layer sits between the scan and the PIN. It does not move money and never sees the PIN.

The three phones are real screens from our prototype with demo data: Verified (front), Caution (wrong place) and Stop (revoked credential).

Walk left to right.
1. Intent Envelope (built): the payer says what the payment is for and how much, and the app signs that before the PIN. Later, the bank can see what the payer meant.
2. Place-Anchored QR Registry (built): a local issuer, such as a market association or co-op, vouches for an outlet and signs a credential that binds the UPI ID to a numbered plate and a GPS radius. Location is checked on the phone; our server only learns "at outlet X or not". Credentials can be revoked instantly.
3. Merchant Echo (proposed, not built): the shop's phone or soundbox confirms the pending payment in about three to five seconds.
4. Bank risk signals: mule flags in, privacy-safe signals out. Simulated in the prototype; live use needs a partner bank or DPIP.

The output is a signed verdict in four states, Verified, Caution, Stop, Unverified, shown and spoken in the payer's language. Then the normal UPI app takes over. Every verdict lands in a hash-chained evidence record the bank can use in a dispute.

Be explicit: solid lines are built; dashed are proposed or partner-dependent. "Built" means working in our prototype, not deployed at scale.`,
`[2:30–3:45] Market opportunity.

Bottom-up first, because it is the more defensible number.
TAM: every merchant payment checked. November 2026 annualised is 24.72 bn × 12 = 297 bn UPI payments; 63% are to merchants, so 187 bn. At ₹0.05 a check that is ₹935 cr. Add one-time onboarding: NPCI's CEO says over 60 million merchants accept digital payments; ₹150 each, spread over three years, is ₹300 cr. TAM ≈ ₹1,235 cr.
SAM: what we can actually sell. Banks will pay only for checks on new or changed payees, which we assume is 20% of shop payments: 37 bn × ₹0.04 = ₹148 cr. Place-bound small shops, 30 M (our assumption) × ₹150 over three years = ₹150 cr. Evidence packs: about 13 lakh fraud cases a year × ₹30 = ₹4 cr. SAM ≈ ₹300 cr.
SOM: our base case in Year 5 (2031) is ₹${B.rev[4].toFixed(1)} cr, about 1% of TAM and 4% of SAM.

Top-down cross-check: MarketsandMarkets sizes India's fraud detection and prevention market at US$990 M in 2026 (about ₹8,900 cr at ₹90 to the dollar), growing 22% a year; IMARC is higher at US$2.0 bn. If ~45% relates to digital payments and ~25% of that is spent before authorisation (both our assumptions), the pre-authorisation slice is about ₹1,000 cr: the same order of size as our bottom-up TAM. Two methods, one answer.

Growth: PwC projects UPI from 242 bn transactions in FY26 to 651 bn in FY31, 22% a year, with the merchant share rising to 72%. The market grows with the rail.

Note: the earlier pitch sheet used 65 M shops (₹1,260 cr TAM). This deck uses NPCI's sourced 60 M figure.`,
`[3:45–5:00] Business model and competition.

Who pays: payer banks pay per check, ₹0.05 falling to ₹0.035 with volume. Acquirers pay ₹150 once per outlet they onboard; NPCI offers acquirers an incentive of up to about ₹300 per QR placed, subject to conditions, so this fits a budget line acquirers already think in. UPI apps carry the SDK but pay nothing. Banks buy evidence packs at ₹30 per case. Payers and shops pay nothing: that is how adoption works on UPI.

Issuers (the green arrow) bring trust, not money. An issuer is a local body that already knows the shops: a market traders' association, a co-op, a market committee. Someone from it checks the shop in person and signs a credential that binds the shop's UPI ID, its numbered plate and its location. It can revoke that credential the same day. Issuers pay nothing. We pay them ₹50 for each shop they vouch for, out of the acquirer's ₹150: an association vouching for 300 shops earns ₹15,000. Why they take part: protecting members is what an association is for; a vouched shop gets fewer wrong-payee complaints that can freeze its bank account; the badge brings customers; and the association hears first when a plate is tampered with.

Why a bank pays: a disputed payment costs far more than a check. Payment gateways publish merchant-side chargeback handling costs of ₹200–600 (Razorpay, PhonePe); there is no published bank-side figure for India, so treat that as indicative. And from 1 January 2027, RBI's liability rules make the bank prove customer negligence, so a signed record of what the payer was shown has direct value.

Landscape (the map): the horizontal axis is when a product acts, after payment or at onboarding versus before the PIN. The vertical axis is whether it flags bad accounts or vouches for a good payee at a place.
- Bank fraud engines (FICO Falcon at Axis, ACI at Federal Bank, Clari5) score transactions at the bank.
- MuleHunter.AI (29 banks) and DPIP find mule accounts; bank-side, invisible to the payer.
- DoT's Financial Fraud Risk Indicator rates phone numbers; PhonePe Protect blocks very-high-risk numbers before payment.
- NPCI's verified payee name is before the PIN but proves ownership, not place.
- KYC/KYB providers (Bureau, IDfy, Signzy) check the merchant at onboarding, not at the counter.
- Soundboxes tell the shop after the money arrives.
We are alone in the top-right in our search, but say "we found no commercial product", not "first".
Main threat: NPCI, a top app or Juspay could build place binding. Our response is to be the registry and issuer network they plug into.

Business model canvas, if asked. Key partners: local issuers (market associations, co-ops), payer banks and UPI apps, acquirers, a partner bank for risk signals. Key activities: issuer onboarding, outlet plates, the verdict API, evidence records. Key resources: the place-anchored registry, the signed-verdict engine, the issuer network. Channels: bank and app partnerships for payers; issuers and acquirer field teams for shops. Cost structure: team, field onboarding, ₹50 per outlet to the issuer who vouched, compliance and audits, cloud at about ₹0.005 a check.`,
`[5:00–6:15] Strategy: forces, PESTEL, regulation.

Porter: the hard forces are buyers and new entrants. Three UPI apps carry over 90% of volume (DoT's own statement at the FRI launch) and banks have long procurement cycles, so buyer power is high. A platform could build place binding, so the threat of entry is high; our moat is the issuer network and the signed history, which take time to copy. Substitutes and rivalry are medium: each existing control covers part of the gap. Supplier power is low.

PESTEL: the government is pushing hard on cyber fraud (DoT FRI, I4C Suspect Registry, MuleHunter.AI in 29 banks). Economically, NPCI has notified a 0.4% MDR on merchant payments above ₹2,000, capped at ₹300, explicitly to fund AI-based security; it was deferred after Diwali with no new date, so treat it as likely, not certain. Socially, 55.49 crore people are onboarded on UPI and many are first-time or non-English users, which is why the verdict is spoken. Technologically, the UPI linking spec already has signed-QR fields. Legally, DPDP main duties start 13 May 2027.

Regulation, by how it reaches us:
- Directly: CERT-In 2022 directions (6-hour incident reports, 180-day logs in India) and DPDP, where we are a data fiduciary for our own registry and a processor for bank data.
- Through bank contracts: RBI's Managing Risks in Outsourcing Directions 2025 (RBI inspection rights, data in India, incident reporting to the bank), Digital Payment Security Controls Directions 2026, NPCI's third-party risk circular, and the verified-name rule our display must not conflict with.
- In our favour: RBI/2026-27/167 applies from 1 January 2027. The bank must prove customer liability, and a customer who ignores a specific, clear warning can be held negligent. A signed record of what was shown is exactly what a bank needs.
- Not applicable: Payment and Settlement Systems Act authorisation, because we hold no funds. This is our reasoning, not a legal opinion.
- Open gap: no NPCI rule yet creates a category for third-party payee checks inside UPI apps.
Note on the brief: "DPTP" is not an Indian framework; we read it as DPDP (data protection). If DPIP (RBI's fraud-intelligence platform) was meant, it appears on slides 2, 4 and 6.`,
`[6:15–7:30] Feasibility and risk.

The bucket: what we are filling is payer trust and pilot data. Three leaks drain it before revenue arrives.
1. Over-engineering: we ship only the three primitives. Merchant Echo stays on paper until pilot data shows payers need it.
2. Ignoring compliance: we designed it in. No PIN, no funds, location stays on the phone, and our records are built for the bank's outsourcing and DPDP checks.
3. Skipping validation: a 500-outlet pilot in Mangaluru with written go/no-go gates (our targets): verdict within 2 seconds in 80%+ of scans; 60%+ of outlets keep plates up after 90 days; the bank confirms fewer disputed payments at pilot outlets.

Feasibility, in four honest buckets:
- Built and independent: Intent Envelope, the registry and issuer console, the signed and spoken verdict, the evidence chain, and the shop and bank consoles.
- Needs a partner: the SDK inside a real UPI app, a live bank risk feed, real Account Aggregator data (needs FIU registration or a partner bank), and Merchant Echo on soundboxes.
- Needs NPCI or RBI: there is no NPCI category yet for third-party payee checks inside UPI apps, and signing of static QR is not enforced.
- Long-term: one credential every bank recognises, and evidence accepted in inter-bank liability claims.

Risks: the one we take most seriously is number 3. RBI's April 2026 paper shows payments of ₹10,000 or more are about 45% of fraud cases but about 98.5% of fraud value. Shop payments are small, so we lead with dispute savings and the liability evidence, not with recovered losses. Number 1 is platform risk; our answer is to be infrastructure they plug into. Number 4, GPS spoofing, is why the verdict also uses the plate number, the issuer signature and, later, Merchant Echo.`,
`[7:30–8:45] Financials and valuation.

Revenue builds from three lines: per-check fees, outlet onboarding and evidence packs, plus paid pilots in the first two years. Issuers pay nothing: ₹50 of each ₹150 outlet fee goes to the issuer who vouched, and we count it as a direct cost.
Base case, ₹ crore, 2027 to 2031:
- Revenue: ${fmt(B.rev)}
- Costs: ${fmt(B.cost)}
- EBITDA: ${fmt(B.ebitda)}
- Year-end cash after ₹15 lakh now and about ₹2 crore seed in 2028: ${fmt(B.cash)}
Break-even is Year 3 (2029). Gross margin is about ${B.gross[4]}%: a check costs about half a paisa to run against a price of 3.5 to 5 paise, and a third of every outlet fee goes to the issuer.

Drivers (base): paid checks of 0.1 M a month in 2027, 2 M, 40 M, 110 M and 220 M by 2031, about 1.4% of UPI's monthly merchant payments today (0.9% of all UPI payments). Price falls from ₹0.05 to ₹0.035 with volume. Outlets onboarded per year: 500, 10k, 40k, 1 lakh, 1.5 lakh. Team grows from 4 to about 28 people.

Scenarios: conservative assumes a third of base volume and slower outlets; it does not break even by 2031 (Year-5 EBITDA ${cr(M.conservative.ebitda[4])}) and would need another raise or a slower team ramp. Optimistic assumes about 2.4× base volume and breaks even in 2029 with Year-5 revenue of ${cr(M.optimistic.rev[4])}.

Valuation: we value Year 5, not today. Base ₹${B.rev[4].toFixed(1)} cr × 9× EV/revenue ≈ ₹${Math.round(B.val[4])} cr, cross-checked at 20× EBITDA ≈ ₹${B.ebitdaCross} cr. Comparable fraud and identity companies priced at roughly 9–14× ARR (BioCatch, Socure), and Indian listed fintechs trade near 9–11× revenue (Paytm, PB Fintech). Those are scaled, profitable businesses, so we use the low end and say so. Today's round is a negotiation: ₹15 lakh for 5–10% implies ₹1.5–3 crore post-money.
Caveats: pre-tax, undiscounted, and no revenue yet. Every driver is our assumption.`,
`[8:45–10:00] Roadmap and vision, then the ask.

Three lanes.
Product: today the prototype runs two of the three primitives. In 2027 we ship the pilot SDK and build Merchant Echo only if pilot data supports it. In 2028 we take a live bank risk feed, ideally from DPIP. From 2029, a registry shared by several banks and an evidence API; by 2031, one outlet credential every bank can read.
Go-to-market: Mangaluru first, with 500 outlets, one bank and three issuers. Then Karnataka at 10,000 outlets, four states at 40,000, and national through acquirers at 1 to 1.5 lakh outlets a year. These match the model.
Regulatory: apply to the RBIH or RBI sandbox now. 2027 brings RBI's liability rules in January and DPDP duties in May. A CERT-In empanelled audit in 2028. And the long one: working with NPCI on a rule that lets third-party payee checks run inside UPI apps.

How it compounds: issuers vouch, outlets get plates, payers see verdicts, banks get evidence, and when more banks ask for evidence, more issuers join.

The ask: ₹15 lakh for a six-month pilot in Mangaluru. Plates and field onboarding 40%, security audit and DPDP readiness 25%, team 20%, cloud and voice 15%.
Best case: by 2031, 3.3 lakh outlets vouched a year and about ₹${Math.round(M.optimistic.rev[4])} crore revenue in the optimistic case, as shared infrastructure for UPI.

Close: "UPI made paying instant. We show who stands behind the payee, before the PIN." Then take questions.`,
];
