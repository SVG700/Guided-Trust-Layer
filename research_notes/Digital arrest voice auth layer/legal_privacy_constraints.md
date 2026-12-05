# Legal and privacy constraints (India) on call-state / call-audio fraud prevention for payments

Current as of 2026-12-05. Not legal advice. Where primary text (India Code / eGazette) could not be fetched (both returned HTTP 403), secondary sources are used and flagged.

## 1. DPDP Act 2023 and DPDP Rules 2025: consent, legitimate uses, obligations, penalties

### Takeaway
There is no fraud-prevention "legitimate use" in Section 7, so a private app/bank that processes call metadata or call audio needs DPDP consent (or must fit narrowly within 7(a) "voluntarily provided"). The core fiduciary obligations (notice, consent, security, retention, children) only bite from 13 May 2027, which gives a design window but should be built for now. Penalties go up to Rs 250 crore for security failures.

### Cited Findings
- DPDP Rules 2025 were notified in the Gazette on 13 Nov 2025. Phases: Rules 1, 2 and 17-21 (Data Protection Board) took effect 13 Nov 2025. Rule 4 (Consent Managers) takes effect 13 Nov 2026. Rules 3, 5-16, 22 and 23 (notice, security, breach, retention, children, SDF and other core duties) take effect 13 May 2027. — [Bar & Bench](https://www.barandbench.com/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025); [YourStory](https://yourstory.com/2025/11/digital-personal-data-protection-dpdp-rules-2025-rollout-over-18-months); [PIB explainer](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf)
- Some sources give 14 Nov 2025 as the notification date. One reports that the SPDI Rules 2011 (under IT Act s.43A) stay in force during the 18-month transition. — [Chambers summary of search coverage](https://chambers.com/articles/s-r-data-india-s-digital-personal-data-protection-regime-takes-effect); [Legal500 / Saga Legal](https://www.legal500.com/firms/237811-saga-legal/c-india/news-and-developments/the-privacy-timer-starts-now-analysing-the-dpdp-rules-and-its-18-month-countdown)
- Section 7 lists nine "certain legitimate uses":
  - (a) data the Data Principal voluntarily provided for a specified purpose
  - (b) State subsidies and benefits
  - (c) State functions and sovereignty/security
  - (d) a legal obligation to disclose to the State
  - (e) compliance with judgments and orders
  - (f) medical emergency
  - (g) epidemic or public-health threat
  - (h) disaster or breakdown of public order
  - (i) employment and safeguarding the employer from loss or liability
  
  No clause covers fraud prevention by private entities, financial-crime prevention, or a general "legitimate interests" ground. — [dpdpa.com Section 7 text](https://www.dpdpa.com/dpdpa2023/chapter-2/section7.html); [Baker McKenzie handbook](https://resourcehub.bakermckenzie.com/en/resources/global-data-and-cyber-handbook/asia-pacific/india/topics/legal-bases-for-processing-of-personal-data)
- "Voluntarily provided" (7(a)) is not defined in the Act or Rules. Commentary says the safer reading requires the Data Principal to have initiated the sharing unprompted, and warns against routine reliance on it. — [LiveLaw](https://www.livelaw.in/articles/interpreting-voluntarily-provided-section7a-dpdp-act-524783); [ELP](https://elplaw.in/leadership/legitimate-use-and-its-probable-boundaries/)
- Children: s.9 requires verifiable parental/guardian consent. Schedule 4 Part B exempts some processing, such as real-time location tracking of a child "restricted to the interest of her safety". — [Bar & Bench](https://www.barandbench.com/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025)
- Significant Data Fiduciaries (Rule 13):
  - must verify that algorithmic software does not pose "a risk to the rights of Data Principals" (13(3))
  - may face restrictions on transferring specified personal data and associated traffic data out of India (13(4))
  - a government committee will recommend further measures (13(5))
  
  — [Bar & Bench](https://www.barandbench.com/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025)
- Retention: Rule 8(3) requires personal data, associated traffic data and processing logs to be kept for at least one year from processing for Seventh Schedule purposes, then erased unless law requires longer. — [Bar & Bench](https://www.barandbench.com/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025)
- Breach reporting: the Board must be notified within 72 hours with details of the breach. Rule 6 sets out the "reasonable security safeguards" standard itself. — [Bar & Bench](https://www.barandbench.com/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025)
- Penalties (Schedule): up to Rs 250 crore for failing to take reasonable security safeguards (s.8(5)), up to Rs 200 crore for failing to notify a breach, up to Rs 200 crore for breaching the children's obligations (s.9), and up to Rs 50 crore in the residual band. — [Bar & Bench](https://www.barandbench.com/law-firms/view-point/companies-can-save-up-to-250-crore-navigating-the-dpdp-act-2023); [exchange4media](https://www.exchange4media.com/digital-news/dpdp-act-2025-penalties-for-confirmed-violations-can-reach-rs-250-crore-149360.html). One dpdpa.com page swaps the 250/200 figures, which is probably an error — [dpdpa.com Schedule](https://dpdpa.com/theschedule.html)

### Inferences
- **Legal basis for the user's own data:** use explicit consent under s.6 (free, specific, informed, unambiguous, purpose-limited) at onboarding. Present it as a separate opt-in for "call-state signal for payment fraud protection". Do not bundle it into the general terms of service.
- **Scammer's voice:** the voice is the scammer's personal data (voice and anything said that identifies them). Under a strict reading, the app processes a non-consenting third party's data. Three things reduce the exposure:
  - (i) on-device processing in which the app's operator never receives the audio. The fiduciary may arguably then be the user, not the company. Whether the user is covered by the s.3(c)(i) "personal or domestic purpose" exclusion was not verified (see Gaps).
  - (ii) processing only derived risk scores, not raw audio
  - (iii) no retention

  Server-side audio makes the company a clear Data Fiduciary for the third party's voice, with no consent and no s.7 ground. This is the riskiest option.
- **Call metadata only** (call active yes/no, duration, whether the number is in contacts, unknown-number flag) is much lower risk. Most of it concerns the user's own device state, and the counterparty number can be hashed or kept on the device.
- **Children:** if minors can use the payment app, call monitoring requires verifiable parental consent. The Schedule 4 safety exemption is narrow and is written for tracking, not audio.
- **SDF status:** a large bank or payment app may be designated a Significant Data Fiduciary. The Rule 13(3) algorithmic-risk verification would then apply to a scam-detection model.

### Gaps
- Could not fetch official Act text (indiacode, meity PDFs returned 403). Not verified verbatim:
  - the s.3(c)(i) personal/domestic exclusion
  - the s.17(1)(c) exemption for "prevention, detection, investigation or prosecution of any offence". It is an exemption from most of Chapter II/III, but it may cover only processing "in the interests of" those purposes. Whether a private bank's fraud prevention qualifies is unsettled, and no commentary on that was found.
- No found guidance from MeitY or the Data Protection Board on fraud-prevention processing or on third-party voice data.
- The exact Rule 8 retention text and the Seventh Schedule were not read in full.

## 2. Call recording / interception: Telegraph Act, Telecom Act 2023, IT Act s.69, Article 21, case law

### Takeaway
Lawful interception powers (Telecom Act 2023 s.20(2), which replaces Telegraph Act s.5(2), and IT Act s.69) bind the State and licensed networks. They are not the legal basis for a participant's own device analysing a call it is party to. The privacy risk comes from Article 21 case law. High Courts have held that secret recording violates privacy, while the Supreme Court in 2025 admitted secretly recorded spousal calls as evidence. Transient on-device analysis without storage is not clearly "interception" under any Indian statute, but no court has ruled on it.

### Cited Findings
- Commencement: the Telecommunications Act 2023 provisions including ss.1, 2, 10-30, 42-44, 46, 47, 50-58, 61 and 62 came into force on 26 June 2024. Interception and takeover powers became operative, with prior permission from the Union Home Secretary described as required. — [Verdictum](https://www.verdictum.in/amp/news/central-government-announces-26th-june-2024-as-implementation-date-for-key-provisions-of-the-telecommunications-act-2023-1541136); [Business Standard](https://business-standard.com/industry/news/telecom-act-gets-partially-notified-govt-can-now-intercept-stop-messages-124062501075_1.html); [AZB](https://azbpartners.com/bank/update-staggered-enforcement-of-the-telecommunications-act-2023)
- s.20(2) lets the government intercept or stop transmission of messages in the interest of public safety or during a public emergency. The Act retains the Telegraph Act's interception and surveillance provisions. — [Business Standard](https://business-standard.com/industry/news/telecom-act-gets-partially-notified-govt-can-now-intercept-stop-messages-124062501075_1.html); [Mondaq](https://www.mondaq.com/india/telecoms-mobile-cable-communications/1499178/the-telecommunication-act-2023). One summary describes s.20 as an emergency take-control power, which conflicts with the reading that the interception power sits in s.20(2) — [Vikaspedia](https://en.vikaspedia.in/viewcontent/e-governance/mobile-governance/telecommunications-act-2023?lgn=en).
- Critics (Internet Freedom Foundation) argue the Act's definitions of "telecommunication" and "telecommunication service" are broad enough to capture online communication services. — [Business Standard](https://business-standard.com/industry/news/telecom-act-gets-partially-notified-govt-can-now-intercept-stop-messages-124062501075_1.html)
- Chhattisgarh HC (Justice Rakesh Mohan Pandey, Oct 2023): a husband recording his wife's phone conversation without her knowledge infringed her Article 21 privacy. The court set aside a family court order that had admitted the recording. It relied on Madhya Pradesh HC (Indore), Arunima @ Abha Mehta, AIR 2016 MP 112. — [LiveLaw](https://www.livelaw.in/high-court/chattisgarh-high-court/chhattisgarh-high-court-ruling-recording-telephonic-conversations-without-consent-violates-privacy-right-article-21-240133); [Bar & Bench](https://www.barandbench.com/news/chhattisgarh-high-court-recording-conversations-without-consent-right-to-privacy)
- Supreme Court, Vibhor Garg v. Neha (14 July 2025, Nagarathna and S.C. Sharma JJ.):
  - held that secretly recorded spousal phone calls are admissible in matrimonial proceedings
  - reversed a 2021 Punjab & Haryana HC ruling
  - held that lack of consent is no bar to admissibility, subject to the test of relevance, identification and accuracy
  - reasoned that privacy concerns yield where the marriage has broken down to the point of spousal monitoring
  
  — [LiveLaw](https://www.livelaw.in/top-stories/secretly-recorded-telephonic-conversation-of-spouse-admissible-in-matrimonial-cases-supreme-court-297390); [SCC Online](https://www.scconline.com/blog/post/2025/07/15/secretly-recorded-spousal-conversations-admissible-evidence-supreme-court/); [Bar & Bench](https://www.barandbench.com/news/secretly-recorded-calls-between-spouses-are-admissible-evidence-in-divorce-cases-supreme-court)
- The Andhra Pradesh HC (Rayala case) took the opposite view: secret spousal recording was unethical, illegal and inadmissible. — [summary via search of SC Observer/LiveLaw coverage](https://www.scobserver.in/?p=16374)

### Inferences
- **Interception law:** statutory interception (Telecom Act s.20(2), IT Act s.69) is a State/licensee power over messages in transmission. A participant's handset processing audio it already lawfully receives is not "interception" in that statutory sense, and no Indian statute expressly criminalises one-party recording by a participant. This reasoning is not a confirmed holding; it remains untested.
- **Privacy risk** sits in Article 21 (horizontal application is contested) and the DPDP Act. The Chhattisgarh and MP rulings concern admissibility in family disputes, not product design. Even so, they show courts treat covert recording of the other party as a privacy infringement.
- **Lower-risk position:** transient on-device feature extraction with no recording, no storage and no transmission. That is closer to "the user's phone listening for the user" than to recording. Making it user-initiated or user-consented, with a visible indicator, strengthens it further.
- **Higher-risk position:** server-side streaming of call audio. It looks like recording and transmission of a third party's communication, and it attracts DPDP fiduciary duties for the counterparty's data.
- **VoIP / OTT calls** (WhatsApp etc.): app sandboxing technically prevents access to their audio. If the Telecom Act's definitions are read to cover OTT, there is uncertainty, but only about State powers.

### Gaps
- Not verified:
  - the Telecommunications (Procedures and Safeguards for Lawful Interception of Messages) Rules, reportedly notified Dec 2024 (no source found)
  - IT Act s.69 text and the 2009 Interception Rules
  - Puttaswamy (2017) and PUCL (1997) holdings, which were not fetched; cite from the judgments directly
- No Delhi HC one-party recording ruling was located in this pass.
- Nothing found on whether transient, non-stored machine analysis of call audio is "interception" or "recording". This is a genuine open question in Indian law.
- The exact date the Telegraph Act 1885 was repealed was not confirmed; s.62 of the 2023 Act, which handles repeal, came into force 26 June 2024.

## 3. Telecom Act 2023 user protection, CNAP, DoT anti-fraud tools

### Takeaway
The state is building network-side anti-fraud infrastructure that a payment-protection product can consume instead of capturing audio:
- CNAP: verified caller names, mandated from 1 Nov 2026
- the DoT Financial Fraud Risk Indicator (FRI): risk-rated mobile numbers, already shared with banks and UPI apps
- the Mobile Number Revocation List (MNRL)

### Cited Findings
- CNAP history: TRAI recommended CNAP on 23 Feb 2024, initially on request. DoT pushed for default-on with opt-out, and TRAI aligned in Oct 2025. — [TRAI Response CNAP 28 Oct 2025](https://www.trai.gov.in/sites/default/files/2025-10/Response_CNAP_28102025_0.pdf); [Business Standard](https://www.business-standard.com/industry/news/trai-dot-cnap-default-opt-out-caller-id-rollout-125102801428_1.html)
- The March 2026 nationwide target was missed (BSNL was lagging). A DoT circular dated 13 Oct 2026 directs all access service providers (Airtel, Jio, Vi, BSNL) to implement CNAP from 1 Nov 2026 on 4G and higher networks. 2G/3G will be handled separately, businesses can register verified preferred names, and operators must set up complaint redressal. — [Inc42](https://inc42.com/buzz/centre-directs-telcos-to-display-caller-names-from-november-1/); [ThePrint](https://theprint.in/india/no-more-unknown-callers-govt-makes-caller-name-display-mandatory-from-1-november/3072774/); [Business Standard](https://www.business-standard.com/industry/news/cnap-service-nationwide-rollout-by-march-2026-dot-trai-telecom-125102901190_1.html)
- The DoT FRI (launched 21 May 2025 on the Digital Intelligence Platform) rates mobile numbers as Medium, High or Very High financial-fraud risk using NCRP, Chakshu and bank inputs. It is shared with banks, NBFCs and UPI providers and complements the MNRL. An RBI advisory reportedly mandates bank integration. — [DoT/Sanchar Saathi PDF](https://www.sancharsaathi.gov.in/SancharSaathiDocuments/ImportantDocuments/DoT%20Introduces%20Financial%20Fraud%20Risk%20Indicator%20(FRI)%20to%20strengthen%20Cyber%20Fraud%20Prevention.pdf); [Business Standard](https://www.business-standard.com/industry/news/dot-launches-financial-fraud-risk-indicator-to-aid-cybercrime-detection-125052101912_1.html); [Tribune](https://www.tribuneindia.com/news/banks/dot-welcomes-rbi-advisory-mandating-banks-to-integrate-financial-fraud-risk-indicator)

### Inferences
- **Lowest-risk legal design:** combine "user is on a call" (device state) with the counterparty number checked against FRI/MNRL and with the CNAP-verified name, then gate or add friction to the payment. This uses government-sanctioned data flows built for exactly this purpose.

### Gaps
- Post-1 Nov 2026 CNAP rollout status, and whether third-party apps can read CNAP data via Android APIs, were not confirmed.
- Not found:
  - the Telecommunications (Telecom Cyber Security) Rules 2024 and their 2025 amendment, including the proposed Mobile Number Validation platform
  - TCCCPR 2018 (unsolicited commercial communication) updates
  - the exact RBI FRI circular reference

## 4. Google Play policy: call log / phone permissions, Accessibility recording ban

### Takeaway
Play policy constrains the product more tightly than Indian law does. A non-dialer payment app cannot get READ_CALL_LOG for fraud detection: no scam-detection exception exists, though a "call-based authentication in banking apps" exception does. Recording call audio via the Accessibility API has been banned since 11 May 2022. The practical options are a phone-state-only signal, becoming the default dialer or call-screening app, or OS-level features.

### Cited Findings
- READ_CALL_LOG and PROCESS_OUTGOING_CALLS are allowed only for default SMS, Phone or Assistant handlers. Temporary exceptions require a Permissions Declaration Form and include:
  - "Caller ID, spam detection, and/or spam blocking"
  - "Call-based authentication and authorization in banking or brokerage apps"
  
  No call-based fraud or scam-detection exception exists. "Account verification via phone call" for READ_CALL_LOG ends 27 Jan 2027. Non-compliant apps may be removed. — [Google Play Console Help: SMS & Call Log](https://support.google.com/googleplay/android-developer/answer/10208820?hl=en)
- From 11 May 2022, Play prohibits using the Accessibility API for remote call audio recording. Google called this a "clarification", and preloaded dialers were unaffected. — [The Register](https://www.theregister.com/2022/04/22/google_banning_thirdparty_callrecording_apps/); [Engadget](https://www.engadget.com/google-is-banning-third-party-call-recording-apps-from-the-play-store-093201443.html); [TechRadar](https://techradar.com/news/new-google-play-store-policy-cracks-down-on-call-recording-apps)

### Inferences
- **What is still usable:** READ_PHONE_STATE / TelephonyCallback call-state (idle/ringing/offhook) is not a Call Log group permission and is commonly used to detect "a call is in progress". From engineering knowledge, Android also blocks third-party capture of the VOICE_CALL audio source (CAPTURE_AUDIO_OUTPUT is a system permission). Third-party on-device call-audio analysis is therefore largely infeasible on stock Android regardless of law. Verify both points against Android docs.
- **Legal framing for the call-log exception:** the "banking app call-based authentication" exception may support a narrowly framed use of the call log. A scam-detection framing would likely be rejected.

### Gaps
- Did not fetch:
  - the current Accessibility API policy text
  - the Android developer docs on READ_PHONE_STATE and audio-capture restrictions
- No source checked the iOS position. iOS offers CallKit/CXCallObserver call state only, with no call-audio access.

## 5. RBI data localisation and outsourcing if call signals go to a bank server

### Takeaway
If call-derived signals are tied to a payment and sent to a bank or PSO server, they are likely "payment system data". Under the RBI Storage of Payment System Data circular (6 Apr 2018) they must be stored only in India; processing abroad is permitted only with deletion and repatriation within 24 hours. This applies to third-party vendors too.

### Cited Findings
- RBI circular DPSS.CO.OD.No 2785/06.08.005/2017-18 (6 Apr 2018):
  - the entire payment data must be stored only in India
  - payment data covers end-to-end transaction details and information on the payment/settlement transaction, including customer data and payment-sensitive data
  - processing abroad requires deletion abroad and return to India within one business day or 24 hours, whichever is earlier
  - compliance responsibility extends to system participants, service providers, intermediaries, payment gateways and third-party vendors
  
  — [RBI FAQ](https://rbi.org.in/Scripts/FAQView.aspx?Id=130)

### Inferences
- **Data classification:** a raw call audio stream is not obviously "payment data". A risk score or "on-call during payment" flag attached to a transaction record likely is, so it must be kept in Indian data centres.
- **Avoiding the question:** an on-device design that sends only a binary or score signal inside the existing payment message avoids new localisation questions.
- **Outsourcing rules:** RBI IT and outsourcing directions (vendor due diligence, audit rights) would apply to any scam-detection vendor a bank uses. Not researched here.

### Gaps
- Not researched:
  - RBI Master Direction on Outsourcing of IT Services (2023)
  - the RBI Digital Payment Security Controls (2021)
  - any 2025-26 RBI fraud-risk directions, including the 2024 Master Directions on Fraud Risk Management
  - whether RBI has commented on device-signal or call-signal use for fraud
- Did not check whether the FAQ has been amended since issue.

## 6. Privacy-preserving patterns elsewhere and Indian regulator commentary

### Takeaway
The two leading precedents both avoid server-side audio:
- **Google Scam Detection (live in India since Nov 2025):** on-device Gemini Nano, off by default, no audio stored or sent.
- **UK Scam Signal:** network metadata only (is the customer on a call, and with whom), correlated with the payment.

Together they map onto two defensible designs: on-device ephemeral audio analysis, or metadata-only.

### Cited Findings
- Google Scam Detection:
  - expanded to India on 20 Nov 2025 for Pixel 9 and later; off by default
  - English, with Hindi disputed
  - per Google, no conversation audio or transcript is stored on the device or sent to Google servers or anywhere else; audio is processed ephemerally
  - screen-sharing scam alerts piloted with Navi, Paytm and Google Pay
  
  — [Google support](https://support.google.com/phoneapp/answer/15654065?hl=en); [Google blog](https://blog.google/security/new-ai-powered-scam-detection-features/); [TechCrunch](https://techcrunch.com/2025/11/20/google-steps-up-ai-scam-protection-in-india-but-gaps-remain)
- UK Scam Signal (UK Finance, GSMA, EE, VMO2, Three, Vodafone):
  - an API that correlates real-time network call data with bank transfers to stop authorised push payment (APP) fraud
  - said to cover 85% of UK mobile users
  - 2024 APP losses were GBP 450.7m, about 35% originating via telecoms
  - mandatory reimbursement raises bank liability
  - global rollout is in development (industry sources)
  
  — [GSMA](https://www.gsma.com/solutions-and-impact/technologies/security/scams/gsma_study/scam-signal/); [GSMA UK case study](https://www.gsma.com/solutions-and-impact/industries/connected-fintech/wp-content/uploads/2026/01/Final-GSMA-Scam-Signal-Case-Study-UK.pdf); [Finextra](https://www.finextra.com/newsarticle/45011/banks-and-mobile-operators-collaborate-on-scam-signal-for-detecting-app-fraud)
- India's state-led equivalents are the DoT FRI, MNRL and CNAP (section 3 above).

### Inferences
- **Recommended legal framing**, ordered by risk:
  1. **Metadata only:** call-active state, number checked against FRI/MNRL/CNAP, duration. Consent under DPDP s.6, purpose-limited to payment protection. Lowest risk; mirrors Scam Signal and fits DoT/RBI policy direction.
  2. **On-device ephemeral audio:** no storage or transmission, explicit opt-in, a visible indicator, and only a risk score leaving the device. Mirrors Google. It is defensible but still processes the counterparty's voice without consent, an untested area. It is also technically blocked for non-system apps on Android.
  3. **Server-side audio:** high risk on every axis — Article 21 and the covert-recording case law, DPDP third-party data with no s.7 ground, RBI localisation, Play policy, and breach exposure up to Rs 250 cr.
- **What to avoid:** do not frame the product as "recording" or "monitoring calls". Frame it as "detecting that you are on a call while paying". Keep any audio model user-initiated.

### Gaps
- No Indian regulator found that has formally commented on on-device call-audio scam detection: not MeitY, the DPB, RBI or TRAI.
- Ofcom/ICO views on Scam Signal were not found.
- Did not research Samsung/Truecaller AI call-scam features in India or any DPDP challenges to them.
