# Research brief: the three back-office apps of a UPI payee-trust prototype

Copy everything below the line into your research tool.

---

You are researching for a student team at a fintech hackathon (RBIH FinTech Hackathon, Track 2: Next-Generation Digital Banking Experience, India). We have built a working prototype called **Guided Trust Layer**. I describe precisely what we designed. Your job is to check it against the real world, find what is wrong, missing or unrealistic, and tell us what to change. Use primary sources wherever you can (RBI, NPCI, RBIH, MeitY, bank and payment-company documents, credible news) and cite every claim.

## The product in one paragraph

Before a payer types their UPI PIN, a payer app checks the payee and shows one of four verdicts: VERIFIED, NOT CONFIRMED, CAUTION or STOP ADVISED. The verdict rests on three things:
- **Vouching.** A local body that already knows the shop (a traders' association, a campus, a temple trust, an acquiring bank) has signed a digital credential saying "this UPI ID belongs to this shop at this place".
- **Fit with the payment.** The check compares the payment with what the payer meant to pay (amount, category) and where they are standing. The phone sends only "I am at registered outlet X"; GPS coordinates never leave the phone.
- **Bank risk signals.** It uses the bank's own risk signals, such as a mule-account list.

The money always moves in the payer's own UPI app. We never see the PIN and never hold money.

The product has three parts:
- **Pay:** the payer app.
- **Vouch:** the issuer portal and the shop owner app.
- **Protect:** the bank trust desk.

This brief covers the three back-office apps: the issuer portal, the shop owner app and the bank trust desk.

## 1. Issuer portal (for whoever vouches for shops)

**Who uses it.** An association, campus, temple trust, residents' association or acquiring bank. Each has its own signing key (Ed25519). A newly self-registered issuer starts "unaccredited": its credentials do not count until a bank accredits it.

**Sections**
- **Overview**
  - Number of merchants and outlets.
  - Active credentials, counting only each account's current credential.
  - Open place reports from payers, and pending account changes.
  - Accreditation status and the issuer's public signing key.
  - A breakdown of current credentials: level I3 (physically visited), level I2 (documents only), expiring, out of date, revoked.
  - Revalidation requests from shop owners.
- **Merchants**
  - Register a merchant (name, category, GST/Udyam optional).
  - Add outlets (address, GPS point and radius).
  - **Attest a payment account:** link a UPI ID to the merchant at level I2 or I3, which issues a signed credential valid for 90 days.
  - Per credential: **renew**, **replace the QR plate** (a numbered plate; the old one is retired, e.g. after a sticker attack) or **revoke** with a reason.
  - A revocation takes effect on the very next scan by any payer.
  - A per-shop history from the audit log.
- **Account changes**
  - A shop that wants to move to a new UPI ID files a request; the issuer approves or rejects it.
  - Approval issues a credential for the new UPI ID. Payers who regularly paid the old account then see VERIFIED instead of a "payee changed" warning.
- **History:** every action this issuer took, from a hash-chained audit log.

## 2. Shop owner app (for the merchant)

**Sections**
- **Counter**
  - **Status card.** Either "Your counter is clear" or "Customers were warned at your counter".
  - **Alerts.** These come from anonymous place reports, filed automatically when a payer's check finds a QR that is not registered at this outlet (likely a sticker pasted over the shop's QR). A report holds only the outlet, the reason and the hour; nothing about the payer.
  - For each alert the owner either marks "plate is fine, reviewed" or "report tampering" (with a note). The newest 3 are shown.
  - **QR plates.** Each plate with its plate ID, who vouches, the last verified scan and warnings in the last 24 hours. Each payment account shows its credential (level, plate number, issuer, validity).
  - A "request revalidation" button that asks the issuer to re-check.
- **Money in**
  - **Screenshot check.** The owner types the amount shown on a customer's "payment successful" screenshot and a time window (15, 60 or 240 minutes). The app looks for a payment of that exact amount that the payment provider actually reported as successful. Result: "received, UTR …" or "no matching payment received, do not hand over goods yet".
  - **Payments list.** Only payments the payment provider has reported on (success, pending, reversed), with bank status, reconciliation status and UTR. A payment the payer merely approved in our app is not shown.
  - Totals: confirmed amount, matched, need a look.
- **Account**
  - Request a change of payment account (new UPI ID, optional reason).
  - Nothing changes for customers until the issuer approves.

## 3. Bank trust desk (for a bank's risk / disputes team)

**Sections**
- **Overview**
  - Checks run, warnings shown, payments made despite a warning (user overrides) and their value, open place reports.
  - Checks by verdict.
  - **Audit chain status.** "Intact" means no record was edited or deleted.
  - A reconciliation meter (matched, pending, partial, mismatch, reversed, failed, awaiting).
  - A live business-case card: warnings acted on, money held back, what the checks would bill at an assumed ₹0.05 per check, and a ₹30 evidence pack against ₹300 to handle one dispute.
