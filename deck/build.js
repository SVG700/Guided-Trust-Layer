// Guided Trust Layer: 8-slide investor deck, visual-first. Detail lives in the speaker notes (notes.js).
// Run: NODE_PATH="$PWD/node_modules" node build.js && python3 animate.py GuidedTrustLayer-Investor-Deck.pptx
// Art: node art/make.js. Shapes named "aN_..." fade in at build step N. Charts are drawn with shapes: Keynote drops native pptx charts.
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
const INK = C.background1, LAMP = C.accent1, OK = C.accent3, WARN = C.accent4, STOP = C.accent5, UNV = C.accent6;
const HEX = { lamp: "FF8A3D", glow: "FFAE66", deep: "C4561C", chalk: "F6F2EA", obs: "0B0A09", muted: "A39A8F", dim: "6E675F", card: "16130F", line: "3B342D", grid: "2A2520", ok: "4ADE80", warn: "FFC53D", stop: "FF6B6B", unv: "B6BDD6", soft: "D9D3CA" };
const MUTED = HEX.muted;

for (const k of ["a", "b", "c"]) {
  pres.defineSlideMaster({
    title: "GTL_" + k.toUpperCase(),
    background: { path: `assets/bg-${k}.jpg` },
    objects: [
      { placeholder: { options: { name: "kicker", type: "body", x: 0.6, y: 0.4, w: 9.5, h: 0.28, fontFace: "Arial", fontSize: 10.5, bold: true, color: LAMP, charSpacing: 2, margin: 0, valign: "top" }, text: "" } },
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.72, w: 12.1, h: 0.75, fontFace: "Georgia", fontSize: 30, color: INK, margin: 0, valign: "top", align: "left" }, text: "" } },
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
function shape(type, o = {}) { const { step = 0, label = "shape", ...rest } = o; S.addShape(type, { objectName: nm(step, label), ...rest }); }
function img(file, x, y, w, h, o = {}) { const { step = 0, label = "img", ...rest } = o; S.addImage({ path: file, x, y, w, h, objectName: nm(step, label), ...rest }); }
const icon = (k, x, y, s, o = {}) => img(`assets/art/i-${k}${o.v ? "-" + o.v : ""}.png`, x, y, s, s, { step: o.step, label: "icon" });
function card(x, y, w, h, runs, o = {}) {
  const { step = 0, label = "card", dash = false, lineColor, fill, ...rest } = o;
  // Margins are written CSS-style [top, right, bottom, left]; pptxgenjs reads [left, right, bottom, top].
  const m = rest.margin || [7, 9, 7, 9]; delete rest.margin;
  S.addText(runs, { isTextBox: true, shape: pres.ShapeType.roundRect, rectRadius: 0.08, x, y, w, h,
    fill: fill || { color: HEX.card, transparency: 12 }, line: { color: lineColor || HEX.line, width: lineColor ? 1.25 : 0.75, ...(dash ? { dashType: "dash" } : {}) },
    margin: [m[3], m[1], m[2], m[0]], fontFace: "Arial", fontSize: 11, color: INK, valign: "top", objectName: nm(step, label), ...rest });
}
// A straight connector between two points, arrowhead at the second.
function link(x1, y1, x2, y2, o = {}) {
  const { step = 0, color = MUTED, dash = false, width = 1.25, arrow = true } = o;
  shape(pres.ShapeType.line, { step, label: "link", x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 0.001, h: Math.abs(y2 - y1) || 0.001,
    flipH: x2 < x1, flipV: y2 < y1, line: { color, width, ...(arrow ? { endArrowType: "triangle" } : {}), ...(dash ? { dashType: "dash" } : {}) } });
}
const small = (t, x, y, w, o = {}) => text(t, { x, y, w, h: o.h || 0.24, fontSize: o.size || 9, bold: o.bold !== false, color: o.color || MUTED, charSpacing: 1, ...o });
function sources(t) { text("Sources: " + t, { x: 1.0, y: 6.99, w: 11.0, h: 0.3, fontSize: 7, color: HEX.dim, label: "sources" }); }
function slide(layout, section, kicker, title) {
  pres.addSection({ title: section });
  S = pres.addSlide({ masterName: "GTL_" + layout, sectionTitle: section });
  S.addText(kicker, { placeholder: "kicker" });
  S.addText(title, { placeholder: "title" });
}
const B = M.base, fmt = (a) => a.map((v) => v.toFixed(2)).join(", "), cr = (v) => (v < 0 ? "−" : "") + "₹" + Math.abs(v).toFixed(2) + " cr";
const NOTES = require("./notes")({ M, B, fmt, cr });

// ───────── 1. Problem ─────────
slide("A", "Problem", "01 · THE PROBLEM", "824 million payments a day. One name before the PIN.");
img("assets/lockup.png", 10.73, 0.36, 2.0, 0.3, { label: "lockup" });
img("assets/art/hero-gap.png", 0.4, 1.75, 7.7, 4.11, { step: 1, label: "hero" });
text([{ text: "The gap  ", options: { bold: true, color: LAMP } }, { text: "A verified name proves who owns the account, not that it belongs at this counter.", options: {} }],
  { step: 2, x: 0.6, y: 6.05, w: 7.4, h: 0.6, fontSize: 14 });
[["24.72 bn", "UPI payments in November 2026", INK], ["1.01 bn", "QR codes on counters", INK], ["₹805 cr", "UPI fraud, Apr–Nov FY26", LAMP]].forEach(([big, lab, col], i) =>
  text([{ text: big, options: { fontFace: "Georgia", fontSize: 38, color: col, breakLine: true } }, { text: lab, options: { fontSize: 11, color: MUTED } }],
    { step: 3, x: 8.75, y: 1.8 + i * 1.08, w: 4.0, h: 1.0 }));
small("FRAUD CASES PER MONTH (LAKH)", 8.75, 5.12, 3.4, { step: 4, size: 8.5 });
const fz = 6.5, fs = 0.95 / 1.33;
[["FY24", 1.12], ["FY25", 1.05], ["FY26", 1.33]].forEach(([l, v], i) => {
  const x = 8.8 + i * 0.95, hot = i === 2;
  shape(pres.ShapeType.rect, { step: 4, label: "bar", x, y: fz - v * fs, w: 0.62, h: v * fs, fill: { color: hot ? HEX.lamp : HEX.dim } });
  text(v.toFixed(2), { step: 4, x: x - 0.15, y: fz - v * fs - 0.26, w: 0.92, h: 0.22, fontSize: 10, bold: true, align: "center", color: hot ? LAMP : INK });
  text(l, { step: 4, x: x - 0.15, y: fz + 0.05, w: 0.92, h: 0.2, fontSize: 8.5, align: "center", color: MUTED });
});
text([{ text: "+27%", options: { fontFace: "Georgia", fontSize: 24, color: LAMP, breakLine: true } }, { text: "on FY25", options: { fontSize: 9, color: MUTED } }],
  { step: 4, x: 11.75, y: 5.55, w: 1.0, h: 0.75 });
sources("NPCI via Business Today & Inc42 (1 Dec 2026); RBI Payment System Indicators (Oct 2026); Lok Sabha Q.2481 (15 Dec 2025). FY26 = Apr–Nov. Illustration: our own; the QR is decorative.");
S.addNotes(NOTES[0]);

// ───────── 2. Product & architecture ─────────
slide("B", "Solution", "02 · THE PRODUCT & ITS ARCHITECTURE", "Three checks. One verdict. Before the PIN.");
const ph = 4.75, pw = ph * 0.56;
img("assets/art/phone-caution.png", 0.25, 1.95, pw, ph, { step: 2, rotate: -7, label: "phone" });
img("assets/art/phone-stop.png", 3.05, 1.95, pw, ph, { step: 2, rotate: 7, label: "phone" });
img("assets/art/phone-verified.png", 1.6, 1.62, 5.35 * 0.56, 5.35, { step: 1, label: "phone" });
const ax = 6.35, aw = 12.73 - ax;
card(ax, 5.5, aw, 0.68, [{ text: "UPI rails  ", options: { bold: true } }, { text: "NPCI and banks, unchanged. We never see the PIN or touch funds.", options: { color: MUTED, fontSize: 10.5 } }],
  { step: 3, label: "rails", valign: "middle", margin: [4, 12, 4, 52] });
icon("bank", ax + 0.12, 5.6, 0.48, { step: 3 });
shape(pres.ShapeType.roundRect, { step: 4, label: "layer", x: ax, y: 2.7, w: aw, h: 2.62, rectRadius: 0.1, fill: { color: HEX.lamp, transparency: 92 }, line: { color: HEX.lamp, width: 1.25 } });
img("assets/symbol.png", ax + 0.18, 2.84, 0.26, 0.26, { step: 4, label: "sym" });
small("GUIDED TRUST LAYER", ax + 0.52, 2.86, 3, { step: 4, color: LAMP, size: 10 });
const mods = [["envelope", "Intent Envelope", "BUILT", OK], ["pin", "Place-Anchored Registry", "BUILT", OK], ["waves", "Merchant Echo", "PROPOSED", WARN], ["shield", "Bank risk signals", "PARTNER", WARN]];
const mw = (aw - 0.3 - 3 * 0.1) / 4;
mods.forEach(([ic, t, st, col], i) => {
  const x = ax + 0.15 + i * (mw + 0.1), dash = i >= 2;
  card(x, 3.25, mw, 1.38, [{ text: t, options: { bold: true, fontSize: 11, breakLine: true } }, { text: st, options: { fontSize: 8, bold: true, color: col, charSpacing: 1 } }],
    { step: 4, label: "module", dash, margin: [46, 8, 6, 8], align: "center" });
  icon(ic, x + mw / 2 - 0.21, 3.36, 0.42, { step: 4, v: "lamp" });
});
[["Verified", OK], ["Caution", WARN], ["Stop", STOP], ["Unverified", UNV]].forEach(([t, c], i) => {
  shape(pres.ShapeType.ellipse, { step: 5, label: "dot", x: ax + 0.35 + i * 1.5, y: 4.85, w: 0.16, h: 0.16, fill: { color: c } });
  text(t, { step: 5, x: ax + 0.58 + i * 1.5, y: 4.8, w: 1.1, h: 0.26, fontSize: 11, color: c, bold: true });
});
card(ax, 1.78, aw, 0.68, [{ text: "Payer's UPI app  ", options: { bold: true } }, { text: "with our SDK; location is checked on the phone", options: { color: MUTED, fontSize: 10.5 } }],
  { step: 6, label: "app", valign: "middle", margin: [4, 12, 4, 52] });
icon("phone", ax + 0.12, 1.88, 0.48, { step: 6 });
link(ax + aw / 2, 2.46, ax + aw / 2, 2.7, { step: 6, color: HEX.lamp });
link(ax + aw / 2, 5.32, ax + aw / 2, 5.5, { step: 6, color: HEX.lamp });
[["seal", "Local issuers sign each outlet"], ["doc", "Every verdict becomes bank evidence"]].forEach(([ic, t], i) => {
  icon(ic, ax + i * 3.25, 6.33, 0.36, { step: 7, v: "lamp" });
  text(t, { step: 7, x: ax + 0.45 + i * 3.25, y: 6.38, w: 2.8, h: 0.3, fontSize: 10.5, color: HEX.soft });
});
sources("Real screens from the Guided Trust Layer prototype (Dec 2026, demo data). Merchant Echo is not built; bank risk signals are simulated pending a partner.");
S.addNotes(NOTES[1]);

// ───────── 3. Market ─────────
slide("C", "Market", "03 · MARKET OPPORTUNITY", "₹1,235 cr to check every shop payment. Year 5 needs about 1%.");
shape(pres.ShapeType.ellipse, { step: 1, label: "tam", x: 0.45, y: 1.8, w: 4.7, h: 4.7, fill: { color: HEX.lamp, transparency: 90 }, line: { color: HEX.lamp, width: 1 } });
text([{ text: "TAM", options: { fontSize: 10, bold: true, color: LAMP, breakLine: true, charSpacing: 2 } }, { text: "₹1,235 cr", options: { fontFace: "Georgia", fontSize: 28 } }], { step: 1, x: 1.3, y: 2.15, w: 3.0, h: 0.9, align: "center" });
shape(pres.ShapeType.ellipse, { step: 2, label: "sam", x: 1.3, y: 3.55, w: 2.95, h: 2.95, fill: { color: HEX.lamp, transparency: 74 }, line: { color: HEX.lamp, width: 1 } });
text([{ text: "SAM", options: { fontSize: 10, bold: true, color: LAMP, breakLine: true, charSpacing: 2 } }, { text: "₹300 cr", options: { fontFace: "Georgia", fontSize: 22 } }], { step: 2, x: 1.8, y: 3.85, w: 2.0, h: 0.8, align: "center" });
shape(pres.ShapeType.ellipse, { step: 3, label: "som", x: 2.1, y: 5.15, w: 1.35, h: 1.35, fill: { color: HEX.lamp }, line: { color: HEX.glow, width: 1.5 } });
text([{ text: `₹${Math.round(B.rev[4])} cr`, options: { fontFace: "Georgia", fontSize: 18, breakLine: true } }, { text: "SOM · Year 5", options: { fontSize: 8, bold: true } }], { step: 3, x: 2.1, y: 5.5, w: 1.35, h: 0.6, align: "center", color: HEX.obs });
small("BOTTOM-UP", 5.75, 1.85, 3, { step: 4, color: LAMP });
const eq = [["187 bn", "payments a year"], ["×"], ["₹0.05", "per check"], ["+"], ["60 M", "shops"], ["×"], ["₹150", "once, over 3 yrs"], ["="], ["₹1,235 cr", "TAM"]];
let ex = 5.75;
eq.forEach(([big, lab]) => {
  if (!lab) { text(big, { step: 4, x: ex, y: 2.38, w: 0.3, h: 0.5, fontSize: 20, color: MUTED, align: "center" }); ex += 0.3; return; }
  const hot = lab === "TAM", w = hot ? 1.38 : 1.1;
  card(ex, 2.2, w, 1.05, [{ text: big, options: { fontFace: "Georgia", fontSize: hot ? 19 : 18, color: hot ? LAMP : INK, breakLine: true } }, { text: lab, options: { fontSize: 8.5, color: MUTED } }],
    { step: 4, label: "eq", align: "center", valign: "middle", margin: [4, 4, 4, 4], lineColor: hot ? HEX.lamp : undefined });
  ex += w;
});
small("TOP-DOWN", 5.75, 3.7, 3, { step: 5, color: LAMP });
[["₹8,900 cr", "India fraud detection & prevention, 2026", 6.95, 75], ["₹4,000 cr", "linked to digital payments (A)", 4.7, 55], ["₹1,000 cr", "spent before authorisation (A)", 3.95, 0]].forEach(([big, lab, w, tr], i) => {
  card(5.75, 4.05 + i * 0.62, w, 0.52, [{ text: big + "   ", options: { fontFace: "Georgia", fontSize: 15, color: i === 2 ? HEX.obs : INK } }, { text: lab, options: { fontSize: 9, color: i === 2 ? HEX.obs : MUTED } }],
    { step: 5, label: "funnel", valign: "middle", margin: [2, 10, 2, 10], fill: { color: HEX.lamp, transparency: tr }, lineColor: HEX.lamp });
});
text([{ text: "≈ bottom-up  ", options: { bold: true, color: OK } }, { text: "two methods, same order of size", options: { color: MUTED } }], { step: 5, x: 9.85, y: 5.4, w: 2.9, h: 0.5, fontSize: 10 });
link(5.8, 6.55, 6.9, 6.2, { step: 6, color: HEX.lamp, width: 2 });
text([{ text: "242 bn → 651 bn ", options: { fontFace: "Georgia", fontSize: 16 } }, { text: "UPI transactions, FY26 → FY31 (PwC, 22% a year)", options: { fontSize: 10, color: MUTED } }],
  { step: 6, x: 7.05, y: 6.2, w: 5.7, h: 0.4 });
sources("NPCI Nov 2026 run-rate × 63% merchant share; NPCI CEO, 60 M+ merchants (Inc42, Sep 2026); MarketsandMarkets India FDP 2026 (US$989.6 M, 22.4% CAGR) at ₹90/US$; PwC Payments Handbook 2026–31. (A) = our assumption.");
S.addNotes(NOTES[2]);

// ───────── 4. Business model & competition ─────────
slide("A", "Business model", "04 · BUSINESS MODEL & COMPETITION", "Banks pay per check. Payers and shops pay nothing.");
const cx = 3.55, cy = 4.2;
shape(pres.ShapeType.ellipse, { step: 1, label: "core", x: cx - 0.72, y: cy - 0.72, w: 1.44, h: 1.44, fill: { color: HEX.obs }, line: { color: HEX.lamp, width: 2 } });
img("assets/symbol.png", cx - 0.36, cy - 0.36, 0.72, 0.72, { step: 1, label: "core" });
const nodes = [
  ["bank", "Payer banks", "₹0.035–0.05 a check", 1.15, 2.6, true],
  ["seal", "Local issuers", "vouch for each shop · earn ₹50", 5.95, 2.6, "trust"],
  ["terminal", "Acquirers", "₹150 per outlet", 1.15, 5.7, true],
  ["shop", "Shops", "free: plate + alerts", 5.95, 5.7, false],
  ["person", "Payers", "free: the verdict", 3.55, 2.05, false],
];
nodes.forEach(([ic, t, money, x, y, pays]) => {
  shape(pres.ShapeType.ellipse, { step: 1, label: "node", x: x - 0.36, y: y - 0.36, w: 0.72, h: 0.72, fill: { color: HEX.card }, line: { color: pays === "trust" ? HEX.ok : pays ? HEX.lamp : HEX.line, width: 1 } });
  icon(ic, x - 0.22, y - 0.22, 0.44, { step: 1 });
  const below = y > cy, lx = x - 1.1, ly = below ? y + 0.42 : y - 0.98;
  if (y < 2.2) text([{ text: t, options: { bold: true, breakLine: true } }, { text: money, options: { fontSize: 9.5, color: MUTED } }], { step: 2, x: x + 0.48, y: y - 0.25, w: 1.9, h: 0.55, fontSize: 11 });
  else text([{ text: t, options: { bold: true, breakLine: true } }, { text: money, options: { fontSize: 9.5, color: pays === "trust" ? HEX.ok : pays ? LAMP : MUTED } }], { step: 2, x: lx, y: ly, w: 2.2, h: 0.55, fontSize: 11, align: "center" });
  const dx = cx - x, dy = cy - y, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
  if (pays === "trust") link(x + ux * 0.42, y + uy * 0.42, cx - ux * 0.78, cy - uy * 0.78, { step: 2, color: HEX.ok, width: 1.75 });
  else if (pays) link(x + ux * 0.42, y + uy * 0.42, cx - ux * 0.78, cy - uy * 0.78, { step: 2, color: HEX.lamp, width: 1.75 });
  else link(cx - ux * 0.78, cy - uy * 0.78, x + ux * 0.42, y + uy * 0.42, { step: 2, color: MUTED, dash: true });
});
// What the issuer actually hands over, beside its node.
text([{ text: "signs the shop's", options: { breakLine: true } }, { text: "UPI ID + plate + place" }], { step: 2, x: 6.4, y: 2.68, w: 1.3, h: 0.36, fontSize: 8.5, color: HEX.ok });
text([{ text: "→ ", options: { color: LAMP, bold: true } }, { text: "money in     ", options: { color: MUTED } }, { text: "→ ", options: { color: HEX.ok, bold: true } }, { text: "trust in     ", options: { color: MUTED } }, { text: "⇢ ", options: { color: MUTED, bold: true } }, { text: "value out, free", options: { color: MUTED } }],
  { step: 2, x: 1.75, y: 6.72, w: 3.6, h: 0.22, fontSize: 9, align: "center" });
const px0 = 7.75, px1 = 12.55, py0 = 2.05, py1 = 5.85, pcx = (px0 + px1) / 2, pcy = (py0 + py1) / 2;
small("WHO ACTS WHERE", 7.5, 1.78, 3, { step: 3 });
link(px0, pcy, px1, pcy, { step: 3, color: HEX.line, arrow: false, width: 1 });
link(pcx, py0, pcx, py1, { step: 3, color: HEX.line, arrow: false, width: 1 });
text("vouches at a place ↑", { step: 3, x: pcx + 0.08, y: py0 - 0.02, w: 2, h: 0.2, fontSize: 8.5, color: MUTED });
text("↓ flags risky accounts", { step: 3, x: pcx + 0.08, y: py1 - 0.2, w: 2, h: 0.2, fontSize: 8.5, color: MUTED });
text("← after payment", { step: 3, x: px0, y: pcy + 0.06, w: 1.6, h: 0.2, fontSize: 8.5, color: MUTED });
text("before the PIN →", { step: 3, x: px1 - 1.6, y: pcy + 0.06, w: 1.6, h: 0.2, fontSize: 8.5, color: MUTED, align: "right" });
[["Bank fraud engines", 0.03, 0.85], ["MuleHunter.AI · DPIP", 0.12, 0.66], ["KYC / KYB vendors", 0.04, 0.3], ["Soundboxes", 0.08, 0.12], ["DoT FRI warnings", 0.6, 0.86], ["Verified payee name", 0.6, 0.64]].forEach(([t, fx, fy]) => {
  const x = px0 + fx * (px1 - px0), y = py0 + fy * (py1 - py0);
  shape(pres.ShapeType.ellipse, { step: 3, label: "player", x, y, w: 0.13, h: 0.13, fill: { color: HEX.muted } });
  text(t, { step: 3, x: x + 0.19, y: y - 0.04, w: 1.8, h: 0.22, fontSize: 9, color: HEX.soft });
});
const gx = px0 + 0.64 * (px1 - px0), gy = py0 + 0.1 * (py1 - py0);
shape(pres.ShapeType.ellipse, { step: 4, label: "gtlhalo", x: gx - 0.17, y: gy - 0.17, w: 0.62, h: 0.62, fill: { color: HEX.lamp, transparency: 75 }, line: { color: HEX.lamp, width: 0 } });
shape(pres.ShapeType.ellipse, { step: 4, label: "gtl", x: gx, y: gy, w: 0.28, h: 0.28, fill: { color: HEX.lamp } });
text("Guided Trust Layer", { step: 4, x: gx + 0.52, y: gy + 0.01, w: 1.7, h: 0.26, fontSize: 11, bold: true, color: LAMP });
text([{ text: "Biggest threat  ", options: { bold: true, color: LAMP } }, { text: "NPCI or a big app builds it. Our answer: be the registry they plug into.", options: { color: HEX.soft } }],
  { step: 5, x: 7.5, y: 6.15, w: 5.25, h: 0.55, fontSize: 10 });
sources("NPCI OC-101A (verified payee name); DoT FRI (May 2025); RBIH MuleHunter.AI; NPCI offers acquirers up to ~₹300 per QR, conditional (Inc42). Pricing is our assumption (A); map placement is our judgement.");
S.addNotes(NOTES[3]);

// ───────── 5. Strategy: Porter, regulation, PESTEL ─────────
slide("B", "Strategy", "05 · INDUSTRY FORCES, REGULATION & PESTEL", "Powerful buyers. Regulation moving our way.");
const rcx = 2.85, rcy = 3.9, R = 1.35;
const forces = [["Buyer power", 4, "High"], ["New entrants", 4, "High"], ["Substitutes", 3, "Medium"], ["Rivalry", 3, "Medium"], ["Supplier power", 2, "Low"]];
const ang = (i) => (-90 + i * 72) * Math.PI / 180;
const poly = (r, o) => shape(pres.ShapeType.custGeom, { ...o, x: rcx - R, y: rcy - R, w: 2 * R, h: 2 * R,
  points: [...forces.map((_, i) => ({ x: R + r(i) * Math.cos(ang(i)), y: R + r(i) * Math.sin(ang(i)) })), { close: true }] });
small("PORTER'S FIVE FORCES", 0.6, 1.78, 3, { step: 1 });
for (let l = 1; l <= 5; l++) poly(() => R * l / 5, { step: 1, label: "grid", line: { color: l === 5 ? HEX.dim : HEX.grid, width: 0.75 } });
forces.forEach(([f, lvl, w], i) => {
  link(rcx, rcy, rcx + R * Math.cos(ang(i)), rcy + R * Math.sin(ang(i)), { step: 1, color: HEX.grid, arrow: false, width: 0.75 });
  const lx = rcx + (R + 0.42) * Math.cos(ang(i)), ly = rcy + (R + 0.32) * Math.sin(ang(i));
  text([{ text: f, options: { bold: true, breakLine: true } }, { text: w, options: { fontSize: 9, color: lvl >= 4 ? LAMP : MUTED } }],
    { step: 1, x: lx - 0.85, y: ly - 0.22, w: 1.7, h: 0.45, fontSize: 10.5, align: "center" });
});
poly((i) => R * forces[i][1] / 5, { step: 2, label: "force", fill: { color: HEX.lamp, transparency: 55 }, line: { color: HEX.lamp, width: 2 } });
const gcx = 7.6, gcy = 3.9, RR = [0.75, 1.3, 1.8];
small("REGULATION, BY HOW IT REACHES US", 5.6, 1.78, 4.5, { step: 3 });
[[RR[2], 92, "TAILWINDS"], [RR[1], 82, "VIA BANK CONTRACTS"], [RR[0], 60, "DIRECT"]].forEach(([r, tr, lab], i) => {
  shape(pres.ShapeType.ellipse, { step: 3, label: "ring", x: gcx - r, y: gcy - r, w: 2 * r, h: 2 * r, fill: { color: HEX.lamp, transparency: tr }, line: { color: HEX.lamp, width: 0.75 } });
  text(lab, { step: 3, x: gcx - 1.2, y: i === 2 ? gcy - 0.12 : gcy - r + 0.12, w: 2.4, h: 0.22, fontSize: 8.5, bold: true, charSpacing: 1, align: "center", color: i === 2 ? HEX.obs : LAMP });
});
const regs = [["Direct", "CERT-In 6-hour incident reports · DPDP duties from May 2027"], ["Via bank contracts", "RBI outsourcing (2025) · payment security (2026) · NPCI vendor rules"],
  ["Tailwinds", "From Jan 2027 banks must prove payer negligence, such as ignoring a clear warning: our signed record shows the warning was given"]];
regs.forEach(([h, b], i) => {
  const y = 2.35 + i * 1.02;
  link(gcx + RR[i] * 0.75, gcy + RR[i] * (i - 1) * 0.35, 9.95, y + 0.2, { step: 4, color: HEX.dim, arrow: false, width: 0.75 });
  text([{ text: h, options: { bold: true, color: LAMP, breakLine: true } }, { text: b, options: { color: HEX.soft } }], { step: 4, x: 10.0, y, w: 2.75, h: 0.9, fontSize: 9.5 });
});
const pe = [["flag", "P", "Government anti-fraud push"], ["rupee", "E", "0.4% MDR to fund security"], ["people", "S", "55 crore users, many languages"], ["chip", "T", "Signed QR fields, on-phone GPS"], ["leaf", "E", "One plate, no new hardware"], ["scale", "L", "DPDP and liability rules, 2027"]];
small("PESTEL", 0.6, 5.72, 2, { step: 5 });
pe.forEach(([ic, L, t], i) => {
  const x = 0.6 + i * 2.03;
  card(x, 6.0, 1.95, 0.78, [{ text: t, options: { fontSize: 9.5 } }], { step: 5, label: "pestel", valign: "middle", margin: [3, 6, 3, 58] });
  icon(ic, x + 0.1, 6.21, 0.36, { step: 5, v: "lamp" });
  text(L, { step: 5, x: x + 0.48, y: 6.18, w: 0.3, h: 0.4, fontFace: "Georgia", fontSize: 18, color: LAMP });
});
sources("DoT FRI launch statement (90%+ volume on three apps); RBI outsourcing directions (Nov 2025); RBI DPSC Directions 2026; RBI/2026-27/167; DPDP Rules (Nov 2025); CERT-In (Apr 2022); NPCI CEO on MDR (Inc42, Sep 2026). Not legal advice.");
S.addNotes(NOTES[4]);

// ───────── 6. Feasibility & risk ─────────
slide("C", "Feasibility", "06 · FEASIBILITY, RISK & PITFALLS", "Two of three primitives run today. The rest has named partners.");
small("AVOIDING PRODUCT PITFALLS", 0.6, 1.72, 4, { step: 1 });
const bkx = 0.35, bky = 1.95, bks = 4.0 / 800;
img("assets/art/bucket.png", bkx, bky, 4.0, 4.0, { step: 1, label: "bucket" });
text("Payer trust and pilot data", { step: 1, x: bkx + 1.1, y: bky + 470 * bks - 0.25, w: 1.8, h: 0.5, fontSize: 11, bold: true, align: "center", color: HEX.soft });
[["Over-engineering", "ship three primitives, nothing more", 760, 470], ["Ignoring compliance", "no PIN, no funds, location stays on phone", 735, 610], ["Skipping validation", "500-outlet pilot with go / no-go gates", 705, 745]].forEach(([l, p, ex, ey], i) => {
  const x = bkx + ex * bks + 0.12, y = bky + ey * bks - 0.32;
  text([{ text: l, options: { bold: true, color: STOP, breakLine: true } }, { text: "Plug: " + p, options: { fontSize: 9.5, color: HEX.soft } }], { step: 2 + i, x, y, w: 2.55, h: 0.55, fontSize: 11 });
});
text([{ text: "Pilot gates  ", options: { bold: true, color: LAMP } }, { text: "verdict in under 2 s for 80% of scans · 60% of plates still up at 90 days · fewer disputes at the bank", options: { color: HEX.soft } }],
  { step: 5, x: 0.6, y: 6.15, w: 6.2, h: 0.55, fontSize: 10 });
small("HOW FAR EACH PIECE IS", 7.1, 1.72, 4, { step: 6 });
const stairs = [["BUILT TODAY", OK, HEX.ok, "Envelope, registry,\nsigned spoken verdict"], ["NEEDS A PARTNER", WARN, HEX.warn, "SDK in a UPI app,\nlive bank risk feed"], ["NEEDS NPCI OR RBI", LAMP, HEX.lamp, "A rule for third-party\npayee checks"], ["LONG-TERM", UNV, HEX.unv, "One credential\nevery bank reads"]];
stairs.forEach(([t, col, hex, items], i) => {
  const x = 7.1 + i * 1.42, h = 0.38 + i * 0.36, top = 4.45 - h;
  shape(pres.ShapeType.rect, { step: 6, label: "stair", x, y: top, w: 1.34, h, fill: { color: hex, transparency: 72 }, line: { color: hex, width: 1 } });
  text(String(i + 1), { step: 6, x, y: top + 0.06, w: 1.34, h: 0.3, fontFace: "Georgia", fontSize: 16, color: col, align: "center" });
  text([{ text: t, options: { bold: true, color: col, fontSize: 8.5, breakLine: true, charSpacing: 1 } }, { text: items, options: { fontSize: 9, color: HEX.soft } }], { step: 6, x, y: top - 0.82, w: 1.4, h: 0.78 });
});
small("RISKS · LIKELIHOOD × IMPACT", 7.1, 4.72, 4, { step: 7 });
const mx = 7.45, my = 5.02, mcw = 0.58, mch = 0.4;
for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
  const sev = r + c;
  shape(pres.ShapeType.rect, { step: 7, label: "cell", x: mx + c * mcw, y: my + (2 - r) * mch, w: mcw - 0.04, h: mch - 0.04, fill: { color: sev >= 3 ? HEX.stop : sev === 2 ? HEX.warn : HEX.ok, transparency: 78 } });
}
text("impact", { step: 7, x: 6.85, y: 5.52, w: 0.8, h: 0.2, fontSize: 8, color: MUTED, rotate: 270, align: "center" });
text("likelihood →", { step: 7, x: mx, y: my + 3 * mch + 0.01, w: 3 * mcw, h: 0.2, fontSize: 8, color: MUTED, align: "center" });
const risks = [["Platform builds it", "be its registry", 1, 2], ["Slow bank sales", "RBIH sandbox", 2, 1], ["Small tickets", "sell dispute savings", 2, 1], ["GPS spoofing", "plate + signature", 0, 2], ["Warning fatigue", "one colour, spoken", 1, 1], ["Compliance cost", "built in", 1, 0]];
const seen = {};
risks.forEach(([t, m, c, r], i) => {
  const k = c + "," + r, off = (seen[k] = (seen[k] || 0) + 1) - 1, x = mx + c * mcw + 0.06 + off * 0.25, y = my + (2 - r) * mch + 0.07;
  shape(pres.ShapeType.ellipse, { step: 7, label: "risk", x, y, w: 0.23, h: 0.23, fill: { color: HEX.obs }, line: { color: HEX.chalk, width: 0.75 } });
  text(String(i + 1), { step: 7, x, y: y + 0.03, w: 0.23, h: 0.18, fontSize: 8, bold: true, align: "center" });
  text([{ text: `${i + 1}  `, options: { bold: true, color: LAMP } }, { text: t, options: { bold: true } }, { text: "  →  " + m, options: { color: MUTED } }],
    { step: 7, x: 9.45, y: 4.98 + i * 0.27, w: 3.3, h: 0.25, fontSize: 9 });
});
sources("Prototype status (Dec 2026); RBI discussion paper (9 Apr 2026): ₹10k+ payments are ~98.5% of fraud value; no NPCI category yet for third-party payee checks. Pilot gates are our targets (A).");
S.addNotes(NOTES[5]);

