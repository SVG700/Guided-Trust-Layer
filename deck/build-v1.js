// Guided Trust Layer: 8-slide investor deck. Run: node build.js && python3 animate.py GuidedTrustLayer-Investor-Deck.pptx
// Shapes named "aN_..." fade in at build step N (animate.py). Every number traces to model.js or a source in the notes.
const pptxgen = require("pptxgenjs");
const M = require("./model");
const SKILL = "/Users/cparthiv/Library/Application Support/Claude/local-agent-mode-sessions/skills-plugin/88e2ef8f-cd68-4cb6-bbf4-d4ed91345bc8/07913c37-10d9-4995-a599-994bcbfeab78/skills/pptx";
const { applyTheme } = require(SKILL + "/scripts/apply_theme.js");
const OUT = "GuidedTrustLayer-Investor-Deck.pptx";

const THEME = { name: "Guided Trust Layer", headFontFace: "Georgia", bodyFontFace: "Arial",
  colors: { dk1: "0B0A09", lt1: "F6F2EA", dk2: "1A1714", lt2: "DCDEE2", accent1: "FF8A3D", accent2: "EEEFF1",
    accent3: "4ADE80", accent4: "FFC53D", accent5: "FF6B6B", accent6: "B6BDD6", hlink: "FFAE66", folHlink: "C4561C" } };

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "Guided Trust Layer: investor presentation";
pres.author = "Guided Trust Layer team";
const C = pres.SchemeColor;
const INK = C.background1, LAMP = C.accent1, PLAT = C.accent2;
const OK = C.accent3, WARN = C.accent4, STOP = C.accent5, UNV = C.accent6;
// Hex where pptxgenjs needs hex (charts, tables) or for greys the theme doesn't hold.
const HEX = { lamp: "FF8A3D", chalk: "F6F2EA", obs: "0B0A09", muted: "A39A8F", dim: "6E675F", card: "16130F", line: "3B342D", grid: "2A2520", ok: "4ADE80" };
const MUTED = HEX.muted, DIM = HEX.dim;

// Layouts: same frame, three backgrounds so the deck doesn't sit on one picture.
for (const k of ["a", "b", "c"]) {
  pres.defineSlideMaster({
    title: "GTL_" + k.toUpperCase(),
    background: { path: `assets/bg-${k}.jpg` },
    objects: [
      { placeholder: { options: { name: "kicker", type: "body", x: 0.6, y: 0.34, w: 9.5, h: 0.28, fontFace: "Arial", fontSize: 10.5, bold: true, color: LAMP, charSpacing: 2, margin: 0, valign: "top" }, text: "" } },
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.64, w: 12.1, h: 1.0, fontFace: "Georgia", fontSize: 26, color: INK, margin: 0, valign: "top", align: "left" }, text: "" } },
      { image: { x: 0.6, y: 7.0, w: 0.22, h: 0.22, path: "assets/symbol.png" } },
    ],
    slideNumber: { x: 12.25, y: 6.98, w: 0.5, h: 0.26, fontFace: "Arial", fontSize: 9, color: MUTED, align: "right" },
  });
}

let S, n = 0;
const nm = (step, label) => `${step ? "a" + step : "s"}_${label}_${++n}`;
function text(t, o = {}) {
  const { step = 0, label = "text", ...rest } = o;
  S.addText(t, { isTextBox: true, margin: 0, fontFace: "Arial", fontSize: 12, color: INK, valign: "top", objectName: nm(step, label), ...rest });
}
function shape(type, o = {}) {
  const { step = 0, label = "shape", ...rest } = o;
  S.addShape(type, { objectName: nm(step, label), ...rest });
}
const cardFill = () => ({ color: HEX.card, transparency: 10 });
const cardLine = (dash) => ({ color: HEX.line, width: 0.75, ...(dash ? { dashType: "dash" } : {}) });
// A card: rounded box with its text, as one object so it builds as one.
function card(x, y, w, h, runs, o = {}) {
  const { step = 0, label = "card", dash = false, lineColor, fill, ...rest } = o;
  S.addText(runs, { isTextBox: true, shape: pres.ShapeType.roundRect, rectRadius: 0.07, x, y, w, h,
    fill: fill || cardFill(), line: lineColor ? { color: lineColor, width: 1.25, ...(dash ? { dashType: "dash" } : {}) } : cardLine(dash),
    margin: [7, 9, 7, 9], fontFace: "Arial", fontSize: 10.5, color: INK, valign: "top", objectName: nm(step, label), ...rest });
}
function arrow(x, y, w, h, o = {}) {
  const { step = 0, dash = false, color = MUTED, flipV = false, flipH = false } = o;
  shape(pres.ShapeType.line, { step, label: "arrow", x, y, w, h, flipV, flipH,
    line: { color, width: 1.25, endArrowType: "triangle", ...(dash ? { dashType: "dash" } : {}) } });
}
const head = (t, extra = {}) => ({ text: t, options: { bold: true, fontSize: 9, color: LAMP, charSpacing: 1, breakLine: true, ...extra } });
const line = (t, extra = {}) => ({ text: t, options: { breakLine: true, ...extra } });
function sources(t) { text("Sources: " + t, { x: 1.0, y: 6.99, w: 11.0, h: 0.3, fontSize: 7, color: DIM, label: "sources" }); }
function slide(layout, section, kicker, title) {
  pres.addSection({ title: section });
  S = pres.addSlide({ masterName: "GTL_" + layout, sectionTitle: section });
  S.addText(kicker, { placeholder: "kicker" });
  S.addText(title, { placeholder: "title" });
  return S;
}
const cr = (v) => (v < 0 ? "−" : "") + "₹" + Math.abs(v).toFixed(2) + " cr";

