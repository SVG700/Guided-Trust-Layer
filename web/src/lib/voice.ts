import type { Lang } from "./api";

const BCP = { en: "en-IN", kn: "kn-IN", hi: "hi-IN" } as const;

/** Speaks a line. false when the phone has no voice for that language. */
export function speak(text: string, lang: Lang): boolean {
  if (!("speechSynthesis" in window)) return false;
  const want = BCP[lang];
  const voice = speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-").startsWith(want.slice(0, 2)));
  if (!voice && lang !== "en") return false; // shortcut: play recorded clips here once they exist
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = want;
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
  return true;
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
