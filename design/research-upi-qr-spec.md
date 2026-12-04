# Research: UPI QR parameters, signed QR and intent flow

Agent research, 3 Dec 2026. Items tagged UNVERIFIED were not confirmed from a primary source.

**Main finding:** the only readable spec is **NPCI UPI Linking Specifications v1.6 (Draft), Nov 2017**, read from a third-party mirror (https://www.labnol.org/files/linking.pdf). No newer public version found; NPCI reportedly does not publish it (UNVERIFIED).

## 1. `upi://pay` parameters (v1.6; Static/Dynamic: M mandatory, C conditional, O optional)

| Tag | S/D | Meaning |
|---|---|---|
| pa | M/M | Payee VPA |
| pn | M/M | Payee name |
| mc | O/O | Merchant category code |
| tid | O/O | PSP transaction id |
| tr | O/C | Transaction / order ref; mandatory for merchant and dynamic |
| tn | O/O | Note |
| am | O/M | Amount; absent = editable |
| mam | O/C | Minimum amount |
| cu | O/O | INR only |
| url | O/O | Transaction link ("Bill in the Box") |
| mode | M/M | 00 default, 01 QR, **02 Secure QR**, 04 Intent, **05 Secure Intent**, 06 NFC, 07 BLE, 08 UHF, 15 SEBI |
| sign | M/M | Base64 signature, last tag |
| orgid | M/M | 6-digit orgID of initiating PSP or merchant |
| mid / msid / mtid | O/O | Merchant, store, terminal ids (≤20 chars), echoed in all messages |

Values are percent-encoded (RFC 3986). **Parser rule:** treat `sign`, `orgid`, `mode` as optional; real static QRs often carry only `pa`, `pn`, sometimes `mc` (inference).

## 2. How `sign` works (v1.6)

- Algorithm stated as "SHA256 with RSA512" (sic); sample looks like 1024-bit RSA (UNVERIFIED).
- Signed bytes: the URI exactly as scanned with `&sign=…` removed; no canonical reordering.
- Keys: merchant/acquirer keys uploaded to NPCI (Manage VAE); payer PSP servers download daily (ListVae); P2P via List Keys by orgid.
- **Consequence for us:** keys live on PSP servers via NPCI APIs. A third-party app **cannot truly verify** a UPI signature. Demo must say "signature present / format-valid / mode=02", never "signature verified".
- What PSP apps show today on missing or invalid signature: UNVERIFIED.

## 3. How many real QRs are signed

- No primary data. "~18%" figure: UNVERIFIED (blog).
- RBI *Report of the Committee on the Analysis of QR Code*, 22 Jul 2020: https://www.rbi.org.in/Scripts/PublicationReportDetails.aspx?ID=1142 (PDF behind CAPTCHA, not read). Secondary summary: 20M+ UPI QRs deployed by then; notes "security challenges across QR code, app and backend" (https://inc42.com/buzz/upi-qr-caters-to-250-mn-transactions-monthly-but-numbers-still-low-says-rbi, UNVERIFIED against PDF).
- ~340M merchant QRs (Kansas City Fed, secondary): https://www.kansascityfed.org/research/payments-system-research-briefings/the-role-of-nonbanks-and-fintechs-in-boosting-indias-upi-person-to-merchant-transactions/

## 4. Android intent flow

- Spec allows third-party "utility apps" to scan a QR and launch the UPI app.
- Response: `txnId`, `responseCode`, `ApprovalRefNo`, `Status` (SUBMITTED/SUCCESS/FAILURE), `txnRef`. Spec: final status must be checked server-side.
- Google Pay: https://developers.google.com/pay-wallet/regions/india/api/android/in-app-payments · Cashfree: "Never treat the customer's return… as proof of payment" https://www.cashfree.com/docs/payments/manage/payment-methods/upi-intent.md · PhonePe, PayU say the same.
- Restrictions: NPCI circular reportedly disallows P2P intent and intent to non-verified offline merchants, caps QR "Share & Pay" at ₹2,000 (secondary, UNVERIFIED). Whether GPay/PhonePe/Paytm/BHIM accept a P2M intent from a non-merchant app: UNVERIFIED, test on device.

## 5. Do not claim in the demo

- "Verified the UPI signature" (no NPCI keys).
- "NPCI-verified" or "legit" unless our registry is the authority.
- "Payment succeeded" (advisory client result; settlement needs a PSP/PG webhook).
- That the 2017 draft spec is current.
- "Prevents fraud"; say "reduces risk".

## What this means for the design

Real UPI signature verification sits with PSP servers. Our independent value is the **place + intent + registry** layer that no PSP shows the payer, plus the `verifyPayee` contract a PSP could call after its own signature check. This is the strongest argument for the PSP SDK path.
