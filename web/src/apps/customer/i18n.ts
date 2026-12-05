import type { Lang } from "../../lib/api";

// Customer-app chrome only; the trust wording itself comes from the server (backend/app/texts.py).
// Kannada and Hindi need a native-speaker review before any real use.
const T = {
  en: {
    stepCode: "Type the code they read to you", lockCodeAsk: "approved with their fingerprint. They will call you and read a 4-digit code. Type it here.", unlock: "Unlock",
    officerAsked: "An officer or bank asked me to pay", officerQ: "Did the person say they are from the police, CBI, RBI, customs, a court or a bank, and ask you to pay this?", officerYes: "Yes, they did", askAgain: "Ask again", askAgainHint: "Sure it is genuine? Send it back to them. They decide again with their fingerprint, and read you a new code.", officerNo: "No", lockTitle: "Payment locked", lockHangUp: "Hang up the call", lockWait: "Waiting for your trusted person", lockCooling: "Cooling off after the call", lockOk: "Unlocked. You may pay now", lockNo: "Your trusted person said stop", iHungUp: "I have hung up", lockNoButton: "No button here can unlock this.",
    home: "Home", history: "History", shops: "Shops", profile: "Profile", scanPay: "Scan & Pay", tapPay: "Tap to Pay", balance: "Bank balance", recent: "Recent payments", report: "Report a problem", pointCamera: "Point at the QR", holdNear: "Hold near the shop's tag", verifying: "Checking this payee", opening: "Opening your UPI app", done: "Done",
    pay: "Pay", nearby: "Nearby", activity: "Activity", settings: "Settings",
    hello: "Check before you pay", scan: "Scan QR", demoQr: "Demo QR", pick: "Pick a QR",
    forWhat: "What is this payment for?", howMuch: "How much do you mean to pay?", say: "Say it",
    listening: "Listening…", check: "Check payee", checking: "Checking…",
    dontPay: "Don't pay", payAnyway: "Pay anyway", continue: "Continue to pay", cancel: "Cancel",
    takeMoment: "Take a moment", askSomeone: "Ask someone", whoVouches: "Who vouches?",
    neverShare: "Never share your UPI PIN or OTP with anyone.", replay: "Replay",
    nearbyTitle: "Verified shops nearby", useLocation: "Use my location", offline: "Offline",
  },
  kn: {
    stepCode: "ಅವರು ಹೇಳುವ ಕೋಡ್ ಟೈಪ್ ಮಾಡಿ", lockCodeAsk: "ಬೆರಳಚ್ಚಿನಿಂದ ಅನುಮೋದಿಸಿದ್ದಾರೆ. ಅವರು ಕರೆ ಮಾಡಿ 4 ಅಂಕಿಯ ಕೋಡ್ ಹೇಳುತ್ತಾರೆ. ಅದನ್ನು ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ.", unlock: "ತೆರೆಯಿರಿ",
    officerAsked: "ಅಧಿಕಾರಿ ಅಥವಾ ಬ್ಯಾಂಕ್ ಪಾವತಿಸಲು ಹೇಳಿದರು", officerQ: "ಆ ವ್ಯಕ್ತಿ ತಾವು ಪೊಲೀಸ್, CBI, RBI, ಕಸ್ಟಮ್ಸ್, ನ್ಯಾಯಾಲಯ ಅಥವಾ ಬ್ಯಾಂಕ್‌ನಿಂದ ಎಂದು ಹೇಳಿ ಇದನ್ನು ಪಾವತಿಸಲು ಕೇಳಿದರೆ?", officerYes: "ಹೌದು, ಕೇಳಿದರು", askAgain: "ಮತ್ತೆ ವಿನಂತಿಸಿ", askAgainHint: "ಇದು ನಿಜವೆಂದು ಖಚಿತವೇ? ಮತ್ತೆ ಅವರಿಗೆ ಕಳುಹಿಸಿ. ಅವರು ಮತ್ತೆ ಬೆರಳಚ್ಚಿನಿಂದ ನಿರ್ಧರಿಸಿ ಹೊಸ ಕೋಡ್ ಹೇಳುತ್ತಾರೆ.", officerNo: "ಇಲ್ಲ", lockTitle: "ಪಾವತಿ ತಡೆಹಿಡಿಯಲಾಗಿದೆ", lockHangUp: "ಕರೆ ಕಡಿತಗೊಳಿಸಿ", lockWait: "ನಿಮ್ಮ ನಂಬಿಕೆಯ ವ್ಯಕ್ತಿಗಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ", lockCooling: "ಕರೆಯ ನಂತರ ಕಾಯುವ ಸಮಯ", lockOk: "ತೆರೆಯಲಾಗಿದೆ. ಈಗ ಪಾವತಿಸಬಹುದು", lockNo: "ನಿಮ್ಮ ನಂಬಿಕೆಯ ವ್ಯಕ್ತಿ ಬೇಡ ಎಂದರು", iHungUp: "ನಾನು ಕರೆ ಕಡಿತಗೊಳಿಸಿದ್ದೇನೆ", lockNoButton: "ಇಲ್ಲಿನ ಯಾವ ಬಟನ್ ಕೂಡ ಇದನ್ನು ತೆರೆಯುವುದಿಲ್ಲ.",
    home: "ಮುಖಪುಟ", history: "ಇತಿಹಾಸ", shops: "ಅಂಗಡಿಗಳು", profile: "ಪ್ರೊಫೈಲ್", scanPay: "ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಪಾವತಿಸಿ", tapPay: "ಟ್ಯಾಪ್ ಮಾಡಿ ಪಾವತಿಸಿ", balance: "ಬ್ಯಾಂಕ್ ಬ್ಯಾಲೆನ್ಸ್", recent: "ಇತ್ತೀಚಿನ ಪಾವತಿಗಳು", report: "ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ", pointCamera: "QR ಕಡೆ ಕ್ಯಾಮೆರಾ ಹಿಡಿಯಿರಿ", holdNear: "ಅಂಗಡಿಯ ಟ್ಯಾಗ್ ಹತ್ತಿರ ಹಿಡಿಯಿರಿ", verifying: "ಪಾವತಿದಾರರನ್ನು ಪರಿಶೀಲಿಸುತ್ತಿದೆ", opening: "ನಿಮ್ಮ UPI ಆ್ಯಪ್ ತೆರೆಯುತ್ತಿದೆ", done: "ಮುಗಿದಿದೆ",
    pay: "ಪಾವತಿ", nearby: "ಹತ್ತಿರ", activity: "ಚಟುವಟಿಕೆ", settings: "ಸೆಟ್ಟಿಂಗ್",
    hello: "ಪಾವತಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ", scan: "QR ಸ್ಕ್ಯಾನ್", demoQr: "ಡೆಮೊ QR", pick: "QR ಆಯ್ಕೆಮಾಡಿ",
    forWhat: "ಈ ಪಾವತಿ ಯಾವುದಕ್ಕೆ?", howMuch: "ಎಷ್ಟು ಪಾವತಿಸಬೇಕು?", say: "ಹೇಳಿ",
    listening: "ಕೇಳುತ್ತಿದೆ…", check: "ಪರಿಶೀಲಿಸಿ", checking: "ಪರಿಶೀಲಿಸುತ್ತಿದೆ…",
    dontPay: "ಪಾವತಿಸಬೇಡಿ", payAnyway: "ಆದರೂ ಪಾವತಿಸಿ", continue: "ಪಾವತಿ ಮುಂದುವರಿಸಿ", cancel: "ರದ್ದು",
    takeMoment: "ಸ್ವಲ್ಪ ನಿಲ್ಲಿ", askSomeone: "ಯಾರನ್ನಾದರೂ ಕೇಳಿ", whoVouches: "ಯಾರು ಖಚಿತಪಡಿಸುತ್ತಾರೆ?",
    neverShare: "ನಿಮ್ಮ UPI PIN ಅಥವಾ OTP ಯಾರಿಗೂ ಹೇಳಬೇಡಿ.", replay: "ಮತ್ತೆ ಕೇಳಿ",
    nearbyTitle: "ಹತ್ತಿರದ ಪರಿಶೀಲಿತ ಅಂಗಡಿಗಳು", useLocation: "ನನ್ನ ಸ್ಥಳ ಬಳಸಿ", offline: "ಆಫ್‌ಲೈನ್",
  },
  hi: {
    stepCode: "वे जो कोड बताएँ, उसे टाइप करें", lockCodeAsk: "ने फ़िंगरप्रिंट से मंज़ूरी दी। वे आपको कॉल करके 4 अंकों का कोड बताएँगे। उसे यहाँ टाइप करें।", unlock: "खोलें",
    officerAsked: "किसी अधिकारी या बैंक ने भुगतान करने को कहा", officerQ: "क्या उस व्यक्ति ने खुद को पुलिस, CBI, RBI, कस्टम, कोर्ट या बैंक से बताकर यह भुगतान करने को कहा?", officerYes: "हाँ, कहा", askAgain: "फिर से पूछें", askAgainHint: "क्या आपको यकीन है कि यह सही है? इसे फिर उन्हें भेजिए। वे फिर से फ़िंगरप्रिंट से तय करेंगे और आपको नया कोड बताएँगे।", officerNo: "नहीं", lockTitle: "भुगतान रोका गया", lockHangUp: "कॉल काटिए", lockWait: "आपके भरोसेमंद व्यक्ति का इंतज़ार", lockCooling: "कॉल के बाद रुकने का समय", lockOk: "खुल गया। अब भुगतान कर सकते हैं", lockNo: "आपके भरोसेमंद व्यक्ति ने मना किया", iHungUp: "मैंने कॉल काट दी", lockNoButton: "यहाँ का कोई बटन इसे नहीं खोल सकता।",
    home: "होम", history: "इतिहास", shops: "दुकानें", profile: "प्रोफ़ाइल", scanPay: "स्कैन करें, भुगतान करें", tapPay: "टैप करके भुगतान", balance: "बैंक बैलेंस", recent: "हाल के भुगतान", report: "समस्या की रिपोर्ट करें", pointCamera: "QR की ओर कैमरा रखें", holdNear: "दुकान के टैग के पास रखें", verifying: "प्राप्तकर्ता की जाँच हो रही है", opening: "आपका UPI ऐप खुल रहा है", done: "हो गया",
    pay: "भुगतान", nearby: "आसपास", activity: "गतिविधि", settings: "सेटिंग",
    hello: "भुगतान से पहले जाँचें", scan: "QR स्कैन", demoQr: "डेमो QR", pick: "QR चुनें",
    forWhat: "यह भुगतान किसके लिए है?", howMuch: "कितना भुगतान करना है?", say: "बोलिए",
    listening: "सुन रहा है…", check: "जाँचें", checking: "जाँच हो रही है…",
    dontPay: "भुगतान न करें", payAnyway: "फिर भी भुगतान करें", continue: "भुगतान जारी रखें", cancel: "रद्द करें",
    takeMoment: "एक पल रुकिए", askSomeone: "किसी से पूछें", whoVouches: "कौन पुष्टि करता है?",
    neverShare: "अपना UPI PIN या OTP किसी को न बताएं।", replay: "फिर सुनें",
    nearbyTitle: "आसपास की सत्यापित दुकानें", useLocation: "मेरी लोकेशन", offline: "ऑफ़लाइन",
  },
} satisfies Record<Lang, Record<string, string>>;

export type Key = keyof typeof T.en;
export const t = (lang: Lang, k: Key) => T[lang][k] ?? T.en[k];

export const CATEGORIES: [string, Record<Lang, string>][] = [
  ["food", { en: "Food", kn: "ಊಟ", hi: "खाना" }],
  ["grocery", { en: "Groceries", kn: "ದಿನಸಿ", hi: "किराना" }],
  ["parking", { en: "Parking", kn: "ಪಾರ್ಕಿಂಗ್", hi: "पार्किंग" }],
  ["pharmacy", { en: "Medicine", kn: "ಔಷಧ", hi: "दवा" }],
  ["society", { en: "Society", kn: "ಸೊಸೈಟಿ", hi: "सोसाइटी" }],
  ["donation", { en: "Donation", kn: "ದೇಣಿಗೆ", hi: "दान" }],
  ["electronics", { en: "Electronics", kn: "ಎಲೆಕ್ಟ್ರಾನಿಕ್ಸ್", hi: "इलेक्ट्रॉनिक्स" }],
  ["person", { en: "A person", kn: "ವ್ಯಕ್ತಿ", hi: "व्यक्ति" }],
];