// ───────────────────────── 1. Problem & market context ─────────────────────────
slide("A", "Problem", "01 · PROBLEM & MARKET CONTEXT", "824 million UPI payments a day, and before the PIN the payer sees only a name");
S.addImage({ path: "assets/lockup.png", x: 10.73, y: 0.3, w: 2.0, h: 0.3, objectName: "s_lockup" });
const stats = [
  ["24.72 bn", "UPI payments in Nov 2026, worth ₹31.13 lakh cr (+21% by volume on Nov 2025)"],
  ["63%", "of UPI volume is paid to merchants; PwC expects 72% by FY31"],
  ["1.01 bn", "static UPI QR codes in Oct 2026, up 41% in a year"],
  ["₹805 cr", "lost to UPI fraud in Apr–Nov FY26, across 10.64 lakh cases"],
];
stats.forEach(([big, small], i) => {
  card(0.6 + i * 3.05, 1.8, 2.88, 1.3, [
    { text: big, options: { fontFace: "Georgia", fontSize: 30, color: i === 3 ? LAMP : INK, breakLine: true } },
    { text: small, options: { fontSize: 10, color: MUTED } },
  ], { step: 1, label: "stat", margin: [9, 11, 8, 11] });
});
text("WHERE THE PAYER DECIDES", { x: 0.6, y: 3.42, w: 6, h: 0.25, fontSize: 9, bold: true, color: MUTED, charSpacing: 1, step: 2 });
["Scan the QR", "See a name", "Enter the PIN", "Money gone"].forEach((t, i) => {
  card(0.6 + i * 1.8, 3.75, 1.45, 0.7, t, { step: 2, label: "journey", align: "center", valign: "middle", fontSize: 11.5, bold: i === 1,
    lineColor: i === 1 ? HEX.lamp : undefined, color: i === 1 ? LAMP : INK });
  if (i < 3) arrow(2.07 + i * 1.8, 4.1, 0.31, 0, { step: 2 });
});
card(0.6, 4.7, 6.85, 1.08, [
  { text: "The gap. ", options: { bold: true, color: LAMP } },
  { text: "The bank-verified name (NPCI, June 2025) proves who owns the account. It cannot say whether that account belongs at this counter: a mule account has a real name too. Nothing tells the payer who stands behind this payee, here.", options: {} },
], { step: 3, label: "gap", fontSize: 11, lineColor: HEX.lamp });
text([
  { text: "Why it matters now: ", options: { bold: true } },
  { text: "RBI (Apr 2026) says most UPI fraud is now authorised push payment: the payer sends the money themselves. Only a check before the PIN reaches that moment.", options: { color: MUTED } },
], { x: 0.6, y: 5.95, w: 6.85, h: 0.8, fontSize: 11, step: 3 });
text("UPI FRAUD CASES PER MONTH (LAKH)", { step: 4, x: 7.85, y: 3.42, w: 4.88, h: 0.25, fontSize: 9, bold: true, color: MUTED, charSpacing: 1 });
text("FY26 is running 27% above FY25", { step: 4, x: 7.85, y: 3.68, w: 4.88, h: 0.25, fontSize: 10, color: LAMP });
const fBase = 6.35, fScale = 2.0 / 1.4;
shape(pres.ShapeType.line, { step: 4, x: 7.95, y: fBase, w: 4.7, h: 0, line: { color: HEX.line, width: 1 } });
[["FY24", 1.12], ["FY25", 1.05], ["FY26 (Apr–Nov)", 1.33]].forEach(([l, v], i) => {
  const x = 8.2 + i * 1.5, h = v * fScale, hot = i === 2;
  shape(pres.ShapeType.rect, { step: 4, label: "bar", x, y: fBase - h, w: 0.95, h, fill: { color: hot ? HEX.lamp : HEX.dim } });
  text(v.toFixed(2), { step: 4, x: x - 0.2, y: fBase - h - 0.36, w: 1.35, h: 0.3, fontFace: "Georgia", fontSize: 16, align: "center", color: hot ? LAMP : INK });
  text(l, { step: 4, x: x - 0.3, y: fBase + 0.08, w: 1.55, h: 0.25, fontSize: 9.5, color: MUTED, align: "center" });
});
sources("NPCI data via Business Today & Inc42 (1 Dec 2026); Worldline India Digital Payments Report (Apr 2026); PwC Indian Payments Handbook 2026–31; RBI Payment System Indicators (Oct 2026); Lok Sabha Q.2481 (15 Dec 2025); RBI discussion paper on digital-payment safeguards (9 Apr 2026). Monthly fraud = annual cases ÷ months.");
S.addNotes(`[0:00–1:15] Problem and market context.

Open: UPI now carries 824 million payments a day: 24.72 billion in November 2026, worth ₹31.13 lakh crore. About 63% of that volume is paid to merchants, and over a billion static QR codes sit on counters across India.

At the moment the payer decides, they see one thing: a name. Since June 2025 NPCI requires that name to be the bank-verified account holder. That proves who owns the account. It does not prove the account belongs at this counter. A mule account has a real name too.

And the money is moving. UPI fraud cases ran at about 1.33 lakh a month in April to November FY26, up from about 1.05 lakh in FY25. RBI's April 2026 discussion paper says most fraud is now authorised push payment: the payer presses send themselves. That is why the check has to happen before the PIN.

Method: monthly rates = annual or part-year cases divided by months (FY24 13.42 lakh/12; FY25 12.64 lakh/12; FY26 10.64 lakh/8). A Rajya Sabha reply reported FY26 to 15 March at 16.29 lakh cases / ₹1,226 cr (about 1.42 lakh a month); one outlet reported it, so the chart uses the Lok Sabha figure.
Caveat: there is no official national count of QR-swap fraud. We do not quote one.
Sources: NPCI monthly data (Business Today, Inc42, 1 Dec 2026); Worldline India Digital Payments Report 2025 in Review (6 Apr 2026) for 62.9% P2M; PwC Indian Payments Handbook 2026–31 for 72% by FY31; RBI Payment System Indicators Oct 2026 for 1,008.7 million static QR codes; Lok Sabha unstarred Q.2481 (15 Dec 2025); RBI "Exploring safeguards in digital payments to curb frauds" (9 Apr 2026).`);

// ───────────────────────── 2. Solution & architecture ─────────────────────────
slide("B", "Solution", "02 · SOLUTION & PRODUCT ARCHITECTURE", "We show the payer who vouches for this payee, at this counter, before the PIN");
const tag = (t, c) => ({ text: "  " + t, options: { fontSize: 8, bold: true, color: c, breakLine: true } });
card(0.6, 2.7, 2.3, 1.25, [
  { text: "Payer's phone", options: { bold: true, fontSize: 12, breakLine: true } },
  { text: "Scans in a UPI app carrying our SDK. Location is checked on the phone; the server learns only \"at outlet X or not\".", options: { fontSize: 9.5, color: MUTED } },
], { step: 1, label: "payer" });
card(0.6, 4.1, 2.3, 1.75, [
  { text: "① Intent Envelope", options: { bold: true, fontSize: 12 } }, tag("BUILT", OK),
  { text: "The payer says what the money is for and how much. The app signs it before the PIN, so the bank can later see what the payer meant.", options: { fontSize: 9.5, color: MUTED } },
], { step: 1, label: "envelope" });
arrow(2.9, 3.3, 0.5, 0, { step: 2 });
card(3.4, 1.8, 4.6, 0.68, [
  { text: "Local issuers ", options: { bold: true } },
  { text: "(co-ops, market and trade bodies, acquirers) vouch for outlets and sign their credentials", options: { color: MUTED, fontSize: 9.5 } },
], { step: 2, label: "issuers", fontSize: 10.5, valign: "middle" });
arrow(5.7, 2.48, 0, 0.22, { step: 2 });
shape(pres.ShapeType.roundRect, { step: 2, label: "layer", x: 3.4, y: 2.7, w: 4.6, h: 3.15, rectRadius: 0.1, fill: { color: HEX.lamp, transparency: 93 }, line: { color: HEX.lamp, width: 1 } });
text("VERIFICATION LAYER", { x: 3.58, y: 2.8, w: 4, h: 0.25, fontSize: 9, bold: true, color: LAMP, charSpacing: 1, step: 2 });
card(3.55, 3.12, 4.3, 0.82, [
  { text: "② Place-Anchored QR Registry", options: { bold: true } }, tag("BUILT", OK),
  { text: "Issuer-signed credential binds UPI ID, numbered plate and GPS radius; revoked instantly", options: { fontSize: 9, color: MUTED } },
], { step: 2, label: "registry", margin: [5, 9, 5, 9] });
card(3.55, 4.03, 4.3, 0.82, [
  { text: "③ Merchant Echo", options: { bold: true } }, tag("PROPOSED", WARN),
  { text: "The shop's phone or soundbox confirms the pending payment in about 3–5 seconds", options: { fontSize: 9, color: MUTED } },
], { step: 3, label: "echo", dash: true, margin: [5, 9, 5, 9] });
card(3.55, 4.94, 4.3, 0.82, [
  { text: "Bank risk signals", options: { bold: true } }, tag("NEEDS A PARTNER · SIMULATED", WARN),
  { text: "Mule and risk flags in (MuleHunter.AI / DPIP style); privacy-safe signals out", options: { fontSize: 9, color: MUTED } },
], { step: 3, label: "bank", dash: true, margin: [5, 9, 5, 9] });
arrow(8.0, 3.7, 0.45, 0, { step: 4 });
const states = [["Verified", OK], ["Caution", WARN], ["Stop", STOP], ["Unverified", UNV]];
card(8.45, 2.7, 2.0, 2.05, [
  { text: "Signed verdict", options: { bold: true, fontSize: 12, breakLine: true } },
  { text: "Shown and spoken in the payer's language", options: { fontSize: 9, color: MUTED } }, tag("BUILT", OK),
], { step: 4, label: "verdict" });
states.forEach(([t, c], i) => {
  shape(pres.ShapeType.ellipse, { step: 4, label: "dot", x: 8.62 + (i % 2) * 0.92, y: 3.86 + Math.floor(i / 2) * 0.38, w: 0.13, h: 0.13, fill: { color: c } });
  text(t, { step: 4, x: 8.8 + (i % 2) * 0.92, y: 3.81 + Math.floor(i / 2) * 0.38, w: 0.8, h: 0.24, fontSize: 9, color: c });
});
arrow(10.45, 3.7, 0.4, 0, { step: 5 });
card(10.85, 2.7, 1.88, 2.05, [
  { text: "UPI app's PIN screen", options: { bold: true, fontSize: 12, breakLine: true } },
  { text: "then NPCI and the banks, unchanged. We never see the PIN and never hold funds.", options: { fontSize: 9.5, color: MUTED } },
], { step: 5, label: "rails" });
arrow(9.45, 4.75, 0, 0.25, { step: 5 });
card(8.45, 5.0, 4.28, 0.85, [
  { text: "Evidence record", options: { bold: true } }, tag("BUILT", OK),
  { text: "Hash-chained log of what the payer saw; a case pack for the bank's dispute desk", options: { fontSize: 9, color: MUTED } },
], { step: 5, label: "evidence", margin: [5, 9, 5, 9] });
shape(pres.ShapeType.line, { step: 6, x: 0.6, y: 6.27, w: 0.45, h: 0, line: { color: INK, width: 1.25 } });
text("built and running in the prototype", { step: 6, x: 1.15, y: 6.17, w: 2.8, h: 0.22, fontSize: 9, color: MUTED });
shape(pres.ShapeType.line, { step: 6, x: 3.75, y: 6.27, w: 0.45, h: 0, line: { color: INK, width: 1.25, dashType: "dash" } });
text("proposed, or needs a partner", { step: 6, x: 4.3, y: 6.17, w: 2.6, h: 0.22, fontSize: 9, color: MUTED });
text("Prototype today: Android payer app, shop, issuer and bank consoles, 21 live scenarios, real signatures, real UPI hand-off.", { step: 6, x: 0.6, y: 6.5, w: 12.1, h: 0.3, fontSize: 10.5 });
sources("Guided Trust Layer prototype (Dec 2026). Bank risk feed, DPIP signals and Account Aggregator link are simulated in the prototype; Merchant Echo is not built.");
S.addNotes(`[1:15–2:30] Solution and architecture.

Guided Trust Layer sits between the scan and the PIN. It does not move money and never sees the PIN.

Walk left to right.
1. Intent Envelope (built): the payer says what the payment is for and how much, and the app signs that before the PIN. Later, the bank can see what the payer meant.
2. Place-Anchored QR Registry (built): a local issuer, such as a market association or co-op, vouches for an outlet and signs a credential that binds the UPI ID to a numbered plate and a GPS radius. Location is checked on the phone; our server only learns "at outlet X or not". Credentials can be revoked instantly.
3. Merchant Echo (proposed, not built): the shop's phone or soundbox confirms the pending payment in about three to five seconds.
4. Bank risk signals: mule flags in, privacy-safe signals out. Simulated in the prototype; live use needs a partner bank or DPIP.

The output is a signed verdict in four states, Verified, Caution, Stop, Unverified, shown and spoken in the payer's language. Then the normal UPI app takes over. Every verdict lands in a hash-chained evidence record the bank can use in a dispute.

Be explicit: solid lines are built; dashed are proposed or partner-dependent. "Built" means working in our prototype, not deployed at scale.`);

