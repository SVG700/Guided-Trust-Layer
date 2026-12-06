// How the voice controller turns a recogniser's words into one action, kept free of the DOM so it can be measured
// (web/tests/voiceMatch.test.ts). Three things make it forgiving of what speech recognisers really produce:
//  1. sound-alike matching: names are compared by how they sound, across English, Hindi and Kannada scripts,
//     so "क्रिमसन स्टोर", "ಕ್ರಿಮ್ಸನ್ ಸ್ಟೋರ್" and "crimson stor" all reach "Crimson Store";
//  2. number words: "two hundred forty", "2 हज़ार", "ಇನ್ನೂರ ನಲವತ್ತು" become digits;
//  3. whole sentences: "pay 240 to Crimson Store", "क्रिमसन स्टोर को 240 रुपये भेजो", "ಕ್ರಿಮ್ಸನ್ ಸ್ಟೋರ್‌ಗೆ 240 ರೂಪಾಯಿ ಕಳುಹಿಸಿ".

/** Lower case, Indian digits to ASCII, "2,000" to "2000", punctuation out. Keeps letters and vowel signs of every script. */
export function norm(s: string) {
  return s.toLowerCase()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).replace(/[೦-೯]/g, (d) => String(d.charCodeAt(0) - 0xce6))
    .replace(/(\d),(?=\d)/g, "$1").replace(/&/g, " and ").replace(/₹/g, " ₹ ")
    .replace(/[^\p{L}\p{M}\p{N}@.₹ ]/gu, " ").replace(/\.(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
}

// ---------- sound-alike matching ----------
const DEVA: Record<string, string> = { "अ": "a", "आ": "aa", "इ": "i", "ई": "ii", "उ": "u", "ऊ": "uu", "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au",
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n", "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n", "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
  "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n", "प": "p", "फ": "f", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v",
  "श": "sh", "ष": "sh", "स": "s", "ह": "h", "ा": "aa", "ि": "i", "ी": "ii", "ु": "u", "ू": "uu", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au",
  "ं": "n", "ँ": "n", "ः": "h", "्": "", "़": "" };
const KAN: Record<string, string> = { "ಅ": "a", "ಆ": "aa", "ಇ": "i", "ಈ": "ii", "ಉ": "u", "ಊ": "uu", "ಋ": "ri", "ಎ": "e", "ಏ": "ee", "ಐ": "ai", "ಒ": "o", "ಓ": "oo", "ಔ": "au",
  "ಕ": "k", "ಖ": "kh", "ಗ": "g", "ಘ": "gh", "ಙ": "n", "ಚ": "ch", "ಛ": "chh", "ಜ": "j", "ಝ": "jh", "ಞ": "n", "ಟ": "t", "ಠ": "th", "ಡ": "d", "ಢ": "dh", "ಣ": "n",
  "ತ": "t", "ಥ": "th", "ದ": "d", "ಧ": "dh", "ನ": "n", "ಪ": "p", "ಫ": "f", "ಬ": "b", "ಭ": "bh", "ಮ": "m", "ಯ": "y", "ರ": "r", "ಲ": "l", "ವ": "v",
  "ಶ": "sh", "ಷ": "sh", "ಸ": "s", "ಹ": "h", "ಳ": "l", "ಱ": "r", "ೞ": "l", "ಾ": "aa", "ಿ": "i", "ೀ": "ii", "ು": "u", "ೂ": "uu", "ೃ": "ri", "ೆ": "e", "ೇ": "ee",
  "ೈ": "ai", "ೊ": "o", "ೋ": "oo", "ೌ": "au", "ಂ": "n", "ಃ": "h", "್": "" };
const isCons = (c: string) => /[\u0915-\u0939\u0958-\u095f\u0c95-\u0cb9\u0cde]/u.test(c);
const isSign = (c: string) => /[\u093e-\u094d\u0cbe-\u0ccd]/u.test(c);   // vowel signs and virama: no inherent "a"

/** Devanagari and Kannada to rough Latin letters: a consonant carries "a" unless a vowel sign or virama follows. */
export function latin(s: string) {
  let out = "";
  const cs = [...s];
  cs.forEach((c, i) => {
    const m = DEVA[c] ?? KAN[c];
    if (m === undefined) { out += c; return; }
    out += m;
    if (isCons(c) && !isSign(cs[i + 1] ?? "")) out += "a";
  });
  return out;
}

/** How a word sounds, spelling aside: aspirates, c/k, v/w, z/j, doubled letters and y/i fold together. */
export function sound(s: string) {
  return latin(norm(s)).replace(/\(?demo\)?/g, "").replace(/'s\b/g, "s")
    .replace(/ph/g, "f").replace(/sh/g, "s").replace(/ch/g, "c").replace(/([kgtdbpjr])h/g, "$1").replace(/ck/g, "k").replace(/[cq]/g, "k")
    .replace(/x/g, "ks").replace(/z/g, "j").replace(/w/g, "v").replace(/y/g, "i").replace(/ee/g, "i").replace(/oo/g, "u")
    .replace(/[^a-z0-9 ]/g, "").replace(/(.)\1+/g, "$1").replace(/\s+/g, " ").trim();
}
/** The consonants only: Hindi and Kannada spellings of English names differ mostly in their vowels ("krimasana" ~ "krimson"). */
const bones = (s: string) => s.replace(/\B[aeiou]/g, "").replace(/ /g, "");

function lev(a: string, b: string) {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[b.length];
}
const ratio = (a: string, b: string) => (a || b ? 1 - lev(a, b) / Math.max(a.length, b.length) : 1);

/** 0..1: how alike two names sound. A said prefix of a longer name ("crimson" for "Crimson Store") counts as strong. */
export function alike(said: string, name: string) {
  const a = sound(said), b = sound(name);
  if (!a || !b) return 0;
  if (a === b) return 1;
  let s = Math.max(ratio(a, b), ratio(a.replace(/ /g, ""), b.replace(/ /g, "")));
  const ba = bones(a), bb = bones(b);
  if (ba.length >= 3 && bb.length >= 3) s = Math.max(s, ratio(ba, bb));
  if (a.length >= 4 && b.startsWith(a)) s = Math.max(s, 0.86);
  // some of the name's words, each close ("anna tiffin" for "Anna's Tiffin Room")
  const bw = b.split(" ");
  if (a.length >= 4 && a.split(" ").every((w) => bw.some((x) => ratio(w, x) >= 0.75))) s = Math.max(s, 0.84);
  return s;
}

// ---------- number words ----------
const UNIT: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fourty: 40,
  fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "छः": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10,
  "बीस": 20, "तीस": 30, "चालीस": 40, "पचास": 50, "साठ": 60, "सत्तर": 70, "अस्सी": 80, "नब्बे": 90,
  "ಒಂದು": 1, "ಎರಡು": 2, "ಮೂರು": 3, "ನಾಲ್ಕು": 4, "ಐದು": 5, "ಆರು": 6, "ಏಳು": 7, "ಎಂಟು": 8, "ಒಂಬತ್ತು": 9, "ಹತ್ತು": 10,
  "ಇಪ್ಪತ್ತು": 20, "ಮೂವತ್ತು": 30, "ನಲವತ್ತು": 40, "ಐವತ್ತು": 50, "ಅರವತ್ತು": 60, "ಎಪ್ಪತ್ತು": 70, "ಎಂಬತ್ತು": 80, "ತೊಂಬತ್ತು": 90,
  "ನೂರ": 100, "ಇನ್ನೂರು": 200, "ಇನ್ನೂರ": 200, "ಮುನ್ನೂರು": 300, "ಮುನ್ನೂರ": 300, "ನಾನೂರು": 400, "ನಾನೂರ": 400, "ಐನೂರು": 500, "ಐನೂರ": 500,
  "ಆರುನೂರು": 600, "ಏಳುನೂರು": 700, "ಎಂಟುನೂರು": 800, "ಒಂಬೈನೂರು": 900,
};
const TIMES: Record<string, number> = { hundred: 100, thousand: 1000, lakh: 100000, lakhs: 100000, "सौ": 100, "हज़ार": 1000, "हजार": 1000,
  "लाख": 100000, "ನೂರು": 100, "ಸಾವಿರ": 1000, "ಲಕ್ಷ": 100000 };
// shortcut: Hindi and Kannada number words cover 1-10, the tens and the hundreds only (recognisers mostly write digits);
// add the irregular 11-99 words if testing on phones shows Kannada amounts arriving as words.

/** Runs of number words (and digits next to "thousand" etc.) become one number: "two hundred forty" → "240". */
export function digits(s: string) {
  const out: string[] = [];
  let total = 0, cur = 0, run = false;
  const flush = () => { if (run) out.push(String(total + cur)); total = cur = 0; run = false; };
  for (const w of s.split(" ")) {
    const n = /^\d+(\.\d+)?$/.test(w) ? parseFloat(w) : UNIT[w];
    if (n !== undefined) { cur += n; run = true; continue; }   // "two forty" stays 42: say "two hundred forty"
    if (w === "and" && run) continue;
    const m = TIMES[w];
    if (m !== undefined && run) { cur = (cur || 1) * m; if (m >= 1000) { total += cur; cur = 0; } continue; }
    flush();
    out.push(w);
  }
  flush();
  return out.join(" ");
}

// ---------- whole sentences ----------
const VERB = /^(pay|send|transfer|give|pe|भेजो|भेजिए|भेजें|भेज|दीजिए|देना|दे|करो|करें|कर|भुगतान|ಕಳುಹಿಸಿ|ಕಳುಹಿಸು|ಕಳಿಸು|ಕಳಿಸಿ|ಪಾವತಿಸಿ|ಪಾವತಿಸು|ಕೊಡು|ಕೊಡಿ|ಮಾಡಿ|ಪೇ)$/;
const MONEY = /^(₹|rs|rupees?|inr|रुपये|रुपए|रुपया|रुपयों|ರೂಪಾಯಿ|ರೂಪಾಯಿಗಳು|ರೂ)$/;
const FILL = /^(to|please|now|the|for|को|के|लिए|प्लीज़|ಗೆ|ದಯವಿಟ್ಟು|ಈಗ)$/;

/** "pay 240 to crimson store" → { amount: "240", name: "crimson store" }. Needs a pay word or a currency word, an amount and a name. */
export function payWords(said: string): { amount: string; name: string } | null {
  const words = digits(norm(said)).split(" ");
  const nums = words.filter((w) => /^\d+(\.\d+)?$/.test(w)).map(Number);
  if (!nums.length || !words.some((w) => VERB.test(w) || MONEY.test(w) || w.startsWith("₹"))) return null;
  const name = words.filter((w) => !/^₹?\d/.test(w) && !VERB.test(w) && !MONEY.test(w) && !FILL.test(w)).join(" ")
    .replace(/(ಗೆ|ಕ್ಕೆ)$/, "").trim();   // Kannada joins "to" onto the name: ಸ್ಟೋರ್‌ಗೆ
  if (!name) return null;
  return { amount: String(Math.max(...nums)), name };   // the biggest number: in Hindi "दो" is both "two" and "give"
}

export interface Payee { names: string[]; pa: string; pn: string }

/** The payee a spoken name means, or why not: "none" (nothing close), "two" (two equally close, ask which). */
export function whichPayee(name: string, payees: Payee[]): { payee: Payee; score: number } | { none: true } | { two: [Payee, Payee] } {
  const id = /^(.+?)\s?(?:@| at )\s?([a-z]+)$/.exec(name);
  if (id) { const pa = `${id[1].replace(/\s+/g, "")}@${id[2]}`; return { payee: { names: [pa], pa, pn: "" }, score: 1 }; }
  const ranked = payees.map((p) => ({ p, s: Math.max(...p.names.map((n) => alike(name, n))) })).sort((a, b) => b.s - a.s);
  const [a, b] = ranked;
  if (!a || a.s < 0.7) return { none: true };
  if (b && b.p.pa !== a.p.pa && a.s - b.s < 0.06) return { two: [a.p, b.p] };
  return { payee: a.p, score: a.s };
}

/** How well something said names a button: exact, inside the label, the label inside it, then sound-alike. 0 = no. */
export function labelScore(said: string, label: string) {
  const n = norm(label);
  if (!n) return 0;
  if (n === said) return 1000;
  if (said.length >= 3 && n.includes(said)) return 500 + said.length;
  if (n.length >= 3 && said.includes(n)) return 100 + n.length;
  const s = alike(said, label);
  return s >= 0.78 ? Math.round(300 * s) : 0;
}
