# Research: ONDC, business identity sources, payment-time merchant trust, voice assistants

Agent research, 3 Dec 2026. Items tagged UNVERIFIED were not confirmed from a primary source.

**Bottom line:** No live product gives a payer a "this verified business belongs here" check before paying. ONDC and DigiLocker can't be joined in 3 days: build against a mock plus public lookups, and say so in the pitch.

## 1. ONDC (buyer side)

| Question | Finding | Source |
|---|---|---|
| Registry lookup | `POST https://preprod.registry.ondc.org/ondc/lookup` (country + domain, e.g. ONDC:RET10). Lists **network participant apps, not individual shops** (status SUBSCRIBED/WHITELISTED). `/v2.0/lookup` replacing old staging path: UNVERIFIED. | https://github.com/ONDC-Official/developer-docs/blob/main/registry/Onboarding%20of%20Participants.md |
| Seller data | Shop and catalogue data comes via `search`/`on_search` from seller apps. Buyer apps must display FSSAI and seller details; seller app is responsible for accuracy (FSSAI, Mar 2026). Exact GPS/GSTIN tag names: UNVERIFIED. | https://www.fssai.gov.in/upload/advisories/2026/03/69baca7e9787aCompliance%20Obligation%20ONDC%20Model.pdf · https://ondc.org/pages/buyer-network-participants.html |
| Seller verification | **No network-wide "verified seller" badge found.** KYC done by seller apps (e.g. GSTIN, PAN). | https://help.mystore.in/topic/seller-registration-and-kyc · https://www.zoho.com/commerce/help/vikra-seller/index.md |
| Joining as buyer app | Whitelist via Network Participant Portal → `/subscribe` → sign Network Agreement → test on preprod. | GitHub doc above |
| 3-day feasibility | Real join: **no**. Mock: **yes** (ONDC mock server, reference SDKs). | https://github.com/ONDC-Official · https://www.ondc.org/pramaan/toolbox.html |

**Pitch:** "ONDC-ready": `on_search`-shaped mock data feeding our registry, with our own attestation on top, since ONDC supplies none.

## 2. Business identity sources

| Source | Access | Notes |
|---|---|---|
| GST taxpayer search | Public web, no login. API needs a GSP. | https://tutorial.gst.gov.in/userguide/taxpayersdashboard/Search_Taxpayer_manual.htm |
| Udyam verify | Free portal search by Udyam number with captcha; **no official API**; paid third-party APIs exist. | https://udyamregistration.gov.in/SearchRegistration.aspx |
| DigiLocker requester / Entity Locker | **Partner only**: registered organisation, terms, audit. Not doable by a student team now. | https://apisetu.gov.in/digilocker |
| UIDAI online (AUA/KUA) | Licence or partner needed. Not available. | https://uidai.gov.in/images/Draft-Aadhaar-Authentication-Regulations-2021.pdf |
| UIDAI offline (Secure QR, offline e-KYC) | "Does not require license or permission from UIDAI." Verifies the **owner**, not the business. | https://uidai.gov.in/images/FAQ_OVSE.pdf |

**Demo:** GSTIN + Udyam checked by hand, Aadhaar Secure QR for owner, shop GPS. Production path: DigiLocker Entity Locker + GSP.

## 3. Merchant trust at payment time

- NPCI OC 101A/2025-26 (24 Apr 2025): apps must show only the bank-record beneficiary name (secondary source).
- Collect requests being phased out for merchant payments (Mar 2025). https://www.business-standard.com/finance/news/upi-collect-call-transactions-phase-out-npci-fraud-125031800575_1.html
- ₹2,000 cap on payments to non-verified merchants: **UNVERIFIED** (single news report).
- DPIP is the host's (RBIH) own project: position as the consumer-facing layer. https://rbi.org.in/Scripts/PublicationsView.aspx?id=23810
- No official payer-visible "verified merchant" badge found in GPay, PhonePe, Paytm, BHIM. https://support.google.com/pay/business/answer/9054584

**Gap:** the payer sees a name only. Nothing says whether this business belongs at this place, is a registered business, or matches what they meant to pay, and nothing says it aloud in their language.

## 4. Voice and vernacular assistants

| Product | Does | Does not |
|---|---|---|
| NPCI Hello! UPI | Voice-started payments; Hindi, English | Check payee legitimacy or place |
| Federal Bank Feddy | Bhashini-based assistant, 14 languages (secondary) | Pre-payment trust check |
| Axis Bank Axaa | Voice IVR bot | Payment flow |
| ToneTag eKosha | Merchant voice assistant | Serve the payer |

**Positioning:** they help you *make* a payment or *ask about* your account; ours speaks *before the PIN* about whether this payee is who and where they should be. Tailwind: RBI's Banking Bhashini work.

**Not checked:** NPCI primary circular PDFs; ONDC `on_search` field names; GSP sandbox terms; in-app badges by hand.
**Risk:** do not claim live ONDC or DigiLocker integration.