// ───────────────────────── 3. Market opportunity ─────────────────────────
slide("C", "Market", "03 · MARKET OPPORTUNITY", "Checking every shop payment is a ₹1,235 cr market; Year 5 needs about 1% of it");
shape(pres.ShapeType.ellipse, { step: 1, label: "tam", x: 0.8, y: 2.0, w: 4.5, h: 4.5, fill: { color: HEX.lamp, transparency: 90 }, line: { color: HEX.lamp, width: 1 } });
text([{ text: "TAM", options: { fontSize: 10, bold: true, color: LAMP, breakLine: true } }, { text: "₹1,235 cr", options: { fontFace: "Georgia", fontSize: 24 } }],
  { step: 1, x: 1.8, y: 2.3, w: 2.5, h: 0.8, align: "center" });
shape(pres.ShapeType.ellipse, { step: 2, label: "sam", x: 1.65, y: 3.7, w: 2.8, h: 2.8, fill: { color: HEX.lamp, transparency: 75 }, line: { color: HEX.lamp, width: 1 } });
text([{ text: "SAM", options: { fontSize: 10, bold: true, color: LAMP, breakLine: true } }, { text: "₹300 cr", options: { fontFace: "Georgia", fontSize: 20 } }],
  { step: 2, x: 2.05, y: 3.95, w: 2.0, h: 0.7, align: "center" });
shape(pres.ShapeType.ellipse, { step: 3, label: "som", x: 2.42, y: 5.24, w: 1.26, h: 1.26, fill: { color: HEX.lamp }, line: { color: HEX.lamp, width: 1 } });
text([{ text: "SOM ₹13 cr", options: { bold: true, fontSize: 11, breakLine: true } }, { text: "Year 5, base", options: { fontSize: 8.5 } }],
  { step: 3, x: 2.42, y: 5.58, w: 1.26, h: 0.5, align: "center", color: HEX.obs });
const rows = [
  ["TAM · every shop payment checked, every shop onboarded", "187 bn merchant payments a year × ₹0.05 = ₹935 cr, plus 60 M merchants × ₹150 one-time, spread over 3 years = ₹300 cr", 1],
  ["SAM · new or changed payees at place-bound small shops", "37 bn checks (20% of shop payments, A) × ₹0.04 = ₹148 cr, plus 30 M small shops (A) × ₹150 over 3 years = ₹150 cr, plus evidence packs ₹4 cr", 2],
  ["SOM · base case, Year 5 (2031)", "220 M checks a month × ₹0.035 = ₹9.2 cr, plus 1.5 lakh outlets × ₹150, 600 issuer portals × ₹12k and 2.5 lakh evidence packs × ₹30 = ₹13.0 cr", 3],
];
rows.forEach(([h, b, st], i) => card(5.9, 1.8 + i * 1.0, 6.83, 0.9, [head(h.toUpperCase()), { text: b, options: { fontSize: 10 } }], { step: st, label: "sizing" }));
text("TOP-DOWN CROSS-CHECK", { step: 4, x: 5.9, y: 4.92, w: 6, h: 0.25, fontSize: 9, bold: true, color: MUTED, charSpacing: 1 });
const chain = [["₹8,900 cr", "India fraud detection & prevention, 2026 (US$990 M)"], ["≈ ₹4,000 cr", "× ~45% tied to digital payments (A)"], ["≈ ₹1,000 cr", "× ~25% spent before authorisation (A)"], ["₹1,235 cr", "bottom-up TAM: same order of size"]];
chain.forEach(([b, s], i) => {
  card(5.9 + i * 1.74, 5.22, 1.6, 1.0, [{ text: b, options: { fontFace: "Georgia", fontSize: 15, color: i === 3 ? LAMP : INK, breakLine: true } }, { text: s, options: { fontSize: 8.5, color: MUTED } }],
    { step: 4, label: "chain", margin: [6, 7, 6, 7], lineColor: i === 3 ? HEX.lamp : undefined });
});
text([{ text: "Grows with UPI: ", options: { bold: true } }, { text: "242 bn → 651 bn transactions from FY26 to FY31 (22% a year), with the merchant share rising from 63% to 72% (PwC).", options: { color: MUTED } }],
  { step: 5, x: 5.9, y: 6.36, w: 6.83, h: 0.5, fontSize: 10 });
sources("NPCI Nov 2026 run-rate (24.72 bn × 12 × 63%); NPCI CEO, 60 M+ merchants (Inc42, 24 Sep 2026); MarketsandMarkets India Fraud Detection & Prevention (Sep 2026, US$989.6 M, 22.4% CAGR to 2031) at ₹90/US$ (A); IMARC puts 2026 at US$2.04 bn; PwC Indian Payments Handbook 2026–31. (A) = our assumption.");
S.addNotes(`[2:30–3:45] Market opportunity.

Bottom-up first, because it is the more defensible number.
TAM: every merchant payment checked. November 2026 annualised is 24.72 bn × 12 = 297 bn UPI payments; 63% are to merchants, so 187 bn. At ₹0.05 a check that is ₹935 cr. Add one-time onboarding: NPCI's CEO says over 60 million merchants accept digital payments; ₹150 each, spread over three years, is ₹300 cr. TAM ≈ ₹1,235 cr.
SAM: what we can actually sell. Banks will pay only for checks on new or changed payees, which we assume is 20% of shop payments: 37 bn × ₹0.04 = ₹148 cr. Place-bound small shops, 30 M (our assumption) × ₹150 over three years = ₹150 cr. Evidence packs: about 13 lakh fraud cases a year × ₹30 = ₹4 cr. SAM ≈ ₹300 cr.
SOM: our base case in Year 5 (2031) is ₹13 cr, about 1% of TAM and 4% of SAM.

Top-down cross-check: MarketsandMarkets sizes India's fraud detection and prevention market at US$990 M in 2026 (about ₹8,900 cr at ₹90 to the dollar), growing 22% a year; IMARC is higher at US$2.0 bn. If ~45% relates to digital payments and ~25% of that is spent before authorisation (both our assumptions), the pre-authorisation slice is about ₹1,000 cr: the same order of size as our bottom-up TAM. Two methods, one answer.

Growth: PwC projects UPI from 242 bn transactions in FY26 to 651 bn in FY31, 22% a year, with the merchant share rising to 72%. The market grows with the rail.

Note: the earlier pitch sheet used 65 M shops (₹1,260 cr TAM). This deck uses NPCI's sourced 60 M figure.`);

