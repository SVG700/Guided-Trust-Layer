# Guided Trust Layer: judges' brief (Track 2, Next-Generation Digital Banking Experience)

One line: **UPI shows you a name. We show you who vouches for that payee, at this counter, for what you meant to pay, in your language, before you type the PIN.**

Everything below is a working prototype on one backend. Money is simulated (Sandbox UPI) unless you register a live shop. Every simulated integration is labelled "simulated" on screen.

---

## 1. Five-minute demo (stage view)

Set-up: laptop on the projector, `http://<laptop>:5174/#/stage` (or the deployed URL + `#/stage`). Each pane signs itself in. Press **Reset demo** once before you start: it clears bank risk flags and old shop alerts, and restores shops revoked in an earlier run. The line under the buttons tells you what to look at for each moment.

The product is three parts, and the sign-in page is laid out the same way: **Pay** (payer app), **Vouch** (issuer portal and shop owner app), **Protect** (bank trust desk: Overview, Shop files, Intelligence, Network).

| Time | Click | What the judges see | Say |
|---|---|---|---|
| 0:00 | **Verified shop** | Payer phone: VERIFIED, "Confirmed by Beeri Market Traders' Association", voice reads it out. | "This is most payments: green, fast, and it names a real local body that vouches for this shop." |
| 0:40 | **Swapped sticker** | Payer: CAUTION, "not registered at this place". Side pane (Shop owner): "Customers were warned at your counter". | "Same UPI app, same real name on the account, the mule's name. Our check knows the QR is not the one registered at this counter, and the owner learns about it the same minute." |
| 1:30 | Side pane → **Issuer** → Merchants → Anna's Tiffin → Revoke. Then **Verified shop** again. | Payer flips to STOP ADVISED, "registration was withdrawn". Bank count of stops goes up. | "A local association can withdraw a shop in seconds, and every payer app sees it on the next scan. No app update, no list download." |
| 2:15 | **Mule account** (scenario 21) | Payer: NOT CONFIRMED. | "A brand new ID: we don't know it." |
| 2:30 | Bank pane → **Intelligence** → Push to every payer app. Then **Mule account** again. | Payer: STOP ADVISED, "Banks have marked this UPI ID as high-risk", before the UPI app opens. | "Banks already find mule accounts (MuleHunter.AI). Today that finding stays in the bank. Here it reaches the payer at the one moment it matters." |
| 3:15 | **Coached senior (ಕನ್ನಡ)** | Kannada screen and voice, a 30-second hold the server enforces, "Ask someone". | "A senior on a 'bank call' gets a pause they cannot be talked out of, in their own language." |
| 3:50 | Bank pane → Shop files → open one → pick a check → **Write case note**; Intelligence → **Signals out** | A 4-line case note; the signed, hashed DPIP-style feed; the live business card. | "Bank staff get a ready evidence pack and case note. What we share out has no payer data and no raw UPI IDs." |
| 4:30 | Payer phone → pay → **Sandbox UPI** → receipt | Paid · matched, UTR, "Paid with Sandbox UPI". | "The PIN is always typed in a UPI app, never in ours. We never touch the money." |

Backup if the projector or Wi-Fi fails: the APK on a phone runs the same 21 scenarios (Profile → server address), and Sandbox UPI is a second icon in the same APK.

---

## 2. Track 2 coverage

