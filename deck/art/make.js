// Draws the deck's illustrations and icons as SVG/HTML and renders them to transparent PNGs with headless Chrome.
// Run: node art/make.js   (writes deck/assets/art/*.png)
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = path.join(__dirname, "..", "assets", "art"), TMP = path.join(__dirname, "tmp");
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(TMP, { recursive: true });
const C = { obs: "#0B0A09", char: "#1A1714", ink: "#121110", chalk: "#F6F2EA", lamp: "#FF8A3D", glow: "#FFAE66", deep: "#C4561C", muted: "#A39A8F", dim: "#6E675F", line: "#3B342D", ok: "#4ADE80", warn: "#FFC53D", stop: "#FF6B6B" };

function render(name, w, h, body, scale = 2) {
  const html = path.join(TMP, name + ".html");
  fs.writeFileSync(html, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:transparent;width:${w}px;height:${h}px;overflow:hidden}</style></head><body>${body}</body></html>`);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--default-background-color=00000000", `--force-device-scale-factor=${scale}`,
    `--window-size=${w},${h}`, `--screenshot=${path.join(OUT, name + ".png")}`, "file://" + html], { stdio: "ignore" });
}
const svg = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;

// ── Phone mockups around the real app screens ──
const shots = { verified: "rgba(74,222,128,.28)", caution: "rgba(255,197,61,.26)", stop: "rgba(255,107,107,.28)" };
for (const [k, glow] of Object.entries(shots)) {
  const img = fs.readFileSync(path.join(__dirname, "..", "assets", "shots", k + ".jpg")).toString("base64");
  render("phone-" + k, 560, 1000, `<div style="position:absolute;left:80px;top:68px;width:380px;height:823px;padding:10px;border-radius:60px;background:#0E0D0C;
    box-shadow:0 0 0 1.5px #57504a, inset 0 0 0 1px #2a2622, 0 40px 90px rgba(0,0,0,.55)">
    <img src="data:image/jpeg;base64,${img}" style="width:380px;height:823px;border-radius:50px;display:block"></div>`);
}

// ── QR pattern (decorative, not a real code) ──
function qr(x, y, size, seed, fg, bg) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const n = 25, m = size / n; let out = `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${bg}"/>`;
  const finder = (fx, fy) => fx < 8 && fy < 8 || fx > n - 9 && fy < 8 || fx < 8 && fy > n - 9;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!finder(i, j) && rnd() > 0.52) out += `<rect x="${x + i * m}" y="${y + j * m}" width="${m + .3}" height="${m + .3}" fill="${fg}"/>`;
  for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) out += `<rect x="${x + fx * m + m / 2}" y="${y + fy * m + m / 2}" width="${6 * m}" height="${6 * m}" fill="none" stroke="${fg}" stroke-width="${m}"/><rect x="${x + (fx + 2) * m}" y="${y + (fy + 2) * m}" width="${3 * m}" height="${3 * m}" fill="${fg}"/>`;
  return out;
}