// ───────────────────────── 4. Business model & competition ─────────────────────────
slide("A", "Business model", "04 · BUSINESS MODEL CANVAS & COMPETITIVE LANDSCAPE", "Banks and apps pay per check, acquirers per outlet; payers and shops pay nothing");
const bx = 0.6, by = 1.8, bw = 7.15, g = 0.06, cw = (bw - 4 * g) / 5, th = 3.45, sh = (th - g) / 2;
const bmc = (x, y, w, h, title, body, o = {}) => card(x, y, w, h, [head(title, { charSpacing: 0, fontSize: 8.5 }), { text: body, options: { fontSize: 8.8, color: o.hi ? INK : "D9D3CA" } }],
  { step: o.step || 1, label: "bmc", margin: [6, 7, 6, 7], lineColor: o.hi ? HEX.lamp : undefined, paraSpaceAfter: 2 });
bmc(bx, by, cw, th, "KEY PARTNERS", "Partner bank for the pilot\n\nUPI apps (TPAPs) to carry the SDK\n\nLocal issuers: co-ops, market and trade bodies\n\nRBIH sandbox; DPIP for risk signals");
bmc(bx + cw + g, by, cw, sh, "KEY ACTIVITIES", "Issue and revoke outlet credentials\nRun the verdict API\nField onboarding");
bmc(bx + cw + g, by + sh + g, cw, sh, "KEY RESOURCES", "Place-anchored registry\nSigning keys (HSM)\nIssuer network");
bmc(bx + 2 * (cw + g), by, cw, th, "VALUE PROPOSITION", "Payer: who vouches for this payee, here, before the PIN, in your own language\n\nBank: fewer disputed payments, and signed evidence of what the payer saw\n\nShop: proof its QR is its own", { hi: true });
bmc(bx + 3 * (cw + g), by, cw, sh, "RELATIONSHIPS", "B2B contracts\nIssuer portal\nSelf-serve shop alerts");
bmc(bx + 3 * (cw + g), by + sh + g, cw, sh, "CHANNELS", "SDK inside UPI apps\nAcquirer onboarding\nRBIH pilot, then banks");
bmc(bx + 4 * (cw + g), by, cw, th, "CUSTOMER SEGMENTS", "Payer banks and UPI apps (pay per check)\n\nAcquirers (pay per outlet)\n\nIssuers (portal fee)\n\nPayers and shops (free)");
const bh = 6.75 - (by + th + g), bw2 = (bw - g) / 2;
bmc(bx, by + th + g, bw2, bh, "COST STRUCTURE", "Team about 53% of Year-5 costs; field onboarding about 19%; cloud and HSM about ₹0.005 a check; security audits and DPDP compliance", { step: 2 });
bmc(bx + bw2 + g, by + th + g, bw2, bh, "REVENUE STREAMS", "₹0.035–0.05 per check · ₹150 per outlet onboarded · ₹12k a year per issuer portal · ₹30 per evidence pack · paid pilots in Years 1–2", { step: 2, hi: true });
// Positioning map
const px0 = 8.45, px1 = 12.6, py0 = 2.05, py1 = 5.55, pcx = (px0 + px1) / 2, pcy = (py0 + py1) / 2;
shape(pres.ShapeType.line, { step: 3, x: px0, y: pcy, w: px1 - px0, h: 0, line: { color: HEX.line, width: 1 } });
shape(pres.ShapeType.line, { step: 3, x: pcx, y: py0, w: 0, h: py1 - py0, line: { color: HEX.line, width: 1 } });
text("WHERE EACH PLAYER ACTS", { step: 3, x: 8.2, y: 1.8, w: 4.5, h: 0.22, fontSize: 9, bold: true, color: MUTED, charSpacing: 1 });
text("Vouches for a payee at a place ↑", { step: 3, x: pcx + 0.08, y: py0, w: 2.1, h: 0.2, fontSize: 8, color: MUTED });
text("↓ Flags risky accounts or numbers", { step: 3, x: pcx + 0.08, y: py1 - 0.2, w: 2.1, h: 0.2, fontSize: 8, color: MUTED });
text("← After payment / at onboarding", { step: 3, x: px0, y: pcy + 0.05, w: 2.0, h: 0.2, fontSize: 8, color: MUTED });
text("Before the PIN →", { step: 3, x: px1 - 1.1, y: pcy + 0.05, w: 1.1, h: 0.2, fontSize: 8, color: MUTED, align: "right" });
const players = [
  ["Bank fraud engines (FICO, ACI)", 0.02, 0.86], ["MuleHunter.AI · DPIP", 0.14, 0.68], ["KYC/KYB: Bureau, IDfy, Signzy", 0.04, 0.3],
  ["Soundboxes (tell the shop after)", 0.06, 0.12], ["DoT FRI · PhonePe Protect", 0.6, 0.86], ["NPCI verified payee name", 0.56, 0.62],
];
players.forEach(([t, fx, fy]) => {
  const x = px0 + fx * (px1 - px0), y = py0 + fy * (py1 - py0);
  shape(pres.ShapeType.ellipse, { step: 3, label: "player", x, y, w: 0.12, h: 0.12, fill: { color: HEX.muted } });
  text(t, { step: 3, x: x + 0.17, y: y - 0.05, w: 1.95, h: 0.22, fontSize: 8, color: "D9D3CA" });
});
const gx = px0 + 0.62 * (px1 - px0), gy = py0 + 0.1 * (py1 - py0);
shape(pres.ShapeType.ellipse, { step: 4, label: "gtl", x: gx, y: gy, w: 0.24, h: 0.24, fill: { color: HEX.lamp }, line: { color: "FFAE66", width: 2 } });
text("Guided Trust Layer", { step: 4, x: gx + 0.3, y: gy + 0.01, w: 1.5, h: 0.24, fontSize: 10, bold: true, color: LAMP });
card(8.2, 5.8, 4.53, 0.95, [{ text: "Main threat: ", options: { bold: true, color: LAMP } },
  { text: "NPCI, a top UPI app or Juspay adds place binding itself. Our answer: be the issuer network and registry they plug into, not a rival app. We found no commercial product doing place-anchored payee checks.", options: { fontSize: 9 } }],
  { step: 4, label: "threat", fontSize: 9 });
sources("NPCI OC-101A/2025-26 (verified payee name); DoT FRI launch (21 May 2025); PhonePe Protect (Nov 2025); RBIH MuleHunter.AI; Bureau, IDfy, Signzy, FICO, ACI, Clari5 public materials. Placement is our judgement.");
S.addNotes(`[3:45–5:00] Business model and competition.

Who pays: payer banks and UPI apps pay per check, ₹0.05 falling to ₹0.035 with volume. Acquirers pay ₹150 once per outlet they onboard; NPCI already pays acquirers about ₹300 per QR placed, so this fits an existing budget line. Issuers pay ₹12,000 a year for the portal. Banks buy evidence packs at ₹30 per case. Payers and shops pay nothing: that is how adoption works on UPI.

Why a bank pays: a disputed payment costs far more than a check. Payment gateways publish merchant-side chargeback handling costs of ₹200–600 (Razorpay, PhonePe); there is no published bank-side figure for India, so treat that as indicative. And from 1 January 2027, RBI's liability rules make the bank prove customer negligence, so a signed record of what the payer was shown has direct value.

Landscape (the map): the horizontal axis is when a product acts, after payment or at onboarding versus before the PIN. The vertical axis is whether it flags bad accounts or vouches for a good payee at a place.
- Bank fraud engines (FICO Falcon at Axis, ACI at Federal Bank, Clari5) score transactions at the bank.
- MuleHunter.AI (29 banks) and DPIP find mule accounts; bank-side, invisible to the payer.
- DoT's Financial Fraud Risk Indicator rates phone numbers; PhonePe Protect blocks very-high-risk numbers before payment.
- NPCI's verified payee name is before the PIN but proves ownership, not place.
- KYC/KYB providers (Bureau, IDfy, Signzy) check the merchant at onboarding, not at the counter.
- Soundboxes tell the shop after the money arrives.
We are alone in the top-right in our search, but say "we found no commercial product", not "first".
Main threat: NPCI, a top app or Juspay could build place binding. Our response is to be the registry and issuer network they plug into.`);

