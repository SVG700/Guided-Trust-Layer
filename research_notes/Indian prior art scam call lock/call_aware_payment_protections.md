# Call-aware and screen-share-aware payment protections in India (as of Dec 2026)

Comparison baseline (our prototype): on a scam-pattern call (on call + new payee + >=Rs10,000 + scam sign such as officer claim, screen share, recently installed remote-access app, or staying on the call after a warning), lock the payment and hold the whole account until a pre-registered trusted person approves on their own phone (fingerprint-signed) and reads a 4-digit call-back code to the payer.

Summary table (details and sources below)

| # | Who | Trigger | Action | Third-party approval? | Launch / status |
|---|-----|---------|--------|----------------------|-----------------|
| 1 | Google Android + Google Pay, Navi, Paytm | Participating financial app opened while screen sharing on a call with an unsaved number (Android 11+) | Full-screen warning, one-tap "end call + stop sharing", 30-second forced pause (pause confirmed for the UK/US version, not separately confirmed for India) | No | Pilot announced 20 Nov 2025; Dec 2026 status in India not confirmed |
| 2 | Google Android (OS) | Active call with a non-contact | Blocks enabling sideloading ("install unknown apps") and granting accessibility; blocks turning off Play Protect; from Dec 2026 blocks developer options mid-call | No | Announced May 2025 (Android 16, backported to older versions via Play services); developer-options block Dec 2026 |
| 3 | Google Play Protect | Sideloaded app that requests sensitive permissions | Auto-blocks the install (not tied to calls) | No | Live in India (pilot started 2024) |
| 4 | Google Phone / Messages Scam Detection, fake call detection | Call from an unknown number (on-device AI) / SMS | Warns during call; no payment action | No | Phone Scam Detection on Pixel in India (Nov 2025); Messages Scam Detection + fake call detection in India from Dec 2026 |
| 5 | Axis Bank (open app) | A call is started while the app is open | Pushes the user out of the app; session times out on long calls | No | Secondary report only, date unknown |
| 6 | Paytm | Remote-access or screen-share app installed (AnyDesk, TeamViewer, etc.) | Popup asking to uninstall; app will not proceed until done | No | Reported Feb 2020; current status unverified |
| 7 | DoT FRI + PhonePe (also Paytm, GPay) | Payee mobile number flagged Medium/High/Very High risk | PhonePe declines payments to Very-High numbers; warnings for others | No | Launched 21 May 2025; live |
| 8 | Supreme Court / RBI / MeitY / DoT / I4C | Digital-arrest scams | RBI SOP for temporary debit holds on mule accounts; delayed-credit mechanism; feasibility study of a time-based call "kill switch" | No (bank/LEA-driven) | SC order 4 Aug 2026; RBI draft Sep 2026; kill switch only being studied |
| 9 | DoT CNAP | Every call | Shows the KYC-registered caller name; no payment action | No | Mandated from 1 Nov 2026 (go-live not confirmed) |

No source found describes any Indian bank, UPI app, OS or telecom that holds the whole account until a separate trusted person approves.

## Which Indian bank apps restrict use during a phone call?

### Takeaway
The only bank-app call restriction with any source is Axis Bank's "open" app, which reportedly exits the app when a call starts. That claim comes from a search snippet quoting its FAQ, and I could not verify it on the live page. I found no documented call-aware block or warning built into the apps of Kotak, HDFC, ICICI, SBI YONO, IDFC FIRST, Federal or Bank of Baroda. What these banks do have is general anti-tamper checks, such as refusing to run with Developer Options on, plus advice to turn off screen-share apps.