// ── Slide 1 hero: a counter QR, a payer's phone showing only a name, and the missing link between them ──
{
  const W = 1200, H = 640;
  let g = `<defs><filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="14" stdDeviation="18" flood-color="#000" flood-opacity=".55"/></filter>
    <filter id="bl"><feGaussianBlur stdDeviation="30"/></filter></defs>`;
  g += `<line x1="30" y1="560" x2="600" y2="560" stroke="${C.line}" stroke-width="3"/>`;
  g += `<path d="M250 520 L350 520 L380 560 L220 560 Z" fill="#2A2520"/>`;
  g += `<g filter="url(#sh)"><rect x="140" y="90" width="320" height="430" rx="26" fill="#F2EEE6"/>`;
  g += `<text x="300" y="148" text-anchor="middle" font-family="Georgia" font-size="26" fill="${C.ink}">Anna's Tiffin Room</text>`;
  g += `<text x="300" y="176" text-anchor="middle" font-family="Arial" font-size="14" fill="#7A736B">Scan and pay with any UPI app</text>`;
  g += qr(185, 200, 230, 7, C.ink, "#F2EEE6") + `</g>`;
  // a second sticker pasted over the first, one corner lifting
  g += `<g transform="rotate(-4 300 330)" filter="url(#sh)"><path d="M196 212 H404 V398 L372 430 H196 Z" fill="#FBF8F2"/>${qr(206, 222, 188, 91, "#2b2724", "#FBF8F2")}
    <path d="M404 398 L372 430 L366 392 Z" fill="#D9D2C6"/><rect x="196" y="212" width="208" height="218" fill="none" stroke="#E2DACD" stroke-width="2"/></g>`;
  // phone with a plain pay screen: only a name to go on
  g += `<g filter="url(#sh)"><rect x="770" y="20" width="310" height="600" rx="46" fill="#0E0D0C" stroke="#57504a" stroke-width="3"/>
    <rect x="782" y="32" width="286" height="576" rx="36" fill="${C.char}"/></g>`;
  const cx = 925;
  g += `<text x="${cx}" y="100" text-anchor="middle" font-family="Arial" font-size="16" fill="${C.muted}">Paying</text>`;
  g += `<circle cx="${cx}" cy="160" r="38" fill="#2A2520"/><text x="${cx}" y="170" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="26" fill="${C.chalk}">RK</text>`;
  g += `<text x="${cx}" y="238" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="28" fill="${C.chalk}">R KUMAR</text>`;
  g += `<text x="${cx}" y="268" text-anchor="middle" font-family="Arial" font-size="15" fill="${C.ok}">✓ Banking name</text>`;
  g += `<text x="${cx}" y="350" text-anchor="middle" font-family="Georgia" font-size="52" fill="${C.chalk}">₹120</text>`;
  g += `<text x="${cx}" y="410" text-anchor="middle" font-family="Arial" font-size="16" fill="${C.muted}">Enter UPI PIN</text>`;
  for (let i = 0; i < 4; i++) g += `<circle cx="${cx - 54 + i * 36}" cy="445" r="9" fill="none" stroke="${C.chalk}" stroke-width="2.5"/>`;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) g += `<circle cx="${cx - 70 + c * 70}" cy="${498 + r * 36}" r="4" fill="${C.dim}"/>`;
  // the missing link
  g += `<path d="M420 300 C 540 180, 680 190, 790 230" fill="none" stroke="${C.lamp}" stroke-width="4" stroke-dasharray="12 12" stroke-linecap="round"/>`;
  g += `<circle cx="605" cy="215" r="42" fill="${C.obs}" stroke="${C.lamp}" stroke-width="4"/><text x="605" y="232" text-anchor="middle" font-family="Georgia" font-size="48" fill="${C.lamp}">?</text>`;
  render("hero-gap", W, H, svg(W, H, g));
}

// ── Slide 6: a bucket losing water through three holes ──
{
  const W = 800, H = 800;
  let g = `<defs><linearGradient id="body" x1="0" x2="1"><stop offset="0" stop-color="#23201C"/><stop offset=".45" stop-color="#4C453E"/><stop offset=".7" stop-color="#34302B"/><stop offset="1" stop-color="#1B1815"/></linearGradient>
    <radialGradient id="water" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="${C.glow}"/><stop offset=".55" stop-color="${C.lamp}"/><stop offset="1" stop-color="${C.deep}"/></radialGradient>
    <filter id="bl"><feGaussianBlur stdDeviation="34"/></filter></defs>`;
  g += `<path d="M190 255 C 190 30, 610 30, 610 255" fill="none" stroke="#8A8279" stroke-width="9" stroke-linecap="round"/>`;
  g += `<path d="M150 262 L232 690 Q400 735 568 690 L650 262 Z" fill="url(#body)" stroke="#6E675F" stroke-width="3"/>`;
  for (const y of [420, 585]) { const t = (y - 262) / 428, xl = 150 + 82 * t, xr = 650 - 82 * t; g += `<path d="M${xl} ${y} Q400 ${y + 40} ${xr} ${y}" fill="none" stroke="#6E675F" stroke-width="2.5" opacity=".7"/>`; }
  g += `<ellipse cx="400" cy="262" rx="250" ry="46" fill="${C.char}" stroke="#B8AFA4" stroke-width="5"/>`;
  g += `<ellipse cx="400" cy="270" rx="230" ry="36" fill="url(#water)"/>`;
  g += `<ellipse cx="350" cy="262" rx="90" ry="10" fill="#FFF3E6" opacity=".35"/>`;
  const leaks = [[360, 760, 470], [470, 735, 610], [580, 705, 745]];
  for (const [y, ex, ey] of leaks) {
    const x = 650 - 82 * (y - 262) / 428;
    g += `<ellipse cx="${x - 3}" cy="${y}" rx="6" ry="9" fill="#0B0A09"/>`;
    g += `<path d="M${x} ${y} C ${x + 55} ${y - 4}, ${ex - 10} ${y + 30}, ${ex} ${ey - 40}" fill="none" stroke="${C.lamp}" stroke-width="8" stroke-linecap="round" opacity=".95"/>`;
    g += `<path d="M${ex} ${ey - 18} c -9 14 -9 26 0 26 c 9 0 9 -12 0 -26 z" fill="${C.lamp}"/>`;
  }
  render("bucket", W, H, svg(W, H, g));
}