// ───────────────────────── 5. Porter, PESTEL, regulation ─────────────────────────
slide("B", "Strategy", "05 · INDUSTRY FORCES, PESTEL & REGULATION", "Buyers are few and powerful, and regulation is moving our way");
text("PORTER'S FIVE FORCES", { step: 1, x: 0.6, y: 1.8, w: 3.9, h: 0.25, fontSize: 9, bold: true, color: MUTED, charSpacing: 1 });
const forces = [
  ["Buyer power", 4, "High", "Three UPI apps carry over 90% of volume; banks buy slowly"],
  ["Threat of new entrants", 4, "High", "NPCI, a big app or Juspay could build place binding"],
  ["Substitutes", 3, "Medium", "Verified name, FRI warnings and soundboxes each cover part of the gap"],
  ["Rivalry", 3, "Medium", "Fraud vendors score accounts after the fact; no place-anchored rival found"],
  ["Supplier power", 2, "Low", "Cloud, HSM and voice providers are interchangeable"],
];
forces.forEach(([f, lvl, word, why], i) => {
  const y = 2.12 + i * 0.93;
  text([{ text: f, options: { bold: true, fontSize: 11 } }, { text: "  " + word, options: { fontSize: 9, color: lvl >= 4 ? LAMP : MUTED } }], { step: 1, x: 0.6, y, w: 2.9, h: 0.25 });
  for (let k = 0; k < 5; k++) shape(pres.ShapeType.rect, { step: 1, label: "bar", x: 3.3 + k * 0.24, y: y + 0.05, w: 0.2, h: 0.14, fill: { color: k < lvl ? HEX.lamp : HEX.line } });
  text(why, { step: 1, x: 0.6, y: y + 0.3, w: 3.9, h: 0.5, fontSize: 9, color: MUTED });
});
text("PESTEL", { step: 2, x: 4.8, y: 1.8, w: 4, h: 0.25, fontSize: 9, bold: true, color: MUTED, charSpacing: 1 });
const pestel = [
  ["Political", "Government push on cyber fraud: DoT FRI, I4C Suspect Registry, RBIH MuleHunter.AI in 29 banks"],
  ["Economic", "NPCI plans a 0.4% fee on merchant payments over ₹2,000 to fund AI security (deferred): a budget for checks"],
  ["Social", "55.49 crore UPI users, many first-time or non-English: the verdict is spoken in their own language"],
  ["Technological", "The UPI spec already carries signed-QR fields; phones have GPS; location never leaves the phone"],
  ["Environmental", "Low footprint: one durable plate per outlet, no new hardware for payers"],
  ["Legal", "DPDP main duties from 13 May 2027; new RBI customer-liability rules from 1 Jan 2027"],
];
pestel.forEach(([h, b], i) => card(4.8 + (i % 2) * 2.24, 2.12 + Math.floor(i / 2) * 1.55, 2.14, 1.45,
  [head(h.toUpperCase()), { text: b, options: { fontSize: 9 } }], { step: 2, label: "pestel", margin: [6, 8, 6, 8] }));
text("REGULATORY MAP", { step: 3, x: 9.45, y: 1.8, w: 3.3, h: 0.25, fontSize: 9, bold: true, color: MUTED, charSpacing: 1 });
const reg = [
  ["APPLIES TO US DIRECTLY", "CERT-In 2022: report incidents within 6 hours, keep logs 180 days in India. DPDP Act: we are a data fiduciary for our own registry.", 1.15],
  ["REACHES US THROUGH BANK CONTRACTS", "RBI Managing Risks in Outsourcing Directions 2025 · Digital Payment Security Controls 2026 · NPCI third-party risk circular (Jan 2025) · verified-name rule", 1.2],
  ["WORKS IN OUR FAVOUR", "From 1 Jan 2027 a payer who ignores a clear, specific bank warning can be held negligent. Banks will need a record of what was shown: that is our evidence record.", 1.25],
  ["NOT APPLICABLE · ROUTE IN", "PSS Act authorisation: we hold no funds and never see the PIN. Entry via RBI Regulatory Sandbox or an RBIH pilot.", 0.98],
];
let ry = 2.12;
reg.forEach(([h, b, hh], i) => { card(9.45, ry, 3.28, hh, [head(h, { fontSize: 8 }), { text: b, options: { fontSize: 8.8 } }], { step: 3, label: "reg", margin: [5, 8, 5, 8], lineColor: i === 2 ? HEX.lamp : undefined }); ry += hh + 0.08; });
sources("RBI outsourcing directions (28 Nov 2025); RBI Digital Payment Security Controls Directions 2026; RBI/2026-27/167 (24 Jun 2026); DPDP Rules (13 Nov 2025); CERT-In directions (28 Apr 2022); NPCI circulars (Jan 2025, OC-101A); NPCI CEO on MDR (Inc42, 24 Sep 2026); DoT FRI; News On AIR (Jul 2026). Not legal advice.");
S.addNotes(`[5:00–6:15] Strategy: forces, PESTEL, regulation.

Porter: the hard forces are buyers and new entrants. Three UPI apps carry over 90% of volume (DoT's own statement at the FRI launch) and banks have long procurement cycles, so buyer power is high. A platform could build place binding, so the threat of entry is high; our moat is the issuer network and the signed history, which take time to copy. Substitutes and rivalry are medium: each existing control covers part of the gap. Supplier power is low.

PESTEL: the government is pushing hard on cyber fraud (DoT FRI, I4C Suspect Registry, MuleHunter.AI in 29 banks). Economically, NPCI has notified a 0.4% MDR on merchant payments above ₹2,000, capped at ₹300, explicitly to fund AI-based security; it was deferred after Diwali with no new date, so treat it as likely, not certain. Socially, 55.49 crore people are onboarded on UPI and many are first-time or non-English users, which is why the verdict is spoken. Technologically, the UPI linking spec already has signed-QR fields. Legally, DPDP main duties start 13 May 2027.

Regulation, by how it reaches us:
- Directly: CERT-In 2022 directions (6-hour incident reports, 180-day logs in India) and DPDP, where we are a data fiduciary for our own registry and a processor for bank data.
- Through bank contracts: RBI's Managing Risks in Outsourcing Directions 2025 (RBI inspection rights, data in India, incident reporting to the bank), Digital Payment Security Controls Directions 2026, NPCI's third-party risk circular, and the verified-name rule our display must not conflict with.
- In our favour: RBI/2026-27/167 applies from 1 January 2027. The bank must prove customer liability, and a customer who ignores a specific, clear warning can be held negligent. A signed record of what was shown is exactly what a bank needs.
- Not applicable: Payment and Settlement Systems Act authorisation, because we hold no funds. This is our reasoning, not a legal opinion.
- Open gap: no NPCI rule yet creates a category for third-party payee checks inside UPI apps.
Note on the brief: "DPTP" is not an Indian framework; we read it as DPDP (data protection). If DPIP (RBI's fraud-intelligence platform) was meant, it appears on slides 2, 4 and 6.`);

// ───────────────────────── 6. Feasibility & risk ─────────────────────────
slide("C", "Feasibility", "06 · FEASIBILITY, RISK & PRODUCT PITFALLS", "Two of three primitives work today; the rest depends on partners we can name");
text("AVOIDING PRODUCT-DEVELOPMENT PITFALLS", { step: 1, x: 0.6, y: 1.8, w: 5, h: 0.25, fontSize: 9, bold: true, color: MUTED, charSpacing: 1 });
// Bucket: wide rim, narrow base. Water = what we've earned (trust); leaks drain it.
const bx0 = 0.75, bTop = 2.55, bBot = 4.9, bW = 2.2, bIn = 0.3;
shape(pres.ShapeType.custGeom, { step: 1, label: "water", x: bx0 + bIn * 0.29, y: 3.25, w: bW - 2 * bIn * 0.29, h: bBot - 3.25, fill: { color: HEX.lamp, transparency: 15 }, line: { color: HEX.lamp, width: 0 },
  points: [{ x: 0, y: 0 }, { x: bW - 2 * bIn * 0.29, y: 0 }, { x: bW - 2 * bIn * 0.29 - (bIn - bIn * 0.29), y: bBot - 3.25 }, { x: bIn - bIn * 0.29, y: bBot - 3.25 }, { close: true }] });
