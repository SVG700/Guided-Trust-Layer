// Tap to Pay: reads a UPI payment link from a shop's NFC tag (Web NFC, Chrome on Android over HTTPS).
// The tag only carries the same upi://pay link as the QR, so a tap goes through exactly the same trust check.
// shortcut: desktop and iPhone browsers have no Web NFC; the demo offers simulated taps there.
export const canTap = () => "NDEFReader" in window;

export async function readTag(onLink: (upi: string) => void, signal: AbortSignal) {
  const reader = new (window as any).NDEFReader();
  await reader.scan({ signal });
  reader.onreading = (e: any) => {
    for (const rec of e.message.records) {
      if (rec.recordType !== "url" && rec.recordType !== "text") continue;
      const text = new TextDecoder(rec.encoding ?? "utf-8").decode(rec.data);
      if (text.startsWith("upi://")) return onLink(text);
    }
  };
}
