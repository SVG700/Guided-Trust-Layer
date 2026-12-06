// Run: node --test tests/   (Node 23+ runs TypeScript directly)
// Measures the voice controller's understanding on transcripts shaped like real recogniser output: misspellings,
// number words, Hindi and Kannada script, whole sentences. It does not measure the recogniser's own hearing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { alike, digits, labelScore, norm, payWords, whichPayee, type Payee } from "../src/apps/customer/voiceMatch.ts";

const PAYEES: Payee[] = [
  { names: ["Crimson Store", "ಕ್ರಿಮ್ಸನ್ ಸ್ಟೋರ್", "क्रिमसन स्टोर"], pa: "crimson.store@demo", pn: "Crimson Store" },
  { names: ["Anna's Tiffin Room", "ಅನ್ನಾ ಟಿಫಿನ್ ರೂಮ್", "अन्ना टिफ़िन रूम"], pa: "annastiffin@demo", pn: "Anna's Tiffin Room" },
  { names: ["Demo Kirana Stores", "ಡೆಮೊ ಕಿರಾಣಿ ಸ್ಟೋರ್ಸ್", "डेमो किराना स्टोर्स"], pa: "demokirana@demo", pn: "Demo Kirana Stores" },
  { names: ["Old Mobiles (demo)"], pa: "oldmobiles@demo", pn: "Old Mobiles" },
];

// [what the recogniser wrote, the payee's UPI ID, the amount]
export const PAY: [string, string, string][] = [
  ["pay 240 to Crimson Store", "crimson.store@demo", "240"],
  ["Pay ₹240 to crimson store.", "crimson.store@demo", "240"],
  ["send 240 rupees to crimson stor", "crimson.store@demo", "240"],
  ["pay two hundred forty rupees to Crimson Store", "crimson.store@demo", "240"],
  ["pay 240 to crimson", "crimson.store@demo", "240"],
  ["transfer 1,500 to krimson store", "crimson.store@demo", "1500"],
  ["pay crimson store 240", "crimson.store@demo", "240"],
  ["pay 2 thousand to crimson store", "crimson.store@demo", "2000"],
  ["क्रिमसन स्टोर को 240 रुपये भेजो", "crimson.store@demo", "240"],
  ["क्रिमसन स्टोर को दो सौ चालीस रुपये दो", "crimson.store@demo", "240"],
  ["240 रुपये क्रिमसन स्टोर को भेजिए", "crimson.store@demo", "240"],
  ["ಕ್ರಿಮ್ಸನ್ ಸ್ಟೋರ್‌ಗೆ 240 ರೂಪಾಯಿ ಕಳುಹಿಸಿ", "crimson.store@demo", "240"],
  ["ಕ್ರಿಮ್ಸನ್ ಸ್ಟೋರ್ಗೆ ಇನ್ನೂರ ನಲವತ್ತು ರೂಪಾಯಿ ಕಳುಹಿಸಿ", "crimson.store@demo", "240"],
  ["pay 80 to Anna's Tiffin Room", "annastiffin@demo", "80"],
  ["pay 80 to ana tifin room", "annastiffin@demo", "80"],
  ["send ₹80 to anna's tiffin", "annastiffin@demo", "80"],
  ["अन्ना टिफिन रूम को 80 रुपये भेजो", "annastiffin@demo", "80"],
  ["ಅನ್ನಾ ಟಿಫಿನ್ ರೂಮ್‌ಗೆ 80 ರೂಪಾಯಿ ಪಾವತಿಸಿ", "annastiffin@demo", "80"],
  ["pay 300 to demo kirana", "demokirana@demo", "300"],
  ["pay 300 to kirana stores", "demokirana@demo", "300"],
  ["pay 5000 to old mobiles", "oldmobiles@demo", "5000"],
  ["pay 240 to ravi at okaxis", "ravi@okaxis", "240"],
];
// said → nobody (must not guess a payee)
export const NOBODY = ["pay 240 to my brother", "send 500 rupees to blue dart", "pay 100 to xyz"];
// [said, buttons on screen, the button that should be pressed (or null: none)]
export const PRESS: [string, string[], string | null][] = [
  ["check payee", ["Check payee", "Say it", "Food"], "Check payee"],
  ["chek payee", ["Check payee", "Say it", "Food"], "Check payee"],
  ["food", ["Check payee", "Food", "Groceries"], "Food"],
  ["groceries", ["Food", "Groceries", "Parking"], "Groceries"],
  ["grocery", ["Food", "Groceries", "Parking"], "Groceries"],
  ["medicine", ["Food", "Medicine", "Society"], "Medicine"],
  ["medecine", ["Food", "Medicine", "Society"], "Medicine"],
  ["who vouches", ["Replay", "Who vouches?", "Continue to pay"], "Who vouches?"],
  ["who watches", ["Replay", "Who vouches?", "Continue to pay"], "Who vouches?"],
  ["replay", ["Replay", "Who vouches?"], "Replay"],
  ["re play", ["Replay", "Who vouches?"], "Replay"],
  ["anna's tiffin room", ["Crimson Store", "Anna's Tiffin Room (demo)"], "Anna's Tiffin Room (demo)"],
  ["anna tiffin", ["Crimson Store", "Anna's Tiffin Room (demo)"], "Anna's Tiffin Room (demo)"],
  ["crimson store", ["Crimson Store", "Anna's Tiffin Room (demo)"], "Crimson Store"],
  ["krimson store", ["Crimson Store", "Anna's Tiffin Room (demo)"], "Crimson Store"],
  ["evidence", ["Report a problem", "Evidence", "Done"], "Evidence"],
  ["done", ["Report a problem", "Evidence", "Done"], "Done"],
  ["ಆಹಾರ", ["ಆಹಾರ", "ದಿನಸಿ"], "ಆಹಾರ"],
  ["दवा", ["खाना", "दवा"], "दवा"],
  ["banana", ["Food", "Groceries"], null],
  ["the weather today", ["Replay", "Who vouches?", "Continue to pay"], null],
];