- **Shop files.** The bank tracks shops, not single payments.
  - **One file per shop:** a registered merchant with all its UPI IDs (old and new), or one unregistered UPI ID.
  - **The list:** search by name or UPI ID; filter by "needs a look" (warnings, payment problems, or a file marked watching/escalated), all, or assigned.
  - **Opening a file** shows:
    - totals: checks, warnings, amount paid, payment problems;
    - who vouches for the shop;
    - an **Assign** card: owner (a staff member or a team: Risk desk, Disputes team, Branch operations), status (Open, Watching, Escalated, Cleared) and a note. Every change is written to the audit log with before and after values;
    - the shop's individual checks, each with a **signed evidence pack** (what the payer saw and why; the signature is verified in the browser; downloadable and printable) and a **case note** (4 lines for staff, drafted by an LLM from masked facts, or a fixed template);
    - the shop's payments, with **reconciliation** of the approved amount and payee against the payment provider's signed reports (matched / partial / mismatch / reversed).
- **Intelligence**
  - **Risk feed in.** Paste or push UPI IDs from a bank-side model (simulated "MuleHunter.AI"). From the next check on, anyone paying them sees STOP ADVISED before the PIN. The table counts how many checks each flag stopped.
  - **Signals out.** A signed 7-day summary for a shared intelligence platform like RBI's DPIP: counts by verdict and rule, hashed payee IDs that were warned about, place reports by outlet, and revocations. No payer data, no location, no raw UPI IDs.
  - **ONDC catalogue.** The verified-shop registry published in ONDC on_search format, with a "verified by" tag (simulated).
- **Network**
  - **Issuers:** accredit or suspend. Suspending one makes every credential it signed count as stale.
  - **Merchants:** a partner flag forces STOP ADVISED on all their checks.
  - **Audit log:** each entry contains the hash of the one before it, so any edit or deletion breaks the chain.

**What is real and what is simulated.** Real: the signatures, the audit chain and the hand-off to real UPI apps. Simulated: the payment-provider webhooks, the bank risk feed, DPIP and ONDC.

## What I want you to research

1. **Who would really be an issuer?**
   - In India, which bodies could credibly vouch for small merchants at a specific location: trade associations, APMC market committees, urban local bodies (street-vendor certificates under the PM SVANidhi / Street Vendors Act), co-operative banks, acquirers, payment aggregators, ONDC seller apps?
   - What KYC or verification do they already do?
   - What would make them liable or willing to take part?
   - Is a two-level model (I2 documents, I3 physically visited) sensible? What do real merchant-onboarding (KYM) norms require (NPCI, RBI payment-aggregator guidelines)?
2. **Regulation and fit.**
   - Which RBI and NPCI rules apply to a third-party service that checks payees before a UPI payment? Consider TPAP rules, the technology service provider role, outsourcing guidelines, RBI Master Direction on digital payment security controls, the DPDP Act 2023, and NPCI rules on the UPI QR "sign" field.
   - Can a bank legally push a mule-account list to a non-bank service, and in what form?
   - What is the status and design of RBI's DPIP, MuleHunter.AI and the Central Fraud Registry? How would our "signals out" really connect?
3. **Bank operations.**
   - How do Indian bank fraud and dispute teams organise work today: per transaction, per customer, per merchant?
   - Is a per-shop file with owner, status and note how case-management tools work (e.g. FRM or AML case managers)?
   - What statuses, SLAs (RBI's customer-liability circular, TAT for failed transactions) and fields are we missing?
   - What does handling one dispute or chargeback really cost an Indian bank? Is ₹200–500 right?
4. **Shop-owner reality.**
   - How common are QR-sticker swaps and fake payment screenshots for Indian small merchants? Cite data, not anecdotes.
   - How do soundboxes (Paytm, PhonePe, BharatPe) and SMS alerts solve this today?
   - Is a screenshot check by amount and time window good enough, or what would a merchant actually need (UTR lookup, soundbox integration)?
5. **Existing or competing solutions.** NPCI or bank "verified merchant" badges, the name shown before payment, signed or dynamic QR codes, Truecaller-style payee ID, Google Pay / PhonePe fraud warnings, ONDC registries. What do they already cover, and where is our gap real?
6. **Weak points.** What would a judge or a bank's risk head attack first in this design? Possible lines of attack: liability when a verified shop cheats, issuer collusion, GPS spoofing, privacy, adoption by payment apps, cost.

## What to send back

- For each of the 6 areas: findings in plain English, each with a source link and date.
- A list of **concrete changes** to our three apps, ordered by impact, each saying which app and which section it touches.
- Any number we quote that you could not confirm, flagged as such.
- Keep it under about 3,000 words. Put clear "do / don't claim" guidance for the pitch at the end.