shape(pres.ShapeType.custGeom, { step: 1, label: "bucket", x: bx0, y: bTop, w: bW, h: bBot - bTop, line: { color: HEX.chalk, width: 2.25 },
  points: [{ x: 0, y: 0 }, { x: bIn, y: bBot - bTop }, { x: bW - bIn, y: bBot - bTop }, { x: bW, y: 0 }] });
shape(pres.ShapeType.arc, { step: 1, label: "handle", x: bx0 + 0.15, y: bTop - 0.38, w: bW - 0.3, h: 0.76, angleRange: [180, 360], line: { color: HEX.muted, width: 1.5 } });
text("Trust and pilot data", { step: 1, x: bx0 + 0.3, y: 3.8, w: bW - 0.6, h: 0.5, fontSize: 10.5, bold: true, color: HEX.obs, align: "center" });
const leaks = [
  ["Over-engineering", "Plug: ship only the three primitives; Merchant Echo waits for pilot data"],
  ["Ignoring compliance", "Plug: compliance-first: no PIN, no funds, location stays on the phone"],
  ["Skipping validation", "Plug: a 500-outlet pilot with go/no-go gates before any scale-up"],
];
leaks.forEach(([l, p], i) => {
  const ly = 3.45 + i * 0.52, wx = bx0 + bW - bIn * (ly - bTop) / (bBot - bTop);
  shape(pres.ShapeType.teardrop, { step: 2 + i, label: "drop", x: wx + 0.04, y: ly - 0.06, w: 0.15, h: 0.15, rotate: 45, fill: { color: HEX.lamp } });
  shape(pres.ShapeType.line, { step: 2 + i, label: "leakline", x: wx + 0.22, y: ly + 0.02, w: 3.25 - (wx + 0.22), h: 0, line: { color: HEX.muted, width: 0.75, dashType: "dash" } });
  card(3.25, ly - 0.3 + i * 0.12, 2.45, 0.62, [{ text: "Leak: " + l, options: { bold: true, color: STOP, fontSize: 9.5, breakLine: true } }, { text: p, options: { fontSize: 8.5, color: "D9D3CA" } }],
    { step: 2 + i, label: "leak", margin: [4, 7, 4, 7] });
});
card(0.6, 5.2, 5.1, 1.55, [head("VALIDATION GATES · MANGALURU PILOT (TARGETS, A)"),
  { text: "500 outlets, 3 issuers, 1 bank, 6 months. Go on only if: payers see a verdict within 2 seconds in 80%+ of scans; 60%+ of outlets keep their plates up after 90 days; the bank confirms fewer disputed payments at pilot outlets.", options: { fontSize: 9.5 } }],
  { step: 4, label: "gates" });
text("FEASIBILITY", { step: 5, x: 5.95, y: 1.8, w: 5, h: 0.25, fontSize: 9, bold: true, color: MUTED, charSpacing: 1 });
const feas = [
  ["BUILT, INDEPENDENT", OK, "Intent Envelope\nPlace-anchored registry and issuer console\nSigned, spoken verdict\nHash-chained evidence\nShop and bank consoles"],
  ["NEEDS A PARTNER", WARN, "SDK inside a UPI app\nLive bank risk feed (DPIP, MuleHunter.AI)\nReal Account Aggregator data (FIU)\nMerchant Echo on soundboxes"],
  ["NEEDS NPCI OR RBI", LAMP, "A rule letting third-party payee checks run inside UPI apps (none today)\nEnforced signing of static QR codes"],
  ["LONG-TERM", UNV, "One outlet credential recognised by every bank\nEvidence accepted in inter-bank liability claims"],
];
feas.forEach(([h, c, b], i) => card(5.95 + i * 1.72, 2.12, 1.62, 2.4, [head(h, { color: c, fontSize: 8 }), { text: b, options: { fontSize: 8.8, paraSpaceAfter: 3 } }], { step: 5, label: "feas", margin: [6, 7, 6, 7] }));
text("RISKS (LIKELIHOOD × IMPACT)", { step: 6, x: 5.95, y: 4.7, w: 4, h: 0.25, fontSize: 9, bold: true, color: MUTED, charSpacing: 1 });
const mx = 6.35, my = 5.0, mw = 0.72, mh = 0.55;
for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
  const sev = r + c; // r: impact from bottom, c: likelihood
  shape(pres.ShapeType.rect, { step: 6, label: "cell", x: mx + c * mw, y: my + (2 - r) * mh, w: mw - 0.04, h: mh - 0.04, fill: { color: sev >= 3 ? "FF6B6B" : sev === 2 ? "FFC53D" : "4ADE80", transparency: 80 } });
}
text("Impact", { step: 6, x: 5.6, y: 5.65, w: 0.7, h: 0.22, fontSize: 8, color: MUTED, rotate: 270, align: "center" });
text("Likelihood →", { step: 6, x: mx, y: my + 3 * mh + 0.02, w: 3 * mw, h: 0.2, fontSize: 8, color: MUTED, align: "center" });
const risks = [
  ["1", 1, 2, "Platform builds it: be the registry they plug into"],
  ["2", 2, 1, "Bank sales take 12+ months: start in the RBIH sandbox"],
  ["3", 2, 1, "Small payments: ₹10k+ is 98.5% of fraud value (RBI); sell dispute savings"],
  ["4", 0, 2, "GPS spoofing: plate number, issuer signature, Echo as extra checks"],
  ["5", 1, 1, "Payers ignore verdicts: one clear colour, spoken, only when it matters"],
  ["6", 1, 0, "Compliance cost (DPDP, bank audits): designed in from day one"],
];
const seen = {};
risks.forEach(([id, c, r, t], i) => {
  const k = c + "," + r, off = (seen[k] = (seen[k] || 0) + 1) - 1;
  shape(pres.ShapeType.ellipse, { step: 6, label: "risk", x: mx + c * mw + 0.12 + off * 0.32, y: my + (2 - r) * mh + 0.12, w: 0.27, h: 0.27, fill: { color: HEX.obs }, line: { color: HEX.chalk, width: 0.75 } });
  text(id, { step: 6, x: mx + c * mw + 0.12 + off * 0.32, y: my + (2 - r) * mh + 0.15, w: 0.27, h: 0.22, fontSize: 9, bold: true, align: "center" });
  text([{ text: id + "  ", options: { bold: true, color: LAMP } }, { text: t, options: {} }], { step: 6, x: 8.7, y: 4.98 + i * 0.3, w: 4.05, h: 0.28, fontSize: 8.3, color: "D9D3CA" });
});
sources("Prototype status (Dec 2026); RBI discussion paper (9 Apr 2026): payments of ₹10k+ are ~45% of fraud cases but ~98.5% of value; NPCI circulars reviewed show no category for third-party payee checks. Pilot gates are our targets (A).");
S.addNotes(`[6:15–7:30] Feasibility and risk.

The bucket: what we are filling is payer trust and pilot data. Three leaks drain it before revenue arrives.
1. Over-engineering: we ship only the three primitives. Merchant Echo stays on paper until pilot data shows payers need it.
2. Ignoring compliance: we designed it in. No PIN, no funds, location stays on the phone, and our records are built for the bank's outsourcing and DPDP checks.
3. Skipping validation: a 500-outlet pilot in Mangaluru with written go/no-go gates (our targets): verdict within 2 seconds in 80%+ of scans; 60%+ of outlets keep plates up after 90 days; the bank confirms fewer disputed payments at pilot outlets.

Feasibility, in four honest buckets:
- Built and independent: Intent Envelope, the registry and issuer console, the signed and spoken verdict, the evidence chain, and the shop and bank consoles.
- Needs a partner: the SDK inside a real UPI app, a live bank risk feed, real Account Aggregator data (needs FIU registration or a partner bank), and Merchant Echo on soundboxes.
- Needs NPCI or RBI: there is no NPCI category yet for third-party payee checks inside UPI apps, and signing of static QR is not enforced.
- Long-term: one credential every bank recognises, and evidence accepted in inter-bank liability claims.

Risks: the one we take most seriously is number 3. RBI's April 2026 paper shows payments of ₹10,000 or more are about 45% of fraud cases but about 98.5% of fraud value. Shop payments are small, so we lead with dispute savings and the liability evidence, not with recovered losses. Number 1 is platform risk; our answer is to be infrastructure they plug into. Number 4, GPS spoofing, is why the verdict also uses the plate number, the issuer signature and, later, Merchant Echo.`);

