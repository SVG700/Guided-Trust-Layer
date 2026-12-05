# Production APP / impersonation scam detection systems: design, reported precision and false-positive rates

Scope note: research run 5-6 Dec 2026, about 20 search/fetch calls. Every number is labelled **[Independent]** (regulator, government, evaluator or trade body aggregate data), **[Bank self-reported]** (a deploying bank's own claim), or **[Vendor]** (a vendor or vendor-commissioned claim). Several vendor pages (Featurespace) did not load; figures marked "snippet only" come from search-result text and were not checked against the full page.

**Headline finding for the report writer:** No regulator, bank or vendor found here publishes the precision of a *hard-block* scam tier. The only fraud-alert precision ratio found is a vendor figure: Featurespace says NatWest's ADBN models went from 11 false positives per true positive to 8:1 (about 8 to 11% precision). That number covers alerts, not blocks. Real systems reach a hard stop mostly through human review (branch visit, call, police order), not through model output alone.

## 1. UK: reimbursement regime, data sharing, CoP, bank intervention design, vendors (Mastercard, Featurespace, BioCatch)

### Takeaway
Mandatory reimbursement started on 7 Oct 2024. The independent evaluation credits it with about a 21% drop (about £73m a year) in in-scope Faster Payments APP losses. It also finds monthly scam transactions fell from about 40,000 to about 35,000, and that firms spend £44-56m a year on non-reimbursement costs, which is mostly detection and friction. None of the UK sources reports false-positive or held-genuine-payment rates. Vendor numbers (Mastercard, Featurespace, BioCatch) describe detection uplift, not absolute precision.

### Cited Findings
**Regime outcomes [Independent]**
- The reimbursement requirement and an £85,000 cap took effect on 7 Oct 2024. Firms may apply an excess of up to £100, and claims are generally paid within 5 business days. — [Bratby Law summary of PSR/Frontier evaluation](https://bratby.law/app-fraud-reimbursement-evaluation/)
- Frontier Economics' evaluation for the PSR (published 1 July 2026) gives these figures. — [Bratby Law](https://bratby.law/app-fraud-reimbursement-evaluation/); [PSR news](https://www.psr.org.uk/news-and-updates/latest-news/news/payment-fraud-falls-by-73m-following-psr-reimbursement-scheme/); [Frontier Economics](https://www.frontier-economics.com/uk/en/news-and-insights/news/news-article-i22383-app-payment-scam-policies-reducing-fraud/)
  - In-scope APP losses fell by about 21% (about £73m a year).
  - Scam transactions fell from about 40,000 to about 35,000 a month.
  - The reimbursement rate by value rose from 54% to 65%, ranging from 21% to 94% across PSPs.
  - Short-term net benefit is £17-29m a year, but only -£4m to +£8m after counting displacement and unreported scams.
  - PSP non-reimbursement costs are £44-56m a year.
  - Out-of-scope international APP scams rose from £21m (2023) to £60m (2025), and an indicative £59-153m went to crypto exchanges. This is displacement.
- Frontier reportedly found the policy "broadly delivered" 3 of the PSR's 4 outcomes. It did **not** increase consumer confidence in Faster Payments. — [Crowdfund Insider](https://www.crowdfundinsider.com/2026/07/290056-uk-payment-systems-regulator-psr-confirms-app-fraud-reimbursement-policy-delivers-strong-positive-results/); [Compliance Corylated](https://www.compliancecorylated.com/news/psr-commissioned-report-hails-mandatory-reimbursement-scheme-a-success/)
- The PSR dashboard shows 88% of eligible claims were reimbursed in year one (Oct 2024 to Sep 2025), about £173m. One source gives 269,000 reported claims and 188,000 eligible. Sources disagree on whether 88% is by count or by value. — [FStech](https://www.fstech.co.uk/fst/PSR_Reveals_88_Of_Money_Lost_To_APP_Scams_Reimbursed.php); [The Paypers](https://thepaypers.com/fraud-and-fincrime/news/lenders-reimburse-gbp-173-million-in-app-fraud-claims-under-new-regime)
- A secondary source cites a Q4 2025 PSR dashboard showing over £215m reimbursed and 97% of in-scope claims reimbursed. **Not verified against the PSR.** — [Business Expert](https://www.businessexpert.co.uk/data/payments/fraud-reimbursement-statistics/)
- UK Finance Annual Fraud Report 2026 (2025 data) [Independent, trade body aggregate]. — [UK Finance 2026 press release](https://www.ukfinance.org.uk/news-and-insight/press-release/fraud-report-2026-press-release); [UK Finance Fraud Report 2026 PDF](https://www.ukfinance.org.uk/system/files/2026-06/UK%20Finance%20Fraud%20Report%202026.pdf)
  - APP losses were £576.4m (up 19%) across 248,070 cases (up 7%).
  - Bank, police and organisation impersonation losses fell 12% and cases fell 11%.
  - 80% of police/bank-staff impersonation losses were returned.
  - Overall, £354.3m (61%) was reimbursed.
- UK Finance 2025 report (2024 data): APP losses fell about 2%. Its "enhanced data" splits APP into 8 scam types. — [UK Finance Annual Fraud Report 2025](https://www.ukfinance.org.uk/system/files/2025-05/UK%20Finance%20Annual%20Fraud%20report%202025.pdf)
- Police and bank-staff impersonation was 11% of APP losses in H1 2025 (£27.1m). — [UK Finance Half Year Fraud Report 2025](https://www.ukfinance.org.uk/system/files/2025-10/Half%20Year%20Fraud%20Report%202025.pdf)
- Where scams start: online platforms account for 30% of fraud by value and 69% by volume. Telecoms account for 31% by value and 12% by volume. — [PSR, cited by Bratby Law](https://bratby.law/app-fraud-reimbursement-evaluation/)

**Mastercard Consumer Fraud Risk [Vendor / Bank self-reported]**
- Launched in the UK in July 2023 with 9 banks. It is network-level ML over account-to-account payment data, scoring the payee account's risk. — [Mastercard press release](https://www.mastercard.com/us/en/news-and-trends/press/2023/july/mastercard-leverages-its-ai-capabilities-to-fight-real-time-payment-scams.html); [SiliconANGLE](https://siliconangle.com/2023/07/06/mastercard-launches-new-ai-real-time-anti-fraud-tool-uk/)
- TSB reported about a 20% rise in APP scam detection within 4 months. Mastercard projected almost £100m of scams prevented a year if all UK banks matched TSB. That is an extrapolation from UK Finance 2022 data, not a measurement. No false-positive figure was published. — [Mastercard whitepaper](https://www.mastercard.com/content/dam/mccom/shared/news-and-trends/insights/2025/using-ai-and-collaboration-to-prevent-consumer-payment-scams/pdf/scam_risk_whitepaper_october-2023.pdf)
- A secondary source says 15 banks covering 90% of UK account-to-account payments used it by July 2025. **Not verified.** — [Banking News AI](https://www.bankingnewsai.com/fintech/mastercard/payment-ecosystem-ai)

**Featurespace ARIC at NatWest [Vendor; vendor-commissioned report]**
- Featurespace says scam detection rose 135% and scam false positives fell 75%. The source is "On the Frontier of Scam Detection", a report by Aite-Novarica that Featurespace commissioned. — [Featurespace newsroom](https://www2.featurespace.com/newsroom/natwest-improves-scam-detection-rate-by-135-using-featurespaces-technology); [Aite-Novarica impact report](https://www2.featurespace.com/newsroom/impact-report-on-the-frontier-of-scam-detection); [PaymentExpert](https://paymentexpert.com/2023/04/25/natwest-unites-with-featurespace-to-significantly-strengthen-fraud-detection-rates/)
- The case study reportedly says average false positives fell **from 11:1 to 8:1** for the "ADBN" models, and false positives fell within 24 hours of deployment. **Snippet only**: the full page did not load. — [Featurespace NatWest case study](https://www.featurespace.com/case-studies/natwest); [Case study PDF](https://www.featurespace.com/api/image-proxy?path=%2Fcontent%2Fdam%2Ffeaturespace%2Fassets%2Fpdfs%2Fnatwest-case-study.pdf)

**BioCatch behavioural biometrics [Vendor]**
- "Top 5 UK bank" social-engineering voice-scam model: 60% of voice scams detected, and £250K-£500K a month saved. No false-positive figure was given. — [BioCatch APP case study](https://www.biocatch.com/hubfs/Case_Studies/BC%20CS%20APP%20Fraud%20V6.pdf?hsLang=en)
- "Top 5 UK bank" corporate account-takeover case: 0.05% false-positive rate, 81% of fraud cases detected, and 23x ROI in the pilot. This is account takeover, not APP. It is also a false-positive *rate* (per genuine session), not precision. — [BioCatch ATO case study](https://www.biocatch.com/hubfs/Case_Studies/Top%205%20UK%20Bank%20ATO%20Corporate%20Banking.pdf?hsLang=en)
- LATAM bank: false positives down 66%. This is general fraud, not APP. — [BioCatch LATAM case study](https://www.biocatch.com/hubfs/White%20Papers/New%20Brand/Biocatch_CS_Top_LATAM_DetecttoPrevent.pdf?hsLang=en)

**UK bank customer-facing tools [Bank self-reported]**
- Starling Scam Intelligence (2025) is an opt-in GenAI tool that analyses marketplace listings and seller messages that customers upload. Starling says it raised the rate of customers *cancelling* marketplace payments by 300% during testing. No sample size, no false-positive data, and no independent check. It was extended to an AI agent covering romance and investment scams in June 2026. — [The Paypers](https://thepaypers.com/fraud-and-fincrime/news/starling-bank-rolls-out-ai-tool-to-recognise-purchase-scams); [Starling press release](https://www.starlingbank.com/news/new-ai-feature-detects-romance-scammers/); [Crowdfund Insider](https://www.crowdfundinsider.com/?p=287477)
- Monzo has opt-in controls (Known Locations, Trusted Contacts, Secret QR codes) that add friction for high-risk actions. No outcome data was found. — [Marcel van Oost newsletter](https://marcelvanoostdigitalbanking.substack.com/p/monzo-introduces-trio-of-new-fraud)

### Inferences
- The UK system is tiered in practice: network or payee-risk score, then a bank ML score, then a dynamic warning or questionnaire, then a hold with a call or branch visit (see Q5 for the Halifax branch example). Mastercard and Featurespace only report *relative* uplift. Read together with the 11:1 to 8:1 ratio, that suggests a scam-model alert in production is genuine roughly 1 time in 9 to 12. That is far too low for a hard block without human confirmation.
- The large spread in reimbursement across PSPs (21% to 94%) and the 25%-by-value use of the "caution exception" by one firm suggest detection quality and policy vary widely between banks.

### Gaps
- **Pay.UK Enhanced Fraud Data:** I found no published results.
- **UK Confirmation of Payee:** no outcome figures were found in this pass (e.g., mismatch rates, payments abandoned after a "no match").
- **Lloyds and NatWest scam-check designs, and use of the up-to-4-business-day Faster Payments delay** (allowed from Oct 2024 under HM Treasury legislation; not sourced in this pass): I found no data on how often banks invoke it, or on hold-to-scam ratios.
- No UK regulator or bank publishes a false-positive ratio for scam interventions.

## 2. Australia: Scam-Safe Accord, CoP, CommBank NameCheck/CallerCheck, Westpac SaferPay, Scams Prevention Framework

### Takeaway
Australian banks report big falls in scam losses after adding payee-name checks, payee-risk friction and call verification. All of the tool-level numbers are bank self-reported "prevented" values, and none reports false positives or customer abandonment of genuine payments. National losses fell 25.9% in 2024 and then rose 7.8% in 2025.

### Cited Findings
- National Anti-Scam Centre (NASC) figures [Independent]. — [NASC Targeting Scams 2024 via APO](https://apo.org.au/node/329980); [NASC Targeting Scams 2025](https://www.nasc.gov.au/system/files/targeting-scams-report-2025.pdf)
  - 2024: reported scam losses of A$2.03bn, down 25.9% on 2023, from 494,732 reports.
  - 2025: about A$2.18bn, up 7.8%.
- Confirmation of payee was rolled out through 2024-25 under the Scam-Safe Accord. By the end of 2025, 82% of customer-owned banks had implemented it. — [NASC 2025](https://www.nasc.gov.au/system/files/targeting-scams-report-2025.pdf); [Treasury explanatory memorandum](https://treasury.gov.au/sites/default/files/2024-09/c2024-573813-em.pdf)
- The Scams Prevention Framework Act passed in Feb 2025. It sets cross-sector principles that apply once a sector is designated, with the ACCC as regulator. — [NASC 2025](https://www.nasc.gov.au/system/files/targeting-scams-report-2025.pdf); [ADMA](https://adma.com.au/resources/privacy-series-scams-prevention-framework)
- CommBank [Bank self-reported; NASC repeats the figures]. — [Crowdfund Insider](https://www.crowdfundinsider.com/2024/08/228329-commbank-customer-scam-losses-reportedly-halved-after-intro-of-measures-including-anti-scam-technologies/); [NASC 2024 report](https://www.scamwatch.gov.au/system/files/targeting-scams-report-2024.pdf); [Finextra](https://www.finextra.com/newsarticle/44298/westpac-and-cba-step-up-fight-against-scammers)
  - NameCheck was used 57 million times in FY24 and is credited with preventing more than A$40m in scam payments.
  - CallerCheck was used 3.8 million times in FY24.
  - Customer scam losses halved in FY24.
  - A later CBA statement claims NameCheck saved A$650m in prevented scams and mistaken payments, and that losses fell about 70% over two years from the peak. This uses a different baseline.
- Westpac [Bank self-reported]. — [Westpac media release](https://www.westpac.com.au/about-westpac/media/media-releases/2024/13-June/); [Broker Daily](https://www.brokerdaily.au/technology/19241-westpac-reports-30-drop-in-scams); [Retail Banker International](https://www.retailbankerinternational.com/news/westpac-steps-up-fight-against-scammers/)
  - SaferPay asks scam questions before high-risk payments and, by the bank's estimate, had prevented about A$1m of scam payments at the time of the release.
  - Verify (payee-name mismatch) avoids about 200 errors a day.
  - Scam losses were tracking about 30% lower year on year, and 1H FY24 losses were down 32%.

### Inferences
- In Australia, the frictions that worked are payee-name match and context questions at payment time, not opaque ML hard blocks. NameCheck's 57m uses against A$40m prevented implies a very low hit rate per check. That is fine for a passive check and would be unacceptable for a block.

### Gaps
- No Australian bank publishes how many genuine payments were abandoned or delayed after SaferPay or NameCheck. I found no ANZ figures in this pass.
- I found no ACCC or ASIC statement on over-blocking.

## 3. Singapore: Money Lock, cooling periods, kill switch, Shared Responsibility Framework, Protection from Scams Act

### Takeaway
Singapore moved the "hard block" decision either to the customer ahead of time (Money Lock, kill switch) or to police (restriction orders). Police use their hard-block power very sparingly: only 2 restriction orders had been issued by 20 Aug 2025. That points to hard blocks being reserved for confirmed, human-verified cases.

### Cited Findings
- **Kill switch:** customers can freeze their own accounts if they suspect compromise. **Money Lock:** customers set aside funds that cannot be moved by digital means. [Independent, government] — [MHA, introduction of the Bill](https://www.mha.gov.sg/media-room/newsroom/introduction-of-the-protection-from-scams-bill/)
- The Protection from Scams Act passed on 7 Jan 2025 and took effect on 1 July 2025. Police can direct banks to restrict transfers, withdrawals and credit for a person believed about to pay a scammer. Orders apply only to remote scams and last up to 30 days, extendable. An earlier report said 28 days. — [MHA, second reading speech](https://www.mha.gov.sg/media-room/newsroom/second-reading-of-the-protection-from-scams-bill/); [The Online Citizen](https://www.theonlinecitizen.com/2025/06/30/police-can-freeze-accounts-under-anti-scam-law-taking-effect-on-1-july-2025-in-singapore); [Gulf News](https://gulfnews.com/business/banking/singapore-proposes-new-law-that-lets-police-stop-bank-transfers-1.103966828)
- **2 restriction orders** had been issued as of 20 Aug 2025. — [Malay Mail, Sept 2025](https://www.malaymail.com/news/malaysia/2025/09/05/can-scammers-really-be-stopped-lessons-malaysia-can-take-from-singapores-multi-layered-strategy/189992)
- The police-bank partnership prevented at least S$712m of losses from 2023 to mid-2025 [Independent, police]. — [Malay Mail](https://www.malaymail.com/news/malaysia/2025/09/05/can-scammers-really-be-stopped-lessons-malaysia-can-take-from-singapores-multi-layered-strategy/189992)
- Scam losses were S$1.1bn in 2024, up about 70%. In H1 2024, 86% of reported scams were self-effected transfers. — [Al Jazeera](https://www.aljazeera.com/economy/2025/1/31/as-scams-soar-singapore-decides-to-protect-victims-from-themselves); [Malay Mail](https://www.malaymail.com/news/malaysia/2025/09/05/can-scammers-really-be-stopped-lessons-malaysia-can-take-from-singapores-multi-layered-strategy/189992)
- A secondary source claims about 370,000 customers had locked more than S$30bn via Money Lock by mid-2025. **Not verified with MAS/ABS.** — [Acoru blog](https://www.acoru.com/en/blog/singapores-protection-from-scams-act-what-it-changes)

### Inferences
- Money Lock is a customer-chosen hard block, so the customer accepts any false-positive cost in advance. This is the closest deployed analogue to a "lock no button can lift" design. Its reported outcome is uptake, not precision.

### Gaps
- No verified data on: Shared Responsibility Framework payouts (in force Dec 2024), the 12-hour cooling period for new digital tokens, kill-switch use counts, or restriction-order totals after Aug 2025.

## 4. Google: in-call protections, Android 16, India screen-share pilot, Pixel Scam Detection

### Takeaway
Google warns in context and does not block. It gives warnings with one-tap "end call / stop sharing" when a banking app is opened during a call or screen-share with an unknown caller. Its only numbers are volumes. **No precision or false-positive rate has been published** for Pixel Scam Detection, the India pilot or the banking-call checks.

### Cited Findings
- India pilot with Google Pay, Paytm and Navi (announced Nov 2025): a warning shows when a screen-share with an unknown caller moves into one of these apps, with one tap to end the call and stop sharing. Requires Android 11+. — [TechCrunch](https://techcrunch.com/2025/11/20/google-steps-up-ai-scam-protection-in-india-but-gaps-remain); [Deccan Herald](https://www.deccanherald.com/technology/google-starts-pilot-programme-on-google-pay-with-new-fraud-detection-system-in-india-all-you-need-to-know-scam-detection-feature-3808265)
- Pixel Scam Detection runs Gemini Nano on the device, does not record audio, and is available in Hindi and English on Pixel 9+ in India. Critics note Pixel's tiny market share in India. — [TechCrunch](https://techcrunch.com/2025/11/20/google-steps-up-ai-scam-protection-in-india-but-gaps-remain)
- Android 16 shows a "Likely Scam" alert when a banking or P2P app is launched during a screen-share with an unknown contact. It followed an earlier UK pilot and was later rolled out in the US. — [Android Central](https://www.androidcentral.com/apps-software/android-os/google-expands-in-call-spam-protection-to-the-us&gsessionid=ogyci_zolhak0b_obauf5btpyxv6makxrqzsueve2pz6yupkicg0ba); [BGR](https://www.bgr.com/tech/8-new-android-16-security-features-that-will-make-your-phone-safer-than-ever/)
- 2026 "verified financial calls": if a caller claiming to be a partner bank (e.g., Revolut, Itaú, Banco do Brasil) fails the check, Android ends the call and alerts the user. Call-forwarding protection begins in Dec 2026. Scam Detection flags more than 5 million suspected scam calls and texts a month [Vendor, volume only]. — [Help Net Security, Oct 2026](https://www.helpnetsecurity.com/2026/10/16/android-enhanced-built-in-scam-protection/)

### Inferences
- Google ends the call automatically only when bank call verification *fails*, which is a deterministic signal. Elsewhere it warns. This matches a pattern seen in other systems: hard actions go on cryptographic or verified signals, and ML signals only produce warnings.

### Gaps
- No precision, false-positive rate or user dismissal rate has been published for any Google scam feature. No results from the India pilot have been published.

## 5. Published false-positive and precision numbers in general; warning fatigue and friction effectiveness; over-blocking

### Takeaway
I found only a handful of precision-type numbers, and nearly all come from vendors. They suggest production scam and fraud alerts run at about 1 genuine scam per 8-12 alerts (ML), and much worse for rules. Experiments show tailored, interactive friction cuts scam payments substantially. Generic, repeated or stacked warnings lose effect. The UK ombudsman usually treats short, explained holds as reasonable, so regulators accept friction. Banks lose cases for *failing* to question payments more often than for over-blocking.

### Cited Findings
**Precision and false-positive ratios**
- Featurespace/NatWest: 11:1 to 8:1 false positives per true positive [Vendor; snippet only]. — [Featurespace NatWest case study](https://www.featurespace.com/case-studies/natwest)
- Vendor blogs state that rule-based fraud systems run 85-95% false-positive rates, citing IBM for "above 90%". Well-calibrated ML is said to reach 15-25%. These are **vendor marketing claims, not benchmarks.** — [ViitorCloud](https://viitorcloud.com/blog/payment-fraud-detection-false-positives/); [Fraud.com](https://www.fraud.com/post/a-major-challenge-false-positives)
- BioCatch: 0.05% false-positive rate in a corporate account-takeover case. That is a rate per genuine event, not precision [Vendor]. — [BioCatch](https://www.biocatch.com/hubfs/Case_Studies/Top%205%20UK%20Bank%20ATO%20Corporate%20Banking.pdf?hsLang=en)
- Academic (HSE): 61% of users whose card payment was falsely blocked cut back on or stopped using the card. This covers card fraud, not APP. — [HSE paper](https://www.hse.ru/data/2024/06/11/2115544054/2.pdf)
- **No regulator or bank in the UK, Australia, Singapore or India publishes a hard-block precision or hold-to-scam ratio.**

**Warning effectiveness and fatigue**
- Behavioural experiments (The Behaviouralist, Open Banking context). — [The Behaviouralist](https://thebehaviouralist.com/portfolio-item/open-banking/)
  - Call-to-action buttons cut fraudulent payments from 22% to 10%.
  - Adding risk-based warnings cut them to 4%.
  - When both the bank and a third party warned, participants were 37% *more* likely to ignore the warnings.
- A Nottingham CEDEX online experiment found warnings lose effect the more often people see them. — [Akesson, Gathergood et al., CEDEX DP 2023-08](https://www.nottingham.ac.uk/cedex/documents/papers/cedex-discussion-paper-2023-08.pdf)
- The PSR's behavioural paper warns that over-prompting causes cognitive fatigue and "muscle memory" dismissal. — [PSR, Using behavioural economics to understand and prevent APP fraud](https://www.psr.org.uk/media/efpdiwpk/using-behavioural-economics-to-understand-and-prevent-app-fraud.pdf)
- The FTC's review of the research finds tailored warnings, and warnings that spell out consequences, beat generic ones. — [FTC review](https://consumer.ftc.gov/system/files/consumer_ftc_gov/pdf/A%20Review%20of%20Scam%20Prevention%20Messaging%20Research.pdf)
- A click-to-dismiss warning was 2.8x more likely to be ignored after a series of notifications, while a slider-style warning was not. **Secondary blog summary [Vendor blog].** — [BioCatch blog](https://www.biocatch.com/blog/scam-warnings-customer-education)
- Survey of 2,000 UK adults: 33% read fraud warnings before paying, and 32% found them helpful. Self-reported; commissioned by a vendor (Tunic Pay). — [The Paypers](https://thepaypers.com/fraud-and-fincrime/news/research-by-tunic-pay-opinium-shows-banks-scam-warnings-fail-to-stop-customers-taking-risks-to-make-payments)
- In an interview study, 35% of scam victims skipped warnings, and some dismissed them as generic or as a bug. — [ProQuest](https://www.proquest.com/docview/2694015784)

**Over-blocking and regulator views**
- The FOS says that blocking a payment or suspending an account to check for fraud is usually reasonable. — [FOS, frozen accounts and blocked payments](https://www.financial-ombudsman.org.uk/businesses/resolving-complaint/complaints-deal/banking-and-payments/frozen-accounts-blocked-payments)
- 2025 FOS decisions, all not upheld against the bank. — [DRN-5648177](https://www.financial-ombudsman.org.uk/decision/DRN-5648177.pdf); [DRN-5645937](https://www.financial-ombudsman.org.uk/decision/DRN-5645937.pdf); [DRN-5451021](https://www.financial-ombudsman.org.uk/decision/DRN-5451021.pdf)
  - Halifax blocked a payment and required a branch ID visit.
  - Barclays restricted accounts.
  - Lloyds declined a payment pending checks.
- Complaints analysis: "fraud or scam concern" was the most frequently tagged theme in 2025 FOS decisions [Independent analysis of public decisions]. — [MEMA Consultants](https://foscomplaints.memaconsultants.com/insights/year/2025)
- In a 2026 FOS case a bank was told to refund 50% because its agent did not ask who was being paid. Under-questioning is penalised. — [Allegiant](https://allegiant.co.uk/2026/07/consumer-duty-and-scams-the-fca-rule-that-could-get-your-money-back/)
- Industry commentary before the evaluation flagged a risk that stronger fraud detection raises false positives and blocks legitimate payments. This was a hypothesis, not a finding. — [The Payments Association](https://thepaymentsassociation.org/article/merchant-regulation-roadmap-q4-2025/)
- Anecdotal reports describe UK banks treating payments to neobanks as higher risk (Lloyds payments to Starling in 2019; a Monzo community post). — [MoneySavingExpert forum](https://forums.moneysavingexpert.com/discussion/6020677/lloyds-seem-to-be-blocking-payments-to-starling); [Monzo Community](https://community.monzo.com/t/problem-not-receiving-bank-transfer-from-lloyds/110762)

### Inferences
- A realistic precision anchor for an ML-only scam alert tier is about 8-12% (8:1 to 11:1). A hard block that does not destroy trust therefore needs either:
  - (a) a much higher threshold or a deterministic signal (e.g., failed bank call verification, confirmed impersonation, a payee on a confirmed mule list), or
  - (b) human confirmation, such as a call, a branch visit, police action (Singapore's 2 orders), or a pre-committed customer lock (Money Lock).
- Regulators in the UK and Singapore tolerate friction, especially short holds with an explanation. The commercial risk of over-blocking shows up in churn (the HSE card data) and in neobank-pair blocking, rather than in regulatory sanctions.
- Interactive, tailored friction (call-to-action buttons, sliders, context questions like SaferPay) has the best experimental evidence. Repeated generic pop-ups decay.

### Gaps
- No published hard-block precision anywhere. No bank publishes the share of held payments later confirmed as scams.
- No data on genuine-customer abandonment rates after UK or Australian scam questionnaires.
- I found no FCA statement specifically on "excessive friction" in scam checks in this pass.
- The Featurespace 11:1 to 8:1 ratio could not be verified from the full page (the site failed to load).
