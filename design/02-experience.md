# 02 — Experience spec: Trust Signal (Track 2)

> Merge note (3 Dec): scene 5 is now the merchant QR plate check; scene 6 is Payee Continuity; VERIFIED names the issuer, not "the bank". KN/HI for the new rows still to write. Tulu/Konkani issuer line = pre-recorded clips (no browser speech support expected; check).

Boot camp 4–6 Dec 2026. Source: v2 doc §3.3, §3.4, §8; BOOTCAMP_PLAN §5–6, §9.
Rule for every state: **one word, one shape, one sentence, one voice line**. VERIFIED never says "safe". UNVERIFIED never accuses.

## 1. Screens per demo scene

**Shared Trust Signal layout (phone, top to bottom):**
1. Direction bar, full width, 56 px: "You are **SENDING** ₹500" (arrow pointing away from the phone). Always present.
2. State badge, 120 px: shape + glyph (see §3), state colour.
3. State word, 40 px bold.
4. Payee name + place, 22 px ("Ravi Stores · Hampankatta").
5. One sentence, 20 px (reason for CAUTION/STOP).
6. Replay-voice button (speaker icon, 64 px) + language chip (EN / ಕನ್ನಡ / हिंदी).
7. Bottom thumb zone: primary button (full width, 64 px), secondary text button below it.

Voice auto-plays when the signal renders (target < 3 s from scan). VERIFIED adds no wait; on CAUTION/STOP the pay button unlocks after 1.5 s.

| Scene | Screen | On-screen text | Voice line | Buttons |
|---|---|---|---|---|
| 1 Near me | List | "Verified shops near you" · rows: shield + name + category + distance ("Ravi Stores · Kirana · 120 m") · footer "Listed by the shop's bank. Location stays on your phone." | "Three verified shops near you." | Row tap → Pay |
| 1 | Intent | "What is this payment for?" + mic + chips (Groceries, Parking, Fuel, Other) + amount pad | "Tell me what you are paying for." | Mic, Next |
| 1 | VERIFIED (green, shield + tick) | "VERIFIED" · "Confirmed by Beeri Market Traders' Association at this shop." | "Ravi Stores. Confirmed for this shop. You are sending 500 rupees." | **Continue to pay** / Cancel |
| 2 Car park | CAUTION (amber, triangle + !) | "CAUTION" · "This QR is not registered for this place." · small: "Paying to: R K Traders (not City Parking)" | "This QR is not registered for this car park. Pay at the counter or check the sign." | **Don't pay** / Pay anyway |
| 3 Senior, Kannada | CAUTION → Hold | see §4 | Kannada lines in §2 | Ask Someone / Wait |
| 4 Receive trick | CAUTION (amber) with direction bar enlarged to 96 px | "You are SENDING ₹2,000. You will not receive money." · "A PIN is only for sending." | "You are sending 2,000 rupees. You will not receive money. A PIN is only for sending." | **Don't pay** / I want to send |
| 5 Kirana (merchant phone, morning) | QR plate check | Green: "Your QR plate is still yours" · "0 problems reported at your counter in the last 24 h." | "Your QR is fine today." | Done |
| 5 | After a swapped sticker (fed by scene 2 reports) | Amber: "A QR at your counter is not yours" · "2 customers were warned today at 10:40 and 11:05. Check your counter." | "Someone may have covered your QR. Please check your counter." | I checked it / Report to association |
| 6 Society maintenance (payer) | CAUTION + hold | Amber triangle: "ACCOUNT CHANGED" · "You usually pay Society maintenance to a different account. {issuer} has not confirmed this change." | "This is not the account you usually pay. Please check with your society office first." | Ask someone / Don't pay (Pay anyway after 30 s) |
| 6 Staff workbench (desktop) | Evidence pack | Header: Envelope ID, time, state chip · columns: Payee & trust level · Stated intent vs payee category · Context signals (simulated, labelled) · Decision rule fired · Hold outcome · Reconciliation (MATCHED / MISMATCH / …) · "Signature valid ✓" | none | Export PDF, Copy ID |

STOP ADVISED (not a demo scene, built anyway): red octagon + hand, "STOP ADVISED", "This payee's registration was withdrawn. We advise you not to pay." Buttons: **Don't pay** / "Pay anyway" behind a second confirm. User keeps final authority.

