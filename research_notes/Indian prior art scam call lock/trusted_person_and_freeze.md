# Indian prior art: trusted-person approval, cooling-off/delay, and account freeze ("kill switch" / "Stop Switch") for payments (as of 6 Dec 2026)

Comparison baseline (our prototype): on a scam-pattern call (on a call + new payee + ≥₹10,000 + a scam sign), the payment AND the whole account are held until a pre-registered trusted person (who accepted the role on their own phone, 24-hour cooling before it takes effect) approves with a fingerprint-signed approval on their own device and reads a 4-digit call-back code to the payer by voice; the blocked payment is then cancelled and the account freed.

Source-quality legend: [PRIMARY] = RBI/NPCI/bank page read directly; [SECONDARY] = press/commentary only.

## 1. RBI draft "Trusted Person Mechanism" (TPM) and "Stop Switch" (Fifth Amendment Directions, Nov 2026)

### Takeaway
The RBI draft "Reserve Bank of India (Commercial Banks – Responsible Business Conduct) Fifth Amendment Directions, 2026" would require every commercial bank, from 1 July 2027, to offer (a) a customer-activated Stop Switch freezing all future customer-initiated outward debits and (b) a voluntary Trusted Person Mechanism where an adult approves, within one hour, electronic fund transfers above a customer-set threshold (transfers are declined on rejection or silence), with a 24-hour cooling period before activation. UPI, merchant and mandate payments are excluded from TPM. Neither feature is triggered by scam signals or by a call in progress.

