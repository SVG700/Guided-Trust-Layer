import { apiUrl, token, type Lang } from "./api";

const BCP = { en: "en-IN", kn: "kn-IN", hi: "hi-IN" } as const;
/** natural: the server's neural voice. device: the phone's own voice. blocked: the browser wants a tap first. none: no voice. */
export type Spoken = "natural" | "device" | "blocked" | "none";

let playing: HTMLAudioElement | null = null;
let naturalOff = false;                     // the server said it has no natural voice: stop asking
const clips = new Map<string, string>();    // check id -> audio URL, so Replay doesn't download again

export function stopSpeaking() {
  playing?.pause();
  playing = null;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}

/** Speaks a verdict: the natural voice when the server has one (works in the Android app too), else the phone's voice. */
export async function speak(text: string, lang: Lang, checkId?: string): Promise<Spoken> {
  stopSpeaking();
  const n = checkId ? await natural(checkId) : null;
  return n ?? device(text, lang);
}

async function natural(checkId: string): Promise<Spoken | null> {
  if (naturalOff) return null;
  let url = clips.get(checkId);
  if (!url) {
    try {
      const r = await fetch(apiUrl(`/checks/${checkId}/voice.mp3`),
        { headers: token() ? { Authorization: `Bearer ${token()}` } : {}, signal: AbortSignal.timeout(12000) });
      if (!r.ok) {
        if ((await r.json().catch(() => ({}))).error?.detail === "NATURAL_VOICE_OFF") naturalOff = true;
        return null;
      }
      url = URL.createObjectURL(await r.blob());
      clips.set(checkId, url);
    } catch { return null; }   // offline or slow: fall back to the phone's voice
  }
  const a = new Audio(url);
  playing = a;
  try { await a.play(); return "natural"; }
  catch (e) { return (e as Error).name === "NotAllowedError" ? "blocked" : null; }
}

/** The voice list is empty until the browser has loaded it, which is after the first verdict appears. */
function voices(): Promise<SpeechSynthesisVoice[]> {
  const now = speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((ok) => {
    const done = () => ok(speechSynthesis.getVoices());
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
}

const HUMAN = /natural|neural|premium|enhanced|online|google|wavenet/i;  // the device's better-sounding voices

async function device(text: string, lang: Lang): Promise<Spoken> {
  if (!("speechSynthesis" in window)) return "none";   // Android's built-in web view has no speech: natural voice only
  const want = BCP[lang];
  const fit = (await voices()).filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith(want.slice(0, 2)));
  const rank = (v: SpeechSynthesisVoice) => (v.lang.replace("_", "-") === want ? 2 : 0) + (HUMAN.test(v.name) ? 1 : 0);
  const voice = fit.sort((a, b) => rank(b) - rank(a))[0];
  if (!voice && lang !== "en") return "none";
  const u = new SpeechSynthesisUtterance(text);
  u.lang = want;
  u.rate = 0.95;
  if (voice) u.voice = voice;
  return new Promise((ok) => {
    u.onstart = () => ok("device");
    u.onerror = (e) => ok(e.error === "not-allowed" ? "blocked" : e.error === "interrupted" || e.error === "canceled" ? "device" : "none");
    speechSynthesis.speak(u);
    setTimeout(() => ok("device"), 2500);   // some engines never fire onstart; assume it spoke
  });
}

export const canListen = () => "SpeechRecognition" in window || "webkitSpeechRecognition" in window;

/** One utterance through the browser's speech recogniser. The transcript goes to /api/intent and is not stored. */
export function listen(lang: Lang): Promise<string> {
  return new Promise((resolve, reject) => {
    const R = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!R) return reject(new Error("Voice input is not available in this browser"));
    const r = new R();
    r.lang = BCP[lang];
    r.interimResults = false;
    r.onresult = (e: any) => resolve(e.results[0][0].transcript);
    r.onerror = (e: any) => reject(new Error(e.error === "not-allowed" ? "Microphone permission was refused" : "Could not hear that"));
    r.onend = () => reject(new Error("Could not hear that"));
    r.start();
  });
}
