export const rupees = (paise: number | null | undefined) =>
  paise == null ? "—" : "₹" + (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 });
/** Date and time in the reader's language ("kn", "hi"; default English). */
export const when = (iso: string | null | undefined, lang = "en") =>
  iso ? new Date(iso).toLocaleString(`${lang}-IN`, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";
export const ago = (iso: string, lang = "en") => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (lang !== "en") {  // Kannada, Hindi: the browser's own words for "5 minutes ago"
    const f = new Intl.RelativeTimeFormat(`${lang}-IN`, { numeric: "auto" });
    return s < 60 ? f.format(0, "second") : s < 3600 ? f.format(-Math.round(s / 60), "minute") : s < 86400 ? f.format(-Math.round(s / 3600), "hour") : f.format(-Math.round(s / 86400), "day");
  }
  return s < 60 ? "just now" : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`;
};
export const title = (s: string) => s.replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