### Cited Findings
**Identity, status, dates**
- Title on RBI's page: "Draft - Reserve Bank of India (Commercial Banks - Responsible Business Conduct) Fifth Amendment Directions, 2026"; the document date is a placeholder "XXXX XX, 2026"; page last updated 4 Dec 2026 — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)
- Reference number DoR.MCS.REC.No. /01-01-032/2026-27; applies to commercial banks other than SFBs, Payments Banks, RRBs and LABs — [TaxGuru reproduction of draft](https://taxguru.in/rbi/rbi-draft-directions-2026-propose-digital-payment-stop-switch-trusted-person-authentication.html)
- Parallel drafts were reportedly issued for Small Finance Banks, Payments Banks, RRBs, Local Area Banks and co-operative banks [SECONDARY; I did not open those drafts] — [search summary citing TaxGuru / RMA India](https://rmaindia.org/rbi-proposes-trusted-person-approval-mechanism-to-prevent-digital-banking-fraud-new-customer-protection-rules-and-implementation-challenges-for-banks)
- Effective date, para 3(2): "shall come into effect from July 1, 2027, or on such earlier date as a bank may decide to implement", except clauses (i)–(vi), (ix), (x) of para 4(20B) (expanded bank negligence), which apply from 1 Jan 2027 — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)
- Draft reported as released 23 Nov 2026; comments open until 14 Dec 2026 [SECONDARY; deadline not in the page text I fetched] — [Daily Pioneer](https://dailypioneer.com/business/rbi-draft-banks-must-offer-stop-switch-trusted-person-check-to-curb-payment-fraud); [Business Standard](https://www.business-standard.com/finance/personal-finance/stop-switch-payment-limits-rbi-lists-new-safeguards-against-bank-fraud-126112400518_1.html)
- Builds on the Third Amendment Directions of 24 June 2026 on customer protection in fraudulent electronic banking transactions — [Daily Pioneer](https://dailypioneer.com/business/rbi-draft-banks-must-offer-stop-switch-trusted-person-check-to-curb-payment-fraud)

**Stop Switch (exact clauses)**
- Definition, para 4(25B): "Stop Switch means a facility through which a customer can disable all customer initiated future debits" — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)
- Para 76FF: "A bank shall provide its customers with a Stop Switch facility for immediate disablement of all outward future debits"; existing recurring mandates, standing instructions and bank-initiated lien or recovery debits (e.g. loan EMIs) are excluded — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)
- Para 76FG: "Upon activation of the Stop Switch, no customer-initiated debit transaction, creation of new payment mandates," new standing instructions, or registration of the account on new third-party UPI apps is allowed — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)
- Para 76FH: activation "shall however not affect any inward credits" — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)
- Reactivation (76FI–76FJ) needs authentication at least as strong as was used to enable it, plus a cooling period the bank decides — [TaxGuru](https://taxguru.in/rbi/rbi-draft-directions-2026-propose-digital-payment-stop-switch-trusted-person-authentication.html)
- Banks must SMS or email the customer on every activation, change or deactivation and keep tamper-proof audit logs [SECONDARY] — [Daily Pioneer](https://dailypioneer.com/business/rbi-draft-banks-must-offer-stop-switch-trusted-person-check-to-curb-payment-fraud)

**Trusted Person Mechanism (exact clauses)**
- Definition, para 4(26AA): "Trusted Person means a natural person aged 18 years or above, registered by a bank's customer," to act as an additional factor of authentication — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)
- Para 76FQ: "The TPM shall apply to electronic fund transfers initiated through the physical and digital channels" above the customer's threshold. Excluded: (1) UPI payments, (2) merchant payments through any channel or instrument, (3) recurring payments under standing instructions, e-mandates or NACH — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)
- Voluntary; needs an explicit request from BOTH the customer and the trusted person; only for individual accounts (sole, or joint with survivorship) (76FR–76FS) — [TaxGuru](https://taxguru.in/rbi/rbi-draft-directions-2026-propose-digital-payment-stop-switch-trusted-person-authentication.html)
- Registration, 76FU(1): the bank must "obtain the trusted person's name, mobile number, email address and copy of at least one Officially Valid Document", and must verify the mobile and email. 76FV: the trusted person's mobile "shall be distinct from the mobile number linked" to the customer's account — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)
- Disclosures at consent, 76FW: the role "does not confer upon the trusted person the status of a joint account holder, nominee, mandate holder" or signatory; "does not authorise the trusted person to independently access or operate the account, initiate any transaction"; and "does not result in the trusted person incurring any financial liability when she / he approves or rejects a transaction" — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)
- 76FX: the bank sends acknowledgement to both parties. 76FY: "A bank shall observe a 24 hour cooling period before the TPM is activated for a customer." — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221); [TaxGuru](https://taxguru.in/rbi/rbi-draft-directions-2026-propose-digital-payment-stop-switch-trusted-person-authentication.html)
- 76FZ: "Any transaction beyond the threshold indicated by the customer will be notified to the trusted person" (amount, beneficiary, narration). "A trusted person shall have a one-hour window from being notified, to give consent to the transaction" through "the trusted mode as prescribed by the bank for TPM". "In case there is a negative response or there is no response from the trusted person within the prescribed time window", the transaction is rejected — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)
- 76FZA: consent may be given by physical or digital signature or another method allowed under the 2025 authentication directions, and the bank must log it. 76FZB: the trusted person must not see balances, deposits, investments or insurance at any stage — [TaxGuru](https://taxguru.in/rbi/rbi-draft-directions-2026-propose-digital-payment-stop-switch-trusted-person-authentication.html)
- 76FZC: changing the trusted person, threshold or channels, or opting out, is "subject to a cooling period of 24 hours" plus customer authentication; customers judged more vulnerable may face a branch visit or tele-verification. 76FZD: before a change takes effect, the bank must notify both the customer and the outgoing trusted person — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221); [TaxGuru](https://taxguru.in/rbi/rbi-draft-directions-2026-propose-digital-payment-stop-switch-trusted-person-authentication.html)
- 4(20B)(viii): "not providing Trusted Person Mechanism or failing to implement the directions" counts as bank negligence — [TaxGuru](https://taxguru.in/rbi/rbi-draft-directions-2026-propose-digital-payment-stop-switch-trusted-person-authentication.html)
- Even after a trusted person approves, the bank's existing fraud and security controls still apply [SECONDARY] — [TaxGuru](https://taxguru.in/rbi/rbi-draft-directions-2026-propose-digital-payment-stop-switch-trusted-person-authentication.html)

**Other controls in the same draft**
- 76FA–76FB: customers can disable one or more digital payment channels, after which "no customer-initiated debit transaction shall be permitted" on that channel. 76FC(1): customers can set limits "per transaction, per beneficiary or for the transactions in aggregate in a day" — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)
- Customer-set limits override higher bank or payment-system-operator limits; a channel can be scheduled off for a time window [SECONDARY] — [Daily Pioneer](https://dailypioneer.com/business/rbi-draft-banks-must-offer-stop-switch-trusted-person-check-to-curb-payment-fraud)
- 76FK: "A bank shall keep all digital payment channels disabled by default at the time of customer onboarding", enabled only on explicit consent. 76FL(2): the bank sets a cap on total transfers in the first 24 hours after a channel is enabled, which can be raised "only after the initial period of 24 hours has lapsed post activation". 76FL(1)(i): new cards work only at contact-based points (ATM and PoS) in India at issue — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)

### Inferences
- TPM differs from our prototype in four ways. (1) The trigger is a static threshold the customer sets, not a scam call or risk signal. (2) UPI is excluded, though UPI is where most retail push-payment scams happen. (3) Only the one transaction is affected; the account is not frozen. (4) The approval works the other way round: in TPM approval lets the payment go and silence declines it, whereas in our prototype approval cancels the payment and unlocks the account.
- RBI-draft features that match the prototype: an adult trusted person who must consent; a 24-hour cooling period before it takes effect; 24-hour cooling on changes; notifying the outgoing trusted person; no liability for the trusted person; and the trusted person sees no balances. The prototype's design choices are therefore close to what the regulator is proposing, which helps with regulatory fit but is weak as a novelty claim on those points.
- Stop Switch is a manual freeze the customer pulls. The prototype's automatic whole-account hold when a scam signal fires, and its release by the trusted person, have no counterpart in the draft.
- The draft allows banks to collect consent by "digital signature or other method", so a fingerprint-signed approval on the trusted person's device would plausibly count as a "trusted mode". The voice call-back code has no counterpart in the draft.

### Gaps
- I could not confirm the comment deadline (14 Dec 2026) or the 23 Nov release date on the RBI page itself; both come from press reports.
- I did not open the parallel SFB, RRB, co-operative bank or Payments Bank drafts, so I have not checked whether their wording differs.
- The draft does not specify a minimum or default TPM threshold (it is set by the customer), and I found no clause saying what happens if the trusted person is unreachable in an emergency, beyond the decline.

## 2. RBI April 2026 Discussion Paper, "Exploring safeguards in digital payments to curb frauds", and what changed in November

### Takeaway
The 9 April 2026 paper (comments by 8 May 2026) floated four options: (1) a 1-hour lag on push payments of ₹10,000 or more, (2) mandatory trusted-person authentication for people aged 70+ and persons with disabilities on payments above ₹50,000, (3) a ₹25 lakh annual credit cap on low-turnover accounts, and (4) a kill switch plus channel controls. The November draft kept options 2 and 4 in modified form. It made the trusted person voluntary for everyone, replaced the ₹50,000 figure with a threshold the customer sets, and excluded UPI. It did not carry forward the 1-hour delay or the credit cap, though RBI says it is still exploring a delayed credit.

### Cited Findings
- Paper dated 9 April 2026, comments due 8 May 2026 via "Connect 2 Regulate" — [RBI discussion paper, PRIMARY](https://rbi.org.in/scriptS/PublicationsView.aspx?id=23810)
- Option 1, delayed credit (§1.2, §1.4): threshold of ₹10,000 and above "may be considered appropriate"; applies to authorised push payments by individuals, sole proprietors and partnerships; 1-hour lag at the payer's bank (the paper also mentions the payee's end or both); payer can cancel during the window; bank may seek reconfirmation and warn if the payment looks suspicious. Excluded: all merchant payments, e-mandates/NACH and cheques. Payments to whitelisted payees skip the lag (Q6 asks whether whitelisting should be per payee or per transaction) — [RBI discussion paper, PRIMARY](https://rbi.org.in/scriptS/PublicationsView.aspx?id=23810)
- The ₹10,000 threshold reportedly covers about 98.5% of fraud value but about 45% of cases by number [SECONDARY] — [Medianama](https://www.medianama.com/2026/04/223-rbi-1-hour-delay-digital-payment-fraud-safeguards/); [Upstox](https://upstox.com/news/business-news/financial-regulations/10-000-transfers-may-see-1-hour-lag-kill-switch-planned-what-rbi-proposed-to-curb-fraud/article-191945/); [Moneylife](https://www.moneylife.in/article/digital-payment-frauds-under-watch-rbi-proposes-1hour-delay-transaction-caps-and-kill-switch-to-counter-scams/80179.html)
- Option 2, trusted person (§2.2–2.4): mandatory for citizens aged 70+ and persons with disabilities, optional for others; for push payments to bank accounts above ₹50,000 (about 92% of NCRP fraud value is above this); merchant, recurring and cheque payments exempt; changing the trusted person needs a mandatory 24-hour cooling period; opting out takes effect after 24 hours, after the bank explains the risks. The paper flags delays when the trusted person is unavailable (§2.3) — [RBI discussion paper, PRIMARY](https://rbi.org.in/scriptS/PublicationsView.aspx?id=23810)
- Option 3: ₹25 lakh annual aggregate-credit ceiling on accounts without proof of higher need. Credits above it become "shadow credits" usable only after verification, and are reversed if the customer has not satisfied the bank within 30 days — [RBI discussion paper, PRIMARY](https://rbi.org.in/scriptS/PublicationsView.aspx?id=23810)
- Option 4 (§4.2.1–4.4): per-mode on/off switches and limits; a kill switch (§4.2.2) to disable all digital payments from an account at once, overriding other settings; mandates and standing instructions may be exempt; reactivation digitally or at a branch (Q17); Q16 asks whether new accounts should start with digital modes off — [RBI discussion paper, PRIMARY](https://rbi.org.in/scriptS/PublicationsView.aspx?id=23810)
- The paper cites Singapore's kill switch as precedent [SECONDARY] — [search summary of Upstox/Moneylife coverage](https://upstox.com/news/business-news/financial-regulations/10-000-transfers-may-see-1-hour-lag-kill-switch-planned-what-rbi-proposed-to-curb-fraud/article-191945/)
- RBI's annual report said a similar facility for all digital modes would be explored, along with a kill switch to block all debits "in one stroke" [SECONDARY] — [Business Standard (May 2026)](https://www.business-standard.com/amp/finance/news/rbi-digital-payments-fraud-upi-security-frictions-126052900821_1.html)
- As of 1 Dec 2026, RBI is still described as "exploring" delayed credit, trusted-person authentication for vulnerable groups, limits on incoming credits and a kill switch; "The precise operational framework, activation process and scope of such controls remain to be determined." [SECONDARY] — [Business Today, 1 Dec 2026](https://www.businesstoday.in/personal-finance/story/a-kill-switch-for-your-bank-account-four-safeguards-rbi-is-exploring-to-curb-digital-payment-fraud-570372-2026-12-01)
- Critics say a 1-hour delay is not enough, because the scammer's pressure works before the payment is made [SECONDARY] — [Medianama](https://www.medianama.com/2026/04/223-rbi-1-hour-delay-digital-payment-fraud-safeguards/)

### Inferences
- Changes from April to November, as far as I can see: the trusted person went from mandatory for 70+ and persons with disabilities to voluntary for all; the ₹50,000 threshold became customer-set; the November draft explicitly excludes UPI; the kill switch became the "Stop Switch"; and channels-off-by-default (a question in April) became a mandate. In the November draft text I read, I found no 1-hour payer-side delay and no ₹25 lakh credit cap.
- Our ₹10,000 trigger matches the delay threshold in RBI's April paper. RBI has not finalised a mandatory delay, which leaves room for a targeted, signal-triggered hold like ours rather than a blanket lag.

### Gaps
- I did not find an RBI statement explaining why the delay was dropped or deferred, or a summary of the comments received.
- I did not confirm the 30 Nov 2026 Payment Systems Report wording, which Business Today alludes to.

## 3. UPI Circle (NPCI, 2024) vs a fraud-triggered trusted approval

### Takeaway
UPI Circle, launched at the Global Fintech Fest in Aug 2024, lets a primary user delegate payments to a secondary user. Under partial delegation the primary approves each payment with their UPI PIN. Under full delegation the secondary pays on their own, within a cap of ₹5,000 per transaction and ₹15,000 per month. It is a spending-delegation tool for people without their own bank-linked UPI, not a fraud control: the person approving is the account owner, and nothing triggers it on risk.

### Cited Findings
- NPCI press release: full delegation allows a maximum monthly limit of ₹15,000 per delegation and a maximum of ₹5,000 per transaction — [NPCI press release, GFF 2024, PRIMARY](https://www.npci.org.in/PDF/npci/press-releases/2024/NPCI-Press-Release-RBI-Governor-Launches-Key-Digital-Payment-Initiatives-at-Global-Fintech-Festival-2024.pdf)
- Partial delegation: the secondary user's request goes to the primary user, who reviews it and completes it by entering their UPI PIN; normal UPI limits apply. Full delegation needs no per-payment approval within the limits — [NPCI UPI Circle FAQs](https://npci.org.in/what-we-do/upi-circle/faqs); [Razorpay explainer](https://razorpay.com/blog/what-is-upi-circle/)
- During a 24-hour cooling period after linking, both modes reportedly have a ₹5,000 daily limit [SECONDARY] — [PhonePe Business](https://business.phonepe.com/articles/upi-circle-what-it-is-how-it-works-and-who-can-use-it)
- Delegate payments carry purpose code 87 [SECONDARY] — [Oracle FLEXCUBE UPI Circle docs](https://docs.oracle.com/en/industries/financial-services/banking-payments/14.8.2.0.0/inuug/upi-circle.html)
- Full delegation went live on BHIM in Nov 2025 and is rolling out app by app [SECONDARY] — [Business Standard](https://www.business-standard.com/finance/news/upi-circle-delegated-payments-bhim-new-users-lalitha-nataraj-125112500479_1.html); [IBEF](https://www.ibef.org/news/bhim-launches-full-delegation-feature-for-upi-circle-to-net-more-users)

### Inferences
- In UPI Circle, approval goes from the secondary user up to the account owner, and the account owner's PIN is the approval. In our prototype it is the other way round: the account owner's payment needs a third party's sign-off, and only when risk signals fire. UPI Circle is prior art for one person approving another's payment by PIN on their own phone, and for a 24-hour cooling period on a new link. It is not prior art for risk-triggered holds, freezing the account, or a voice call-back code.

### Gaps
- I could not open the NPCI circular text itself (OC numbers); the figures above come from NPCI's press release and FAQ and from secondary sources.

## 4. Government/MHA/I4C kill-switch proposal, fraud insurance, and self-service "block UPI" features

### Takeaway
In Jan 2026, an MHA-led inter-departmental committee (with RBI, CBI, NIA, I4C and Delhi Police) was reported to be weighing an emergency "kill switch" in banking and UPI apps against digital-arrest scams, plus a fraud-insurance pool. RBI absorbed the idea into its April paper and the November "Stop Switch" draft. Today's self-service options are piecemeal: blocking UPI or a card through the app, SMS banking (HDFC) or customer care. These are not a regulated freeze of the whole account.

### Cited Findings
- Jan 2026: the government is weighing a one-tap kill switch for UPI and bank apps against digital frauds [SECONDARY] — [India TV News, 22 Jan 2026](https://www.indiatvnews.com/business/news/one-tap-to-safety-govt-weighs-kill-switch-for-upi-bank-apps-to-stop-digital-frauds-2026-01-22-1027021); [NewsKarnataka, 23 Jan 2026](https://newskarnataka.com/india/govt-panel-mulls-kill-switch-to-stop-digital-arrest-frauds/23012026/)
- The committee is chaired by the Special Secretary (Internal Security), MHA, with RBI, CBI, NIA, Delhi Police and I4C; the I4C CEO is Member-Secretary. Insurance options include a fraud-insurance pool, possibly led by IRDAI or set up with RBI. Existing cyber insurance does not cover losses where the customer was manipulated into paying [SECONDARY] — [Vajiram & Ravi](https://vajiramandravi.com/current-affairs/combating-digital-arrest-scams/); [Outlook Money](https://www.outlookmoney.com/insurance/india-weighs-kill-switch-and-fraud-cover-to-fight-digital-arrest-scams)
- I found no report of a final decision on the MHA kill switch or the insurance pool; RBI's Stop Switch draft is the operative follow-through — [Inc42](https://inc42.com/buzz/rbi-proposes-stop-switch-to-block-digital-payment-frauds/); [Business Today, 1 Dec 2026](https://www.businesstoday.in/personal-finance/story/a-kill-switch-for-your-bank-account-four-safeguards-rbi-is-exploring-to-curb-digital-payment-fraud-570372-2026-12-01)
- HDFC Bank lets customers block UPI transactions and debit and credit cards immediately through its SMS Banking service (bank notice, dated June 2024) — [HDFC Bank notice, PRIMARY](https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/notice-board/customer-awareness/blockdebitcardandcreditcardthroughhdfcbanksmsbankingserviceenglish.pdf)
- Jan 2026 report: rising fraud is pushing banks to give customers more control over online transactions (channel on/off, limits) [SECONDARY] — [Business Today, 6 Jan 2026](https://www.businesstoday.in/personal-finance/banking/story/rising-digital-fraud-pushes-banks-to-give-customers-more-control-over-online-transactions-509654-2026-01-06)
- Blocking a UPI ID usually stops UPI only and does not freeze the whole account [SECONDARY, fintech blog] — [Paytm blog](https://paytm.com/blog/payments/upi/upi-id-blocked-transaction-immediate-steps/)

### Inferences
- Before July 2027 there is no standard, whole-account, one-tap freeze in India. Today's options are blocks per channel (UPI ID, cards) through the app, SMS or helpline. A prototype that freezes the whole account automatically, and lets a trusted person release it, is ahead of the mandate. Its freeze scope (all outward debits, credits unaffected, existing mandates and EMIs continue) should match the Stop Switch exclusions in paras 76FF–76FH.

### Gaps
- I did not find official ICICI iMobile or SBI YONO help pages documenting a "block UPI" or "freeze account" toggle, so I cannot confirm their exact features.
- I could not verify the MHA committee's own minutes or any PIB release; all coverage is press.

## 5. Bank senior-citizen and family features (guardian approval, trusted-contact pilots)

### Takeaway
The only live trusted-contact payment-approval pilot I found is a Haryana Police and HDFC Bank "double OTP" pilot (reported May 2026). In about 50 branches in Gurugram and Panchkula, customers aged 60+ can opt to have transfers need OTPs from both themselves and a trusted contact, and the transfer fails unless both are entered. It is not triggered by a call or a scam signal and does not freeze the account.

### Cited Findings
- Published 20 May 2026: Haryana Police, coordinating with banks, run a pilot with HDFC Bank in about 50 select branches in Gurugram and Panchkula. Transfers "initiated by customers aged 60 years and above will require OTP verification" from the account holder and a trusted contact (usually a family member); the bank processes the transfer "only after both OTPs are entered and verified"; it is optional; the project is "being run in a limited phase before any wider rollout decision." No amount threshold is stated [SECONDARY] — [Outlook Money](https://www.outlookmoney.com/news/double-otp-system-introduced-for-senior-citizens-to-prevent-fraudulent-bank-transfers); [Techlusive](https://www.techlusive.in/news/double-otp-system-launched-for-senior-citizens-in-india-to-stop-digital-arrest-scams-1663250/); [GoCredit](https://gocredit.money/news/hdfcs-double-otp-shield-your-parents-savings-20260519)
- Sources disagree on who announced it: Outlook Money says Haryana Police, Techlusive says the Haryana government; both name HDFC as the bank [SECONDARY] — [Outlook Money](https://www.outlookmoney.com/news/double-otp-system-introduced-for-senior-citizens-to-prevent-fraudulent-bank-transfers); [Techlusive](https://www.techlusive.in/news/double-otp-system-launched-for-senior-citizens-in-india-to-stop-digital-arrest-scams-1663250/)
- Concerns raised in coverage: seniors may not want family to see their transactions; medical emergencies; the trusted person being unavailable; exploitation within families [SECONDARY] — [Business Today, 1 Dec 2026](https://www.businesstoday.in/personal-finance/story/can-a-trusted-family-member-stop-you-from-losing-your-life-savings-to-online-fraud-570367-2026-12-01)

### Inferences
- The HDFC/Haryana double OTP is the closest live Indian prior art to "a second person on their own phone must authorise." It uses an SMS OTP (shareable, so it can be phished, including by a scammer on the call) rather than a device-bound biometric signature. It applies to every transfer by the opted-in senior, not only scam-pattern ones, and the trusted contact approves the payment rather than cancelling it.

### Gaps
- I found no official HDFC or Haryana Police document with the pilot's terms (amount threshold, channels, whether UPI is covered, trusted-contact consent), and no rollout or outcome data.
- I found no Indian bank product named "Ask someone" or similar guardian-approval feature for adults, and no joint-account "either-or approval" alert feature specific to fraud, so these remain unverified.

## 6. Live cooling-off and delayed-payment implementations in India

### Takeaway
The cooling-off mechanisms live in India are bank-specific periods after a new beneficiary is added (HDFC 30 min; SBI 4 hours to activate, then 4 days of reduced limits; Kotak ₹25,000 cap for the first 24 hours) and the ₹5,000 cap in a UPI user's first 24 hours. The 2023 "4-hour delay on the first transfer over ₹2,000" was only floated and never implemented. No live Indian delay is triggered by risk signals or by a call in progress.

### Cited Findings
- SBI: IMPS and VISA beneficiaries are activated 4 hours after approval if approved between 6 AM and 5 PM, otherwise the next day after 8 AM; reduced transfer limits apply in the first 4 days; activation through the branch is instant and skips the 4-day cooling period — [SBI New Beneficiary FAQ, PRIMARY](https://onlinesbi.sbi.bank.in/sbijava/new_ben_add_faq_0.html)
- HDFC: funds can be sent to a new payee only after a 30-minute cooling period (an extra 30 minutes after adding a beneficiary) — [HDFC Bank cooling period page, PRIMARY](https://www.hdfcbank.com/security/security_measures/cooling_period)
- Kotak: "for the first 24 hours after the Beneficiary is added or edited, the transaction limit would be Rs. 25,000" — [Kotak help centre, PRIMARY](https://kotak.com/en/help-center/bill-payment-and-recharge/manage-beneficiaries/what-are-transaction-limits-while-sending-money-to-the-beneficiary.html)
- New UPI users can send up to ₹5,000 in their first 24 hours [SECONDARY] — [Deccan Herald](https://www.deccanherald.com/amp/story/india%2Fgovt-in-talks-to-impose-4-hour-delay-for-first-upi-transfer-over-rs-2000-to-curb-digital-payment-fraud-report-2787840); [Taxscan](https://www.taxscan.in/curbing-fraud-government-plans-possible-4-hour-delay-for-first-upi-transfers-above-rs-2000/347398)
- Nov–Dec 2023: the government reportedly discussed a 4-hour window for the first transfer above ₹2,000 between two users with no prior history (covering IMPS, RTGS, UPI); I found no evidence it was adopted [SECONDARY] — [The Quint](https://www.thequint.com/news/india/to-control-upi-fraud-online-upi-transactions-to-be-delayed-by-4-hours-details); [Deccan Herald](https://www.deccanherald.com/amp/story/india%2Fgovt-in-talks-to-impose-4-hour-delay-for-first-upi-transfer-over-rs-2000-to-curb-digital-payment-fraud-report-2787840)
- The RBI Nov 2026 draft (76FL(2)) would make a bank-set ceiling in the first 24 hours after enabling a channel a requirement — [RBI draft, PRIMARY](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5221)

### Inferences
- All live Indian cooling-off measures are static rules for new payees, new users or new channels. Our "new payee" condition overlaps with these, but adding "on a call" and a scam sign, and releasing through a trusted person, appears to have no Indian precedent in the sources I checked.

### Gaps
- I did not find ICICI's or Axis's new-beneficiary cooling rules on official pages.
- The UPI ₹5,000 first-24-hour cap appears only in secondary reports here; I did not locate the NPCI circular.
- I found no Indian bank or app that uses live call detection (being on a phone call) as a payment-risk signal. This is not exhaustive: I did not search for call-detection features specifically.
