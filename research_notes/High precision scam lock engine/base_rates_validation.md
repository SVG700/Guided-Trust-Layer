# Base-rate maths and validation plan for a ≥95% precision scam-payment lock (India)

Notes as of 6 Dec 2026. Definitions used throughout:
- **Base rate (π)**: share of payments in a population that are scam payments.
- **TPR (recall)**: share of scam payments the tier catches.
- **FPR**: share of genuine payments the tier wrongly catches.
- **Precision**: of the payments the tier catches, the share that really are scams. Precision = (TPR × π) / (TPR × π + FPR × (1 − π)).
- "Lock" = hard tier the payer cannot lift alone; "hold" = delay/cooling-off; "nudge" = warning only.

All calculations below were run in Python (standard library only) and can be checked by hand.

---

## 1. Prevalence: how rare are scam payments in India?

### Takeaway
Across all Indian digital payments, reported fraud is roughly **1 in 100,000 to 1 in 150,000 transactions** (about 0.001%). That is far too rare for any single classifier to hit 95% precision on the whole stream. Digital-arrest losses are concentrated in a small number of large payments (average loss about ₹1.6 lakh per complaint in 2024), so the base rate inside a filtered "on a call + new payee + high amount" group is likely hundreds of times higher. No public data measures that group directly.

### Cited Findings

