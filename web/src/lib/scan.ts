// Camera QR scan. Uses the browser's BarcodeDetector where it exists (Chrome), else jsQR on canvas frames
// (the Android app's WebView has no BarcodeDetector). Returns the raw string untouched.

export const canScan = () => !!navigator.mediaDevices?.getUserMedia;

const withTimeout = <T,>(p: Promise<T>, ms: number, what: string) =>
  Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error(`${what} timed out`)), ms))]);

// Some phones expose several back lenses; "environment" can pick a depth/IR one that only gives black frames.
async function openCamera(): Promise<MediaStream> {
  const base = { width: { ideal: 1280 }, height: { ideal: 720 } };
  try {
    return await navigator.mediaDevices.getUserMedia({ video: { ...base, facingMode: { ideal: "environment" } }, audio: false });
  } catch (e) {
    if ((e as Error).name === "NotAllowedError") throw e;
    return navigator.mediaDevices.getUserMedia({ video: true, audio: false }); // any camera beats none
  }
}

export async function startScan(video: HTMLVideoElement, onCode: (raw: string) => boolean | void, isCancelled: () => boolean = () => false) {
  let stream = await withTimeout(openCamera(), 15000, "Camera");
  const stopStream = () => stream.getTracks().forEach((t) => t.stop());
  if (isCancelled()) { stopStream(); throw new Error("cancelled"); } // screen closed while the permission prompt was up

  video.setAttribute("muted", ""); video.muted = true; // React sets only the property; some WebViews check the attribute
  video.setAttribute("playsinline", "");
  video.srcObject = stream;
  await withTimeout(video.play(), 8000, "Camera preview");

  const native = "BarcodeDetector" in window ? new (window as any).BarcodeDetector({ formats: ["qr_code"] }) : null;
  const jsQR = native ? null : (await import("jsqr")).default;  // only browsers without a native detector download it
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  let stopped = false, frames = 0, dark = 0;

  async function detect(): Promise<string | null> {
    const w = video.videoWidth, h = video.videoHeight;
    if (!w || !h) return null;
    const k = Math.min(1, 640 / Math.max(w, h)); // decode a downscaled frame: fast enough on mid-range phones
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    if (frames < 20) { frames++; if (isBlack(img.data)) dark++; }
    if (native) return (await native.detect(video).catch(() => []))[0]?.rawValue ?? null;
    return jsQR?.(img.data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" })?.data ?? null;
  }
  const tick = async () => {
    if (stopped) return;
    const code = await detect().catch(() => null);
    if (stopped) return;
    if (code && onCode(code) !== false) return;  // false: not a code we take (say, a website QR), keep looking
    if (frames === 20 && dark === 20) await switchLens(); // 3 s of pure black: wrong lens
    setTimeout(tick, 150); // ~6 tries a second: enough to feel instant, light enough not to freeze slower phones
  };

  let triedOthers = false;
  async function switchLens() {
    if (triedOthers) return;
    triedOthers = true;
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
    const current = stream.getVideoTracks()[0]?.getSettings().deviceId;
    for (const c of cams) {
      if (c.deviceId === current || stopped) continue;
      stopStream();
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: c.deviceId } }, audio: false });
        video.srcObject = stream; await video.play(); frames = 0; dark = 0;
        return;
      } catch { /* try the next lens */ }
    }
  }

  tick();
  return () => { stopped = true; stopStream(); video.srcObject = null; };
}

function isBlack(d: Uint8ClampedArray) {
  let sum = 0, n = 0;
  for (let i = 0; i < d.length; i += 400) { sum += d[i] + d[i + 1] + d[i + 2]; n++; }
  return sum / (n * 3) < 6;
}