// ───────────────────────── 7. Financials & valuation ─────────────────────────
const B = M.base;
slide("A", "Financials", "07 · FINANCIAL PROJECTIONS & VALUATION", "Base case: break-even in Year 3 (2029) and ₹13 cr revenue by Year 5, at about 90% gross margin");
text("BASE CASE, ₹ CRORE", { step: 1, x: 0.6, y: 1.8, w: 3, h: 0.25, fontSize: 9, bold: true, color: MUTED, charSpacing: 1 });
[["Revenue", HEX.lamp], ["Total costs", HEX.dim], ["EBITDA", HEX.ok]].forEach(([t, c], i) => {
  shape(pres.ShapeType.rect, { step: 1, x: 4.35 + i * 1.08, y: 1.86, w: 0.14, h: 0.14, fill: { color: c } });
  text(t, { step: 1, x: 4.55 + i * 1.08, y: 1.82, w: 0.9, h: 0.22, fontSize: 9, color: MUTED });
});
const z = 4.85, ps = 2.25 / 13.5, gx0 = 1.1, gw = (7.4 - gx0) / 5;
[0, 5, 10].forEach((v) => {
  shape(pres.ShapeType.line, { step: 1, x: gx0, y: z - v * ps, w: 7.4 - gx0, h: 0, line: { color: v ? HEX.grid : HEX.line, width: v ? 0.5 : 1 } });
  text(String(v), { step: 1, x: 0.6, y: z - v * ps - 0.1, w: 0.4, h: 0.2, fontSize: 8.5, color: MUTED, align: "right" });
});
const pts = [];
M.YEARS.forEach((yr, i) => {
  const gx = gx0 + i * gw;
  [[B.rev[i], HEX.lamp, 0.2], [B.cost[i], HEX.dim, 0.64]].forEach(([v, c, dx]) =>
    shape(pres.ShapeType.rect, { step: 1, label: "bar", x: gx + dx, y: z - Math.max(v, 0) * ps, w: 0.4, h: Math.max(Math.abs(v) * ps, 0.01), fill: { color: c } }));
  text(B.rev[i].toFixed(2), { step: 1, x: gx + 0.05, y: z - B.rev[i] * ps - 0.24, w: 0.7, h: 0.2, fontSize: 9, bold: true, color: LAMP, align: "center" });
  text(yr, { step: 1, x: gx, y: z + 0.1, w: gw, h: 0.22, fontSize: 9.5, color: MUTED, align: "center" });
  pts.push([gx + 0.62, z - B.ebitda[i] * ps]);
});
pts.forEach(([x, y], i) => {
  if (i) { const [x0, y0] = pts[i - 1]; shape(pres.ShapeType.line, { step: 2, label: "ebitda", x: x0, y: Math.min(y0, y), w: x - x0, h: Math.abs(y - y0), flipV: y < y0, line: { color: HEX.ok, width: 2 } }); }
});
pts.forEach(([x, y]) => shape(pres.ShapeType.ellipse, { step: 2, label: "ebitdadot", x: x - 0.06, y: y - 0.06, w: 0.12, h: 0.12, fill: { color: HEX.ok } }));
const td = (t, o = {}) => ({ text: t, options: { color: HEX.chalk, fontSize: 9, align: "right", ...o } });
const th_ = (t, o = {}) => td(t, { bold: true, color: HEX.muted, ...o });
S.addTable([
  [th_("₹ crore", { align: "left" }), ...M.YEARS.map((y) => th_(y))],
  [td("Revenue", { align: "left" }), ...B.rev.map((v) => td(v.toFixed(2), { color: HEX.lamp, bold: true }))],
  [td("Costs", { align: "left" }), ...B.cost.map((v) => td(v.toFixed(2)))],
  [td("EBITDA", { align: "left" }), ...B.ebitda.map((v) => td((v < 0 ? "−" : "") + Math.abs(v).toFixed(2), { color: v < 0 ? "FF6B6B" : HEX.ok }))],
  [td("Gross margin", { align: "left" }), ...B.gross.map((v) => td(v + "%"))],
  [td("Cash, year end", { align: "left" }), ...B.cash.map((v) => td(v.toFixed(2)))],
], { x: 0.6, y: 5.3, w: 6.9, colW: [1.4, 1.1, 1.1, 1.1, 1.1, 1.1], rowH: 0.24, margin: [1, 5, 1, 5], fontFace: "Arial",
  border: { type: "solid", pt: 0.5, color: HEX.line }, fill: { color: HEX.card }, objectName: "a2_table_pnl" });
const sc = [["Conservative", M.conservative], ["Base", B], ["Optimistic", M.optimistic]];
const be = (s) => { const i = s.ebitda.findIndex((v) => v > 0); return i < 0 ? "after 2031" : M.YEARS[i]; };
S.addTable([
  [th_("Scenario", { align: "left" }), th_("Year 3 revenue"), th_("Year 5 revenue"), th_("Year 5 EBITDA"), th_("Break-even")],
  ...sc.map(([nme, s]) => [td(nme, { align: "left", bold: nme === "Base", color: nme === "Base" ? HEX.lamp : HEX.chalk }), td(s.rev[2].toFixed(2)), td(s.rev[4].toFixed(2)),
    td((s.ebitda[4] < 0 ? "−" : "") + Math.abs(s.ebitda[4]).toFixed(2), { color: s.ebitda[4] < 0 ? "FF6B6B" : HEX.ok }), td(be(s))]),
], { x: 7.85, y: 1.8, w: 4.88, colW: [1.12, 0.94, 0.94, 0.94, 0.94], rowH: 0.27, margin: [1, 5, 1, 5], fontFace: "Arial",
  border: { type: "solid", pt: 0.5, color: HEX.line }, fill: { color: HEX.card }, objectName: "a3_table_scen" });
text("Base drivers: paid checks 0.1 M → 220 M a month; price ₹0.05 → ₹0.035; 500 → 1.5 lakh outlets a year; cost about ₹0.005 a check. Funding: ₹15 L now, about ₹2 cr seed in 2028.",
  { step: 3, x: 7.85, y: 3.0, w: 4.88, h: 0.62, fontSize: 9, color: MUTED });