// ── Line icons, 24-unit grid ──
const ICONS = {
  bank: `<path d="M3 9.5 12 4l9 5.5Z"/><path d="M5.5 11v6M9.8 11v6M14.2 11v6M18.5 11v6M3 19.5h18"/>`,
  shop: `<path d="M4 4h16l1.5 5h-19Z"/><path d="M5 9.5V20h14V9.5M10 20v-5.5h4V20"/>`,
  person: `<circle cx="12" cy="8" r="3.6"/><path d="M5 20.5c0-4 3-6.2 7-6.2s7 2.2 7 6.2"/>`,
  seal: `<circle cx="12" cy="10" r="5.8"/><path d="m9.4 10 1.9 1.9 3.4-3.6M8.7 15 7.5 21l4.5-2.3 4.5 2.3-1.2-6"/>`,
  phone: `<rect x="7" y="2.5" width="10" height="19" rx="2.4"/><path d="M11 18.6h2"/>`,
  terminal: `<rect x="5.5" y="2.5" width="13" height="19" rx="2.2"/><rect x="8.3" y="5.5" width="7.4" height="4.2" rx=".6"/><path d="M9 13h.01M12 13h.01M15 13h.01M9 16h.01M12 16h.01M15 16h.01"/>`,
  pin: `<path d="M12 21.2c-4.2-4.7-6.8-8.3-6.8-11.6a6.8 6.8 0 0 1 13.6 0c0 3.3-2.6 6.9-6.8 11.6Z"/><circle cx="12" cy="9.6" r="2.5"/>`,
  envelope: `<rect x="3" y="5.5" width="18" height="13.5" rx="2"/><path d="m3.6 7 8.4 6 8.4-6"/>`,
  waves: `<circle cx="6.5" cy="12" r="1.8"/><path d="M10.5 8.4a5 5 0 0 1 0 7.2M13.6 5.6a9 9 0 0 1 0 12.8M16.7 3a13 13 0 0 1 0 18"/>`,
  shield: `<path d="M12 3 19 6v5.2c0 4.6-3 8-7 9.8-4-1.8-7-5.2-7-9.8V6Z"/><path d="m9 12 2 2 4-4.2"/>`,
  doc: `<path d="M6 3h8l4 4v14H6Z"/><path d="M14 3v4h4M9 12h6M9 15h6M9 18h3.5"/>`,
  flag: `<path d="M5.5 21V3.5M5.5 4h11l-2 3.6 2 3.6h-11"/>`,
  rupee: `<path d="M7 4.5h10M7 9h10M9 4.5c5.2 0 5.2 9 0 9H8l7.5 7"/>`,
  people: `<circle cx="9" cy="8" r="3.2"/><circle cx="16.8" cy="9" r="2.5"/><path d="M3 20c0-3.8 2.6-5.8 6-5.8s6 2 6 5.8M15.6 14.4c3 0 5.4 1.6 5.4 5.4"/>`,
  chip: `<rect x="7" y="7" width="10" height="10" rx="1.6"/><path d="M10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3"/>`,
  leaf: `<path d="M5 19C5 9.5 11 4.5 20 4.5 20 13.5 14.5 19 5 19Z"/><path d="m5 19 8.5-8.5"/>`,
  scale: `<path d="M12 4v16M7.5 20h9M5 7h14M5 7l-2.6 6h5.2ZM19 7l-2.6 6h5.2Z"/>`,
  chain: `<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>`,
  lock: `<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>`,
};
if (!process.env.NOICONS) for (const [k, d] of Object.entries(ICONS)) for (const [tag, col] of [["", C.chalk], ["-lamp", C.lamp], ["-ink", C.obs]])
  render("i-" + k + tag, 96, 96, svg(96, 96, `<g transform="scale(4)" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</g>`), 2);
console.log("art:", fs.readdirSync(OUT).length, "files");
