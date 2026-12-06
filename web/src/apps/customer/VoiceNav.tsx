// Hands-free voice control for the payer app. Listen → understand → act → say what happened → listen again.
// It drives the screen the way a person would: by the names of the buttons on it ("say what you see"), plus a few
// commands that work everywhere (home, history, back, read the screen, help, stop). Nothing is sent anywhere: the
// transcript is matched on the phone. Paying still ends in the UPI app, where only the payer can type the PIN.
import { useEffect, useRef, useState } from "react";
import type { Lang } from "../../lib/api";
import { canListen, type Heard, isSpeaking, listenAll, NO_MIC, say, stopListening } from "../../lib/voice";
import { Icons } from "../../ui/Shell";
import { digits, labelScore, norm, payWords, type Payee, whichPayee } from "./voiceMatch";

type Key = "on" | "off" | "done" | "none" | "confirm" | "cancel" | "wait" | "fixed" | "help" | "noScan" | "nothing"
  | "paying" | "two" | "noPayee" | "didYou";
// shortcut: replies are hand-written in three languages; move them into i18n.ts with a native speaker's review before release.
const REPLY: Record<Lang, Record<Key, string>> = {
  en: { on: "Voice control on. Say help to hear what you can say.", off: "Voice control off.", done: "{x}.",
        none: "I could not find {x} on this screen. Say help.", confirm: "{x}. Say yes to confirm, or no.",
        cancel: "Cancelled.", wait: "{x} is not available yet. Please wait.", fixed: "The amount is set by the QR.",
        help: "You can say: {x}. Or: home, history, back, read the screen, stop listening.", noScan: "Go home first, then say scan.",
        nothing: "Nothing to read here.", paying: "Checking ₹{x} to {y}.", two: "Did you mean {x} or {y}? Say the name again.",
        noPayee: "I don't know a shop called {x}. Scan their QR instead.", didYou: "Did you say: {x}? Say yes or no." },
  hi: { on: "आवाज़ से चलाना चालू है। क्या बोल सकते हैं, सुनने के लिए मदद बोलिए।", off: "आवाज़ नियंत्रण बंद।", done: "{x}।",
        none: "इस स्क्रीन पर {x} नहीं मिला। मदद बोलिए।", confirm: "{x}। पक्का करने के लिए हाँ बोलिए, नहीं तो ना।",
        cancel: "रद्द किया।", wait: "{x} अभी उपलब्ध नहीं है। थोड़ा रुकिए।", fixed: "रकम QR में तय है।",
        help: "आप बोल सकते हैं: {x}। या: होम, इतिहास, वापस, स्क्रीन पढ़ो, बंद करो।", noScan: "पहले होम पर जाइए, फिर स्कैन बोलिए।",
        nothing: "यहाँ पढ़ने को कुछ नहीं है।", paying: "{y} को ₹{x}, जाँच रहे हैं।", two: "{x} या {y}? नाम फिर से बोलिए।",
        noPayee: "{x} नाम की दुकान नहीं मिली। उनका QR स्कैन कीजिए।", didYou: "क्या आपने कहा: {x}? हाँ या ना बोलिए।" },
  kn: { on: "ಧ್ವನಿ ನಿಯಂತ್ರಣ ಆನ್ ಆಗಿದೆ. ಏನು ಹೇಳಬಹುದು ಎಂದು ಕೇಳಲು ಸಹಾಯ ಎನ್ನಿ.", off: "ಧ್ವನಿ ನಿಯಂತ್ರಣ ಆಫ್.", done: "{x}.",
        none: "ಈ ಪರದೆಯಲ್ಲಿ {x} ಸಿಗಲಿಲ್ಲ. ಸಹಾಯ ಎನ್ನಿ.", confirm: "{x}. ಖಚಿತಪಡಿಸಲು ಹೌದು ಎನ್ನಿ, ಇಲ್ಲವಾದರೆ ಬೇಡ.",
        cancel: "ರದ್ದು ಮಾಡಲಾಗಿದೆ.", wait: "{x} ಇನ್ನೂ ಲಭ್ಯವಿಲ್ಲ. ಸ್ವಲ್ಪ ಕಾಯಿರಿ.", fixed: "ಮೊತ್ತವನ್ನು QR ನಿಗದಿಪಡಿಸಿದೆ.",
        help: "ನೀವು ಹೇಳಬಹುದು: {x}. ಅಥವಾ: ಮನೆ, ಇತಿಹಾಸ, ಹಿಂದೆ, ಪರದೆ ಓದು, ನಿಲ್ಲಿಸು.", noScan: "ಮೊದಲು ಮನೆಗೆ ಹೋಗಿ, ನಂತರ ಸ್ಕ್ಯಾನ್ ಎನ್ನಿ.",
        nothing: "ಇಲ್ಲಿ ಓದಲು ಏನೂ ಇಲ್ಲ.", paying: "{y}ಗೆ ₹{x}, ಪರಿಶೀಲಿಸುತ್ತಿದ್ದೇವೆ.", two: "{x} ಅಥವಾ {y}? ಹೆಸರನ್ನು ಮತ್ತೆ ಹೇಳಿ.",
        noPayee: "{x} ಹೆಸರಿನ ಅಂಗಡಿ ಸಿಗಲಿಲ್ಲ. ಅವರ QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ.", didYou: "ನೀವು ಹೇಳಿದ್ದು: {x}? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎನ್ನಿ." },
};
const reply = (lang: Lang, k: Key, x = "", y = "") => REPLY[lang][k].replace("{x}", x).replace("{y}", y);