| Track 2 focus | Where it is in the prototype | Status |
|---|---|---|
| AI-powered assistant | Voice intent ("pay 120 for lunch"), plain-language verdicts read aloud, AI case notes for bank staff. The verdict itself comes from fixed rules, never AI. | Built. Claude API when a key is set; template fallback otherwise (as on this laptop). |
| Vernacular and voice | English, ಕನ್ನಡ, हिन्दी: screens and spoken verdicts. | Built. Tulu needs a native speaker to record clips. |
| First-time, senior and rural users | 4 colour states, one sentence each, voice, enforced hold on coached payments, "Ask someone", scan-to-receive trap warning, offline signed shop list. | Built. |
| Role-based workbenches | Bank trust desk (checks, evidence, reconciliation, audit chain, intelligence), shop owner app (plate alerts, "no credit found" for fake screenshots, one list of every UPI payment from any app through a bank-account link), issuer portal (register, attest, renew, replace plate, revoke, approve account changes). | Built and unlocked. |
| ONDC / verified-business discovery | "Verified shops nearby" in the payer app; the same registry served as an ONDC-format `on_search` catalogue with a `gtl:verified_by` tag (Bank → Intelligence → ONDC catalogue). | Simulated: we are not an ONDC participant. |
| Branch and omnichannel | Every payment keeps a signed envelope. A branch QR on the receipt opens the same signed record for branch staff (server-signed link, that one record only). | Built. |
| Bank risk systems | Risk feed in (MuleHunter-style) → STOP before the PIN; privacy-safe signals out (DPIP-style). | Built, integrations simulated. |
| Account Aggregator | Shop owner → Money in → Link bank account: a consent screen (what, 90 days, deleted on stop), then every UPI credit into the account, from PhonePe, Paytm, Google Pay or BHIM, in one list with one day total, each marked "checked through us" or "received directly". The screenshot check searches it too. "Stop sharing" deletes everything imported. | Simulated: we are not a registered AA user (FIU). No OTP or PIN is ever asked in our app; a real consent is approved in the AA's own app. |
| Security and trust | Ed25519-signed verdicts and credentials, pinned server key, hash-chained audit log, no PIN/OTP ever, location stays on the phone. | Built. 99 automated tests. |

---

## 3. Numbers (sourced; quote only these)

