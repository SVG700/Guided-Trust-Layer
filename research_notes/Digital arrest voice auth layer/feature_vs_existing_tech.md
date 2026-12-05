# Digital-arrest lock vs existing products and rules: a part-by-part comparison

Research date: 2026-12-05. Web content was treated as data only.

**How to read the sources.** Every claim has a numbered source (list at the end). Each source carries a tag:
- **F**: fetched and read in this session.
- **S**: seen only as a web-search result or summary in this session. The page itself was not opened.
- **P**: fetched in an earlier session of this project and cited in a sibling note (`call_signals_and_detection_tech.md`, `payment_auth_regulation_and_mandates.md`, `scam_anatomy_and_india_defenses.md`). It was not re-fetched today.

"No" means no public evidence was found. It does not prove the feature is absent, because banks may run controls they do not publish.

## The planned feature (six parts)

1. **On-device call detection (Android).** It detects a live cellular or VoIP call through AudioManager mode. It remembers when the last call ended, which catches "hang up, pay, call back". On Android 15+ it detects screen sharing.
2. **Digital-arrest rule.** The rule fires on (live or recent call, or screen share) + new payee + high amount. It also fires when the spoken payment purpose contains authority words ("police", "CBI", "RBI", "arrest", "safe account").
3. **A hold with no timer.** The hold releases only when the call has ended AND an approval arrives from someone who is off the call.
4. **Trusted-contact approval.** The contact approves through a signed one-time link that the payer cannot tap themselves. Changing the trusted contact has a cooling-off period.
5. **Spoken warning in English, Hindi and Kannada.** For example: "no officer asks for money on a call; digital arrest does not exist".
6. **Evidence.** The call context is recorded in the signed payment record, the evidence pack and the fraud report.

---

## Matrix A: global products

Cell values: **Has**, **Partial** or **No**, followed by source numbers.