### Cited Findings
- A search-engine extract of Axis Bank's "open by Axis Bank" FAQ says that "whenever a call is initiated, you are directed out of the application". It adds that if the call runs long, the session times out and the user must log in again — [Axis Bank FAQ (search snippet; URL now redirects to axis.bank.in)](https://www.axisbank.com/bank-smart/open-by-axis-bank/faqs). I could not confirm the text on the redirected page ([axis.bank.in](https://www.axis.bank.in/bank-smart/open-by-axis-bank)), which was too large to read fully. Launch date unknown.
- Axis's UPI help page tells users to de-activate remote-access or screen-sharing apps while transacting on any UPI app. This is advice, not an enforced check — [Axis Bank UPI help](https://www.axisbank.com/bank-smart/axispay-upi-app/fix-your-upi-issues)
- Axis Bank launched a "Safety Centre" in its mobile app that gives customers real-time control over digital security settings. The snippet does not show it acting on calls — [MediaBrief](https://mediabrief.com/axis-bank-launches-safety-centre-on-mobile-app-to-give-customers-real-time-control-over-digital-security/)
- Many Indian banking and UPI apps refuse to proceed while Developer Options or wireless debugging is on. This is a secondary blog with no list of banks — [CloudProxy blog, Sep 2026](https://www.cloudproxy.in/blog/2026-09-24-why-banking-apps-block-developer-options/)
- A targeted search for an "on a call" warning in the IDFC FIRST, Kotak, ICICI or HDFC apps found none. Every result pointed to Google's Android-level feature instead — [Techlusive](https://www.techlusive.in/mobile-phones/google-adds-new-android-warning-to-stop-banking-scams-during-phone-calls-how-it-works-1627682/), [Bharat Speaks](https://bharatspeaks.com/googles-smartest-anti-fraud-tool-yet-warning-pops-up-when-you-open-banking-apps-during-calls/)

### Inferences
- The Axis behaviour ends the session rather than assessing the payment. It blocks all in-app use during a call, regardless of payee or amount, and is not an approval flow.
- Indian bank apps rely on the OS (Google's pilot) for call awareness. None was found running its own call-plus-risk logic.

### Gaps
- No primary source confirmed for the Axis call-exit behaviour, its launch date, or whether it is still live.
- No evidence found either way for Kotak, HDFC, ICICI, SBI YONO, IDFC FIRST, Federal or Bank of Baroda. App release notes and Play Store listings were not checked.

## Do Google Pay, PhonePe, Paytm, BHIM, CRED, Amazon Pay warn or block on screen sharing or calls?

### Takeaway
Google Pay and Paytm, along with Navi, are the named partners in Google's Android screen-share pilot in India, which issues a warning plus an end-call option and does not block. Paytm has also screened for installed remote-access apps since around 2020. PhonePe's documented protections are payee-risk based (the DoT FRI), not call based. I found nothing on BHIM, CRED or Amazon Pay.

### Cited Findings
- Google India blog, 20 Nov 2025: "We are piloting a new feature in India in collaboration with financial apps Google Pay, Navi and PayTM." On Android 11+, a prominent alert appears if the user opens one of these apps while screen sharing on a call with an unknown contact. It "provides a one-tap option to end the call and stop screen sharing" — [Google India blog](https://blog.google/intl/en-in/company-news/protecting-vulnerable-audiences-is-at-the-heart-of-ai-safety-efforts/)
- The feature works only for unknown numbers and can be turned off — [TechCrunch, 20 Nov 2025](https://techcrunch.com/2025/11/20/google-steps-up-ai-scam-protection-in-india-but-gaps-remain)
- The same feature in the UK/US version: a full-screen warning ("Scammers may be trying to access your finances through this call"), a red "End call now" button that also stops sharing, and a forced 30-second wait before continuing, meant to "break the 'spell'" of social engineering. It was tested first in the UK in 2025; the US pilot (Cash App, JPMorganChase) started Dec 2025 — [9to5Google, 3 Dec 2025](https://9to5google.com/2025/12/03/android-scam-bank-screen-sharing/)
- Reporting cites RBI data showing screen-sharing fraud up about 300% year on year as motivation for the India pilot — [Digital Information World](https://www.digitalinformationworld.com/2025/12/google-pilots-android-in-call-scam.html) (secondary)
- Paytm (around Feb 2020): users with remote-access apps (TeamViewer, AnyDesk, etc.) installed saw a popup demanding uninstall, and Paytm would not proceed until they did. Paytm said the scan is on-device and no data is stored — [Android Police, Feb 2020](https://www.androidpolice.com/2020/02/03/paytms-teamviewer-anydesk/), [Entrackr, Mar 2020](https://entrackr.com/2020/03/why-is-paytm-flagging-teamviewer-zoom-apps-as-threat/), [Zee Business](https://www.zeebiz.com/technology/news-paytm-users-alert-app-wont-work-if-you-have-these-apps-on-your-smartphone-119335)
- PhonePe's published guidance only warns that AnyDesk/TeamViewer are misused by fraudsters and that PhonePe never asks users to install them. This is advice, not a block — [PhonePe blog](https://blog.phonepe.com/beware-of-payment-frauds-through-third-party-apps-8172ff8ae70c?gi=560cc3f2eb6c)
- Google Pay shows over 1 million fraud warnings a week in India. These are transaction-level warnings, not call-aware ones — [Google India blog](https://blog.google/intl/en-in/company-news/protecting-vulnerable-audiences-is-at-the-heart-of-ai-safety-efforts/)

### Inferences
- The closest live analogue to our "screen share" signal is Google's pilot. It warns and pauses for 30 seconds, but the user can always continue alone. It does not look at payee novelty or amount, does not hold the account, and involves no trusted person.
- Paytm's 2020 remote-access check is the closest analogue to our "recently installed remote-access app" signal. It is app-wide (whether such an app is installed at all), not tied to a call or a payment.

### Gaps
- No Dec 2026 confirmation that the India pilot went to general availability, added partners (PhonePe, banks), or added Indian-language alerts (Google said it planned to).
- Whether the 30-second pause applies in India is not stated in the Google India post.
- Current status of Paytm's remote-access popup is unverified (sources are from 2020).
- Nothing found for BHIM, CRED or Amazon Pay.

## Google's in-call scam protections in India

### Takeaway
Android (OS level) blocks several high-risk actions during calls with non-contacts: enabling sideloading, granting accessibility, turning off Play Protect, and since Dec 2026 opening developer options. Separately, Google runs the financial-app screen-share pilot in India, AI Scam Detection for calls (Pixel), and, from Dec 2026, Scam Detection in Messages and fake call detection in India. None of these acts on a payment directly.

### Cited Findings
- Android 16 detects an active call and prevents enabling the sideloading permission. It also blocks granting sensitive permissions such as accessibility during calls. These were found in Android 16 Beta 2 (Feb 2025) — [The Hacker News, Feb 2025](https://thehackernews.com/2025/02/androids-new-feature-blocks-fraudsters.html), [Android Authority](https://androidauthority.com/android-16-phone-call-protections-3526068)
- Officially announced at The Android Show: I/O Edition (May 2025). The protections run on-device, apply only to calls with non-contacts, and accessibility services enabled before the call keep working — [TechCrunch, 13 May 2025](https://techcrunch.com/2025/05/13/google-announces-new-security-features-for-android-for-protection-against-scam-and-theft), [Android Authority](https://www.androidauthority.com/new-anti-scam-features-android-show-3556831)
- The in-call accessibility block was extended to older Android versions (from Android 11) via Google Play services. Secondary report; it cites Play services v26.41 for Android 15 and earlier — [TechEnclave](https://techenclave.com/news/items/google-extends-in-call-accessibility-scam-safeguards-to-older-android-phones)
- Google security blog, 1 Dec 2026: "Previously, we restricted turning on accessibility or turning off Google Play Protect while on a call with an unknown contact." Google is now "adding blocking developer options during a call" — [Google blog, Dec 2026](https://blog.google/security/new-android-security-features-dec-2026/), [BleepingComputer, 2 Dec 2026](https://www.bleepingcomputer.com/news/google/google-upgrades-android-security-and-scam-protection-features/)
- The same Dec 2026 post says fake call detection launched on Android 12+ in June 2026 and is "expanding to India, making fake call detection available worldwide". It also says "We're now rolling out Scam Detection [in Google Messages] to India and Japan," and that Scam Detection is available on select Samsung Galaxy devices in India — [Google blog, Dec 2026](https://blog.google/security/new-android-security-features-dec-2026/)
- What "fake call detection" does was not defined in the sources I read. A Forbes piece (May 2026) frames a related Google effort as targeting caller-ID spoofing — [Forbes, 13 May 2026](https://www.forbes.com/sites/daveywinder/2026/05/13/google-targets-caller-id-spoofing-as-scam-losses-reach-980-million-annually/) (unverified link between the two)
- Play Protect has blocked over 115 million attempts in India to install sideloaded apps that use sensitive permissions. This is not tied to calls — [Google India blog, Nov 2025](https://blog.google/intl/en-in/company-news/protecting-vulnerable-audiences-is-at-the-heart-of-ai-safety-efforts/)
- Scam Detection in Phone (Gemini Nano, on-device, off by default, unknown numbers only, plays a beep to call participants) is rolling out on Pixel in India — [Google India blog](https://blog.google/intl/en-in/company-news/protecting-vulnerable-audiences-is-at-the-heart-of-ai-safety-efforts/). It is limited to Pixel 9+ and English — [TechCrunch](https://techcrunch.com/2025/11/20/google-steps-up-ai-scam-protection-in-india-but-gaps-remain)
- Automatic sideloading blocking (Play Protect enhanced fraud protection) has rolled out in markets including India — [The Hacker News](https://thehackernews.com/2025/02/androids-new-feature-blocks-fraudsters.html)

### Inferences
- Android's in-call blocks stop the setup steps of remote-access fraud (installing a remote-access tool, granting accessibility). They do not inspect or hold payments. That leaves our signal "remote-access app installed recently (possibly before the call)" partly uncovered by the OS.
- The OS cannot see app-specific payee or amount context, so any risk-scored lock with a trusted-person approval has to live in the payment app.

### Gaps
- No primary Google source naming the exact India launch date for the in-call sideloading and accessibility blocks.
- How "fake call detection" works (e.g. whether it verifies with bank apps) and whether it has Indian bank partners is unclear.
- iOS: nothing India-specific found.

## Telecom / government measures (CNAP, Sanchar Saathi/Chakshu, FRI, I4C digital arrest, payment-blocking proposals)

### Takeaway
India's government measures work on the telecom number (FRI risk-scores payee mobile numbers, Chakshu takes reports, CNAP shows names) and on account holds after a fraud is flagged (RBI SOP on debit holds, delayed-credit study). The only proposal touching live calls is a Supreme Court-ordered feasibility study of a time-based "kill switch" for audio and video calls. Nothing found blocks a payment because the payer is on a call.

### Cited Findings
- DoT launched the Financial Fraud Risk Indicator (FRI) on 21 May 2025. It classifies mobile numbers as Medium, High or Very High fraud risk, drawing on NCRP (I4C), Chakshu, bank intelligence and the Digital Intelligence Platform — [DoT/Sanchar Saathi PDF](https://www.sancharsaathi.gov.in/SancharSaathiDocuments/ImportantDocuments/DoT%20Introduces%20Financial%20Fraud%20Risk%20Indicator%20(FRI)%20to%20strengthen%20Cyber%20Fraud%20Prevention.pdf), [Business Standard, May 2025](https://www.business-standard.com/industry/news/dot-launches-financial-fraud-risk-indicator-to-aid-cybercrime-detection-125052101912_1.html)
- PhonePe declines transactions to Very High risk numbers and shows alerts under "PhonePe Protect". It was working on warnings for Medium risk numbers. Paytm and Google Pay have also begun integrating DIP alerts — [TelecomTalk](https://telecomtalk.info/dot-financial-fraud-risk-indicator-digital-payments/994717/), [Moneylife](https://www.moneylife.in/article/new-fraud-indicator-flags-risky-mobile-numbers-in-realtime-to-thwart-upi-scams/77200.html)
- In June 2025 the government was reported to be working with UPI apps (GPay, PhonePe, Paytm) on "real-time digital tripwires" for every payment tap. The article was not readable (403), so details are unverified — [Business Standard, 26 Jun 2025](https://www.business-standard.com/finance/news/govt-upi-apps-to-lay-real-time-digital-tripwire-for-every-payment-tap-125062601229_1.html)
- Reported impact: FRI helped prevent over 4.8 million fraudulent transactions, saving over Rs140 crore in its first four months. This is DoT data relayed by GASA, not independently checked — [GASA](https://gasa.org/knowledge-base/blog/how-indias-fraud-risk-indicator-strengthens-real-time-scam-detection)
- Supreme Court, *In Re: Victims of Digital Arrest Related to Forged Documents*, order of 4 Aug 2026. RBI was given 4 weeks to adopt an SOP for "temporary debit holds on amounts or accounts associated with money-mule activity and cyber-enabled fraud" and to implement a "delayed transaction safeguard/lagged credit mechanism". MeitY, DoT and I4C must examine a "time-based 'kill switch' for audio and video calls" and file a note on feasibility, efficacy and safeguards — [SCC Online, 10 Aug 2026](https://www.scconline.com/blog/post/2026/08/10/sc-issues-interim-directions-on-digital-arrest-scams/), [MediaNama, Aug 2026](https://www.medianama.com/2026/08/223-sc-rbi-sop-review-compensation-digital-arrests/)
- The kill switch is a feasibility study, not a mandate. RBI is weighing delayed credit, with some banks citing customer inconvenience. An RBI draft (Sep 2026) reportedly proposes debit holds of up to 60 days on suspected mule accounts. Later reporting mentions notification by 30 Nov and go-live by 31 Dec 2026; status is unconfirmed — [People of Internet](https://peopleofinternet.com/articles/india-s-supreme-court-escalates-digital-arrest-fixes-from-ad.html), [Befisc](https://www.befisc.com/fintechsherlock/digital-arrest-scam-how-it-works-red-flags-and-the-mule-account-problemdigital-arrest-scam-india/) (secondary)
- Digital arrest scale: over 21,900 complaints involving over Rs647 crore between 1 Jan and 31 Aug 2026, per the I4C/MHA status report to the SC — [Free Press Journal](https://www.freepressjournal.in/tech/digital-arrest-fraud-over-21900-complaints-involving-647-crore-registered-in-2026-centre-tells-supreme-court)
- CNAP: DoT directed operators to show the KYC-registered caller name by default on 4G and above from 1 Nov 2026; users can opt out via CLIR. Earlier reporting targeted March 2026 — [Business Standard explainer](https://www.business-standard.com/technology/tech-news/india-cnap-caller-name-display-system-explained-copy-slug-126102000486_1.html), [NewsKarnataka](https://newskarnataka.com/technology/india-makes-caller-name-display-mandatory-from-nov-1/15102026/), [Khurana & Khurana](https://www.khuranaandkhurana.com/india-rolls-out-cnap-in-2026-official-caller-name-display-to-fight-spam-powered-by-kyc-databases-a)

### Inferences
- FRI is payee-side and number-based. It does not know whether the payer is on a call, and it fails against fresh or unflagged mule numbers and plain bank-account (non-phone) payees. Our prototype's call-context lock is complementary.
- Regulators are moving toward holds and delays (RBI SOP, lagged credit). That is the same direction as our "hold the account" step, but they do it at the bank or mule-account level after flags, not with payer-chosen trusted-person approval.

### Gaps
- Could not verify whether CNAP actually went live on 1 Nov 2026, or its coverage.
- Could not confirm whether the RBI debit-hold SOP or lagged-credit mechanism has been finalised or notified as of Dec 2026.
- Sanchar Saathi/Chakshu is a reporting channel. No source found showing it triggers in-app payment blocks directly, beyond feeding FRI.
- I4C's blocking of Skype/WhatsApp IDs used in digital arrests was not researched in depth (search returned nothing specific).

## Any bank or app that checks for remote-access apps (anti-RAT) before payment?

### Takeaway
Paytm is the only clearly documented Indian app-level remote-access app check (since around 2020: uninstall-or-no-access). Other banks and UPI apps publish advice only, plus general root, developer-options and anti-tamper checks. Android's in-call accessibility and sideloading blocks act as an OS-level anti-RAT layer during calls.

### Cited Findings
- Paytm scans the device (on-device, with user permission) for remote-access or screen-sharing apps and blocks use until they are uninstalled — [Android Police, Feb 2020](https://www.androidpolice.com/2020/02/03/paytms-teamviewer-anydesk/), [Entrackr](https://entrackr.com/2020/03/why-is-paytm-flagging-teamviewer-zoom-apps-as-threat/)
- Axis and PhonePe publish advice to disable or avoid remote-access apps, without an enforced check — [Axis UPI help](https://www.axisbank.com/bank-smart/axispay-upi-app/fix-your-upi-issues), [PhonePe blog](https://blog.phonepe.com/beware-of-payment-frauds-through-third-party-apps-8172ff8ae70c?gi=560cc3f2eb6c)
- Android blocks granting accessibility (the permission that remote-access trojans abuse) and sideloading during calls with non-contacts — [TechCrunch, May 2025](https://techcrunch.com/2025/05/13/google-announces-new-security-features-for-android-for-protection-against-scam-and-theft), [Google blog, Dec 2026](https://blog.google/security/new-android-security-features-dec-2026/)

### Inferences
- Commercial anti-RAT SDKs are likely embedded in many Indian bank apps, but none were confirmed. An all-or-nothing installed-app check (Paytm style) is different from our "recently installed during a scam-pattern call" signal.

### Gaps
- No current (2025-2026) primary source for any Indian bank's remote-access app detection before payment. Bank app privacy policies and Play Store data-safety listings were not checked.
- Current status of Paytm's check is unverified.