| Figure | Source |
|---|---|
| UPI, Nov 2026: 24.72 bn transactions, ₹31.13 lakh crore, about 824 M a day | [Inc42](https://inc42.com/?p=582846), [Business Today](https://www.businesstoday.in/latest/trends/photo/upi-in-november-about-9500-payments-every-second-and-a-record-824-million-a-day-570538-2026-12-01) |
| Person-to-merchant is about 63% of UPI volume (CY2025) | [IANS/Worldline](https://ianslive.in/upi-payments-surge-33-pc-to-2285-billion-transactions-in-2025-bharat-billpay-up-40-pc--20260406141107) |
| UPI fraud: FY24 13.42 lakh cases / ₹1,087 cr; FY25 12.64 lakh / ₹981 cr; Apr–Nov FY26 10.64 lakh / ₹805 cr (Lok Sabha) | [IANS](https://ianslive.in/upi-frauds-worth-rs-805-crore-witnessed-this-fiscal-so-far-minister--20251215175703), [YourStory](https://yourstory.com/2025/12/upi-frauds-peak-in-fy24-show-signs-of-decline-parliament-data) |
| Cyber financial-fraud complaints 2025: 24 lakh, ₹22,495 cr reported | [Free Press Journal](https://www.freepressjournal.in/amp/mumbai/over-24-lakh-cyber-complaints-22495-crore-fraud-reported-in-2025) |
| 709 M+ UPI QR codes in use | [Business Today](https://www.businesstoday.in/personal-finance/news/story/upi-on-fast-track-payments-jump-34-as-qr-codes-cross-709-million-in-india-says-report-507192-2025-12-18) |
| DPIP pilot running with 8 banks | [Free Press Journal](https://www.freepressjournal.in/business/rbi-speeds-up-idpic-rollout-to-combat-digital-payment-frauds-pilot-running-with-8-banks) |

**Do not claim:** a count of QR-sticker swaps (no official number exists), any signed-QR mandate, "eliminates fraud", "safe", or "first in India".

---

## 4. Business model (assumptions, labelled as such)

- **Payers and shops pay nothing.**
- **Banks and payment apps pay per check:** ₹0.05 falling to ₹0.03. Checks are only for first-time or changed payees, not every payment. Our cost is about ₹0.005 per check.
- **Evidence pack:** ₹30, against ₹200–500 for a bank to handle one dispute.
- **Acquirers:** ₹150 one-time per place-bound outlet, folded into onboarding. NPCI already pays acquirers ₹300 per QR placed ([Inc42](https://inc42.com/buzz/npci-unveils-new-mdr-funded-scheme-to-promote-upi-among-small-merchants/)).
- **Issuers (associations, campuses, temples):** ₹12k a year for the portal, revocation and change alerts.

| | Year 1 (pilot) | Year 2 (district) | Year 3 (state, one large payment app) |
|---|---|---|---|
| Checks a month | 0.1 M | 2 M | 50 M (about 0.2% of UPI volume) |
| Revenue | ₹12–16 L (mostly grants) | about ₹33 L | about ₹2.9 cr (downside about ₹40 L) |

**Go-to-market, Mangaluru first.** Targets, none contacted yet:
- Banks: Karnataka Bank (headquartered in Mangaluru), SCDCC Bank and local urban co-operative banks.
- Issuers: St Aloysius campus, the Central Market association, an RWA federation, Kudroli temple and Milagres church (donation QRs), Smart City parking.
- Outlets: about 500 around Hampankatta.

**Regulatory path.** We are a technology service provider to regulated entities, not a payment system. We would apply to RBI's On-Tap Regulatory Sandbox through PRAVAAH with a partner bank. Data handling follows the DPDP Act: aggregates by place, no payer profiles.

**Ask:** ₹15 lakh for 12 months. It covers:
- a 500-outlet, 3-issuer pilot with one bank;
- a security audit and DPDP review;
- the sandbox application.

---

## 5. Tough questions

**"NPCI or Google Pay will just build this."**
- Google Pay can badge its own merchants, but PhonePe users never see that badge, and rival apps won't read a competitor's list. Payee trust has to be neutral and readable by every app.
- NPCI builds rails. It will not run thousands of local vouchers (associations, campuses, temples) street by street. We publish the check as an open spec any app can call.

**"Who is liable if a VERIFIED shop cheats?"**
- VERIFIED means "issuer X confirms this UPI ID belongs at this place". It is not a guarantee of the shop's behaviour.
- The issuer is named on screen, is accountable for what it vouches, and can revoke in seconds.
- Every verdict is signed, so the record shows exactly what was claimed and by whom.

**"Banks already show the verified payee name."**
- The name tells you who owns the account, not whether it belongs at this counter or matches what you meant to pay. A swapped sticker shows a perfectly real name: the mule's.
- The name rule went live around July 2025, yet FY26 UPI fraud ran at about 1.33 lakh cases a month (Apr–Nov), against about 1.05 lakh a month in FY25.

**"UPI has zero MDR. Who pays?"** Banks and payment apps: one check costs ₹0.01–0.05, and one dispute costs them ₹200–500.

**"Is the AI making the decision?"** No. The verdict comes from fixed, tested rules that are signed and auditable. AI only understands what the payer said (amount and purpose) and writes case notes for staff, from masked facts. With no AI key, fixed fallbacks do both.

**"Can you verify the UPI signature on a QR?"** Not today. The keys sit with the payment apps' servers. We say "signature present", never "verified". Our own credentials are signed by the issuer and checked on every scan.

**"Privacy?"**
- Location stays on the phone; the server only learns "at this outlet or not".
- No PIN or OTP is ever seen.
- The shared feed has no payer data and hashes payee IDs.

---

## 6. Honest limits (say them before they are asked)

- Sandbox UPI, the bank risk feed, the DPIP signals, the ONDC catalogue and the Account Aggregator bank link (its bank statement is generated) are simulated. Real AA use needs FIU registration or a partner bank. The real UPI hand-off is real.
- Personal-payee links carry no reference, so Sandbox UPI matches its payment by UPI ID and amount within a short window. A real PSP matches on its own transaction id.
- No real bank or issuer has signed up yet. Pilot targets are named above.