**Payment volumes (latest)**
- UPI, Nov 2026: 24.72 billion transactions worth ₹31.13 lakh crore. That is a record daily average of about 824 million, down 2.9% month on month from October's 25.47 billion and up about 21% from 20.47 billion in Nov 2025 (NPCI data as reported). — [Inc42](https://inc42.com/?p=582846); [Business Today](https://www.businesstoday.in/latest/trends/photo/upi-in-november-about-9500-payments-every-second-and-a-record-824-million-a-day-570538-2026-12-01); [Free Press Journal](https://www.freepressjournal.in/tech/scan-pay-repeat-indias-upi-transactions-surge-21-to-2472-billion-in-november)
- RBI Payment System Indicators, Oct 2026 (provisional; volume in lakh, value in ₹ crore). — [RBI PSI Oct 2026](https://rbi.org.in/SCRIPTs/PSIUserView.aspx?Id=65)

| System | Oct 2025 volume | Oct 2026 volume | Oct 2026 value | Avg ticket Oct 2026 (computed) |
|---|---|---|---|---|
| UPI | 207,009 lakh (20.7 bn) | 254,667 lakh (25.47 bn) | ₹31.53 lakh cr | ≈ ₹1,238 |
| IMPS | 4,036 lakh | 3,751 lakh (375 mn) | ₹7.63 lakh cr | ≈ ₹20,330 |
| NEFT | 8,791 lakh | 9,116 lakh (912 mn) | ₹50.12 lakh cr | ≈ ₹54,985 |
| RTGS | 296.8 lakh | 351.9 lakh (35 mn) | ₹234.5 lakh cr | — |
| Total digital payments | 241,798 lakh (24.2 bn) | 294,548 lakh (29.5 bn) | ₹332.4 lakh cr | — |

- UPI is ≈86.5% of all digital payment volume in Oct 2026 (254,667 / 294,548, computed from [RBI PSI](https://rbi.org.in/SCRIPTs/PSIUserView.aspx?Id=65)).

**Fraud counts and amounts**
- UPI fraud figures, per a Lok Sabha written reply by MoS Finance Pankaj Chaudhary (reported 16 Dec 2025): FY24 13.42 lakh incidents / ₹1,087 cr; FY25 12.64 lakh / ₹981 cr; FY26 to November 2025 10.64 lakh / ₹805 cr. — [Free Press Journal](https://www.freepressjournal.in/tech/india-reports-805-crore-upi-fraud-till-nov-fy26-amid-rising-digital-payments). A separate report claims 16.29 lakh incidents / ₹1,226 cr for "the current financial year", which conflicts with these figures. — [search summary of Kashmir Life / Yourstory reports](https://yourstory.com/2025/12/upi-frauds-peak-in-fy24-show-signs-of-decline-parliament-data). The conflict is unresolved.
- NCRP (I4C) cyber financial fraud, calendar 2025: 24,02,579 financial-fraud complaints (19,18,835 in 2024; 13,10,357 in 2023), per a MoS reply as reported. — [Dynamite News](https://www.dynamitenews.com/national/cyber-frauds-mount-to-rs22495-crore-in-2025-over-rs8000-crore-saved-through-rap). ThePrint, using MHA data, gives 28.15 lakh cyber-fraud complaints in 2025 (22.68 lakh in 2024), losses of at least ₹22,495 cr in 2025 (₹22,845 cr in 2024), and 55,484 FIRs. — [ThePrint, 21 Feb 2026](https://theprint.in/india/cybercrime-saw-24-spike-in-2025-indians-lost-rs-22495-crore-mainly-in-investment-scams/2859930). A third I4C-based figure gives ₹19,813 cr and about 21.8 lakh complaints. — [FastBull](https://www.fastbull.com/brokersview/news/indians-lost-over-%E2%82%B9198-billion-to-financial-fraud-in-2025-i4c-ncrp-data-show-319040)
- 2025 mix (ThePrint/MHA): investment fraud was 35% of cases and 76% of money lost; digital arrest 6% of cases and 9% of money (≈₹2,000 cr implied); sextortion 19% of cases and 4% of money. — [ThePrint](https://theprint.in/india/cybercrime-saw-24-spike-in-2025-indians-lost-rs-22495-crore-mainly-in-investment-scams/2859930)
- 2024 cyber-fraud losses were ₹22,845 cr, up 206% from ₹7,465 cr in 2023, with 36.37 lakh financial-fraud incidents (MHA, Lok Sabha). — [Scroll](https://scroll.in/latest/1084796/indians-lost-rs-22845-crore-to-cyber-fraud-in-2024-a-206-rise-from-previous-year-centre)
- Digital arrest, 2024: ₹1,935.51 cr lost across about 1.23 lakh NCRP complaints (Rajya Sabha reply). For 2022 to Feb 2025: ₹2,576 cr across 2.4 lakh cases. Jan–Feb 2025: 17,718 incidents and ₹210.21 cr. — [Inc42](https://inc42.com/buzz/indians-lost-inr-1935-cr-to-digital-arrest-scams-in-2024-govt); [Scroll](https://scroll.in/latest/1080247/over-38-lakh-cyber-fraud-complaints-since-2021-most-from-up-maharashtra-centre). MHA told Lok Sabha that NCRB does not keep digital-arrest data separately, so these figures come from NCRP complaint tags. — [PIB/MHA](https://pib.gov.in/PressReleasePage.aspx?PRID=2114750)
- Digital arrest, full-year 2025: ThePrint reports 17,264 cases and ₹644 cr, a decline from 2024. — [ThePrint](https://theprint.in/india/governance/after-465-spike-in-2024-mha-data-shows-digital-arrest-scams-are-on-a-decline-in-india/2857002). This conflicts with the 6%-of-cases and 9%-of-money shares in the other ThePrint piece (≈1.7 lakh cases and ≈₹2,000 cr). The two may use different definitions (FIRs vs complaints), so the full-year 2025 figure is unresolved.
- RBI Annual Report 2025-26 (bank-reported frauds): 10,114 cases worth ₹48,021 cr, mostly loan frauds. The "cards, internet and digital payments" category fell to 293 cases and ₹29 cr in FY26, from 13,332 cases and ₹517 cr in FY25 and 28,836 cases and ₹1,452 cr in FY24. — [Outlook Business](https://www.outlookbusiness.com/news/financial-institutions-report-over-10000-cases-of-fraud-involving-48000-cr-in-fy26-rbi-data); [Outlook Money](https://www.outlookmoney.com/banking/fraud-cases-fall-but-amount-involved-climbs-to-rs-48021-crore-in-fy26-says-rbi-annual-report). The same reports say the RBI is considering a universal on/off switch for digital payment modes. — [Free Press Journal](https://www.freepressjournal.in/business/bank-fraud-amount-jumps-46-to-48021-crore-in-fy26-rbi-weighs-kill-switch-to-curb-digital-risks)
- Under-reporting: in a LocalCircles UPI survey (Mar–Jun 2025, 32,000+ respondents), over 51% of victims did not report the fraud. LocalCircles separately estimates that 6 in 10 Indians do not report financial fraud, and 9 in 10 do not report frauds under ₹1,000. — [Business Standard](https://www.business-standard.com/finance/news/upi-transaction-fraud-india-survey-one-in-five-users-hit-localcircles-125062601141_1.html); [Money9](https://www.money9.com/news/exclusive/raising-upi-and-credit-card-fraud-60-of-them-going-unreported-138845.html)

### Inferences (calculations shown)
- **UPI fraud per transaction (FY26, Apr–Nov 2025):** 10.64 lakh incidents ÷ (about 8 months × ~20 bn UPI txns/month ≈ 160 bn) ≈ 6.4 × 10⁻⁶, or **about 1 in 150,000 UPI transactions**. The denominator is a proxy that uses the Oct 2025 RBI volume of 20.7 bn for all 8 months; early FY26 months were lower, so the true ratio is somewhat higher, roughly 1 in 140,000. By value: ₹805 cr ÷ (8 × ₹27.3 lakh cr) ≈ 0.0037% of UPI value.
- **NCRP complaints per digital transaction (2025):** 24.0 lakh ÷ (24.2 bn/month × 12 ≈ 290 bn) ≈ 8.3 × 10⁻⁶, or **about 1 in 120,000**. Using 28.15 lakh gives about 1 in 103,000. Losses of ₹22,495 cr ÷ about ₹325 lakh cr annual digital value ≈ 0.007% of value. This is an upper-bound-ish ratio, because not every NCRP complaint is a single digital payment, and some involve many payments.
- **Correcting for under-reporting:** if about 51–60% of victims never report, the true base rate is about 2–2.5× the reported one, roughly **1 in 50,000 to 1 in 75,000**. Either way it sits around 10⁻⁵.
- **Per high-value transaction:** average loss was ₹1.57 lakh per digital-arrest complaint in 2024 (₹1,935.5 cr ÷ 1.23 lakh) and about ₹94,000 per NCRP financial-fraud complaint in 2025 (₹22,495 cr ÷ 24.0 lakh), against an average UPI ticket of about ₹1,238. Scam money is therefore heavily concentrated in the high-value tail. Because the share of UPI transactions above (say) ₹50,000 is not published (see Gaps), the base rate in that tail cannot be computed exactly. The direction is clear, though: restricting to high-value payments raises π by one to two orders of magnitude.
- **Filtered sub-population (illustrative only; the parameters are assumptions, not data):** suppose a rule "payer is on an active call (especially video or unknown number) + payee is new + amount ≥ ₹X" keeps 0.1% of all payments but contains 30% of scam payments. Then π_filtered = 0.30 × 6.4×10⁻⁶ ÷ 0.001 ≈ **1.9 × 10⁻³ (about 1 in 500)**, a 300× enrichment. Stricter combinations, such as a third same-day payment to the same new payee during a call longer than 30 minutes, plausibly push π toward 1–10%, but this needs to be measured in shadow mode.

### Gaps
- No public NPCI or RBI distribution of UPI or IMPS transaction counts by amount band (for example, share ≥ ₹50k), so the base rate per high-value transaction can only be bounded, not computed.
- No public data on what share of payments happen during an active phone or video call, or to first-time payees. The filtered-population base rate is therefore an assumption to be measured in shadow mode.
- The full-year FY26 UPI fraud count and the 2025 digital-arrest totals conflict across sources (₹644 cr / 17,264 cases vs an implied ≈₹2,000 cr). I found no 2026 Parliament reply with 2026 year-to-date counts.
- I could not confirm from the primary PDF the RBI Annual Report's threshold and definition for the "cards/internet/digital payments" fraud category, which is why its FY26 count (293) is so much smaller than NPCI and NCRP counts. Do not use it as a base rate.

---

## 2. Bayes: precision as a function of base rate, TPR and FPR

### Takeaway
At the population base rate (about 10⁻⁵), 95% precision would need an FPR of about 4 in 10 million, which is not achievable. Inside a filtered group with π ≈ 0.2%, it needs an FPR of about 8 in 100,000. At π ≈ 5–10% it needs only about 0.2–0.5%, which is achievable. The claim is only credible if it is scoped to the lock tier in a pre-filtered population.

### Cited Findings
- Stripe illustrates the base-rate trap: if 0.1% of transactions are fraudulent and a system blocks 1% of legitimate ones, it blocks 10 genuine customers for every fraudster. That is precision of about 9%. — [Stripe](https://stripe.com/resources/more/payment-fraud-detection-and-approval-rates)
- Fraud investigators care most about "alert precision" because their capacity to check alerts is limited. — [Dal Pozzolo et al., IJCNN 2015](https://boracchi.faculty.polimi.it/docs/2015_04_Credit_Card_Fraud_Detection_DalPozzolo_Boracchi_Caelen_Alippi_Bontempi.pdf)

### Inferences (worked maths)
**Formula.** Precision P = TPR·π / (TPR·π + FPR·(1−π)). Solving for the FPR needed to reach a target precision P:

FPR_max = TPR · π · (1 − P) / (P · (1 − π))

For P = 0.95 this is about TPR · π / 19 (when π is small).

**Table: precision at TPR = 0.80**

| Base rate π | FPR 1% | FPR 0.1% | FPR 0.01% | FPR 0.001% | FPR needed for 95% (TPR 0.8) | (TPR 0.5) |
|---|---|---|---|---|---|---|
| 1 in 100,000 (10⁻⁵) – whole stream | 0.1% | 0.8% | 7.4% | 44% | 4.2 × 10⁻⁷ | 2.6 × 10⁻⁷ |
| 1 in 10,000 | 0.8% | 7.4% | 44% | 89% | 4.2 × 10⁻⁶ | 2.6 × 10⁻⁶ |
| 1 in 1,000 | 7.4% | 44.5% | 88.9% | 98.8% | 4.2 × 10⁻⁵ | 2.6 × 10⁻⁵ |
| 1 in 100 | 44.7% | 89.0% | 98.8% | 99.9% | 4.3 × 10⁻⁴ | 2.7 × 10⁻⁴ |
| 5% | 80.8% | 97.7% | 99.8% | ~100% | 2.2 × 10⁻³ | 1.4 × 10⁻³ |
| 10% | 89.9% | 98.9% | 99.9% | ~100% | 4.7 × 10⁻³ | 2.9 × 10⁻³ |
| 20% | 95.2% | 99.5% | ~100% | ~100% | 1.05 × 10⁻² | 6.6 × 10⁻³ |

**Worked example A (whole UPI stream).** π = 1/150,000, TPR = 0.8, FPR = 0.01% (1 in 10,000, which is already excellent).
Per 150 million payments: 1,000 scams → 800 caught. 149,999,000 genuine × 0.0001 → about 15,000 wrongly caught. Precision = 800 / (800 + 15,000) ≈ **5%**. Locking on this would be 19 wrong locks for every right one.

**Worked example B (filtered group, π = 1 in 500).** Per 1,000,000 filtered payments: 2,000 scams and 998,000 genuine. At TPR 0.8 and FPR 0.01%: 1,600 TP vs about 100 FP → precision ≈ **94%**. At FPR 0.003%: 1,600 vs 30 → 98%.

**Worked example C (odds form, easier for non-statisticians).** Posterior odds = prior odds × likelihood ratio (LR). 95% precision means odds of 19:1.
- Starting from 1:150,000, the evidence must carry a combined LR of about 19 × 150,000 ≈ **2.85 million**.
- Starting from 1:500 (after the filter), the evidence needs an LR of only about **9,500**. For example, signals with LRs of 30 (on a call with an unknown number for more than 20 minutes) × 20 (new payee that is a recently opened account or on a mule list) × 16 (amount far above the payer's normal) multiply to 9,600, if the signals are roughly independent. They usually are not fully independent, so the real combined LR is lower. That is why it must be measured, not multiplied on paper.
- An under-reporting correction (true π about 2× reported) halves the LR needed, but you cannot count on it until it is measured.

### Gaps
- No published Indian data on the likelihood ratios of individual signals (call-in-progress, new payee, amount z-score, mule-account flags) for scam payments. These must come from shadow-mode data.

---

## 3. How layered filtering and abstain tiers keep the lock tier at high precision

### Takeaway
Precision at the top tier comes from two levers. The first is **enrichment**: earlier filters raise π for the tier that acts. The second is **abstention**: the hard lock acts only on the highest-confidence slice and hands the rest to softer tiers (hold or nudge), which do not need 95% precision. Selective-classification theory formalises this as trading coverage for risk, with a statistical guarantee on the error rate of the accepted (here, locked) slice.

### Cited Findings
- Selective classification (Geifman & El-Yaniv, NeurIPS 2017): given a trained model, the "Selection with Guaranteed Risk" (SGR) method picks a confidence threshold so that error on the cases the model chooses to act on stays below a user-set target with probability 1−δ. Their example is 2% top-5 ImageNet error guaranteed with 99.9% probability at about 60% coverage. Performance is summarised by the risk–coverage curve. — [arXiv 1705.08500](https://arxiv.org/abs/1705.08500); [NeurIPS PDF](https://papers.NeurIPS.cc/paper_files/paper/2017/file/4a8423d5e91fda00bb7e46540e2b0cf1-Paper.pdf)
- Theoretical basis: El-Yaniv & Wiener (JMLR 2010) give bounds of the form Pr{risk ≤ B(coverage, δ, m)} ≥ 1−δ. — [JMLR](https://jmlr2020.csail.mit.edu/papers/volume11/el-yaniv10a/el-yaniv10a.pdf). SelectiveNet shows how to convert a model to "control risk, optimise coverage". — [arXiv 1901.09192](https://arxiv.org/pdf/1901.09192)
- Industry framing: loosening thresholds raises approvals but lets more fraud through, and no configuration eliminates both. — [Stripe](https://stripe.com/resources/more/payment-fraud-detection-and-approval-rates)
- Fraud alert systems are typically evaluated by precision among the top-k alerts that investigators can review each day, because only those get labelled quickly. — [Dal Pozzolo et al., TNNLS 2018 (preprint)](https://arxiv.org/pdf/1709.08920.pdf)

### Inferences (worked cascade)
**Three-tier example inside a filtered population** (1,000,000 payments, π = 0.2% → 2,000 scams and 998,000 genuine; TPR and FPR are design targets, not measurements):

| Tier | Score cut | TPR | FPR | Scams caught | Genuine caught | Precision | What it costs a genuine user |
|---|---|---|---|---|---|---|---|
| Nudge (warning) | low | 0.90 | 5% | 1,800 | 49,900 | 3.5% | one extra tap |
| Hold (cooling-off / call-back) | mid | 0.60 | 0.2% | 1,200 | 1,996 | 37.5% | minutes to hours of delay |
| Lock (trusted-person release) | top | 0.30 | 0.003% | 600 | 30 | **95.2%** | needs trusted person's approval |

- The tiers are nested: lock ⊂ hold ⊂ nudge. Each tier's error rate fits its cost: a 96.5%-wrong nudge is acceptable because it costs a tap, while a lock must be about 95% right.
- Lock recall is deliberately low (30% of in-filter scams). The claim should be "**95% of locks are real scams**", **not** "we stop 95% of scams". Pitch materials must keep these two apart.
- Cost-sensitive threshold: lock when the expected harm of a scam exceeds the expected cost of a wrong lock. That is, lock if p(scam) × L_scam > (1 − p) × C_wrong-lock. With L_scam ≈ ₹1.57 lakh (2024 digital-arrest average) and the cost of a wrong lock valued at, say, ₹5,000 equivalent, the break-even is p ≈ 3%. So 95% is a product and trust choice, much stricter than pure loss minimisation would require. Saying this explicitly makes the 95% target look like a deliberate UX promise, not a modelling artefact.
- Precision at top-k: if capacity (for example, trusted-person bandwidth) limits locks to k per day, rank by score and report precision@k. Over time, choose the threshold with an SGR-style procedure on held-out labelled data so that the 95% lower bound holds with chosen confidence (see Section 4).
- Escalation instead of a one-shot score: a hold tier that collects more evidence (call still active after the hold, payer asks to bypass, payee account flagged by the bank) raises the LR before a lock. This is the "cascade" analogue of collecting more features before committing.

### Gaps
- I found no public Indian benchmarks of tiered-intervention precision (for example, NPCI or bank "confirm payee" warnings and their false-positive rates).
- I found no measured industry "genuine-per-fraud" false-positive ratio from a primary source. Stripe's 10:1 is a hypothetical, and a cited "3–4% of cross-border transactions wrongly declined" comes from a patent background section only. — [USPTO](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11710130)

---

## 4. Validation: proving "≥95% precision" credibly

### Takeaway
Run the lock in **shadow mode** first (score and log, but don't lock), then as a limited champion–challenger. Label every would-be lock by **adjudication** (bank or NCRP report + payer follow-up + trusted-person outcome + manual review), not by "was a complaint filed", because over half of victims never report. Report precision with a **one-sided Clopper–Pearson 95% lower bound**. To claim "≥95%" you need **at least 59 locks with 0 false positives, 93 with 1, 124 with 2, and 208 with 5**. If true precision is about 98%, plan for about 260 adjudicated locks to pass with 80% probability.

### Cited Findings
- Label delay ("verification latency"): fraud labels arrive late and only for transactions that investigators check. Most published work unrealistically assumes every label is available promptly. Investigator feedback and delayed labels behave differently and should be modelled separately. The study used more than 75 million real transactions over 3 years. — [Dal Pozzolo, Boracchi, Caelen, Alippi, Bontempi, "Credit Card Fraud Detection: A Realistic Modeling and a Novel Learning Strategy", IEEE TNNLS 2018](https://boracchi.faculty.polimi.it/docs/2017_FraudsTNNLS.pdf); [IJCNN 2015](https://boracchi.faculty.polimi.it/docs/2015_04_Credit_Card_Fraud_Detection_DalPozzolo_Boracchi_Caelen_Alippi_Bontempi.pdf)
- SCARFF (Carcillo et al.) is a scalable framework that handles imbalance, non-stationarity and feedback latency. Verification often takes days. — [search summary listing arXiv 1709.08920](https://arxiv.org/pdf/1709.08920.pdf)
- Shadow / champion–challenger practice: the challenger scores every transaction in parallel, its score is logged without affecting the outcome, and teams compare precision, recall and FPR by segment over a shadow period of about 30–60 days (illustrative documentation of unclear provenance). — [FraudShield docs](https://sulagnasasmal.github.io/fraudshield-docs/retraining.html). Vendor description: [BioCatch](https://www.biocatch.com/blog/minimizing-risk-in-model-testing). Thoughtworks describes challenger models that "score applications in production but will not make fraud decisions". — [Thoughtworks](https://www.thoughtworks.com/en-in/insights/blog/using-cd-machine-learning-models-tackle-fraud)
- Binomial intervals: the Wald (normal-approximation) interval has poor coverage that is "far more persistent than is appreciated". Brown, Cai & DasGupta recommend Wilson or Jeffreys for small n. Clopper–Pearson ("exact") is conservative, meaning it is wider than needed, which is acceptable when the aim is a defensible lower bound. — [Brown, Cai & DasGupta, Statistical Science 16(2), 2001](https://projecteuclid.org/euclid.ss/1009213286)
- About 51% of UPI fraud victims don't report. — [Business Standard / LocalCircles](https://www.business-standard.com/finance/news/upi-transaction-fraud-india-survey-one-in-five-users-hit-localcircles-125062601141_1.html)
- I4C's CFCFRMS (the 1930 helpline and portal) recorded about 23 lakh complaints and over ₹7,130 cr saved, and banks have shared 24.67 lakh mule accounts with I4C. These are label sources that can confirm a payee as fraudulent. — [ThePrint](https://theprint.in/india/cybercrime-saw-24-spike-in-2025-indians-lost-rs-22495-crore-mainly-in-investment-scams/2859930)

### Inferences (plan and maths)

**4.1 Stages**
1. **Offline back-test** on historical labelled payments from a partner bank or PSP. Use it to pick the threshold, not to support the claim.
2. **Shadow mode (8–12 weeks):** score live payments. For each would-be lock, log features and score, but take no action, or show only a nudge. Lets you measure π in the filtered group, would-be-lock volume and precision without user harm. Caveat: in shadow mode the scam completes, so the label comes from what happens next (complaint, chargeback, mule flag, follow-up call).
3. **Limited live (champion–challenger):** locks go live for a random slice, such as 10% of eligible users or one bank. Keep a random **holdout**, a small share of would-be locks that only get a hold, to keep measuring what a lock prevents.
4. **Continuous monitoring:** report precision monthly, with the CI lower bound, by segment (amount band, language, payer age band, bank).

**4.2 Label sources for each lock (adjudication rubric)**
- *Confirmed scam:* the payer or trusted person confirms coercion on a follow-up call; or an NCRP/1930 complaint, bank fraud report or mule-account flag on the payee; or the payee VPA or account is frozen or reported by other victims; or a manual reviewer finds a clear scam script (for example, "CBI/customs/parcel" call plus being told to stay on video).
- *Confirmed genuine:* the payer, after the lock, gives a verifiable genuine purpose (known relative, invoice, property payment); the trusted person approves knowing the context; no complaint against the payee after the label window.
- *Undetermined:* report these separately. Never silently count them as genuine (that biases precision down) or as scam (biases it up). Report precision in three ways: undetermined excluded, undetermined counted as false positives (worst case), and undetermined counted as true positives (best case). Investors should see the worst-case number.

**4.3 Label delay**
- Set a fixed **label window**, for example 30 days for reports and 60 days for mule flags. A lock's label is final only after its window closes. Early precision numbers will look worse, because frauds not yet reported look like false positives. Show a "label maturity" curve (precision vs days since lock), following Dal Pozzolo's point that delayed labels differ from immediate feedback.

**4.4 Label noise: unreported scams counted as false positives**
- If labels come only from complaints and a share r of real scams is never reported, then measured precision = true precision × (1 − r).
  - True 95%, r = 20% → measured 76%.
  - True 95%, r = 51% (the LocalCircles share) → measured about 47%.
- So **"complaint filed" must not be the only positive label**. Use active adjudication of every lock (follow-up call plus trusted-person account plus manual review). On a lock the user also has a reason to explain, which reduces the problem.
- The opposite error, users falsely clicking "this was genuine" while still under the scammer's control, is a real risk for digital arrest: the scammer may coach the victim to say "genuine". Do not treat the payer's own "genuine" click during or soon after a call as ground truth. Take it from a calm follow-up after the call ends, plus the trusted person's view.

**4.5 Confidence interval for precision**
Treat each adjudicated lock as a coin flip, where "heads" = real scam. With n locks and x false positives, observed precision = (n − x)/n.
- **Clopper–Pearson one-sided 95% lower bound:** the smallest precision p such that seeing x or fewer false positives in n would still have at least a 5% chance. In Excel: `=1 - BETA.INV(0.95, x+1, n-x)`.
- **Zero false positives shortcut ("rule of three"):** with 0 FPs in n locks, the 95% upper bound on the FP rate ≈ 3/n. For this to be ≤ 5%, n ≥ 60. The exact answer is 59.
- **Wilson** (recommended by Brown et al.) is slightly less conservative. Use Clopper–Pearson for the public claim, because it is the safer statement.

**Minimum number of adjudicated locks for the lower bound to be ≥ 95%** (computed exactly):

| False positives observed | One-sided 95% CP (n) | Observed precision at that n | Two-sided 95% CP (n) | One-sided Wilson (n) |
|---|---|---|---|---|
| 0 | **59** | 100% | 72 | 52 |
| 1 | **93** | 98.9% | 110 | 87 |
| 2 | **124** | 98.4% | 142 | 118 |
| 3 | 153 | 98.0% | 173 | 147 |
| 4 | 181 | 97.8% | 202 | 175 |
| 5 | **208** | 97.6% | 230 | 202 |
| 7 | 260 | 97.3% | 285 | — |
| 10 | 336 | 97.0% | 364 | — |

**Lower bound at sample sizes you might actually have:**

| Locks n | FPs | Observed | CP one-sided 95% lower | CP two-sided 95% lower | Wilson two-sided lower |
|---|---|---|---|---|---|
| 100 | 0 | 100% | 97.1% | 96.4% | 96.3% |
| 100 | 1 | 99.0% | 95.3% | 94.6% | 94.6% |
| 100 | 2 | 98.0% | 93.8% | 93.0% | 93.0% |
| 200 | 5 | 97.5% | 94.8% | 94.3% | 94.3% |
| 300 | 7 | 97.7% | 95.7% | 95.3% | 95.3% |
| 1,000 | 35 | 96.5% | 95.4% | 95.2% | 95.2% |
| 1,000 | 40 | 96.0% | 94.8% | 94.6% | 94.6% |
| 2,000 | 80 | 96.0% | 95.2% | 95.05% | 95.05% |

- Key message for non-statisticians: a system that is truly 95.0% precise can **never** prove "≥95%" at any sample size. It must actually run at about 97–99% so that the lower bound clears 95%.

**Planning sample size (power):** how many adjudicated locks give at least an 80% chance of passing "CP lower bound ≥ 95%", if the true precision is:
- 99% → about **130 locks** (pass if ≤ 2 FPs). Computed power 86%.
- 98% → about **260 locks** (pass if ≤ 7 FPs). Power 85%.
- 97% → about **630 locks** (pass if ≤ 22 FPs). Power 80%.

**Time to collect the sample:** if the lock tier fires on, say, 0.003% of 1 million filtered payments a day, that is about 30 locks a day, so 260 locks take about 9 days. In a small pilot (100k filtered payments a day) the same takes about 3 months. Pre-register the target n and the pass rule before looking, to avoid peeking or stopping when the number looks good.

**4.6 Manual review sample**
- Have two independent reviewers adjudicate **100% of locks** while n is below about 1,000. After that, review a random sample stratified by score band and amount band, with at least 200 a month so the monthly CI stays tight. Measure inter-rater agreement (Cohen's κ) and resolve disagreements with a third reviewer.
- Also review a random sample of **non-locked high-score payments** (holds and nudges) to estimate recall and the cost of the abstain tiers. Precision alone can be gamed by locking almost nothing.

**4.7 User feedback and trusted-person approvals as FP signals**
- "This was genuine" from the payer: a weak signal. It can be coached, so confirm it after the call has ended.
- Trusted-person approval to release: a stronger genuine signal if the trusted person spoke to the payer independently. In this product, release requires the trusted person's fingerprint and a call-back code, so the release rate is a direct, near-real-time FP proxy. Precision ≈ 1 − (genuine releases ÷ locks).
- Trusted-person refusal or escalation, followed by a later complaint or mule flag on the payee: a confirmed TP.
- Track the "released then reported" rate, meaning payments released as genuine that later turn out to be scams. This shows how good trusted-person judgement is and corrects the FP estimate.

**4.8 What to put in the claim**
- Suggested wording: "In [period], [n] payments were locked. Independent review confirmed [n−x] as scams. Precision is [obs]% (95% lower bound [L]%, Clopper–Pearson), counting undetermined cases as errors." Pair it with lock volume and estimated recall, so precision is not presented alone.

### Gaps
- I found no public Indian regulator guidance (RBI or NPCI) on how fraud-model precision should be validated or reported.
- I found no published measurement of label delay for NCRP or 1930 complaints (time from payment to complaint). Dal Pozzolo's "days" latency is for European card fraud. The 30/60-day windows above are design assumptions.
- I found no measured rate of coerced "this was genuine" responses in digital-arrest cases. This risk is inferred from how the scam works.
- The champion–challenger sources are vendor or consultancy material and illustrative docs, not peer-reviewed.

---

## 5. References on fraud-model precision/recall reporting and label delay

### Takeaway
The academic basis is Dal Pozzolo et al. (verification latency, alert precision, top-k evaluation), Brown–Cai–DasGupta (which binomial interval to use), and Geifman & El-Yaniv / El-Yaniv & Wiener (abstention with guaranteed risk). Industry sources mainly confirm the shadow and champion–challenger practice and the base-rate trap. None gives Indian benchmark numbers.

### Cited Findings
- Dal Pozzolo, Boracchi, Caelen, Alippi, Bontempi. "Credit Card Fraud Detection: A Realistic Modeling and a Novel Learning Strategy", IEEE TNNLS (2018). Covers verification latency, the alert–feedback interaction and precision-based evaluation. — [PDF](https://boracchi.faculty.polimi.it/docs/2017_FraudsTNNLS.pdf)
- Dal Pozzolo et al. "Credit card fraud detection and concept-drift adaptation with delayed supervised information", IJCNN 2015. Treats feedback and delayed labels separately and reports better alert precision. — [PDF](https://boracchi.faculty.polimi.it/docs/2015_04_Credit_Card_Fraud_Detection_DalPozzolo_Boracchi_Caelen_Alippi_Bontempi.pdf)
- Carcillo et al. SCARFF: scalable streaming fraud detection with feedback latency. — [arXiv 1709.08920](https://arxiv.org/pdf/1709.08920.pdf)
- Brown, Cai, DasGupta. "Interval Estimation for a Binomial Proportion", Statistical Science 16(2):101–133 (2001), doi:10.1214/ss/1009213286. — [Project Euclid](https://projecteuclid.org/euclid.ss/1009213286)
- Geifman & El-Yaniv. "Selective Classification for Deep Neural Networks", NeurIPS 2017. — [arXiv](https://arxiv.org/abs/1705.08500)
- El-Yaniv & Wiener. "On the Foundations of Noise-free Selective Classification", JMLR 11 (2010). — [PDF](https://jmlr2020.csail.mit.edu/papers/volume11/el-yaniv10a/el-yaniv10a.pdf)
- Stripe on the trade-off between approval rate and fraud and on the base-rate illustration. — [Stripe](https://stripe.com/resources/more/payment-fraud-detection-and-approval-rates)

### Inferences
- The Clopper–Pearson lower bound, the "rule of three", and the Excel formula `1 - BETA.INV(0.95, x+1, n-x)` are standard results that follow from the binomial model described in Brown et al. The sample-size tables above were computed directly from the exact binomial CDF and can be reproduced.

### Gaps
- I did not open full texts for SCARFF or SelectiveNet. Details come from abstracts and search summaries.
- I found no peer-reviewed paper specifically on precision validation for **authorised push-payment (APP) / social-engineering scam** interventions. Most literature is about card fraud, where labels (chargebacks) are more complete than for APP scams. UK Finance and PSR APP-reimbursement data may be a useful next source but was not researched here.