// Commands that work on every screen, in English, Hindi and Kannada (the recogniser writes Hindi and Kannada in their own script).
const STOP = /\b(stop listening|voice off|stop voice)\b|बंद करो|सुनना बंद|ನಿಲ್ಲಿಸು/;
const HELP = /\b(help|what can i say)\b|मदद|ಸಹಾಯ/;
const READ = /\b(read|where am i|repeat)\b|पढ़ो|ಓದು/;
const YES = /^(yes|yeah|confirm|ok|okay|हाँ|हां|हा|ಹೌದು|ಸರಿ)(?=\s|$)/;   // \b does not see Indic letters as word letters
const NO = /^(no|nope|cancel|ना|नहीं|ಬೇಡ|ಇಲ್ಲ)(?=\s|$)/;
const BACK = /^(go )?back$|^(close|cancel|exit)$|वापस|पीछे|ಹಿಂದೆ/;
const TABS: [RegExp, number][] = [   // the dock's buttons in order: home, history, scan, shops, profile
  [/^(go )?(to )?(home|main)$|होम|घर|ಮನೆ|ಹೋಮ್|ಮುಖಪುಟ|मुखपृष्ठ/, 1], [/history|payments|इतिहास|हिस्ट्री|ಇತಿಹಾಸ|ಹಿಸ್ಟರಿ/, 2],
  [/^(scan|scan and pay|scan qr|pay)$|स्कैन|ಸ್ಕ್ಯಾನ್/, 3], [/shops?|nearby|दुकान|ಅಂಗಡಿ/, 4], [/profile|settings|प्रोफ़ाइल|प्रोफाइल|ಪ್ರೊಫೈಲ್/, 5],
];
const EXIT = /^(don t pay|cancel|भुगतान न करें|रद्द करें|ಪಾವತಿಸಬೇಡಿ|ರದ್ದು)$/;   // norm() turns the apostrophe into a space
const VERB = /^(press|tap|click|open|select|choose|go to|दबाओ|खोलो|ಒತ್ತಿ|ತೆರೆ)\s+/;
// A spoken "yes" is needed before anything that moves money forward past a warning, or files a report.
const RISKY = /pay anyway|continue to pay|open upi app|report a problem|फिर भी भुगतान|भुगतान जारी|ಆದರೂ ಪಾವತಿಸಿ|ಪಾವತಿ ಮುಂದುವರಿಸಿ/;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const root = () => document.querySelector<HTMLElement>(".phone-screen");

function visible(el: HTMLElement) {
  if (el.closest("[aria-hidden=true], .voice")) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
}
const label = (el: HTMLElement) => (el.getAttribute("aria-label") || el.innerText || "").replace(/\s+/g, " ").trim();
/** What to say for a control: its first real line ("CBI Verification Cell", not the avatar letter, time and amount). */
const spoken = (el: HTMLElement) => ((el.getAttribute("aria-label") || el.innerText || "").split("\n").map((l) => l.trim())
  .find((l) => l.length > 1) ?? "").slice(0, 40);
const controls = () => [...(root()?.querySelectorAll<HTMLElement>("button, a[href], [role=button], [role=radio], [role=tab]") ?? [])]
  .filter((el) => visible(el) && label(el));

/** The control whose name best matches what was said (exact, inside, then sound-alike), with its score. */
function best(said: string): [HTMLElement | null, number] {
  let top: HTMLElement | null = null, score = 0;
  for (const el of controls()) { const s = labelScore(said, label(el)); if (s > score) { score = s; top = el; } }
  return [top, score];
}

/** A React-controlled input only notices a value set through the native setter followed by an input event. */
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function screenText() {
  const r = root();
  const s = r?.querySelector<HTMLElement>(".stage:last-of-type") ?? r?.querySelector<HTMLElement>(".tab-body");
  return (s?.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 420);
}