// ───────── 7. Financials & valuation ─────────
slide("A", "Financials", "07 · FINANCIAL PROJECTIONS & VALUATION", `Break-even in 2029. ₹${Math.round(B.rev[4])} cr revenue by 2031.`);
small("BASE CASE, ₹ CRORE", 0.6, 1.78, 3, { step: 1 });
[["Revenue", HEX.lamp], ["Costs", HEX.dim], ["EBITDA", HEX.ok]].forEach(([t, c], i) => {
  shape(pres.ShapeType.rect, { step: 1, x: 4.6 + i * 0.95, y: 1.84, w: 0.13, h: 0.13, fill: { color: c } });
  text(t, { step: 1, x: 4.78 + i * 0.95, y: 1.8, w: 0.8, h: 0.22, fontSize: 9, color: MUTED });
});
const z = 5.65, ps = 3.3 / 13.5, gx0 = 1.0, gw = (7.3 - gx0) / 5;
[0, 5, 10].forEach((v) => {
  link(gx0, z - v * ps, 7.3, z - v * ps, { step: 1, color: v ? HEX.grid : HEX.line, width: v ? 0.5 : 1, arrow: false });
  text(String(v), { step: 1, x: 0.5, y: z - v * ps - 0.1, w: 0.4, h: 0.2, fontSize: 8.5, color: MUTED, align: "right" });
});
const pts = [];
M.YEARS.forEach((yr, i) => {
  const g = gx0 + i * gw;
  [[B.rev[i], HEX.lamp, 0.22], [B.cost[i], HEX.dim, 0.66]].forEach(([v, c, dx]) =>
    shape(pres.ShapeType.rect, { step: 1, label: "bar", x: g + dx, y: z - Math.max(v, 0) * ps, w: 0.42, h: Math.max(Math.abs(v) * ps, 0.01), fill: { color: c } }));
  text(B.rev[i].toFixed(1), { step: 1, x: g + 0.03, y: z - B.rev[i] * ps - 0.28, w: 0.8, h: 0.24, fontSize: 11, bold: true, color: LAMP, align: "center" });
  text(yr, { step: 1, x: g, y: z + 0.1, w: gw, h: 0.24, fontSize: 10.5, color: MUTED, align: "center" });
  pts.push([g + 0.64, z - B.ebitda[i] * ps]);
});
pts.forEach(([x, y], i) => { if (i) link(pts[i - 1][0], pts[i - 1][1], x, y, { step: 2, color: HEX.ok, width: 2.25, arrow: false }); });
pts.forEach(([x, y]) => shape(pres.ShapeType.ellipse, { step: 2, label: "edot", x: x - 0.07, y: y - 0.07, w: 0.14, h: 0.14, fill: { color: HEX.ok } }));
const bex = gx0 + 2 * gw + gw / 2 + 0.1;
link(bex, 2.4, bex, z, { step: 2, color: HEX.ok, dash: true, arrow: false, width: 1 });
text([{ text: "Break-even", options: { bold: true, color: OK, breakLine: true } }, { text: "2029", options: { fontFace: "Georgia", fontSize: 16 } }], { step: 2, x: bex - 1.3, y: 2.3, w: 1.2, h: 0.6, fontSize: 9.5, align: "right" });
[[`${B.gross[4]}%`, "gross margin"], ["₹0.005", "cost per check"], ["₹2.15 cr", "total raised to 2031"]].forEach(([b, l], i) =>
  text([{ text: b + "  ", options: { fontFace: "Georgia", fontSize: 18, color: INK } }, { text: l, options: { fontSize: 9.5, color: MUTED } }], { step: 3, x: 0.6 + i * 2.3, y: 6.25, w: 2.3, h: 0.45 }));