/** The pre-change matcher: exact, or one inside the other. Kept here to show the difference. */
const before = (said: string, labels: string[]) => {
  const s = norm(said);
  let top: string | null = null, sc = 0;
  for (const l of labels) {
    const n = norm(l), v = n === s ? 1000 : s.length >= 3 && n.includes(s) ? 500 + s.length : n.length >= 3 && s.includes(n) ? 100 + n.length : 0;
    if (v > sc) { sc = v; top = l; }
  }
  return top;
};
const after = (said: string, labels: string[]) => {
  let top: string | null = null, sc = 0;
  for (const l of labels) { const v = labelScore(norm(said), l); if (v > sc) { sc = v; top = l; } }
  return top;
};
const pay = (said: string) => {
  const w = payWords(said);
  if (!w) return null;
  const r = whichPayee(w.name, PAYEES);
  return "payee" in r ? [r.payee.pa, w.amount] : null;
};

test("number words", () => {
  assert.equal(digits("two hundred forty"), "240");
  assert.equal(digits("one thousand five hundred"), "1500");
  assert.equal(digits("दो सौ चालीस"), "240");
  assert.equal(digits("ಇನ್ನೂರ ನಲವತ್ತು"), "240");
  assert.equal(digits("2 हज़ार"), "2000");
  assert.equal(digits("ಎರಡು ಸಾವಿರ"), "2000");
});

test("names sound alike across scripts", () => {
  assert.ok(alike("क्रिमसन स्टोर", "Crimson Store") >= 0.7);
  assert.ok(alike("ಕ್ರಿಮ್ಸನ್ ಸ್ಟೋರ್", "Crimson Store") >= 0.7);
  assert.ok(alike("blue dart", "Crimson Store") < 0.7);
});

test("whole pay sentences", () => {
  for (const [said, pa, amt] of PAY) assert.deepEqual(pay(said), [pa, amt], said);
  for (const said of NOBODY) assert.equal(pay(said), null, said);
});

test("buttons by name", () => {
  for (const [said, labels, want] of PRESS) assert.equal(after(said, labels), want, said);
});

test("score: before vs after", () => {
  const right = (f: (s: string, l: string[]) => string | null) => PRESS.filter(([s, l, w]) => f(s, l) === w).length;
  const payOk = PAY.filter(([s, pa, a]) => JSON.stringify(pay(s)) === JSON.stringify([pa, a])).length + NOBODY.filter((s) => pay(s) === null).length;
  console.log(`buttons: before ${right(before)}/${PRESS.length}, after ${right(after)}/${PRESS.length}; ` +
              `pay sentences: before 0/${PAY.length + NOBODY.length} (not understood), after ${payOk}/${PAY.length + NOBODY.length}`);
});