/** What one guess of the recogniser would do: how sure we are it's a real command, and the action. */
interface Plan { score: number; act: () => string | Promise<string>; sure?: boolean }   // sure: safe even if misheard (help, read, stop)

export default function VoiceNav({ lang, payees = [], onPay }: { lang: Lang; payees?: Payee[]; onPay?: (pa: string, pn: string, amount: string) => void }) {
  const [on, setOn] = useState(() => localStorage.getItem("gtl.voice") === "on");
  const [listening, setListening] = useState(false);
  const [line, setLine] = useState("");
  const pending = useRef<(() => string | Promise<string>) | null>(null);   // an action waiting for a spoken "yes"
  const langRef = useRef(lang);
  langRef.current = lang;

  /** One guess → the action it would take. null: not a command on this screen. */
  function plan(heard: string): Plan | null {
    const l = langRef.current, said = norm(heard).replace(VERB, "");
    if (!said) return null;
    if (STOP.test(said)) return { score: 2000, sure: true, act: () => { setOn(false); return ""; } };
    if (HELP.test(said)) return { score: 1900, sure: true, act: () => reply(l, "help", [...new Set(controls().map(spoken))].slice(0, 8).join(", ")) };
    if (READ.test(said)) return { score: 1900, sure: true, act: () => screenText() || reply(l, "nothing") };
    const tab = TABS.find(([re]) => re.test(said))?.[1];
    const out = controls().find((el) => /^(close|back)$/i.test(el.getAttribute("aria-label") ?? ""))
      ?? controls().find((el) => EXIT.test(norm(label(el))));   // verdict screens: leaving = not paying, always safe
    if (out && (BACK.test(said) || (tab && !root()?.querySelector(".tabbar")))) {   // "history" on a receipt: leave it, then open the tab
      return { score: 1800, sure: tab === undefined || tab === 1, act: async () => {
        out.click();
        if (!tab || tab === 1) return reply(l, "done", spoken(out));
        for (let i = 0; i < 3; i++) {   // a hand-off closes to its receipt, the receipt to home: step out until the dock shows
          await sleep(400);
          const t = root()?.querySelector<HTMLElement>(`.tabbar > :nth-child(${tab})`);
          if (t) { t.click(); return reply(l, "done", spoken(t)); }
          (controls().find((el) => /^(close|back)$/i.test(el.getAttribute("aria-label") ?? "")) ?? controls().find((el) => EXIT.test(norm(label(el)))))?.click();
        }
        return reply(l, "done", spoken(out));
      } };
    }
    // "pay 240 to Crimson Store", "क्रिमसन स्टोर को 240 रुपये भेजो": the whole payment in one sentence
    const p = onPay && payWords(heard);   // no onPay: the app shell hasn't wired sentence payments
    if (p) {
      const w = whichPayee(p.name, payees);
      if ("payee" in w) return { score: 1600, act: () => { onPay!(w.payee.pa, w.payee.pn, p.amount); return reply(l, "paying", p.amount, w.payee.pn || w.payee.pa); } };
      if ("two" in w) return { score: 1500, sure: true, act: () => reply(l, "two", w.two[0].pn, w.two[1].pn) };
      return { score: 40, sure: true, act: () => reply(l, "noPayee", p.name) };
    }
    for (const [re, i] of TABS) if (re.test(said)) {
      const b = root()?.querySelector<HTMLElement>(`.tabbar > :nth-child(${i})`);
      if (b) return { score: 1700, act: () => { b.click(); return reply(l, "done", spoken(b)); } };
      if (i === 3) return { score: 1700, sure: true, act: () => reply(l, "noScan") };
    }
    // "240", "₹240", "two hundred forty rupees": the amount box on this screen
    const amount = /^(?:amount|pay|rs|rupees?|₹|रुपये|ರೂಪಾಯಿ)?\s*(\d+(?:\.\d{1,2})?)\s*(?:rs|rupees?|रुपये|रुपए|ರೂಪಾಯಿ)?$/.exec(digits(said))?.[1];
    const box = root()?.querySelector<HTMLInputElement>("input[inputmode=decimal]");
    if (amount && box && visible(box)) return { score: 1400, act: () => {
      if (box.readOnly) return reply(l, "fixed");
      type(box, amount);
      return `₹${amount}`;
    } };
    // "check anna tiffin at okaxis": spoken UPI IDs say "at" for @ and come with spaces
    const id = /^(?:check|pay|send to|pay to)?\s*(.+?)\s*(?:@| at )\s*([a-z]+)$/.exec(said);
    const field = root()?.querySelector<HTMLInputElement>(".upi-field input");
    if (id && field && visible(field)) return { score: 1300, act: async () => {
      type(field, `${id[1].replace(/\s+/g, "")}@${id[2]}`);
      await sleep(60);   // let React enable the Check button
      field.closest("label")?.querySelector<HTMLElement>("button")?.click();
      return reply(l, "done", field.value);
    } };
    const [el, s] = best(said);
    if (!el) return null;
    const name = spoken(el);
    if ((el as HTMLButtonElement).disabled) return { score: s, sure: true, act: () => reply(l, "wait", name) };
    if (RISKY.test(norm(label(el)))) return { score: s, sure: true, act: () => {   // read back what will happen, then wait for "yes"
      pending.current = () => { el.click(); return reply(l, "done", name); };
      const amt = /₹\s?[\d,]+/.exec(screenText())?.[0];
      const who = root()?.querySelector<HTMLElement>(".signal-hero")?.innerText.split("\n").map((x) => x.trim()).filter(Boolean)[1];
      return reply(l, "confirm", [name, amt, who].filter(Boolean).join(", "));
    } };
    return { score: s, act: () => { el.click(); return reply(l, "done", name); } };
  }

  /** All the recogniser's guesses → the one that makes sense on this screen. Returns what to say back. */
  async function handle(alts: Heard[]): Promise<string> {
    const l = langRef.current;
    if (pending.current) {
      const go = pending.current, first = norm(alts[0].text);
      pending.current = null;
      if (alts.some((a) => YES.test(norm(a.text)))) return go();
      if (NO.test(first)) return reply(l, "cancel");
    }
    // later guesses count a little less: they are the recogniser's own second choices
    const ranked = alts.map((h, i) => ({ h, p: plan(h.text) })).filter((x) => x.p)
      .map((x, i) => ({ ...x, s: x.p!.score - i * 40 })).sort((a, b) => b.s - a.s);
    const top = ranked[0];
    if (!top) return reply(l, "none", alts[0].text);
    // Unsure what was heard and about to change something: ask first. 0 = the engine gave no confidence.
    if (!top.p!.sure && top.h.confidence > 0 && top.h.confidence < 0.5) {
      pending.current = top.p!.act;
      return reply(l, "didYou", top.h.text);
    }
    return top.p!.act();
  }
  const handleRef = useRef(handle);
  handleRef.current = handle;

  // The hands-free loop. Waits while the app is speaking (a verdict, a reply) so it never hears itself.
  useEffect(() => {
    localStorage.setItem("gtl.voice", on ? "on" : "off");
    if (!on) { stopListening(); setListening(false); return; }
    let alive = true;
    (async () => {
      await say(reply(langRef.current, "on"), langRef.current);
      while (alive) {
        while (alive && isSpeaking()) await sleep(250);
        if (!alive) break;
        setListening(true);
        let heard: Heard[] = [];
        const hints = [...controls().map(spoken), ...payees.flatMap((p) => p.names)].slice(0, 60);
        try { heard = await listenAll(langRef.current, hints); }
        catch (e) {
          setListening(false);
          if ((e as Error).message === NO_MIC) { setLine((e as Error).message); setOn(false); return; }
          await sleep(250);   // silence: listen again
          continue;
        }
        setListening(false);
        if (!alive) break;
        setLine(`“${heard[0].text}”`);
        const r = await handleRef.current(heard);
        if (r && alive) { setLine(r); await say(r, langRef.current); }
        await sleep(400);   // let the new screen render before the next command
      }
    })();
    return () => { alive = false; stopListening(); setListening(false); };
  }, [on]);

  // Typed commands from the stage view or a test: {type: "gtl.voice", text: "go to history"}, or several guesses: {alts: [...]}.
  useEffect(() => {
    const f = async (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.type !== "gtl.voice") return;
      setLine(`“${e.data.text}”`);
      const r = await handleRef.current((Array.isArray(e.data.alts) ? e.data.alts : [e.data.text]).map((t: string, i: number) =>
        ({ text: String(t), confidence: typeof e.data.confidence === "number" && i === 0 ? e.data.confidence : 0 })));
      if (r) { setLine(r); say(r, langRef.current); }
    };
    addEventListener("message", f);
    return () => removeEventListener("message", f);
  }, []);

  // Clear the caption a few seconds after the last thing said.
  useEffect(() => { if (!line) return; const id = setTimeout(() => setLine(""), 5000); return () => clearTimeout(id); }, [line]);

  if (!canListen()) return null;
  return (
    <div className={`voice ${on ? "on" : ""} ${listening ? "listening" : ""}`}>
      {line && <p className="voice-line" role="status" aria-live="polite">{line}</p>}
      <button className="voice-orb" aria-pressed={on} onClick={() => setOn(!on)}
              aria-label={on ? "Voice control on. Tap to turn off" : "Turn on voice control"}>{Icons.mic}</button>
    </div>
  );
}