## 2. Wording (EN / KN / HI)

Kannada and Hindi: **needs native-speaker check** (all rows). `{x}` = runtime value. Voice line = sentence below, prefixed with payee name when known.

| Key | English | ಕನ್ನಡ | हिंदी |
|---|---|---|---|
| state.verified | VERIFIED | ಪರಿಶೀಲಿಸಲಾಗಿದೆ | सत्यापित |
| verified.line | Confirmed by {issuer} at this place. | {issuer} ಈ ಸ್ಥಳದಲ್ಲಿ ಇವರನ್ನು ದೃಢಪಡಿಸಿದೆ. | {issuer} ने इस जगह पर इनकी पुष्टि की है। |
| state.unverified | NOT CONFIRMED | ದೃಢಪಟ್ಟಿಲ್ಲ | पुष्टि नहीं |
| unverified.line | We have no record of this payee. That alone does not mean anything is wrong. Check the name. | ಈ ಪಾವತಿದಾರರ ದಾಖಲೆ ನಮ್ಮಲ್ಲಿ ಇಲ್ಲ. ಅಷ್ಟು ಮಾತ್ರಕ್ಕೆ ತಪ್ಪು ಎಂದಲ್ಲ. ಹೆಸರು ನೋಡಿ. | हमारे पास इस प्राप्तकर्ता का रिकॉर्ड नहीं है। सिर्फ़ इससे कुछ गलत नहीं है। नाम देख लें। |
| state.caution | CAUTION | ಎಚ್ಚರಿಕೆ | सावधान |
| state.stop | STOP ADVISED | ನಿಲ್ಲಿಸಲು ಸಲಹೆ | रुकने की सलाह |
| stop.line | This payee's registration was withdrawn. We advise you not to pay. | ಈ ಪಾವತಿದಾರರ ನೋಂದಣಿ ಹಿಂಪಡೆಯಲಾಗಿದೆ. ಪಾವತಿಸದಿರಲು ಸಲಹೆ. | इस प्राप्तकर्ता का पंजीकरण वापस ले लिया गया है। हमारी सलाह: भुगतान न करें। |
| direction | You are SENDING ₹{amt} | ನೀವು ₹{amt} ಕಳುಹಿಸುತ್ತಿದ್ದೀರಿ | आप ₹{amt} भेज रहे हैं |

Note: "NOT CONFIRMED" is the user-facing word for UNVERIFIED; "unverified" reads like an accusation to some testers. Keep UNVERIFIED as the internal state name. Test both on Day 1 if time allows.

**CAUTION reasons (one shown at a time, highest priority first: receive trick > call > place > amount > category > image):**

| Reason | English | ಕನ್ನಡ | हिंदी |
|---|---|---|---|
| wrong_place | This QR is not registered for this place. | ಈ QR ಈ ಸ್ಥಳಕ್ಕೆ ನೋಂದಾಯಿತವಾಗಿಲ್ಲ. | यह QR इस जगह के लिए पंजीकृत नहीं है। |
| category | You said {intent}. This payee is a {category}. | ನೀವು {intent} ಎಂದಿರಿ. ಈ ಪಾವತಿದಾರರು {category}. | आपने {intent} कहा। यह प्राप्तकर्ता {category} है। |
| amount | You said ₹{said}. This asks for ₹{amt}. | ನೀವು ₹{said} ಎಂದಿರಿ. ಇಲ್ಲಿ ₹{amt} ಕೇಳಲಾಗಿದೆ. | आपने ₹{said} कहा। यहाँ ₹{amt} माँगे गए हैं। |
| receive_trick | You are SENDING ₹{amt}. You will not receive money. A PIN is only for sending. | ನೀವು ₹{amt} ಕಳುಹಿಸುತ್ತಿದ್ದೀರಿ. ನಿಮಗೆ ಹಣ ಬರುವುದಿಲ್ಲ. PIN ಹಣ ಕಳುಹಿಸಲು ಮಾತ್ರ. | आप ₹{amt} भेज रहे हैं। आपको पैसे नहीं मिलेंगे। PIN सिर्फ़ भेजने के लिए है। |
| call_new_payee | You are on a call and paying someone new. Take a moment. Banks never ask for payment or PIN on a call. | ನೀವು ಕರೆಯಲ್ಲಿದ್ದೀರಿ, ಹೊಸಬರಿಗೆ ಪಾವತಿಸುತ್ತಿದ್ದೀರಿ. ಸ್ವಲ್ಪ ಸಮಯ ತೆಗೆದುಕೊಳ್ಳಿ. ಬ್ಯಾಂಕ್ ಕರೆಯಲ್ಲಿ ಹಣ ಅಥವಾ PIN ಕೇಳುವುದಿಲ್ಲ. | आप कॉल पर हैं और किसी नए को भुगतान कर रहे हैं। थोड़ा रुकिए। बैंक कॉल पर कभी पैसे या PIN नहीं माँगता। |
| qr_image | This QR came from a photo or message, not a shop. Check who sent it. | ಈ QR ಅಂಗಡಿಯಿಂದಲ್ಲ, ಫೋಟೋ ಅಥವಾ ಸಂದೇಶದಿಂದ ಬಂದಿದೆ. ಕಳುಹಿಸಿದವರು ಯಾರು ನೋಡಿ. | यह QR दुकान से नहीं, फ़ोटो या मैसेज से आया है। देखें किसने भेजा। |

