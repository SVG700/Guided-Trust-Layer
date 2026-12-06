import scenes from "../../../../seed/scenes.json";

export const QRS = scenes.qrs as Record<string, string>;

export interface Sensors {
  call_active: boolean; screen_share: boolean; qr_from_image: boolean; collect_request: boolean; first_time_payee?: boolean;
  voip_call?: boolean; call_ended_2_min_ago?: boolean; payer_said_an_officer_asked?: boolean; remote_access_app?: boolean;
}
export interface Scenario {
  n: number; title: string; expect: string; qr?: string; outlet?: string; category?: string; rupees?: number;
  sensors?: Partial<Sensors>; lang?: "en" | "kn" | "hi"; offline?: boolean; regular?: boolean;
  /** For merchant-side or payment-side scenes: what to do after the check. */
  then?: "pay-pending" | "pay-success" | "pay-reversal" | "merchant";
}

// The 24 demo scenarios. Each preset fills the payer's screen and the simulated sensors, then runs a real check.
export const SCENARIOS: Scenario[] = [
  { n: 1, title: "Genuine shop at its own counter", expect: "Verified", qr: "genuine_tiffin", outlet: "out_tiffin", category: "food", rupees: 120 },
  { n: 2, title: "Sticker pasted over the shop's QR", expect: "Caution · wrong place", qr: "swapped_carpark", outlet: "out_carpark", category: "parking", rupees: 50 },
  { n: 3, title: "Unknown street vendor", expect: "Not confirmed", qr: "street_chai", category: "food", rupees: 20 },
  { n: 4, title: "Credential revoked by its issuer", expect: "Stop advised", qr: "revoked_mobiles", category: "electronics", rupees: 1500 },
  { n: 5, title: "Society moved bank, issuer confirmed", expect: "Verified · change confirmed", qr: "society_new_confirmed", category: "society", regular: true },
  { n: 6, title: "QR registered at another shop", expect: "Caution · registered elsewhere", qr: "freshveg", outlet: "out_tiffin", category: "food", rupees: 90 },
  { n: 7, title: "QR asks more than you meant", expect: "Caution · amount", qr: "tiffin_5000", category: "food", rupees: 500 },
  { n: 8, title: "Payee is not what you came for", expect: "Caution · category", qr: "gadget", category: "parking", rupees: 50 },
  { n: 9, title: "First payment to a new person", expect: "Not confirmed · check the name", qr: "new_person", category: "person", sensors: { first_time_payee: true } },
  { n: 10, title: "On a call, someone is coaching you", expect: "Pause: hang up first. Paying while still on the call locks it", qr: "senior_call", sensors: { call_active: true, first_time_payee: true }, lang: "kn" },
  { n: 11, title: "'Scan to receive' money", expect: "Caution · you are SENDING", qr: "scan_to_receive" },
  { n: 12, title: "Your regular payee, new account", expect: "Caution · payee changed", qr: "society_changed", category: "society", regular: true },
  { n: 13, title: "Shop owner gets a plate alert", expect: "Merchant app: alert", qr: "swapped_carpark", outlet: "out_carpark", then: "merchant" },
  { n: 14, title: "Fake payment screenshot at the counter", expect: "Merchant app: no credit found", then: "merchant" },
  { n: 15, title: "Payment pending at the bank", expect: "Pending → reconciled later", qr: "genuine_kirana", outlet: "out_kirana", category: "grocery", rupees: 240, then: "pay-pending" },
  { n: 16, title: "Payment succeeds and matches", expect: "Matched", qr: "genuine_kirana", outlet: "out_kirana", category: "grocery", rupees: 240, then: "pay-success" },
  { n: 17, title: "Payment reversed", expect: "Reversed", qr: "genuine_kirana", outlet: "out_kirana", category: "grocery", rupees: 240, then: "pay-reversal" },
  { n: 18, title: "Chain pharmacy, one VPA, many outlets", expect: "Verified (cloned store id → Caution)", qr: "medicals_shared", outlet: "out_med2", category: "pharmacy", rupees: 300 },
  { n: 19, title: "New merchant, no payment history", expect: "Verified by issuer", qr: "juice_new_merchant", outlet: "out_juice", category: "food", rupees: 60 },
  { n: 20, title: "No internet at the shop", expect: "Offline check from saved list", qr: "genuine_tiffin", outlet: "out_tiffin", category: "food", rupees: 120, offline: true },
  { n: 22, title: "'CBI officer' on a WhatsApp video call", expect: "Locked · hang up, then Ravi decides", qr: "cbi_safe_account", sensors: { call_active: true, voip_call: true, payer_said_an_officer_asked: true, first_time_payee: true } },
  { n: 23, title: "'Hang up and pay now', 2 minutes later", expect: "Pause: the call just ended. Under ₹10,000, so no lock", qr: "new_person", rupees: 8000, sensors: { call_ended_2_min_ago: true, first_time_payee: true } },
  { n: 24, title: "Caller asks you to share your screen", expect: "Locked · screen shared on a call", qr: "senior_call", sensors: { call_active: true, screen_share: true, first_time_payee: true } },
  { n: 21, title: "Bank flags a mule account", expect: "Stop advised, after the bank console pushes its feed", qr: "mule_cash", rupees: 4000, sensors: { first_time_payee: true } },
];

// The same 21 scenarios told as five short stories, for the demo panel and the stage view.
export const CHAPTERS: [string, number[]][] = [
  ["Everyday shops", [1, 19, 18, 3, 20]],
  ["Wrong place, wrong amount", [2, 6, 7, 8]],
  ["People and pressure", [9, 11, 12, 5]],
  ["Digital-arrest calls: the lock", [22, 24, 10, 23]],
  ["Issuer, bank and shop owner act", [4, 21, 13, 14]],
  ["After you pay", [15, 16, 17]],
];