card(7.85, 3.75, 4.88, 3.0, [
  head("VALUATION · YEAR 5, BASE CASE"),
  { text: "₹117 cr", options: { fontFace: "Georgia", fontSize: 26, color: LAMP } }, { text: "  ₹13.0 cr revenue × 9× EV/revenue", options: { fontSize: 10, color: MUTED, breakLine: true } },
  line("Cross-check: ₹4.6 cr EBITDA × 20× = ₹92 cr", { fontSize: 10 }),
  line("Range: ₹25 cr (conservative, 5×) to ₹357 cr (optimistic, 12×)", { fontSize: 10, paraSpaceAfter: 4 }),
  line("Comps: BioCatch about 9–13× ARR (Permira, 2024); Socure about 14× ARR (2026); Paytm about 9× and PB Fintech about 11× revenue. These are scaled companies, so we take the low end and apply it only to Year 5.", { fontSize: 8.8, color: "D9D3CA", paraSpaceAfter: 4 }),
  { text: "Today: ₹15 L for 5–10% implies ₹1.5–3 cr post-money. That is a negotiation, not a model output.", options: { fontSize: 8.8, color: "D9D3CA" } },
], { step: 4, label: "valuation", lineColor: HEX.lamp });
sources("Our five-year model (deck/model.js); every driver is an assumption (A). Comps: Permira / TechCrunch (BioCatch, 2024); Crowdfund Insider (Socure, Aug 2026); Paytm FY26 results and market cap (May 2026); PB Fintech FY26 and NSE market cap (Aug 2026). Pre-tax, no discounting.");
const fmt = (a) => a.map((v) => v.toFixed(2)).join(", ");
S.addNotes(`[7:30–8:45] Financials and valuation.

Revenue builds from four lines: per-check fees, outlet onboarding, issuer portals and evidence packs, plus paid pilots in the first two years.
Base case, ₹ crore, 2027 to 2031:
- Revenue: ${fmt(B.rev)}
- Costs: ${fmt(B.cost)}
- EBITDA: ${fmt(B.ebitda)}
- Year-end cash after ₹15 lakh now and about ₹2 crore seed in 2028: ${fmt(B.cash)}
Break-even is Year 3 (2029). Gross margin stays around 90% because a check costs about half a paisa to run against a price of 3.5 to 5 paise.

Drivers (base): paid checks of 0.1 M a month in 2027, 2 M, 40 M, 110 M and 220 M by 2031, about 0.9% of UPI's monthly merchant payments today. Price falls from ₹0.05 to ₹0.035 with volume. Outlets onboarded per year: 500, 10k, 40k, 1 lakh, 1.5 lakh. Team grows from 4 to about 28 people.

Scenarios: conservative assumes a third of base volume and slower outlets; it does not break even by 2031 (Year-5 EBITDA ${cr(M.conservative.ebitda[4])}) and would need another raise or a slower team ramp. Optimistic assumes about 2.4× base volume and breaks even in 2029 with Year-5 revenue of ${cr(M.optimistic.rev[4])}.

Valuation: we value Year 5, not today. Base ₹13.0 cr × 9× EV/revenue ≈ ₹117 cr, cross-checked at 20× EBITDA ≈ ₹92 cr. Comparable fraud and identity companies priced at roughly 9–14× ARR (BioCatch, Socure), and Indian listed fintechs trade near 9–11× revenue (Paytm, PB Fintech). Those are scaled, profitable businesses, so we use the low end and say so. Today's round is a negotiation: ₹15 lakh for 5–10% implies ₹1.5–3 crore post-money.
Caveats: pre-tax, undiscounted, and no revenue yet. Every driver is our assumption.`);

// ───────────────────────── 8. Roadmap & vision ─────────────────────────
slide("B", "Roadmap", "08 · ROADMAP & FUTURE VISION", "From 500 shops in Mangaluru to the outlet registry UPI is missing");
S.addImage({ path: "assets/lockup.png", x: 10.73, y: 0.3, w: 2.0, h: 0.3, objectName: "s_lockup" });
const YRS = ["2026", "2027", "2028", "2029", "2030", "2031"], tx0 = 2.2, tcw = (12.73 - tx0) / 6;
YRS.forEach((y, i) => text(y, { step: 1, x: tx0 + i * tcw, y: 1.8, w: tcw, h: 0.26, fontSize: 11, bold: true, color: i === 0 ? LAMP : MUTED, align: "center" }));
shape(pres.ShapeType.line, { step: 1, x: tx0, y: 2.12, w: 12.73 - tx0, h: 0, line: { color: HEX.line, width: 1 } });
const lanes = [
  ["Product", [[0, 1, "Prototype: 2 of 3 primitives built"], [1, 1, "Pilot SDK; build Merchant Echo"], [2, 1, "Live bank risk feed (DPIP)"], [3, 2, "Multi-bank registry and evidence API"], [5, 1, "Outlet credential every bank reads"]]],
  ["Go-to-market", [[1, 1, "Mangaluru: 500 outlets, 1 bank, 3 issuers"], [2, 1, "Karnataka: 10k outlets"], [3, 1, "4 states: 40k outlets"], [4, 2, "National via acquirers: 1–1.5 lakh outlets a year"]]],
  ["Regulatory and partners", [[0, 1, "Apply to RBIH / RBI Sandbox"], [1, 1, "RBI liability rules (Jan) · DPDP duties (May)"], [2, 1, "CERT-In empanelled audit"], [3, 3, "Work with NPCI on a rule for third-party payee checks in UPI apps"]]],
];
lanes.forEach(([nme, items], li) => {
  const y = 2.3 + li * 0.85;
  text(nme, { step: 2 + li, x: 0.6, y: y + 0.17, w: 1.5, h: 0.4, fontSize: 10.5, bold: true });
  items.forEach(([c0, span, t]) => card(tx0 + c0 * tcw + 0.04, y, span * tcw - 0.08, 0.7, t,
    { step: 2 + li, label: "lane", fontSize: 9, valign: "middle", margin: [3, 7, 3, 7], lineColor: c0 === 1 && li === 1 ? HEX.lamp : undefined }));
});
const todayX = tx0 + tcw * 0.92;
shape(pres.ShapeType.line, { step: 2, x: todayX, y: 2.05, w: 0, h: 2.65, line: { color: HEX.lamp, width: 1.5, dashType: "sysDot" } });
text("today", { step: 2, x: todayX - 0.4, y: 4.72, w: 0.8, h: 0.2, fontSize: 8, color: LAMP, align: "center" });
text("HOW IT COMPOUNDS", { step: 5, x: 0.6, y: 5.05, w: 4, h: 0.22, fontSize: 9, bold: true, color: MUTED, charSpacing: 1 });
["Issuers vouch", "Outlets get plates", "Payers see verdicts", "Banks get evidence"].forEach((t, i) => {
  shape(pres.ShapeType.chevron, { step: 5, label: "chev", x: 0.6 + i * 1.17, y: 5.38, w: 1.2, h: 0.62, fill: { color: i === 3 ? HEX.lamp : HEX.card }, line: { color: HEX.line, width: 0.75 } });
  text(t, { step: 5, x: 0.83 + i * 1.17, y: 5.4, w: 0.8, h: 0.58, fontSize: 8.5, bold: true, align: "center", valign: "middle", color: i === 3 ? HEX.obs : INK });
});
text("More banks asking means more issuers vouching.", { step: 5, x: 0.6, y: 6.08, w: 4.7, h: 0.25, fontSize: 9, color: MUTED });
card(5.45, 5.05, 3.65, 1.35, [head("THE ASK · ₹15 LAKH"), { text: "A 6-month Mangaluru pilot: 500 outlets, 3 issuers, 1 bank. Use: plates and field onboarding 40%, security audit and DPDP 25%, team 20%, cloud and voice 15% (A).", options: { fontSize: 9.5 } }],
  { step: 6, label: "ask", lineColor: HEX.lamp });
card(9.25, 5.05, 3.48, 1.35, [head("BEST CASE, 2031"), { text: "3.3 lakh outlets vouched a year and ₹30 cr revenue (optimistic case): the place layer UPI lacks today, run as shared infrastructure.", options: { fontSize: 9.5 } }],
  { step: 6, label: "vision" });
text("UPI made paying instant. We show who stands behind the payee, before the PIN.", { step: 7, x: 0.6, y: 6.5, w: 12.1, h: 0.4, fontFace: "Georgia", fontSize: 17, italic: true, color: LAMP });
sources("Roadmap and targets are our plan (A); outlet numbers match the model on slide 7. Regulatory dates: RBI/2026-27/167 (1 Jan 2027); DPDP Rules (13 May 2027).");
S.addNotes(`[8:45–10:00] Roadmap and vision, then the ask.

Three lanes.
Product: today the prototype runs two of the three primitives. In 2027 we ship the pilot SDK and build Merchant Echo only if pilot data supports it. In 2028 we take a live bank risk feed, ideally from DPIP. From 2029, a registry shared by several banks and an evidence API; by 2031, one outlet credential every bank can read.
Go-to-market: Mangaluru first, with 500 outlets, one bank and three issuers. Then Karnataka at 10,000 outlets, four states at 40,000, and national through acquirers at 1 to 1.5 lakh outlets a year. These match the model.
Regulatory: apply to the RBIH or RBI sandbox now. 2027 brings RBI's liability rules in January and DPDP duties in May. A CERT-In empanelled audit in 2028. And the long one: working with NPCI on a rule that lets third-party payee checks run inside UPI apps.

How it compounds: issuers vouch, outlets get plates, payers see verdicts, banks get evidence, and when more banks ask for evidence, more issuers join.

The ask: ₹15 lakh for a six-month pilot in Mangaluru. Plates and field onboarding 40%, security audit and DPDP readiness 25%, team 20%, cloud and voice 15%.
Best case: by 2031, 3.3 lakh outlets vouched a year and about ₹30 crore revenue in the optimistic case, as shared infrastructure for UPI.

Close: "UPI made paying instant. We show who stands behind the payee, before the PIN." Then take questions.`);

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})();