small("YEAR-5 REVENUE BY SCENARIO", 8.0, 1.78, 4.5, { step: 4 });
const sc = [["Conservative", M.conservative, HEX.dim], ["Base", B, HEX.lamp], ["Optimistic", M.optimistic, HEX.glow]];
const be = (s) => { const i = s.ebitda.findIndex((v) => v > 0); return i < 0 ? "no break-even by 2031" : "break-even " + M.YEARS[i]; };
sc.forEach(([t, s, c], i) => {
  const y = 2.12 + i * 0.5, w = 1.9 * s.rev[4] / 30;
  text(t, { step: 4, x: 8.0, y: y + 0.05, w: 1.15, h: 0.25, fontSize: 10, bold: t === "Base", color: t === "Base" ? LAMP : INK });
  shape(pres.ShapeType.rect, { step: 4, label: "sbar", x: 9.2, y, w, h: 0.34, fill: { color: c } });
  text([{ text: `₹${s.rev[4].toFixed(1)} cr  `, options: { bold: true } }, { text: be(s), options: { color: MUTED, fontSize: 8.5 } }], { step: 4, x: 9.28 + w, y: y + 0.06, w: 3.0, h: 0.25, fontSize: 10 });
});
small("VALUATION IN 2031, ₹ CRORE", 8.0, 3.85, 4.5, { step: 5 });
const vx0 = 9.2, vw = 3.45, vs = vw / 360, vrow = (i) => 4.2 + i * 0.5;
[0, 100, 200, 300].forEach((v) => { link(vx0 + v * vs, 4.12, vx0 + v * vs, 5.65, { step: 5, color: HEX.grid, arrow: false, width: 0.5 }); text(String(v), { step: 5, x: vx0 + v * vs - 0.3, y: 5.68, w: 0.6, h: 0.2, fontSize: 8, color: MUTED, align: "center" }); });
[["Revenue × 5–12", M.conservative.rev[4] * 5, M.optimistic.rev[4] * 12, HEX.lamp], ["Comps 9–14× ARR", B.rev[4] * 9, B.rev[4] * 14, HEX.glow], ["EBITDA × 20", B.ebitdaCross - 4, B.ebitdaCross + 4, HEX.ok]].forEach(([t, a, b, c], i) => {
  text(t, { step: 5, x: 8.0, y: vrow(i) + 0.05, w: 1.18, h: 0.25, fontSize: 9, color: HEX.soft });
  shape(pres.ShapeType.roundRect, { step: 5, label: "vbar", x: vx0 + a * vs, y: vrow(i), w: (b - a) * vs, h: 0.32, rectRadius: 0.05, fill: { color: c, transparency: 25 } });
});
const bxv = vx0 + B.val[4] * vs;
shape(pres.ShapeType.diamond, { step: 5, label: "base", x: bxv - 0.11, y: vrow(0) + 0.05, w: 0.22, h: 0.22, fill: { color: HEX.chalk } });
text([{ text: `₹${Math.round(B.val[4])} cr`, options: { fontFace: "Georgia", fontSize: 22, color: LAMP } }, { text: "  base case, 9× revenue", options: { fontSize: 9.5, color: MUTED } }], { step: 5, x: 8.0, y: 5.95, w: 4.75, h: 0.4 });
text([{ text: "Today  ", options: { bold: true, color: LAMP } }, { text: "₹15 L for 5–10% → ₹1.5–3 cr post-money", options: { color: HEX.soft } }], { step: 6, x: 8.0, y: 6.42, w: 4.75, h: 0.3, fontSize: 10 });
sources("Our five-year model (deck/model.js); every driver is an assumption (A). Comps: BioCatch / Permira (2024), Socure (Aug 2026), Paytm and PB Fintech FY26. Pre-tax, undiscounted.");
S.addNotes(NOTES[6]);

