"""Turn what the user said or typed into {category, max_amount_paise, direction}.

Deterministic regex for en/hi/kn first. The engine never sees raw text, and this module never decides.
"""
import re

CATS = {
    "parking": ["parking", "park", "पार्किंग", "ಪಾರ್ಕಿಂಗ್"],
    "grocery": ["grocery", "groceries", "kirana", "vegetable", "veg", "किराना", "सब्ज़ी", "सब्जी", "ದಿನಸಿ", "ತರಕಾರಿ"],
    "food": ["food", "tiffin", "lunch", "dinner", "breakfast", "hotel", "restaurant", "खाना", "नाश्ता", "ಊಟ", "ತಿಂಡಿ", "ಹೋಟೆಲ್"],
    "pharmacy": ["medicine", "medical", "pharmacy", "tablet", "दवा", "दवाई", "ಔಷಧ", "ಮೆಡಿಕಲ್"],
    "fees": ["fee", "fees", "college", "school", "tuition", "फीस", "शुल्क", "ಶುಲ್ಕ", "ಫೀ"],
    "donation": ["donation", "temple", "church", "mosque", "दान", "मंदिर", "ದಾನ", "ದೇವಸ್ಥಾನ"],
    "society": ["society", "maintenance", "apartment", "सोसाइटी", "मेंटेनेंस", "ನಿರ್ವಹಣೆ", "ಸೊಸೈಟಿ"],
    "rent": ["rent", "किराया", "ಬಾಡಿಗೆ"],
    "electronics": ["electronics", "mobile", "phone", "laptop", "इलेक्ट्रॉनिक्स", "ಮೊಬೈಲ್"],
}
RECEIVE = ["receive", "get money", "refund", "cashback", "prize", "मिलेगा", "मिलेंगे", "वापस", "ಬರುತ್ತೆ", "ಸಿಗುತ್ತೆ"]
# Who the payer says asked for the money. Genuine officers never collect money on a call (MHA / I4C advisories).
AUTHORITY = ["police", "cbi", "rbi", "reserve bank", "customs", "narcotics", "ncb", "enforcement directorate", " ed ",
             "income tax", "trai", "court", "judge", "arrest", "warrant", "officer", "safe account", "verification account",
             "पुलिस", "सीबीआई", "आरबीआई", "कस्टम", "गिरफ्तार", "अरेस्ट", "अधिकारी", "कोर्ट",
             "ಪೊಲೀಸ್", "ಸಿಬಿಐ", "ಆರ್‌ಬಿಐ", "ಕಸ್ಟಮ್ಸ್", "ಬಂಧನ", "ಅರೆಸ್ಟ್", "ಅಧಿಕಾರಿ", "ನ್ಯಾಯಾಲಯ"]
AMOUNT = re.compile(r"(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(?:₹|rs\.?|rupees?|रुपये|रुपए|ರೂಪಾಯಿ|ರೂ)?", re.I)


def parse(text: str) -> dict:
    t = text.lower()
    cat = next((c for c, words in CATS.items() if any(w in t for w in words)), None)
    amounts = [m.group(1).replace(",", "") for m in AMOUNT.finditer(t) if m.group(1)]
    amt = None
    if amounts:
        rs, _, ps = amounts[0].partition(".")
        amt = int(rs) * 100 + int((ps + "00")[:2])
    direction = "receive" if any(w in t for w in RECEIVE) else "pay"
    authority = any(w in f" {t} " for w in AUTHORITY)
    return {"category": cat, "max_amount_paise": amt or None, "direction": direction, "authority": authority, "source": "regex"}