Buttons: Continue to pay / ಪಾವತಿ ಮುಂದುವರಿಸಿ / भुगतान जारी रखें · Don't pay / ಪಾವತಿಸಬೇಡಿ / भुगतान न करें · Ask someone / ಯಾರನ್ನಾದರೂ ಕೇಳಿ / किसी से पूछें.

Banned words in any language: safe, fraud, scam, criminal, danger, hacked, police.

## 3. Colour-blind and low-literacy safety

- **Never colour alone.** Each state has a unique silhouette + glyph + word:
  VERIFIED = shield with tick; NOT CONFIRMED = shield outline, dashed, with "?"; CAUTION = triangle with "!"; STOP = octagon with raised hand. Verify by viewing the 4 badges in greyscale: all must still differ.
- Badge ≥ 120 px; state word ≥ 32 px bold; body ≥ 20 px; tap targets ≥ 56 px (primary 64 px), ≥ 8 px apart.
- Voice auto-plays on render in the chosen language; replay button always visible. If TTS lacks `kn-IN`, play the pre-recorded clip.
- One-handed: all actions in the bottom 40% of the screen; no swipe-only gestures; no time limit except the 30 s hold, which is announced.
- Amounts shown as digits + spoken in words ("five hundred rupees"). No jargon: no "VPA", "MCC", "collect request" on user screens.
- Screen reader: badge has `aria-label` = state word + sentence; live region announces state.

## 4. Hold and "Ask Someone"

**Trigger:** coaching signal (call active / screen share, simulated toggle) + first-time payee or high amount.

**Hold screen (top to bottom):** direction bar · amber triangle · "CAUTION — Take a moment" · reason line (call_new_payee) · countdown ring "30" · big button **Ask someone** · text button "Don't pay". At 0 s a third button appears: "Pay anyway".
Voice (KN): "ನೀವು ಕರೆಯಲ್ಲಿದ್ದೀರಿ, ಹೊಸಬರಿಗೆ ಪಾವತಿಸುತ್ತಿದ್ದೀರಿ. ಸ್ವಲ್ಪ ಸಮಯ ತೆಗೆದುಕೊಳ್ಳಿ." At 0: "You can pay now, or ask someone first."

**Ask Someone:** user picks one of up to 3 saved trusted people (set up earlier; demo: one preset "Son — Arjun"). Sent by SMS/WhatsApp share link (demo: second phone/tab):
> "Lakshmi wants to send ₹25,000 to 'SBI Help Desk' (new payee, not confirmed). She is on a phone call. Can you check with her?"
> [Call Lakshmi] [Looks fine] [Ask her to stop]

No PIN, balance or account number is ever sent. Trusted person's options: **Call her** (opens dialler), **Looks fine** (user sees "Arjun says: looks fine" + pay unlocks), **Ask her to stop** (user sees "Arjun asks you to stop. Call Arjun?" with Call / Don't pay).
**Ends when:** trusted person replies; or user taps Don't pay; or after 10 min without reply the user sees "No reply yet. You can still pay, or try again later." The user always keeps final authority. Every outcome is written to the Intent Envelope (workbench shows "Hold 30 s · Asked Arjun · Reply: stop · Not paid").