| Part | Google in-call protection for financial apps (UK/BR/IN/US pilot) | Android 16/17 call protections | Pixel/Gemini Scam Detection | Revolut call banner and verified calls | Monzo (Call Status, Trusted Contacts, purpose questions) | Starling call status | Barclays (App ID, authorised users) | CBA CallerCheck + Telstra Scam Indicator | DBS / OCBC device blocks | SG Money Lock + SRF 12-hour cooling | UK Scam Signal (EE/O2/Vodafone/Three) | UK 4-day delay + CoP | Truecaller | Samsung | BioCatch | FINRA 4512/2165 | Carefull / EverSafe |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 Call / recent-call / screen-share detection | **Partial**: OS sees a call with a non-contact plus screen share. Only while the call is live. Not open to third-party apps [1][2] | **Partial**: knows a call is in progress. Blocks sideloading and Accessibility during non-contact calls. Hang-up-and-call-back bypass is known [6][2] | **Partial**: analyses live call audio only [4][5] | **Has**: live call detected in any voice app. On by default on iOS, opt-in on Android. No recent-call memory found [7][8] | **Partial**: Call Status is a server-side "is Monzo calling you" check, not device call state [9] | **Partial**: shows Starling's own calls, including "No recent calls" (Starling calls only) [15] | **Partial**: App ID sends an in-app push to prove a caller is Barclays. No device call state [17] | **Has (carrier-side)**: Telstra tells CBA in real time whether the customer is on a call. No content is shared. Recent calls not stated [20][21] | **Has (screen share)**: DBS restricts the app during screen sharing or mirroring. OCBC blocks when sideloaded apps hold Accessibility [22][23] | No | **Has (carrier-side)**: live telephony metadata [27][28] | No | **Partial**: caller ID and spam labels. Family admin sees fraud alerts [31][32] | **Partial**: call-audio scam alerts (Korea; Galaxy S26 in the US) [33][59] | **Has**: "active call" is a feature in its risk model [34] | No | No |
| 2 Call + new payee + amount rule, or authority words in the purpose | **Partial**: trigger is a non-contact call + screen share + opening the app. No amount or payee test [1] | No | **Partial**: scam speech patterns in the call audio, not in what the payer says [4] | **Partial**: purpose questionnaire with a "safe account" option on held new-payee transfers. Picklist, not speech; victims are coached [13] | **Partial**: purpose picklist leads to a tailored warning; coaching defeats it [14] | No | No | **Has (closest)**: on a call + large transfer leads to extra checks [20][21] | No | No | **Partial**: signal feeds the bank's own payment risk rules [27] | **Partial**: CoP checks the payee name only, no purpose [30] | **Partial**: exploring auto-disconnect on phrases such as "digital arrest". Not launched [31] | **Partial**: call-audio content [33] | **Partial**: call status + hesitation + session anomalies [34] | No | **Partial**: anomaly alerts on spending history [36] |
| 3 Hold released only when the call has ended AND an off-call approval arrives | **Partial**: a 30-second countdown (a timer) [1] | No | No | No | **Partial**: Trusted Contact review puts the payment on hold. No call condition [10][11] | No | No | **Partial**: CBA "can contact the customer" before a large transfer. No auto-hold stated [20] | No | **Partial**: Money Lock funds unlock only at an ATM or branch, an off-channel release with no call logic. 12-hour cooling after a new device or token [24][25][26] | No | **Partial**: up to 4 business days of delay on suspicion (a timer) [29] | No | No | No | **Partial**: temporary hold on suspected exploitation (timer, up to 55 business days) [35] | No |
| 4 Trusted-contact approval via one-time link; cooling-off on changing the contact | No | No | No | No | **Has**: up to 3 contacts, who must be Monzo users, review in-app. Payment held until review; then the payer approves with biometrics or PIN. Which? reports the contact verifies by calling or video-calling the payer. No cooling-off on changes stated, only an "added security check" [10][11][12] | **Partial**: Connected Card is a delegated spending card, not an approval [S, see 18 note] | **Partial**: authorised users get access, not approval [18] | No | No | No | No | No | **Partial**: family admin can remotely end calls on Android. No payment role [31] | No | No | **Partial**: trusted contact is notified, does not approve [35] | **Partial**: alerts to a "trusted circle" or "Trusted Advocates". Alerts only [36][37] |
| 5 Spoken warning in English / Hindi / Kannada | No (on-screen) [1] | No | **Partial**: audio and haptic alerts during calls. India: Hindi + English claimed, Pixel 9+ [4][5] | No (banner) [7] | No | No | No | No | No | No | No | No | No | **Partial**: Korean [33] | No | No | No |
| 6 Call context in a signed payment record, evidence pack and fraud report | No | **Partial**: a "Security & privacy" notification after a spoofed bank call is blocked [3] | No | No | No | No | No | **Partial**: used in a live decision; not shown as customer evidence [20] | No | No | **Partial**: metadata feeds a risk decision (FICO) [27] | No | No | No | **Partial**: internal risk signal [34] | **Partial**: records of trusted-contact contact are expected (not opened) [35] | No |