// ───────── 8. Roadmap & vision ─────────
slide("B", "Roadmap", "08 · ROADMAP & VISION", "From 500 shops in Mangaluru to UPI's outlet registry");
img("assets/lockup.png", 10.73, 0.36, 2.0, 0.3, { label: "lockup" });
const yx = (i) => 2.1 + i * 2.0, axY = 3.2;
link(0.9, axY, 12.7, axY, { step: 1, color: HEX.line, arrow: false, width: 1.5 });
["2026", "2027", "2028", "2029", "2030", "2031"].forEach((y, i) => text(y, { step: 1, x: yx(i) - 0.5, y: 1.72, w: 1.0, h: 0.26, fontSize: 12, bold: true, align: "center", color: i === 0 ? LAMP : MUTED }));
small("PRODUCT", 0.45, 2.08, 0.8, { step: 2, size: 7.5 });
["Prototype", "Pilot SDK", "Live bank feed", "Multi-bank registry", "Evidence API", "One credential, every bank"].forEach((t, i) =>
  text(t, { step: 2, x: yx(i) - 0.75, y: 2.05, w: 1.5, h: 0.4, fontSize: 9.5, align: "center", color: HEX.soft }));
const outlets = [[500, "Mangaluru"], [10000, "Karnataka"], [40000, "4 states"], [100000, "National"], [150000, "National"]];
shape(pres.ShapeType.ellipse, { step: 3, label: "today", x: yx(0) - 0.1, y: axY - 0.1, w: 0.2, h: 0.2, fill: { color: HEX.lamp } });
text("today", { step: 3, x: yx(0) - 0.5, y: axY + 0.18, w: 1.0, h: 0.2, fontSize: 8.5, color: LAMP, align: "center" });
outlets.forEach(([o, place], i) => {
  const d = 0.3 + 1.2 * Math.sqrt(o / 150000), x = yx(i + 1);
  shape(pres.ShapeType.ellipse, { step: 3, label: "ripple", x: x - d / 2, y: axY - d / 2, w: d, h: d, fill: { color: HEX.lamp, transparency: 80 - i * 12 }, line: { color: HEX.lamp, width: 1 } });
  text([{ text: o >= 100000 ? (o / 100000) + " lakh" : o >= 1000 ? o / 1000 + "k" : String(o), options: { fontFace: "Georgia", fontSize: 15, breakLine: true } }, { text: place, options: { fontSize: 8.5, color: MUTED } }],
    { step: 3, x: x - 0.75, y: axY + 0.92, w: 1.5, h: 0.5, align: "center" });
});
small("OUTLETS", 0.45, axY + 0.95, 0.8, { step: 3, size: 7.5 });
small("RULES", 0.45, 4.62, 0.8, { step: 4, size: 7.5 });
[["RBIH sandbox", 0, 1], ["Liability rules · DPDP", 1, 1], ["CERT-In audit", 2, 1], ["NPCI rule for third-party payee checks", 3, 3]].forEach(([t, c0, span]) => {
  card(yx(c0) - 0.75, 4.6, (span - 1) * 2.0 + 1.5, 0.42, t, { step: 4, label: "reg", fontSize: 9, align: "center", valign: "middle", margin: [2, 4, 2, 4] });
});
small("HOW IT COMPOUNDS", 0.6, 5.3, 3, { step: 5 });
["Issuers vouch", "Shops get plates", "Payers see verdicts", "Banks get evidence"].forEach((t, i) => {
  shape(pres.ShapeType.chevron, { step: 5, label: "chev", x: 0.6 + i * 1.2, y: 5.62, w: 1.24, h: 0.72, fill: { color: i === 3 ? HEX.lamp : HEX.card }, line: { color: HEX.line, width: 0.75 } });
  text(t, { step: 5, x: 0.85 + i * 1.2, y: 5.64, w: 0.8, h: 0.68, fontSize: 9, bold: true, align: "center", valign: "middle", color: i === 3 ? HEX.obs : INK });
});
small("THE ASK", 5.85, 5.3, 2, { step: 6, color: LAMP });
text([{ text: "₹15 L", options: { fontFace: "Georgia", fontSize: 34, color: LAMP, breakLine: true } }, { text: "6-month Mangaluru pilot", options: { fontSize: 9.5, color: MUTED } }], { step: 6, x: 5.85, y: 5.55, w: 2.2, h: 0.95 });
const funds = [[40, HEX.lamp, "Plates & onboarding"], [25, HEX.glow, "Audit & DPDP"], [20, HEX.unv, "Team"], [15, HEX.dim, "Cloud & voice"]];
let a0 = 0; const dcx = 8.6, dcy = 6.05, dd = 1.05;
funds.forEach(([p, c, l], i) => {
  const a1 = a0 + p * 3.6;
  shape(pres.ShapeType.blockArc, { step: 6, label: "donut", x: dcx - dd / 2, y: dcy - dd / 2, w: dd, h: dd, angleRange: [(270 + a0) % 360, (270 + a1) % 360], arcThicknessRatio: 0.38, fill: { color: c }, line: { color: HEX.obs, width: 1 } });
  shape(pres.ShapeType.rect, { step: 6, x: 9.3, y: 5.66 + i * 0.21, w: 0.11, h: 0.11, fill: { color: c } });
  text(`${p}%  ${l}`, { step: 6, x: 9.47, y: 5.61 + i * 0.21, w: 1.6, h: 0.2, fontSize: 8.5, color: HEX.soft });
  a0 = a1;
});
text("UPI made paying instant. We show who stands behind the payee.", { step: 7, x: 11.0, y: 5.5, w: 1.75, h: 1.25, fontFace: "Georgia", fontSize: 14, italic: true, color: LAMP });
sources("Our plan (A); outlet numbers match the model on slide 7. RBI/2026-27/167 (from 1 Jan 2027); DPDP Rules (main duties from 13 May 2027). Use of funds is our estimate (A).");
S.addNotes(NOTES[7]);

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})();
