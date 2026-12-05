# Device and legal feasibility: what an Indian payment app can observe about the user's call and context (Android, iOS), as of 5 Dec 2026

Scope: signals a scam-payment lock engine could use, the exact API, permission, Play policy, OS version, iOS equivalent, and Indian legal limits. Items marked "(training knowledge, not re-verified this session)" come from my background knowledge and must be checked before going into a deck or spec.

## Q1. Detecting that a call is active, without the caller's identity (cellular, VoIP, screen share, accessibility, Android 16 protections)

### Takeaway
A third-party payment app on Android can learn that some call is active (cellular or VoIP) without any runtime permission by reading the audio mode. It can also learn when its own screen is being recorded (Android 15+). It cannot learn who is calling. The permissioned cellular-call APIs (TelephonyCallback, TelecomManager.isInCall) need READ_PHONE_STATE, a "dangerous" runtime permission that users can refuse.

### Cited Findings
- `AudioManager.getMode()` returns the current audio mode: MODE_NORMAL, MODE_RINGTONE, MODE_IN_CALL, MODE_IN_COMMUNICATION, MODE_CALL_SCREENING, MODE_CALL_REDIRECT, MODE_COMMUNICATION_REDIRECT, MODE_ASSISTANT_CONVERSATION. The reference page lists no permission for it. — [AudioManager reference](https://developer.android.com/reference/android/media/AudioManager)
- MODE_COMMUNICATION_REDIRECT means "an audio/video chat or VoIP call is established and its audio is being redirected to another device". MODE_CALL_REDIRECT means a telephony call whose audio is redirected. MODE_CALL_SCREENING means a call is connected and its audio is open to call-screening apps. — [AudioManager reference](https://developer.android.com/reference/android/media/AudioManager)
- `AudioManager.addOnModeChangedListener(Executor, OnModeChangedListener)` "Adds a listener to be notified of changes to the audio mode", so the app gets a push instead of polling. — [AudioManager reference](https://developer.android.com/reference/android/media/AudioManager)
- `TelephonyManager.getCallState()` was deprecated in API 31 and requires READ_PHONE_STATE for apps targeting API 31+. It returns only CALL_STATE_IDLE, CALL_STATE_RINGING or CALL_STATE_OFFHOOK, with no number. It "considers not only calls in the Telephony stack, but also calls via other ConnectionService implementations". — [TelephonyManager reference](https://developer.android.com/reference/android/telephony/TelephonyManager)
- `getCallStateForSubscription()` requires READ_PHONE_STATE or carrier privileges. — [TelephonyManager reference](https://developer.android.com/reference/android/telephony/TelephonyManager)
- `TelephonyCallback.CallStateListener.onCallStateChanged(int state)` "reports the state of Telephony (mobile) calls" for the registered subscription only, so VoIP calls are not included. The state is an int with no caller number. — [CallStateListener reference](https://developer.android.com/reference/android/telephony/TelephonyCallback.CallStateListener); [TelephonyManager reference](https://developer.android.com/reference/android/telephony/TelephonyManager)
- `TelecomManager.isInCall()` returns whether there is an ongoing call (dialing, ringing, active or holding) "originating from either a manager or self-managed ConnectionService". It requires READ_PHONE_STATE. — [TelecomManager reference](https://developer.android.com/reference/android/telecom/TelecomManager)
- Android 15 screen-recording detection: `WindowManager.addScreenRecordingCallback(Executor, Consumer<Integer>)` fires when the app "becomes visible in screen recording or was visible in screen recording and becomes invisible". An app counts as visible "if any activities owned by the registering process's UID are being recorded". It returns SCREEN_RECORDING_STATE_VISIBLE or SCREEN_RECORDING_STATE_NOT_VISIBLE and requires `Manifest.permission.DETECT_SCREEN_RECORDING`. — [WindowManager reference](https://developer.android.com/reference/android/view/WindowManager)
- Android 16 in-call protections (Google, 13 May 2025) apply "only in conversations with non-contacts" and run on the device. During such calls Android blocks: disabling Google Play Protect (Android 6+), sideloading an app for the first time (Android 16), and granting accessibility permissions (Android 16). If the user is screen sharing when the call ends, Android prompts them to stop sharing. — [Google blog, May 2025](https://blog.google/security/whats-new-in-android-security-privacy-2025/)
- Accessibility services that were enabled before the call keep working. A scammer can also tell the victim to hang up, sideload, and call back. — [Android Authority](https://androidauthority.com/android-16-phone-call-protections-3526068) (secondary source, based on beta analysis)
- Banking-app screen-share pilot: when a participating banking app is opened while the user is screen sharing with an unknown contact, Android warns and offers one-tap end-call and stop-sharing. It is on by default during calls with unknown contacts on Android 11+. Launch partners were UK-only: Monzo, NatWest, Revolut. — [Google blog, May 2025](https://blog.google/security/whats-new-in-android-security-privacy-2025/)
- NEW 2026, "verified financial calls": when a call appears to come from the user's bank, Android asks the installed, signed-in bank app whether the bank is calling, and ends the call if the app says no. Banks can also mark numbers as inbound-only, and calls from those numbers are ended directly. Android 11+. Launch banks were Revolut, Itaú and Nubank, with more later in 2026. The post names no Indian bank or country list. — [Google blog, 12 May 2026](https://blog.google/security/whats-new-in-android-security-privacy-2026/)
- NEW 2026: Android 17 Advanced Protection removes accessibility-service access from all apps not labelled as accessibility tools. Live Threat Detection adds warnings for SMS forwarding and accessibility-overlay abuse, and Android 17 adds dynamic signal monitoring. — [Google blog, May 2026](https://blog.google/security/whats-new-in-android-security-privacy-2026/)
- NEW 2026: Android hides OTPs in SMS from most apps for three hours. — [Google blog, May 2026](https://blog.google/security/whats-new-in-android-security-privacy-2026/)

### Inferences
- The best no-permission call signal is `getMode()` plus `OnModeChangedListener`. MODE_IN_CALL means a cellular call. MODE_IN_COMMUNICATION means VoIP: WhatsApp, Meet, Telegram, Signal and similar apps normally set it, but this depends on the app and is not guaranteed. The signal cannot tell voice from video, and it cannot tell which VoIP app is in use. (Mode semantics: training knowledge, not re-verified this session.)
- API levels (training knowledge, not re-verified this session; the .md reference pages do not show "Added in API level"):
  - OnModeChangedListener: API 31.
  - MODE_CALL_SCREENING: API 30.
  - MODE_CALL_REDIRECT and MODE_COMMUNICATION_REDIRECT: API 33.
  - addScreenRecordingCallback and DETECT_SCREEN_RECORDING: API 35 (Android 15). DETECT_SCREEN_RECORDING is a normal (install-time) permission.
- Call duration: no API gives the duration of an ongoing call to a non-dialer app. The app can time it itself from the moment `getMode()` or the CallStateListener changes state. That only works while the app process is alive. Registering in the background generally needs a foreground service, which is out of proportion for a payment app. A practical design samples the mode when the user opens the payment flow and listens while the flow is on screen.
- Screen-share detection is weak before Android 15:
  - MediaProjection gives callbacks only to the app doing the projection.
  - Android 14 (API 34) added a screenshot-detection callback, `Activity.registerScreenCaptureCallback`, which needs DETECT_SCREEN_CAPTURE. It catches screenshots, not recordings. (Training knowledge, not re-verified.)
  - The standard defence is FLAG_SECURE on payment screens, which blacks out the window in recordings and in screen shares. Screen-share apps such as AnyDesk or TeamViewer may still capture other screens.
- Accessibility abuse: `AccessibilityManager.getEnabledAccessibilityServiceList()` lets the app list the enabled services without a dangerous permission. `View.setAccessibilityDataSensitive` (API 34) hides sensitive views from services not flagged `isAccessibilityTool`. (Training knowledge, not re-verified.)
- Android 16 already blocks two of the most common remote-takeover steps, but only during calls with non-contacts. A scammer saved as a contact, or a hang-up-then-sideload pattern, bypasses these protections. That leaves room for an app-level lock.

### Gaps
- I did not confirm from Google whether any Indian bank or PSP is enrolled in "verified financial calls", or whether the UK screen-share pilot reached India.
- I did not verify the exact protection level of DETECT_SCREEN_RECORDING or whether it covers screen *sharing* (MediaProjection casting) as well as recording. The doc says "screen recording" only.
- I found no official statement on whether WhatsApp video calls set MODE_IN_COMMUNICATION on every OEM build.

## Q2. Caller identity, and telecom or government risk signals (call log, call screening, CNAP, spoof blocking, Sanchar Saathi, FRI)

### Takeaway
A payment app in India cannot legally (Play policy) or technically (without a role) learn the caller's number or whether the caller is a saved contact. One narrow route exists: Play's "call-based authentication in banking/brokerage" exception for READ_CALL_LOG, which needs Play approval. Caller-level risk data sits with DoT and the telecom operators, and banks reach it through DoT's Digital Intelligence Platform and the Financial Fraud Risk Indicator (FRI). RBI has advised banks to integrate FRI. The data covers payee and customer mobile numbers, not the live caller.

### Cited Findings
- Google Play limits the SMS and Call Log permission groups to apps that are "actively registered as the default SMS, Phone, or Assistant handler". Non-default apps can get only a "temporary exception" for listed core functions where "there's currently no alternative method", subject to review. — [Play: SMS/Call Log policy](https://support.google.com/googleplay/android-developer/answer/10208820)
- Listed exceptions relevant here:
  - Caller ID, spam detection or spam blocking: READ_CALL_LOG, PROCESS_OUTGOING_CALLS, READ_SMS, SEND_SMS.
  - "Banking or brokerage apps that facilitate secure device-based financial transactions for their service" (call-based authentication): READ_CALL_LOG, PROCESS_OUTGOING_CALLS.
  - SMS-based financial transactions, e.g. "Unified Payments Interface (UPI)": READ_SMS and RECEIVE_SMS.
  — [Play: SMS/Call Log policy](https://support.google.com/googleplay/android-developer/answer/10208820)
- Account verification by phone call (READ_CALL_LOG) "will no longer be permitted as of January 27, 2027". Broad SMS or Call Log access for authentication is invalid. Alternatives named: SMS Retriever API, SMS User Consent API, Incoming Call Retriever API, Digital Credentials API. — [Play: SMS/Call Log policy](https://support.google.com/googleplay/android-developer/answer/10208820)
- CallScreeningService:
  - The app must hold `RoleManager.ROLE_CALL_SCREENING`, which the user chooses.
  - The framework calls `onScreenCall(Call.Details)` for incoming calls before ringing and for outgoing calls.
  - Only `tel:` calls are passed, and only calls "not in the user's contacts", unless the service also holds READ_CONTACTS.
  - Calls with restricted, unknown, unavailable or payphone presentation are not passed.
  - Details include direction, `getCallerNumberVerificationStatus()` (STIR/SHAKEN-style), connect time and handle.
  — [CallScreeningService reference](https://developer.android.com/reference/android/telecom/CallScreeningService)
- CNAP (Calling Name Presentation) shows the KYC-registered caller name from telecom records.
  - DoT first targeted nationwide rollout by March 2026. — [Business Standard](https://www.business-standard.com/industry/news/cnap-service-nationwide-rollout-by-march-2026-dot-trai-telecom-125102901190_1.html)
  - A later DoT directive (circular reported as dated 13 Oct 2026) told Airtel, Jio, Vi and BSNL to switch it on by default on 4G and above from 1 November 2026. 2G, 3G and landline are to be examined separately. — [Inc42](https://inc42.com/buzz/centre-directs-telcos-to-display-caller-names-from-november-1/); [Outlook Money](https://www.outlookmoney.com/news/caller-name-display-on-mobile-networks-to-be-mandatory-in-india-from-november-1)
  - The legal hook is reported as Rule 48(1) of the Telecommunications (Authorisation for Provision of Principal Telecommunication Services) Rules. — [Mobile Ecosystem Forum](https://mobileecosystemforum.com/?p=230903)
- International Incoming Spoofed Calls Prevention System: launched 22 Oct 2024. In the first 24 hours it blocked about 1.35 crore calls, roughly 90% of spoofed international calls showing Indian numbers. Scammers then moved to spoofing international numbers. DoT required an "International Call" label, and Airtel, BSNL, RJIL and others blocked more than 20 carriers or aggregators (Jan 2025). — [PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=2095917); [Sanchar Saathi press release](https://sancharsaathi.gov.in/SancharSaathiDocuments/ImportantDocuments/Press%20Release-Government%20issues%20directions%20for%20blocking%20of%20incoming%20international%20spoofed%20calls%20displaying%20Indian%20mobile%20numbers.pdf)
- PIB figures for spoofed calls after the launch conflict (about 4 lakh a day versus "1.35 crore to 6 lakh in 2 months"). — [PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=2095917)
- Chakshu, on the Sanchar Saathi portal and app, lets citizens report suspected fraud calls and SMS, including straight from the phone's call log. — [PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=2095917)
- FRI was launched by DoT in May 2025 under the Digital Intelligence Platform (DIP). It classifies a mobile number's financial-fraud risk as Medium, High or Very High, to give banks and UPI providers an early warning before a transaction. — [Business Standard](https://www.business-standard.com/industry/news/dot-launches-financial-fraud-risk-indicator-to-aid-cybercrime-detection-125052101912_1.html); [DoT/Sanchar Saathi PDF](https://www.sancharsaathi.gov.in/SancharSaathiDocuments/ImportantDocuments/DoT%20Introduces%20Financial%20Fraud%20Risk%20Indicator%20(FRI)%20to%20strengthen%20Cyber%20Fraud%20Prevention.pdf)
- FRI complements the Mobile Number Revocation List (MNRL), DoT's list of numbers disconnected for cybercrime or failed re-verification, which is shared with banks and UPI providers. — [Moneylife](https://www.moneylife.in/article/new-fraud-indicator-flags-risky-mobile-numbers-in-realtime-to-thwart-upi-scams/77200.html); [Tribune](https://www.tribuneindia.com/news/banks/dot-welcomes-rbi-advisory-mandating-banks-to-integrate-financial-fraud-risk-indicator)
- An RBI advisory of 30 June 2025 directed scheduled commercial, small finance, payments and co-operative banks to integrate FRI. — [SCC Online](https://www.scconline.com/blog/?p=352313); [Tribune](https://www.tribuneindia.com/news/banks/dot-welcomes-rbi-advisory-mandating-banks-to-integrate-financial-fraud-risk-indicator)
- A DoT–FIU-IND MoU provides for real-time FRI sharing and automatic MNRL sharing, including disconnection date and reason. — [Sanchar Saathi PDF](https://www.sancharsaathi.gov.in/SancharSaathiDocuments/ImportantDocuments/DoT%20and%20Financial%20Intelligence%20Unit-%20India%20Sign%20Landmark%20MoU%20to%20Combat%20Cyber%20Crimes%20and%20Financial%20Frauds.pdf)

### Inferences
- A payment app cannot learn "the caller is unknown" or "the caller is international". The OS knows this: Android 16 in-call protections key off non-contact status, and CNAP and "International Call" labels are shown on the dialer UI. None of it is exposed to third-party apps.
- The only ways an app could get caller identity:
  - Hold the call-screening role, which users rarely grant to a payment app and which displaces Truecaller or Google Phone.
  - Win a Play exception for READ_CALL_LOG under "banking or brokerage" call-based auth. That exception is scoped to authentication, not fraud scoring, and is risky to rely on.
  - Use READ_CONTACTS and match the number. Without the number, this is useless.
- Signals only a bank, NPCI or telecom can supply:
  - FRI and MNRL risk on the **payee's** mobile number or VPA-linked number (bank, via DoT DIP).
  - NPCI's central fraud and mule intelligence on the payee VPA (NPCI). (Not researched here.)
  - Whether the **caller** is a telco-flagged spam or scam number, CNAP name match, spoofed or international origin (telco only, and not currently exposed to banks in real time per the sources found).
  - Whether the user's SIM was recently swapped (telco).
- A product design that works within these limits: the app knows that "some call is live" (device), and the bank or PSP knows the payee's risk (FRI, NPCI). Combining the two is legally and technically clean. Caller identity stays out of scope.

### Gaps
- I found no source confirming that CNAP actually went live nationwide after the 1 Nov 2026 date.
- I found no public API through which a telecom exposes live call-party risk to a bank or PSP. The "Calling party risk to bank" path appears not to exist publicly.
- I found no 2025–2026 figures on spoofed-call blocking beyond January 2025.
- I did not verify NPCI's own fraud risk products (for example, any NPCI "FRM" or mule-VPA lists) in this session.

## Q3. Call audio: capture, recording law, and Google's on-device scam detection

### Takeaway
Third-party apps cannot capture call audio on modern Android. Google's own Gemini Nano call scam detection is live in India, but only on Pixel 9+ (Hindi and English) and, from 2026, the Samsung Galaxy S26 Phone app. It exposes no API to other apps. In India, secretly recording calls without consent has repeatedly been held to violate Article 21, so a payment app should not try to listen to calls.

### Cited Findings
- Google brought on-device call scam detection to India in November 2025, initially on Pixel 9 and later only. It was clarified to support Hindi and English. — [TechCrunch](https://techcrunch.com/2025/11/20/google-steps-up-ai-scam-protection-in-india-but-gaps-remain)
- Google's help page lists India among supported regions for Pixel 9+ and says Scam Detection "is powered by Gemini Nano on-device". It also says no conversation audio or transcript is stored or sent to Google. — [Phone app help](https://support.google.com/phoneapp/answer/15654065?hl=en-419)
- In February 2026, Scam Detection came to the Samsung Galaxy S26 Phone app. — [9to5Google](https://9to5google.com/2026/02/25/google-messages-scam-detection-gemini/)
- In October 2026, Google announced an opt-in "enhanced protection mode" in Messages. No India availability was confirmed. — [9to5Google](https://9to5google.com/2026/10/14/google-messages-enhanced-protection-mode/)
- Recording law:
  - Chhattisgarh HC (Oct 2023): recording a call without the other person's knowledge violates the right to privacy under Article 21. — [LiveLaw](https://www.livelaw.in/high-court/chattisgarh-high-court/chhattisgarh-high-court-ruling-recording-telephonic-conversations-without-consent-violates-privacy-right-article-21-240133)
  - Telangana HC (July 2026): secretly recording a spouse's calls violates Article 21, and such recordings are inadmissible without consent. — [LiveLaw](https://www.livelaw.in/amp/high-court/telangana-high-court/telangana-high-court-secretly-recording-spouse-calls-right-to-privacy-540791)
  - Whether one party may lawfully record its own call is contested between High Court decisions. — [Mondaq](https://webiis08.mondaq.com/india/privacy-protection/1646056/call-recordings-evidentiary-value-vs-privacy-violation)

### Inferences
- `CAPTURE_AUDIO_OUTPUT` is a signature or privileged permission available only to system apps. Since Android 10, the call uplink and downlink are not capturable by third-party apps, and Android 9 restricted the accessibility-service workaround. Google Play also bans call recording through accessibility. (Training knowledge, not re-verified this session.)
- The only lawful path to call content is user-initiated: the user opts in to the OS or dialer feature (Google or Samsung). The payment app can only *suggest* that the user turn on Scam Detection.
- If a payment app tried to listen through the microphone during a call (where the OS even allows it), it would be processing the *third party's* voice without consent. That conflicts with the Article 21 case law and with DPDP consent rules, since the caller is a Data Principal who never consented.

### Gaps
- I did not retrieve the Telecommunications Act 2023 interception provisions (Section 20) or their 2024–2025 interception rules in this session.
- No Supreme Court ruling settling one-party-consent recording was found.

## Q4. iOS equivalents (CallKit, CXCallObserver, screen capture)

### Takeaway
On iOS, CXCallObserver tells an app that a call exists and its state, for both cellular and CallKit VoIP calls such as WhatsApp. It never gives the number or name. Screen-capture detection exists, but `UIScreen.isCaptured` was deprecated in iOS 18 in favour of the per-scene `sceneCaptureState`, and both have reported reliability bugs.

### Cited Findings
- CXCall exposes `hasConnected`, `hasEnded`, `isOutgoing` and `isOnHold`. CallKit exposes no caller number. — [Apple CXCall docs](https://developer.apple.com/documentation/callkit/cxcall.md); [CXCallObserver docs](https://developer.apple.com/documentation/callkit/cxcallobserver.md)
- Reported bugs:
  - On iOS 17 and 18, declined or ignored calls can report `hasConnected = true`, partly attributed to Live Voicemail. — [Apple forum 766395](https://developer.apple.com/forums/thread/766395); [Apple forum 748868](https://developer.apple.com/forums/thread/748868)
  - Stale `hasEnded` state has been reported. — [Apple forum 837939](https://developer.apple.com/forums/thread/837939)
- `UIScreen.isCaptured` is deprecated from iOS 18. The replacement, `sceneCaptureState`, works only for apps on the UIScene lifecycle. Developers report false values, for example when a Live Activity is expanded during recording. — [Apple forum 762744](https://developer.apple.com/forums/thread/762744); [Apple forum 760859](https://developer.apple.com/forums/thread/760859)

### Inferences
- CXCallObserver needs no permission, and VoIP apps that use CallKit (WhatsApp, Telegram and others) appear as calls. iOS has no equivalent of READ_CALL_LOG at all. The Call Directory and Live Caller ID Lookup extensions let an app *label* or *block* numbers, but the app never learns who called. (Training knowledge, not re-verified.)
- iOS has no equivalent of Android's accessibility-service takeover or sideloading in India, so the iOS threat is mainly screen sharing (FaceTime SharePlay, or third-party broadcast extensions) plus social engineering on a live call. Call-active, screen-captured and payment-screen-open together are the realistic iOS signal set.

### Gaps
- I did not verify whether iOS 26 or 27 added any public API exposing "unknown caller" status or Apple's call-screening results to third-party apps. My expectation is no, but it is unconfirmed.

## Q5. DPDP Act 2023, DPDP Rules 2025, and RBI rules on using call metadata and context for fraud prevention

### Takeaway
The DPDP Act has no "legitimate interest" or general fraud-prevention ground. Section 7 is a closed list, and fraud prevention by a payment app is not one of its clauses. A payment app should therefore get explicit, itemised consent for call-state and device-context signals, or tie them to a legal obligation under RBI directions. Core DPDP obligations bite from 13 May 2027. RBI's 2025 authentication directions explicitly let issuers use device and behavioural context for risk-based checks.

### Cited Findings
- The DPDP Rules 2025 were notified 13–14 Nov 2025 and phase in over 18 months. Definitions and the Data Protection Board took effect immediately. Most substantive obligations take effect on 13 May 2027. — [YourStory](https://yourstory.com/2025/11/digital-personal-data-protection-dpdp-rules-2025-rollout-over-18-months); [PIB document](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf); [SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/)
- Consent Manager registration: sources disagree. Some say it takes effect after 12 months (about 13 Nov 2026), others say Rule 4 took effect immediately. — [Legal500](https://www.legal500.com/intelligence/india/privacy/a-closer-look-at-the-dpdp-rules-2025); [Mondaq](https://webiis08.mondaq.com/india/data-protection/1706878/indias-digital-personal-data-protection-act-phased-rollout-and-key-compliance-milestones)
- Section 7 legitimate uses: (a) data voluntarily provided for a specified purpose, without objection; (b) State benefits; (c) State functions or sovereignty; (d) legal obligation to disclose to the State; (e) judicial orders; (f) medical emergency; (g) epidemic; (h) disaster or breakdown of public order; (i) employment. — [DPDPA Section 7 text](https://dpdpa.com/dpdpa2023/chapter-2/section7.html); [India Code PDF](https://www.indiacode.nic.in/bitstream/123456789/22037/2/a2023-22.pdf)
- Commentary that Section 7 is exhaustive, has no legitimate-interests ground, and applies from 13 May 2027. It replaces consent only, and every other Data Fiduciary duty still applies. — [Taxmann](https://www.taxmann.com/post/blog/legitimate-uses-section-7-dpdp-act)
- Some vendor commentary claims "fraud prevention" is a Section 7 legitimate use. — [miniOrange](https://faq.miniorange.com/knowledgebase/fraud-prevention-cybersecurity-consent-dpdp/). This is contradicted by the enacted text above, which has no such clause.
- Banks process financial and KYC data for KYC, credit and fraud prevention in practice, which is commentary rather than a statutory exemption. — [JSA Prism](https://www.jsalaw.com/wp-content/uploads/2024/12/JSA-Prism_Data-Privacy-DPDPA_Edition-11.Final0370.pdf)
- KPMG's banking-sector DPDPA analysis (Dec 2025) is a further reference. — [KPMG](https://kpmg.com/in/en/insights/2025/12/sneak-peek-into-banking-sector-through-dpdpa-lens.html)
- RBI Authentication mechanisms for digital payment transactions Directions, 2025 (RBI/2025-26/79, 25 Sep 2025), compliance by 1 Apr 2026:
  - Domestic digital payments need two factors, at least one of them dynamic.
  - Issuers may assess transactions on "behavioural or contextual parameters such as location, user behaviour, device attributes, and transaction history" and add checks beyond the two-factor minimum based on risk.
  - Issuers must fully compensate customers for losses from non-compliant transactions.
  - Cross-border card-not-present validation is due by 1 Oct 2026.
  — [RBI Master Direction](https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12898)
- RBI advisory (30 Jun 2025) directs banks to integrate DoT's FRI. — [SCC Online](https://www.scconline.com/blog/?p=352313)

### Inferences
- Lawful basis for an app-side lock engine: consent under Section 6, which must be free, specific, informed and itemised in the notice: "we check whether a call is active and whether your screen is being recorded when you pay, to block scam payments". The engine can also argue Section 7(a), voluntary provision for a specified purpose, but that is weak for passively sensed signals the user never "provided".
- The legal-obligation route under Section 7(d) covers disclosure *to the State* and does not cleanly cover a private fraud check. RBI's authentication directions *permit* contextual risk checks but do not *mandate* call-state sensing, so consent is still the safe basis. (Legal interpretation, not legal advice.)
- Data minimisation favours a boolean or enum ("call active: cellular / VoIP / none", "screen recorded: yes/no") evaluated on the device at payment time, with no number, no contact list and no audio. Retain only the decision and coarse flags with the transaction record for dispute and audit. The DPDP Rules set retention and erasure duties, and RBI record-keeping applies to transaction records. (Exact retention periods not verified this session.)
- IT Act and SPDI: until DPDP's effective date, IT Act Section 43A and the SPDI Rules 2011 remain the baseline. The DPDP Act omits 43A once it takes effect. (Training knowledge, not re-verified.)
- Processing *contacts* (to decide "saved contact or not") involves third parties' personal data. It raises consent problems for those third parties and Play's contacts-sensitivity issues. Avoid it.

### Gaps
- I did not obtain RBI's text on fraud-risk data use beyond the authentication directions, for example the July 2024 Master Directions on Fraud Risk Management or any 2025–2026 mule-account guidance.
- I did not verify the exact DPDP Rules retention clause (Rule 8 / Third Schedule) as applied to payment apps.
- I found no case or regulator guidance specifically on call-state metadata under DPDP.

## Q6. Behavioural and device-context signals: typing hesitation, copy-paste, app switching, remote-access apps

### Takeaway
In-app behaviour (typing cadence, paste events into the account or VPA field, time on screen, backgrounding and foregrounding) is observable inside the app's own UI without permissions. Detecting remote-access apps such as AnyDesk or TeamViewer is allowed for regulated banking and wallet apps "solely for security-based purposes" under Play's QUERY_ALL_PACKAGES exception, or more narrowly through a manifest `<queries>` list of specific packages.

### Cited Findings
- QUERY_ALL_PACKAGES: Play treats the installed-app inventory as sensitive personal data. The permission requires a declaration and applies to apps targeting API 30+ on Android 11+. Permitted uses include "device search, antivirus apps, file managers, and browsers". — [Play: QUERY_ALL_PACKAGES](https://support.google.com/googleplay/android-developer/answer/10158779)
- Exception for apps whose core purpose is "facilitating transactions with financially regulated instruments (e.g. dedicated banking, digital wallet apps)": broad visibility "solely for security-based purposes". Personal-loan apps are excluded. Google encourages fraud-prevention methods that don't need the permission, and selling or sharing inventory data is invalid. — [Play: QUERY_ALL_PACKAGES](https://support.google.com/googleplay/android-developer/answer/10158779)
- Play says loan and budgeting apps "may not exfiltrate or share non-financial or personal SMS history", which shows Play's enforcement posture toward finance apps over-collecting. — [Play: SMS/Call Log policy](https://support.google.com/googleplay/android-developer/answer/10208820)
- RBI's 2025 directions name "user behaviour" and "device attributes" as legitimate risk parameters. — [RBI Master Direction](https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12898)

### Inferences
- Minimal-permission approach: declare `<queries><package android:name="com.anydesk.anydeskandroid"/>…</queries>` for a short list of remote-access and screen-share apps, plus `getEnabledAccessibilityServiceList()`. This avoids QUERY_ALL_PACKAGES entirely. (`<queries>` behaviour: training knowledge, not re-verified this session.)
- Copy-paste: the app sees paste events in its own EditText through `onTextContextMenuItem` or input-length jumps. Android 10+ blocks background clipboard reads by non-focused apps, and Android 12+ shows a toast on clipboard read. (Training knowledge.)
- App switching: the app's own lifecycle (onPause/onResume, ProcessLifecycleOwner) shows the user leaving mid-payment, for example to a call or chat. Knowing *which* app they went to would need PACKAGE_USAGE_STATS (Usage Access), a special-access setting that Play scrutinises. Not recommended.
- Typing hesitation and keystroke dynamics within the app's own fields need no permission. Under DPDP they are still personal data, possibly behavioural-biometric, and should be covered in the consent notice and processed on the device.
- Play Integrity API (device integrity, and its newer app-access-risk verdict that flags apps capable of screen capture or overlay running alongside) is a Google-sanctioned alternative to self-built app scanning. (Training knowledge, not re-verified this session. Verify the verdict names and availability.)

### Gaps
- I did not verify the current Play Integrity "appAccessRiskVerdict" fields or the Play AccessibilityService API policy page in this session.
- I found no Indian legal ruling specific to behavioural biometrics in payments.