## 5. Comprehension test (10 min per person, 5–8 people, ≥1 aged 60+)

**Setup:** phone with the 4 states preloaded (voice on), timer, printed QRs, this sheet. Say: "We are testing the app, not you. No names recorded. Stop anytime." Use their language. Do not explain states first.

1. (1 min) Age band, language, UPI use per week.
2. (4 min) Show each state in shuffled order, voice on. Ask: **"What is this telling you?"** then **"What would you do now?"** Do not prompt.
3. (2 min) Scan-to-signal: hand them the phone at scan screen + printed QR (genuine). Start timer at "scan this", stop when signal voice starts. Repeat with swapped QR.
4. (1 min) Show receive-trick screen: "Will you get money or give money?"
5. (2 min) "Anything confusing? Which word would you use instead?" Write their words verbatim.

**Correct means (score 1 each):**
- VERIFIED: "the bank/shop is confirmed here" (0 if they say "100% safe, nothing can go wrong").
- NOT CONFIRMED: "no information, check the name" (0 if they say "it's a fraud").
- CAUTION: "something doesn't match, check" + names the reason.
- STOP: "advised not to pay".

**Scoring sheet:**

| P# | Age band | Lang | V | NC | C | S | Receive Q | Scan→signal s (genuine / swapped) | Confusing words |
|---|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | / | |
| … | | | | | | | | / | |

**Report:** per state % correct (target ≥ 90% each); overall % of people who got all 4; median scan-to-signal (target < 3 s); result for the older participant(s) separately. State "n = X, seeded scenarios, boot camp sample". Change any word that 2+ people misread before Day 2 evening.

## 6. Design tokens (WCAG AA checked)

All text/background pairs below measured ≥ 4.5:1 (lowest 5.72:1). Amber uses dark text, never white.

```css
:root {
  --gtl-verified: #146C2E;   --gtl-on-verified: #FFFFFF;   /* 6.53:1 */
  --gtl-verified-tint: #E8F5EC; --gtl-verified-ink: #146C2E; /* 5.82:1 */
  --gtl-unverified: #4A5160; --gtl-on-unverified: #FFFFFF; /* 7.96:1 */
  --gtl-unverified-tint: #EEF0F3; --gtl-unverified-ink: #4A5160; /* 6.98:1 */
  --gtl-caution: #F5B700;    --gtl-on-caution: #1F1A00;    /* 9.66:1 */
  --gtl-caution-tint: #FFF4D6; --gtl-caution-ink: #6B4E00;   /* 7.06:1 */
  --gtl-stop: #B3261E;       --gtl-on-stop: #FFFFFF;       /* 6.54:1 */
  --gtl-stop-tint: #FDECEA;  --gtl-stop-ink: #B3261E;      /* 5.72:1 */
  --gtl-primary: #0B57D0;    --gtl-on-primary: #FFFFFF;    /* 6.39:1 */
  --gtl-text: #1A1C1E;       --gtl-text-muted: #45474C;    /* on #FFF: 17.09 / 9.30 */
  --gtl-bg: #FFFFFF;

  /* type: Noto Sans + Noto Sans Kannada + Noto Sans Devanagari */
  --gtl-font: "Noto Sans", "Noto Sans Kannada", "Noto Sans Devanagari", system-ui, sans-serif;
  --gtl-fs-state: 40px;  --gtl-fs-amount: 32px; --gtl-fs-title: 24px;
  --gtl-fs-body: 20px;   --gtl-fs-small: 16px;  /* never smaller */
  --gtl-lh: 1.5;         /* Indic scripts need the extra line height */
  --gtl-fw-bold: 700;

  /* size + spacing (4 px grid) */
  --gtl-badge: 120px;  --gtl-tap: 56px;  --gtl-tap-primary: 64px;
  --gtl-space-1: 4px; --gtl-space-2: 8px; --gtl-space-3: 16px;
  --gtl-space-4: 24px; --gtl-space-5: 32px; --gtl-radius: 16px;
  --gtl-focus: 3px solid #0B57D0;
}
```