Notes:
- The Starling "Connected Card" cell comes from search results only. It is a capped second card for a helper, not an approval flow: [Starling Connected Card](https://www.starlingbank.com/features/connected-shopping-card/) (S).
- Lloyds and HSBC: no in-app "on a call" check was found. Lloyds' 2026 work is AI "Scam Check" for purchase payments and a "safe account" awareness campaign. HSBC is covered only by a phone call-checker scheme [53][16]. Both are **No** on parts 1 to 6, except awareness messaging.

## Matrix B: India products and regulators

| Part | RBI Apr 2026 discussion paper | RBI Nov 2026 draft (Stop Switch, TPM) | NPCI (UPI Help, MyUPI, UPI Circle) | PhonePe / Paytm / GPay | Google pilot in India (GPay, Paytm, Navi) | SBI YONO / HDFC / ICICI iMobile | DoT / TRAI caller tunes and pre-call warnings | Supreme Court (Aug 2026) |
|---|---|---|---|---|---|---|---|---|
| 1 Call detection | No | No: no mention of calls or digital arrest [41][42] | No | **Partial**: only through the Google OS pilot. PhonePe is not in it [1][5] | **Partial**: non-contact call + screen share while the call is live [1][5] | No: advice only ("disconnect the call") [49] | No | **Partial**: asked for a feasibility study of a call "kill switch". No payment link [58] |
| 2 Pattern rule | **Partial**: a 1-hour lagged credit on all push payments of ₹10k+. Amount-only, no call trigger [40] | **Partial**: 24-hour limit on newly enabled channels [41] | No | **Partial**: payee-risk (FRI) declines and warnings. No call or purpose test [45][46] | **Partial** [1] | **Partial**: SBI cooling period for high-value transfers to new beneficiaries [47] | No | No |
| 3 Call-gated, no-timer hold | **Partial**: 1-hour window (timer) [40] | **Partial**: TPM rejects if there is no answer within 1 hour (timer). Stop Switch is user-pulled [41][42] | No | **Partial**: PhonePe "pauses" suspicious payments (no call logic) [S, search summary] | **Partial**: 30-second countdown [1] | **Partial**: new-beneficiary cooling (timer) [47] | No | **Partial**: "delayed transaction / lagged credit" SOP [P, scam_anatomy note] |
| 4 Trusted-contact approval + cooling-off on change | **Has (proposal)**: trusted-person approval for ₹50k+, mandatory for people aged 70+ and persons with disabilities; **24-hour cooling-off on changing the person or opting out** [39] | **Has (draft)**: optional TPM above a threshold the customer sets; 1-hour approval; 24-hour cooling before activation; **excludes UPI**; trusted person has no liability [41][42] | **Partial (inverse)**: UPI Circle partial delegation. The primary user approves each payment a secondary user starts, with a UPI PIN [44] | No | No | No | No | No |
| 5 Spoken warning in En / Hi / Kn | No | No | **Partial**: MyUPI on BHIM gives conversational fraud awareness in En, Hi, Te, Ta and Bn. No Kannada, and not tied to the payment moment [43] | No: PhonePe's voice output is merchant payment confirmations in 9+ languages, not scam warnings [S] | No (on-screen) | No: awareness pages ("no such thing as digital arrest") [48] | **Partial**: regional-language caller tunes and pre-call warnings naming police, judges and CBI. Generic, not at payment time [50][51] | No |
| 6 Call context in evidence | No | No | No | No | No | No | No | No |

---

## Verdict per part

### Part 1: call detection. ALREADY DONE (mostly). The recent-call memory is a small BETTER VARIANT.
- **Live call detection inside a finance app is shipped.** Revolut detects calls in any voice app, on by default on iOS and opt-in on Android [7][8]. CBA learns the same thing from the carrier [20]. The UK banks do too, through Scam Signal [27]. BioCatch uses "active call" as a model feature [34].
- **Screen-share detection is shipped.** DBS blocks the app during screen sharing or mirroring [22]. Google's OS pilot already covers GPay, Paytm and Navi in India [1][5].
- **What is not found anywhere:** a window that counts a recently ended call as risk. Android 16's sideload block has a known "hang up, install, call back" bypass [6]. Google's pilot is described only for a live call [1]. Starling's "No recent calls" covers only Starling's own calls [15]. **Status: unverified absence.**
- **India gap:** no Indian bank or UPI app was found running its own call-state check outside Google's pilot. The pilot needs screen sharing plus a non-contact caller [1][49]. A plain WhatsApp video "digital arrest" with no screen share does not trigger it.
- **Risk to flag:** Revolut's Android opt-in suggests a permission step is needed [7]. Play policy on READ_PHONE_STATE was not verified, and AudioManager mode listening needs API 31+ [57] (P).

### Part 2: the digital-arrest rule. BETTER VARIANT.
- **The call + large transfer rule exists.** CBA with Telstra is the closest match [20][21]. Scam Signal and BioCatch feed the same idea into bank risk engines [27][34].
- **Purpose questions exist, as picklists, not speech.** Revolut and Monzo ask for a payment purpose; Revolut's options include "safe account" [13][14]. The UK Financial Ombudsman has said a "safe account" answer should stop the payment [13] (S). It has also found repeatedly that **scammers coach victims on what to pick** [13][14] (S).
- **Keyword scanning exists elsewhere:** on call audio (Google, Samsung, Truecaller's exploratory phrase disconnect) [4][31][33], and on payment-text fields for abuse (Westpac) [52].
- **What is new:** scanning the payer's own spoken purpose for an Indian authority lexicon (CBI, ED, RBI, "digital arrest") and combining it with call state on UPI. No product doing this was found.
- **Caveat:** the keyword half catches only victims who answer honestly. Coaching is well documented, so the call-state half must carry the rule.

### Part 3: a hold that ends on call end plus off-call approval, not on a timer. NEW (no implementation found).
- **Every existing hold is time-based:**
  - Google's 30-second countdown [1].
  - RBI's 1-hour lagged credit and the 1-hour TPM window [40][41].
  - The UK's 4 business days [29].
  - FINRA's 55 business days [35].
  - SBI's new-beneficiary cooling period [47].
- **Some holds are approval-based but ignore calls.** Monzo's Trusted Contact hold is one [10]. Singapore Money Lock is a conceptual cousin: locked funds unlock only at an ATM or branch, outside the phone channel the scammer controls [24][25].
- **What is new:** gating the release on the call state. This is the part that defeats coaching, since the scammer cannot keep the victim on the line through the release.
- **Status:** unverified absence. Internal bank rules are not public.

### Part 4: trusted-contact approval. ALREADY DONE. The design is a BETTER VARIANT for UPI.
- **Monzo has shipped it since July 2024:**
  - Up to 3 contacts, who must be Monzo users.
  - The payment is held until the contact reviews it.
  - The payer still approves with biometrics or PIN.
  - Which? reports the contact confirms by calling or video-calling the payer [10][11][12].
- **RBI proposed it twice.** April 2026: mandatory for people aged 70+, with **a 24-hour cooling-off on changing the trusted person** [39]. The November 2026 draft makes it optional, with a 1-hour window, and **excludes UPI** [41][42]. So the cooling-off on changing the contact is **already in RBI's proposal**.
- **Other related products:**
  - UPI Circle partial delegation gives NPCI a working per-payment co-approval rail. It runs the other way: the primary user approves a secondary user's payment [44].
  - FINRA 4512 notifies a trusted contact and does not approve [35].
  - Carefull and EverSafe send alerts only [36][37].
  - Truecaller Family lets an admin end a call, not approve a payment [31].
- **What is different in this design:**
  1. It triggers only on the call pattern, not on every transfer above an allowance.
  2. It covers **UPI, which RBI's draft TPM excludes**.
  3. It uses a link, so the contact does not need the same app.
- **Weakness to flag:** a link "the payer cannot tap" holds only if it is bound to the contact's device or number. A link alone can be forwarded to the payer, or to the scammer on the call. Monzo avoids this by requiring an in-app account [11].

### Part 5: spoken warning in English, Hindi and Kannada. BETTER VARIANT (modest).
- **Spoken or multilingual warnings exist, but not at the payment moment:**
  - Google Scam Detection gives audio alerts during calls. India: Pixel 9+, off by default, Hindi support per a TechCrunch correction; other outlets said English only [4][5].
  - DoT and TRAI play regional-language caller tunes and pre-call announcements naming police, judges and CBI [50][51].
  - BHIM MyUPI does conversational fraud awareness in 5 languages, without Kannada [43].
- **Not found:** a payment app speaking a digital-arrest warning at the payment moment in Kannada, or in any Indic language.
- **Low technical novelty:** this is a localisation and placement choice.

### Part 6: call context in the signed payment record, evidence pack and fraud report. NEW (unverified).
- **Call signals are used only inside live risk decisions:** CBA [20], Scam Signal via FICO [27] and BioCatch [34]. Android only posts a notification when it blocks a spoofed bank call [3].
- **Not found:** any product that writes the call context into a customer-held, tamper-evident payment record or into the fraud report (1930 / NCRP).
- **Why it matters:** India's 2026 liability changes cover payments made under coercion or duress [P, payment_auth note]. That makes call evidence useful for the victim's claim.
- **Status:** banks may log this internally. Absence is not proven.

---

## What is genuinely unique about the combined design, and what is not

**Not unique (someone already ships or proposes it):**
- On-call detection in a finance app (Revolut, CBA/Telstra, Scam Signal, BioCatch).
- Screen-share blocking (DBS; Google's pilot in India).
- Trusted-contact co-approval (Monzo; RBI TPM).
- Cooling-off on changing the contact (RBI April 2026 proposal).
- Payment-purpose questions with a "safe account" option (Revolut, Monzo).
- Multilingual anti-scam audio (DoT caller tunes; Google Scam Detection).

**Unique, as far as public sources show:**
1. **A release gated on call state.** The hold cannot end while the payer is on, or just off, the coercing call, and it needs an approver who is off that call. Every existing hold is a timer or an approval that ignores the call.
2. **A recent-call window.** It closes the documented hang-up-and-call-back bypass.
3. **Trusted-person co-approval applied to UPI, triggered by the call pattern.** RBI's draft TPM excludes UPI and is threshold-only.
4. **The payer's spoken purpose checked against an Indian authority lexicon,** combined with call state.
5. **Call context written into the signed evidence and fraud report.**

**Strongest single claim:** "No Indian UPI app pauses a payment until a coercive call ends and someone off the call approves it." No counter-example was found. Hedge it as "no public example found".

## Vendor and self-reported claims to treat with caution

- **Google:** says the UK pilot helped "thousands" end calls; no rates published [1].
- **Telefónica and GSMA (Scam Signal):** up to 41% fewer scams in progress, 44% lower losses, detection up to 40% better [27][28] (P).
- **CBA and Telstra:** Scam Indicator "prevented … millions". The doubling claim comes from early simulations [20].
- **OCBC:** says it prevented more than S$2M in the first month [23] (P).
- **BioCatch:** says 60% of voice scams were detected at one UK bank [34] (P).
- **Monzo:** about 700 reports a month through Call Status [9] (P).
- **Truecaller:** its spam statistics are its own classifications [S].
- **Detection quality:** Pixel and Samsung publish no accuracy figures. Hindi support rests on Google's correction to TechCrunch [5].
- **Money Lock:** MAS says no scams have been reported against locked funds. That is a regulator statement based on early-2024 data [S: MAS parliamentary reply].

## Sources

1. Google, in-call scam protection pilot for financial apps (3 Dec 2025): https://blog.google/security/android-expands-pilot-in-call-scam-protection-financial-apps/ (F)
2. Android, How Android scam protection works: https://www.android.com/articles/how-android-scam-protection-works (F)
3. Google support, Protect yourself from likely scam calls (Verified financial calls): https://support.google.com/android/answer/17080867 (F)
4. Google, "Staying one step ahead" (25 Feb 2026): https://blog.google/security/staying-one-step-ahead-strengthening-androids-lead-in-scam-protection/ (F)
5. TechCrunch, Google scam protection in India: https://techcrunch.com/2025/11/20/google-steps-up-ai-scam-protection-in-india-but-gaps-remain (S; P)
6. Android Authority, Android 16 call protections: https://androidauthority.com/android-16-phone-call-protections-3526068 (P)
7. Revolut newsroom, call identification feature (13 Jan 2026): https://www.revolut.com/news/revolut_amps_up_fight_against_impersonation_scams_with_new_call_identification_feature/ (S; 403 today; P)
8. Revolut blog, security banner: https://www.revolut.com/blog/post/securitybanner/ (S)
9. Android Developers blog, Monzo Call Status: https://android-developers.googleblog.com/2024/03/battling-impersonation-scams-monzo-innovative-approach.html (P)
10. Monzo blog, trio of security tools: https://monzo.com/blog/introducing-our-industry-first-security-tools (F)
11. Monzo help, Trusted Contacts: https://monzo.com/help/account-security/trustedcontacts and Added Security FAQs: https://monzo.com/help/account-security/addedsecurityfaqs (F)
12. Which?, Monzo unveils three fraud-fighting tools: https://www.which.co.uk/news/article/monzo-unveils-three-fraud-fighting-tools-apcKC2k65mSl (F)
13. Financial Ombudsman Service decisions on Revolut purpose questionnaires, e.g. https://www.financial-ombudsman.org.uk/decision/DRN-4992780.pdf, https://www.financial-ombudsman.org.uk/decision/DRN-5141176.pdf, https://www.financial-ombudsman.org.uk/decision/DRN-5564714.pdf (S: search summary only; individual PDFs not opened)
14. Financial Ombudsman Service decisions on Monzo purpose questions, e.g. https://www.financial-ombudsman.org.uk/decision/DRN-4398154.pdf (S: search summary only)
15. Starling, call status press release (1 Nov 2024): https://www.starlingbank.com/news/starling-bank-launches-in-app-tool-to-combat-bank-impersonation/ (F)
16. Which?, Nationwide call checker and bank tools: https://www.which.co.uk/news/article/new-nationwide-call-checker-tool-how-is-your-bank-fighting-fraud-aMLGG7M1ASS7 (S)
17. Barclays App ID: https://barclays.co.uk/ways-to-bank/mobile-banking-app/features/app-id (S)
18. Barclays authorised users: https://barclays.co.uk/ways-to-bank/authorised-users (S)
19. CommBank CallerCheck: https://www.commbank.com.au/support/security/callercheck.html (P)
20. Telstra, Scam Indicator: how it works: https://www.telstra.com.au/exchange/cyber-security-and-safety/cyber-safety/telstra-scam-indicator---how-it-works (F)
21. iTnews, CBA and Telstra in-progress call detection: https://www.itnews.com.au/news/cba-and-telstra-to-detect-in-progress-phone-based-scams-592597 (P)
22. DBS anti-malware security features: https://dbs.com.sg/personal/support/general-digibank-security-malware-jailbroken-device.html (P; S)
23. OCBC anti-malware release (2023): https://www.ocbc.com.sg/group/media/release/2023/ocbc-anti-malware-security-feature-prevented-losses-of-over-two-million-within-1-month-of-launch.page (P)
24. OCBC Money Lock release: https://www.ocbc.com/group/media/release/2023/ocbc-rolls-out-money-lock-anti-scam-security-feature.page (F)
25. MoneySense, Money Lock: https://www.moneysense.gov.sg/scams/moneylock/ (F); MAS parliamentary reply on take-up: https://www.mas.gov.sg/news/parliamentary-replies/2024/written-reply-to-parliamentary-question-on-take-up-rate-of-money-lock-feature-in-local-banks (S)
26. IMDA/MAS Shared Responsibility Framework guidelines (12-hour cooling): https://www.imda.gov.sg/-/media/imda/files/regulations-and-licensing/regulations/consultations/2024/shared-responsibility-framework-for-phishing-scams/guidelines-on-shared-responsibility-framework.pdf (P)
27. GSMA, Scam Signal UK case study: https://www.gsma.com/solutions-and-impact/industries/connected-fintech/wp-content/uploads/2026/01/Final-GSMA-Scam-Signal-Case-Study-UK.pdf (P)
28. Telefónica Open Gateway, Scam Signal: https://opengateway.telefonica.com/en/apis/scam-signal (P)
29. FCA FG24/6: https://www.fca.org.uk/publications/finalised-guidance/fg24-6-guidance-firms-enables-risk-based-approach-payments; SI 2024/1013: https://www.legislation.gov.uk/uksi/2024/1013/pdfs/uksi_20241013_en.pdf (P)
30. Pay.UK, Confirmation of Payee FAQs: https://www.wearepay.uk/what-we-do/overlay-services/confirmation-of-payee/faqs/ (S)
31. TechCrunch, Truecaller Family Protection (12 Mar 2026): https://techcrunch.com/2026/03/12/truecallers-now-lets-you-hang-up-on-scammers-on-behalf-of-your-family/ (F)
32. Truecaller AI Call Scanner FAQ: https://truecallercare.freshdesk.com/support/solutions/articles/81000413994-ai-call-scanner-faqs (P)
33. SamMobile, Samsung voice phishing protection: https://www.sammobile.com/news/samsung-details-voice-phishing-protection-galaxy-phones/ (P); Samsung US support: https://www.samsung.com/us/support/answer/ANS10012991/ (S)
34. BioCatch APP fraud case study: https://www.biocatch.com/hubfs/Case_Studies/BC%20CS%20APP%20Fraud%20V6.pdf?hsLang=en (P)
35. FINRA Rule 2165: https://www.finra.org/rules-guidance/rulebooks/finra-rules/2165; FINRA FAQ: https://www.finra.org/rules-guidance/guidance/faqs/frequently-asked-questions-regarding-finra-rules-relating-financial-exploitation-seniors; Regulatory Notice 26-02: https://www.finra.org/rules-guidance/notices/26-02 (S)
36. American Banker, Edward Jones offers Carefull: https://www.americanbanker.com/news/edward-jones-starts-offering-financial-monitoring-from-fintech-carefull (S)
37. EverSafe privacy policy (Trusted Advocates): https://www.eversafe.com/privacy (S)
38. University of Tulsa paper proposing trusted-contact approval and delay: https://tylermoore.utulsa.edu/spw25.pdf (S)
39. MediaNama, RBI trusted-person proposal (Apr 2026): https://www.medianama.com/2026/04/223-safeguard-elderly-rbi-suggests-trusted-person-approval-high-value-digital-payments/ (F)
40. MediaNama, RBI 1-hour lagged credit (Apr 2026): https://www.medianama.com/2026/04/223-rbi-1-hour-delay-digital-payment-fraud-safeguards/ (P)
41. Inc42, RBI Stop Switch draft (Nov 2026): https://inc42.com/buzz/rbi-proposes-stop-switch-to-block-digital-payment-frauds/ (F)
42. NewKerala, RBI Stop Switch and trusted-person draft: https://www.newkerala.com/news/a/rbi-proposes-stop-switch-trusted-person-approval-digital-686.htm (F)
43. Paytm blog, NPCI UPI Help: https://paytm.com/blog/news/npci-upi-help-ai-assistant-pilot (S); Business Today, BHIM MyUPI: https://www.businesstoday.in/latest/economy/story/bhim-app-gets-myupi-ai-assistant-with-247-multilingual-upi-support-key-features-explained-557091-2026-09-22 (S)
44. NPCI UPI Circle FAQs: https://npci.org.in/what-we-do/upi-circle/faqs (S); Paytm, UPI Circle: https://paytm.com/blog/payments/upi/what-is-upi-circle-and-how-does-it-work (S)
45. PhonePe Protect press release: https://www.phonepe.com/press/phonepe-rolls-out-phonepe-protect-to-safeguard-users-from-fraudulent-transactions/ (S)
46. Business Standard, UPI apps' real-time risk tripwire: https://www.business-standard.com/finance/news/govt-upi-apps-to-lay-real-time-digital-tripwire-for-every-payment-tap-125062601229_1.html (S)
47. SBI YONO blog, tackling unauthorised transactions: https://sbi.bank.in/web/yono/blog/tackling-unauthorised-transactions-together (S)
48. HDFC Vigil Aunty, digital arrest: https://www.hdfcbank.com/personal/resources/learning-centre/vigil-aunty/how-digital-arrest-fraud-works (S)
49. ICICI, safe mobile banking: https://icicibank.com/personal-banking/products/online-safe-banking/mobile-banking (S)
50. Deccan Herald, DoT caller tune directive: https://www.deccanherald.com/india/biz-telecom-caller-tune-3327027 (S)
51. GASA, TRAI pre-call warnings: https://www.gasa.org/post/trai-inserts-warning-messages-for-outgoing-calls-to-raise-scam-awareness (S)
52. iTnews, Westpac keyword detection on payment text: https://www.itnews.com.au/news/westpac-turns-to-analytics-to-find-abuse-in-transaction-descriptions-560821 (S)
53. Lloyds, "safe account" campaign (2026): https://www.lloydsbank.com/media-centre/2026/seven-words-reveal-youre-talking-to-a-scammer.html (S); Law360, Lloyds AI agents: https://www.law360.com/articles/2492572/lloyds-deploys-ai-agents-to-prevent-payment-scams (S)
54. NAB payment prompts: https://news.nab.com.au/news/nab-introduces-payment-prompts-to-help-keep-customers-safe (S)
55. Singapore Police, Anti-Scam Centre and five banks (Mar 2026): https://www.police.gov.sg/media-hub/news/2026/03/20260304_anti-scam_centre_and_five_banks_collaborate_to_foil_over_300_ongoing_scams (F). Uses RPA data exchange; no call detection.
56. ProAndroidDev, Android 15 screen-recording detection: https://proandroiddev.com/screen-recording-detection-android-15-26ee709b66b4 (P)
57. Android developers, AudioManager.OnModeChangedListener: https://developer.android.com/reference/android/media/AudioManager.OnModeChangedListener (P)
58. SCC Online, Supreme Court interim directions on digital arrest (Aug 2026): https://www.scconline.com/blog/post/2026/08/10/sc-issues-interim-directions-on-digital-arrest-scams/ (P)
59. Android Authority, Google Scam Detection on Galaxy S26: https://www.androidauthority.com/google-scam-detection-samsung-galaxy-s26-3643942/ (S)

## Gaps and unverified items

- **Not verified:**
  - Revolut's in-app purpose questionnaire wording; only Financial Ombudsman summaries were seen.
  - Whether the Monzo Trusted Contact flow has changed since 2024.
  - Whether the PhonePe "pause" is a hold or a warning.
- **Not found:**
  - Any public SDK or API for a third-party app to join Google's in-call financial-app protection.
  - Any 2026 efficacy data for any call-aware payment control.
- **Search found nothing for:** an HSBC app feature; a Lloyds "Trusted Person" product (possibly a misremembered name); an India-specific Samsung feature; any Indian bank app that is call-aware.
- **Not checked:** Play Store policy for READ_PHONE_STATE and call-state permissions.
