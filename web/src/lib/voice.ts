import { registerPlugin } from "@capacitor/core";
import { apiUrl, isApp, token, type Lang } from "./api";

/** Android app: the web view has no speech API, so VoicePlugin.java wraps the phone's SpeechRecognizer and TextToSpeech. */
const Native = registerPlugin<{
  listen(o: { lang: string; hints: string[] }): Promise<{ text: string; alternatives?: Heard[] }>;
  stop(): Promise<void>;
  speak(o: { text: string; lang: string }): Promise<void>;
}>("Voice");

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

/** True while a verdict or a reply is being spoken, so the voice controller doesn't listen to the app's own voice. */
export const isSpeaking = () => (!!playing && !playing.paused && !playing.ended) || ("speechSynthesis" in window && speechSynthesis.speaking) || nativeTalking;
let nativeTalking = false;

/** A short reply in the phone's voice; resolves when it has finished speaking. */
export async function say(text: string, lang: Lang): Promise<void> {
  stopSpeaking();
  if (!("speechSynthesis" in window)) {
    if (!isApp()) return;
    nativeTalking = true;
    try { await Native.speak({ text, lang: BCP[lang] }); } catch { /* older APK without the plugin */ } finally { nativeTalking = false; }
    return;
  }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = BCP[lang];
  u.rate = 1;
  await new Promise<void>((ok) => {
    u.onend = u.onerror = () => ok();
    speechSynthesis.speak(u);
    setTimeout(ok, 1500 + text.length * 90);   // some engines never fire onend
  });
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
  if (!("speechSynthesis" in window)) {   // Android's built-in web view has no speech: the app's native voice instead
    if (!isApp()) return "none";
    try { nativeTalking = true; await Native.speak({ text, lang: BCP[lang] }); return "device"; } catch { return "none"; } finally { nativeTalking = false; }
  }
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

export const canListen = () => "SpeechRecognition" in window || "webkitSpeechRecognition" in window || isApp();

/** Error messages listen() rejects with. NO_SPEECH: silence or nothing understood, fine to listen again. */
export const NO_SPEECH = "Could not hear that", NO_MIC = "Microphone permission was refused";

export function stopListening() {
  if (isApp() && !("webkitSpeechRecognition" in window)) Native.stop().catch(() => {});
  current?.abort();
}
let current: { abort(): void } | null = null;

/** One utterance through the browser's speech recogniser. The transcript goes to /api/intent and is not stored. */
export const listen = (lang: Lang) => listenAll(lang).then((h) => h[0].text);

/** What the recogniser thought it heard: up to 5 guesses, best first. confidence 0..1, or 0 when the engine gives none. */
export interface Heard { text: string; confidence: number }

/** One utterance, all of the recogniser's guesses. hints: words likely to be said now (button and shop names);
 *  Android 13+ uses them to lean towards those words, the browser ignores them. */
export function listenAll(lang: Lang, hints: string[] = []): Promise<Heard[]> {
  const R = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!R && isApp()) return Native.listen({ lang: BCP[lang], hints }).then((r) => r.alternatives?.length ? r.alternatives : [{ text: r.text, confidence: 0 }],
    (e) => { throw new Error(e?.code === "not-allowed" ? NO_MIC : NO_SPEECH); });
  return new Promise<Heard[]>((resolve, reject) => {
    if (!R) return reject(new Error("Voice input is not available in this browser"));
    const r = new R();
    current = r;
    r.lang = BCP[lang];
    r.interimResults = false;
    r.maxAlternatives = 5;
    r.onresult = (e: any) => { const a = e.results[0]; resolve(Array.from({ length: a.length }, (_, i) => ({ text: a[i].transcript, confidence: a[i].confidence || 0 }))); };
    r.onerror = (e: any) => reject(new Error(e.error === "not-allowed" || e.error === "service-not-allowed" ? NO_MIC : NO_SPEECH));
    r.onend = () => { current = null; reject(new Error(NO_SPEECH)); };
    r.start();
  });
}
