# Call Signals and Scam-Call / Voice-Deepfake Detection Technology (for an Indian UPI/banking fraud layer)

Research date context: 2026-12-05. Most vendor efficacy figures below are self-reported; independent validation is flagged where it exists.

## Android: what an app and the OS can observe about an active call (and Android 15/16 OS protections)

### Takeaway
On Android (~95% of India), an app can reliably know "a call is in progress" (cellular via telephony call state; VoIP such as WhatsApp via the device-wide audio mode) and, on Android 15+, whether its own screen is being recorded/shared. Google has moved the strongest signal into the OS itself: the "in-call scam protection for financial apps" pilot (live in India with Google Pay, Paytm, Navi since Nov 2025) fires when a participating app is opened while screen sharing during a call with a non-contact, and Android 16 blocks enabling sideloading and Accessibility during non-contact calls.

### Cited Findings
**OS-level in-call protection for financial apps (Google pilot)**
- Google's Dec 3, 2025 post: pilot launched in the UK earlier in 2025 and expanded to "most major UK banks"; recently launched pilots in Brazil and India; US rollout from Dec 2025 (Cash App, JPMorganChase named); P2P payment app pilots starting. Works on Android 11+. — [Google blog](https://blog.google/security/android-expands-pilot-in-call-scam-protection-financial-apps/)
- Trigger: user opens a participating financial app *while screen sharing* during a call with a number *not in contacts*. Shows a "Probable Scam" alert, one-tap "end call + stop screen sharing", and a forced 30-second countdown before the user may continue. — [Google blog](https://blog.google/security/android-expands-pilot-in-call-scam-protection-financial-apps/); [9to5Google](https://9to5google.com/2025/12/03/android-scam-bank-screen-sharing/)
- Efficacy: Google says only that the UK pilot helped "thousands" of users end calls; no rates published. Google does not describe how banks integrate (it lists participants only). — [Google blog](https://blog.google/security/android-expands-pilot-in-call-scam-protection-financial-apps/)
- India pilot participants announced Nov 20, 2025: Google Pay, Paytm, Navi. — [TechCrunch](https://techcrunch.com/2025/11/20/google-steps-up-ai-scam-protection-in-india-but-gaps-remain); [India TV](https://www.indiatvnews.com/technology/news/googles-new-android-safety-feature-warns-users-when-opening-banking-apps-during-unknown-calls-2025-12-08-1020795)

**Android 16 in-call protections**
- During a call with a non-contact, Android 16 blocks turning on "Install unknown apps" (sideloading) and blocks enabling any Accessibility service; services already enabled before the call keep working. Runs "completely on device". First seen in Android 16 Beta 2, announced at the May 2025 Android Show. Known bypass: scammer tells victim to hang up, sideload, call back. — [Android Authority](https://androidauthority.com/android-16-phone-call-protections-3526068); [TechCrunch](https://techcrunch.com/2025/05/13/google-announces-new-security-features-for-android-for-protection-against-scam-and-theft/); [Google Security blog](https://security.googleblog.com/2025/05/whats-new-in-android-security-privacy-2025.html)

**Scam Detection (Gemini Nano, on-device call content analysis)**
- Launched in India Nov 20, 2025: on-device Gemini Nano analyses calls without recording audio or sending data to servers. — [Storyboard18](https://www.storyboard18.com/digital/google-rolls-out-on-device-scam-detection-in-india-as-digital-fraud-losses-top-%e2%82%b970-billion-84553.htm)
- Limits at India launch: off by default, unknown numbers only, plays a beep to notify participants, Pixel 9+ only, English only. — [TechCrunch](https://techcrunch.com/?p=3069840); [Gulf News](https://gulfnews.com/technology/media/google-ramps-up-ai-scam-protection-in-india-1.500355149)
- Later report: select Samsung Galaxy devices support Scam Detection in India, Japan, Canada, US; Pixel availability in 15 markets (report date unclear). — [Technobezz](https://www.technobezz.com/news/google-expands-android-scam-detection)

**Key Verifier**
- Android System Key Verifier lets two people verify each other's E2EE keys in Google Messages via in-person QR scan; status flips to VERIFICATION_FAILED if a key changes (e.g., SIM-swap onto another device). Requires RCS E2EE both ends; not on Android Go, tablets, wearables, landlines. It is a messaging/impersonation tool, not a voice-call signal. — [Android developers: Key Verifier](https://developer.android.com/privacy-and-security/key-verifier/key-verifier); [Google blog](https://blog.google/security/whats-new-in-android-security-privacy-2025/)

**App-observable APIs**
- `AudioManager.MODE_IN_COMMUNICATION` is the communication (VoIP) audio mode; `AudioManager.OnModeChangedListener` / `addOnModeChangedListener(executor, listener)` added in API 31 (Android 12). Android framework code itself treats MODE_IN_CALL *or* MODE_IN_COMMUNICATION as "call ongoing". The mode is device-wide; it does not identify which app (WhatsApp/Telegram/Skype) owns the call. — [AudioManager.OnModeChangedListener](https://developer.android.com/reference/android/media/AudioManager.OnModeChangedListener); [AOSP commit (e/OS mirror)](https://gitlab.e.foundation/e/os/android_frameworks_base/-/commit/270620a63c16ab44eaa9c770cc67cbe88a329d34)
- Android 15 screen-recording detection: `Activity.addScreenRecordingCallback(executor, consumer)` with install-time permission `DETECT_SCREEN_RECORDING`, states `SCREEN_RECORDING_STATE_VISIBLE/NOT_VISIBLE`; API 35+ only. Guardsquare: only detects MediaProjection-based recorders (not scrcpy); can be bypassed if recording started before app launch (callback re-fires on return to foreground). — [ProAndroidDev](https://proandroiddev.com/screen-recording-detection-android-15-26ee709b66b4); [Guardsquare](https://guardsquare.com/mobile-app-security-research-center/malware/screen-recording-callback); [Guardsquare blog](https://guardsquare.com/blog/android-15-screen-spying-protection)
- Android 14 screenshot detection API also exists. — [Android 14 screenshot detection](https://developer.android.com/about/versions/14/features/screenshot-detection)
- Bank pattern for Accessibility/screen-share abuse (Singapore): DBS blocks digibank when it detects malware, sideloaded apps with Accessibility enabled, or ongoing screen-sharing/mirroring; OCBC (from 5 Aug 2023) blocks when non-store apps have Accessibility on, claims >S$2M losses prevented in first month (>30 customers), with complaints about false flags of store apps. — [DBS](https://dbs.com.sg/personal/support/general-digibank-security-malware-jailbroken-device.html); [OCBC](https://www.ocbc.com.sg/group/media/release/2023/ocbc-anti-malware-security-feature-prevented-losses-of-over-two-million-within-1-month-of-launch.page); [ZDNet](https://www.zdnet.com.au/article/this-banks-new-app-security-feature-irks-customers/)

### Inferences
- A third-party UPI app's cheapest robust "on a call" signal on Android 12+ is `OnModeChangedListener` (covers cellular + VoIP, no dangerous permission needed for audio mode, to my knowledge). Cellular-specific state via `TelephonyManager`/`TelephonyCallback.CallStateListener` requires `READ_PHONE_STATE` on API 31+ (from platform docs; not re-fetched this session — verify). Getting the *caller number* (to check "non-contact") needs call-log/phone-number permissions that are restricted under Play policy unless the app is a default dialer/caller-ID app; a UPI app likely cannot reach the "unknown caller" granularity Google's OS feature has.
- `CallScreeningService` and `ConnectionService` are only usable by apps holding the call-screening/dialer role or managing their own calls; not a realistic path for a banking app (platform knowledge, verify on developer.android.com).
- Design implication: rather than replicate, apply to join Google's financial-app in-call protection pilot (OS-level, sees non-contact + screen share) and layer app signals (audio mode, screen recording callback, Accessibility-enabled sideloaded apps, `FLAG_SECURE`) on top.
- Android 16's blocks are bypassable by "hang up, install, call back"; the payment-time check therefore also needs a "recent call" memory (call ended N minutes ago), not only "currently on call".

### Gaps
- No public Google documentation found on how a financial app joins the in-call protection pilot or whether a public API exists.
- No efficacy numbers (rates) for the Google pilot or Android 16 protections.
- Did not verify Play Store policy text for READ_PHONE_STATE / call-log permissions in this session.
- No source confirms WhatsApp/Telegram calls always set MODE_IN_COMMUNICATION on all OEMs (likely but unverified).

## iOS: CallKit / CXCallObserver capability and what is impossible

### Takeaway
iOS gives an app only `CXCallObserver` (call list + change callbacks, no numbers), effectively in the foreground, with documented reliability bugs; there is no screen-share detection equivalent to Android 15, no audio-content access, and no background call detection. Revolut nonetheless ships an iOS "you're on a call" banner, showing the foreground signal is usable.

### Cited Findings
- `CXCallObserver` manages a list of active calls and observes call changes; `CXCall` exposes `hasConnected`, `hasEnded`, `isOutgoing`, `isOnHold` (no phone number). — [Apple: CXCallObserver](https://developer.apple.com/documentation/callkit/cxcallobserver.md); [Apple: CXCall](https://developer.apple.com/documentation/callkit/cxcall.md)
- Reliability: `hasConnected` reported true for ignored/declined calls with Live Voicemail and on iOS 18; `calls` reported stale `hasEnded`. — [Apple forums 748868](https://developer.apple.com/forums/thread/748868); [Apple forums 766395](https://developer.apple.com/forums/thread/766395); [Apple forums 837939](https://developer.apple.com/forums/thread/837939)
- Apple DTS: third-party apps cannot detect cellular calls while suspended/terminated; observation not intended to work while suspended. — [Apple forums 849682](https://developer.apple.com/forums/thread/849682)
- Some VoIP calls (WhatsApp video) reported as not triggering `callChanged`. — [Apple forums 674625](https://developer.apple.com/forums/thread/674625)
- Revolut's call-identification banner is "live for all Apple users"; Android users must authorise it in the in-app security hub; covers apps allowing voice calls, not only the phone app. — [Revolut](https://www.revolut.com/news/revolut_amps_up_fight_against_impersonation_scams_with_new_call_identification_feature/); [Irish Times](https://www.irishtimes.com/business/2026/01/13/revolut-adds-new-in-app-security-features-to-combat-scam-calls)

### Inferences
- iOS signal = "a CallKit-visible call is active right now while my app is foregrounded" — adequate for a payment-time check (user is in the app when paying) but no caller identity, no "non-contact" test, no screen-share detection.

### Gaps
- Did not find primary details on iOS 26 call screening's interaction with third-party apps.
- No source on whether CXCallObserver sees all VoIP apps that use CallKit vs. those that don't.

## Bank-app implementations of "are you on a call?" checks

### Takeaway
Three patterns exist: (1) server-side "is the bank actually calling you" status (Monzo Call Status, CommBank CallerCheck); (2) on-device call-state detection shown at payment time (Revolut banner, BioCatch call-status feature, CBA/Telstra pilot via carrier); (3) blocking risky device state (DBS/OCBC). No Indian bank/NPCI on-call payment warning was found apart from the Google OS pilot.

### Cited Findings
- Monzo Call Status: Monzo's telephony and app infrastructure share call details, so the app shows in near real time whether a genuine Monzo agent is on the line; if not, it tells user to hang up and report. Offline = cannot verify. Only metric: ~700 suspected-fraud reports/month via the feature. No device signals described. — [Android Developers blog](https://android-developers.googleblog.com/2024/03/battling-impersonation-scams-monzo-innovative-approach.html); [Which?](https://www.which.co.uk/news/article/monzo-customers-can-now-check-if-theyre-on-the-phone-to-a-scammer-aOEOE2M1DotL)
- Monzo also warns on/blocks payments it thinks may be scams. — [Monzo help](https://monzo.com/help/monzo-fraud-category/fraud-warnings)
- CommBank CallerCheck: in-app security message to verify a call is genuine, both directions; app v4.37+. — [CommBank](https://www.commbank.com.au/support/security/callercheck.html)
- CBA + Telstra pilot: carrier lets CBA check whether a customer is on a phone call ("the prime indicator that a scam is occurring") when attempting a large transfer. — [iTnews](https://www.itnews.com.au/news/cba-and-telstra-to-detect-in-progress-phone-based-scams-592597)
- Revolut (Jan 2026): live in-app banner when app detects customer on a call, identifies whether it is from another number, gives advice. — [Revolut](https://www.revolut.com/news/revolut_amps_up_fight_against_impersonation_scams_with_new_call_identification_feature/); [PYMNTS](https://www.pymnts.com/fraud-prevention/2026/revolut-adds-call-identification-feature-to-combat-impersonation-scams/)
- India: no evidence of an Indian bank, NPCI or RBI feature warning "on a call" during UPI payments, besides the Google OS pilot with GPay/Paytm/Navi; NPCI issued public warnings about call-merging OTP scams (Feb 2025). — [Business Standard](https://business-standard.com/finance/personal-finance/npci-warns-against-call-merging-scam-how-to-remain-protected-125022000847_1.html)

### Inferences
- A Monzo-style "is your bank really calling" server check is the natural answer to "digital arrest"/"fake officer" calls if extended to police/CBI/RBI/courier numbers — but that needs those agencies to publish verified outbound numbers or a lookup (CNAP partially covers this).
- India whitespace: the Google OS feature covers only participating apps and only screen-share-during-call; a bank-level "on a call (any type) + high-value/new payee" friction is not yet deployed by Indian banks per available sources.

### Gaps
- NAB: no source found.
- No published false-positive rates for any "on a call" payment friction.

## Telecom side: CNAP, caller authentication, operator APIs (CAMARA/Open Gateway, Scam Signal) and Indian telco status

### Takeaway
UK has a production operator API (Scam Signal) that tells banks, from call metadata only, that a customer is likely in a scam call during a payment; reported up to ~40% better detection. India has SIM Swap live across Airtel/Jio/Vi via a federated Open Gateway service, Number Verification planned/rolling, Airtel's network-level spam AI at scale, and CNAP mandated from Nov 1, 2026 on 4G+ — but no India Scam Signal / call-in-progress API found.

### Cited Findings
**UK Scam Signal**
- Built by UK Finance, GSMA and EE, Virgin Media O2, Three, Vodafone; delivered via GSMA Open Gateway; banks consume it via FICO Platform; "analyses live telephony patterns to detect impersonation calls". Live across major UK networks covering 85% of mobile users. — [GSMA case study PDF](https://www.gsma.com/solutions-and-impact/industries/connected-fintech/wp-content/uploads/2026/01/Final-GSMA-Scam-Signal-Case-Study-UK.pdf); [GSMA press release](https://www.gsma.com/newsroom/press-release/mobile-and-banking-industries-join-forces-to-fight-fraud/)
- No call content accessed; anonymised metadata only. Telefónica claims participating banks report up to 41% reduction in scams in progress, 44% drop in fraud losses, 55% fewer false positives; GSMA case study: detection up to 40% better, false-positive ratio 3:1. Vendor/industry claims. — [Telefónica Open Gateway](https://opengateway.telefonica.com/en/apis/scam-signal); [GSMA case study PDF](https://www.gsma.com/solutions-and-impact/industries/connected-fintech/wp-content/uploads/2026/01/Final-GSMA-Scam-Signal-Case-Study-UK.pdf)
- UK APP fraud losses GBP 450.7M in 2024. — [GSMA](https://www.gsma.com/solutions-and-impact/technologies/security/scams/gsma_study/scam-signal/)

**India operator APIs**
- Oct 2025 (IMC): Airtel, Jio, Vi launched a joint federated anti-fraud service under GSMA Open Gateway; all three launched SIM Swap API; CAMARA-based Number Verification API planned before end-2025; unified CAMARA protocol. — [GSMA press release](https://www.gsma.com/newsroom/press-release/indian-mobile-operators-help-online-businesses-combat-scams-and-identity-theft-through-new-federated-network-services-supported-by-gsma-open-gateway/); [TelecomTV](https://www.telecomtv.com/content/apis/indian-mobile-operators-help-online-businesses-combat-scams-and-identity-theft-54015/)
- Airtel: SIM Swap, Device Swap, Number Verification APIs (CAMARA/Open Gateway compliant); OTP Validation API GSMA-certified and live in India; Airtel IQ Gateway launched Oct 5, 2026 after bank trials, no fraud-reduction figures disclosed. — [GSMA Airtel case study](https://www.gsma.com/solutions-and-impact/technologies/security/scams/?p=2680); [Telecomlead](https://telecomlead.com/telecom-services/telecom-identity-verification-in-2026-network-apis-open-new-fraud-prevention-revenue-opportunities-128109)
- GSMA India Consumer Scam Report 2025: 53% encountered scams, 10% fell victim. — [GSMA press release](https://www.gsma.com/newsroom/press-release/indian-mobile-operators-help-online-businesses-combat-scams-and-identity-theft-through-new-federated-network-services-supported-by-gsma-open-gateway/)

**Airtel network spam AI**
- Launched Sept 2024, free, auto-on. GSMA (Oct 2025): flags ~4% of calls and 1.5% of SMS as spam, >1 trillion records/day, blocks avg 1.17M spammers/day. April 2025: 27.5B spam calls identified to date, 16% decrease in spam calls since launch, extended to international-origin calls. Company-supplied figures. — [GSMA Airtel case study PDF](https://www.gsma.com/solutions-and-impact/technologies/security/scams/wp-content/uploads/2025/08/Airtel-Spam-Detection-Case-Study-0925-copy-3.pdf); [Airtel press release Apr 2025](https://www.airtel.in/press-release/04-2025/airtel-announces-new-features-in-its-continued-fight-against-spam); [TechCrunch](https://techcrunch.com/2024/09/24/airtel-taps-ai-to-combat-india-rampant-spam-calls-problem)

**CNAP (India)**
- TRAI agreed with DoT: CNAP default-on with opt-out; 4G/5G immediately, 2G/3G after feasibility study. Earlier target March 31, 2026; later DoT directive to roll out from Nov 1, 2026 (Airtel, Jio, Vi, BSNL). CLIR (number withholding) remains a privacy/coverage gap. No post-Nov-2026 compliance report found. — [Business Standard](https://www.business-standard.com/industry/news/trai-dot-cnap-default-opt-out-caller-id-rollout-125102801428_1.html); [Business Standard (March 2026 target)](https://www.business-standard.com/industry/news/cnap-service-nationwide-rollout-by-march-2026-dot-trai-telecom-125102901190_1.html); [Inc42](https://inc42.com/buzz/centre-directs-telcos-to-display-caller-names-from-november-1/)

### Inferences
- For India the operator signals realistically available to a bank today are SIM Swap / Device Swap / Number Verification (account-takeover defence), not "call in progress". A UK-style Scam Signal for India would need Airtel/Jio/Vi to expose call metadata (call ongoing, call duration, caller from flagged range/international/VoIP) — a natural next CAMARA product but unannounced.
- Digital-arrest calls increasingly run on WhatsApp video/VoIP, which neither CNAP nor operator call metadata see (only data traffic); on-device signals are therefore essential in India.

### Gaps
- No India STIR/SHAKEN equivalent found (CNAP is display, not cryptographic attestation); did not research STIR/SHAKEN US details this session.
- No Jio/Vi spam-AI figures found. CAMARA "Call Forwarding Signal" India availability not confirmed.

## On-device speech scam detection (Truecaller, Samsung, Google)

### Takeaway
Live call-content scam detection is shipping on-device (Google Gemini Nano on Pixel/some Galaxy; Samsung One UI 8 in Korea), but in India it is English-only at launch, opt-in, and limited to unknown cellular numbers. No vendor publishes accuracy. Truecaller's AI Call Scanner targets AI-voice detection, not scam intent, and India access is beta-limited.

### Cited Findings
- Truecaller AI Call Scanner (May 2024): user taps button, call merged with a line that records a short voice sample, server-side model returns "Human Detected"/"AI Voice Detected"; fails on pre-recorded messages; no detection-rate figures published; India listed as beta-only. — [Truecaller FAQ](https://truecallercare.freshdesk.com/support/solutions/articles/81000413994-ai-call-scanner-faqs); [Business Wire](https://www.businesswire.com/news/home/20240528009351/en); [TechRepublic](https://www.techrepublic.com/article/news-truecaller-scam-checker-apac-india/)
- Samsung "Voice Phishing Suspicion Call Notification": stock Phone app, on-device AI, two alert levels, Korea only, One UI 8 (Fold7/Flip7 first), trained with Korean National Police Agency / NFS data; user reviews transcript; no accuracy figures. One UI 9.5 beta strings suggest extension to third-party apps (WhatsApp, Telegram) and KT AI-voice detection — teardown, not announced. — [SamMobile](https://www.sammobile.com/news/samsung-details-voice-phishing-protection-galaxy-phones/); [Asia Business Daily](https://www.asiae.co.kr/en/article/2025082108573981612); [Android Authority teardown](https://androidauthority.com/samsung-one-ui-9-5-scam-detection-third-party-apps-apk-teardown-3738222)
- Google Scam Detection India: see Android section (Pixel 9+, English, off by default, beep notice, no audio leaves device). — [Gulf News](https://gulfnews.com/technology/media/google-ramps-up-ai-scam-protection-in-india-1.500355149)

### Inferences
- Privacy design converging on "on-device, no recording, notify participants". A third-party UPI app cannot access call audio on Android/iOS (OS restricts call audio capture), so content analysis is an OS/dialer-vendor capability; the bank layer should consume OS outcomes where exposed and otherwise rely on metadata + behaviour.
- Hindi/regional-language coverage is the obvious gap for digital-arrest scripts.

### Gaps
- No accuracy/false-positive data for any on-device scam-speech detector. No Indian players (Sarvam etc.) with a shipped call-scam detector found.

## Voice deepfake / synthetic voice detection state of the art

### Takeaway
Lab detectors do well on known generators (vendor 99%) but drop on unseen generators, codecs/compression and adversarial attacks; ASVspoof 5 EERs are ~5-10% for strong single systems. Hindi/Indic deepfakes are measurably harder and datasets are only emerging, so deepfake detection is a weak primary signal for Indian "fake officer" calls (which are mostly live human scammers anyway).

### Cited Findings
- ASVspoof 5: 53 teams; many systems perform well but performance drops under adversarial attacks and neural codec/compression. — [arXiv 2601.03944](https://arxiv.org/abs/2601.03944v1); [EURECOM](https://www.eurecom.fr/en/publication/8566)
- Reported Track 1 eval EERs: ~8-10% (phonetically explainable detectors), ~4.5-5.2% (XLS-R with augmentation); official metric is minDCF. — [arXiv 2606.15454](https://arxiv.org/pdf/2606.15454); [arXiv 2501.05545](https://arxiv.org/pdf/2501.05545)
- Pindrop Pulse: claims 99% on known engines, >90% on unseen; independent NPR test 81/84 = 96.4% (short ~6 s clips); ~90% on an unseen Nvidia model; 2025 report: contact-centre deepfake attacks from 1 per two days (2023) to 7/day (2024). — [Pindrop NPR study](https://www.pindrop.com/article/npr-audio-deepfake-study/); [Pindrop Pulse](https://pindrop.com/product/pindrop-pulse); [SecurityWeek](https://www.securityweek.com/deepfakes-and-the-ai-battle-between-generation-and-detection/amp/)
- Hindi/Indic: HAV-DF (Hindi audio-video deepfakes) shows lower detection accuracy than English datasets; Indic-CodecFake (ICF) finds models trained on prior codec-fake benchmarks fail on Indic data; IndieFake is English speech by 50 Indian speakers (27.17 h). — [arXiv 2411.15457](https://arxiv.org/abs/2411.15457v1); [arXiv 2604.19949](https://arxiv.org/pdf/2604.19949v1); [arXiv 2506.19014](https://arxiv.org/html/2506.19014v2)

### Inferences
- Phone audio (narrowband, codec-compressed, WhatsApp Opus) is exactly the condition where detectors degrade; expect materially worse than published numbers on Indian VoIP calls.
- Deepfake detection helps for cloned-relative/"boss" voices; for digital-arrest (live human impersonating police on video), behavioural/metadata signals matter more.

### Gaps
- No Pindrop or Resemble Detect India/Hindi evaluation found. Resemble Detect figures not researched this session.

## Behavioral biometrics signals of coaching/duress

### Takeaway
"Active phone call during session" is among the strongest behavioural fraud indicators (BioCatch: >1 in 4 confirmed fraud cases had an active call), and combined with hesitation/long sessions/unusual navigation it reached ~60% voice-scam detection at a UK bank, with call status projected to add 10-15 points. All figures are vendor-reported.

### Cited Findings
- More than 1 in 4 confirmed fraud cases show the victim on an active phone call; far more common than in genuine sessions. — [PaymentsJournal](https://www.paymentsjournal.com/ai-can-detect-an-increasingly-large-number-of-behaviors-and-motivations/)
- BioCatch case study: top-5 UK bank detected 60% of voice scams at peak with social-engineering model; planned call-status feature expected +10-15% uplift (to 70-75%); saved £250K-£500K/month over four months. — [BioCatch case study PDF](https://www.biocatch.com/hubfs/Case_Studies/BC%20CS%20APP%20Fraud%20V6.pdf?hsLang=en)
- Signals listed: active voice call on mobile, unusually long sessions, hesitation when submitting, segmented typing/dictation patterns indicating coaching. — [BioCatch social engineering datasheet](https://www.biocatch.com/hubfs/White%20Papers/New%20Brand/Biocatch_DS_Social_Engineering_Scam_15_Sept.pdf?hsLang=en); [BioCatch OTP social engineering](https://www.biocatch.com/use-case/customer-protection/otp-social-engineering); [FinTech Futures](https://www.fintechfutures.com/biometrics-id-verification/why-banks-are-turning-to-behavioural-biometrics-to-help-fight-fraud)

### Inferences
- For a UPI layer, a minimal model = on-call (audio mode) + recent-call-ended + screen-share/Accessibility state + new payee + amount anomaly + hesitation/long dwell; this mirrors what BioCatch sells and what Google's OS feature checks.

### Gaps
- No independent efficacy or false-positive rates for active-call signals; no India-specific behavioural-biometrics deployment data found.
