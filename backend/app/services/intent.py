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
UNIT = r"kgs?|kilos?|grams?|gms?|g|litres?|liters?|ltrs?|l|ml|km|pcs|pieces?|packets?|dozen|x"
# groups: 1 currency before, 2 the number, 3 currency after, 4 a unit after ("2 kg" is a weight, not ₹2)
AMOUNT = re.compile(rf"(₹|(?<![a-z])rs\.?|(?<![a-z])inr)?\s*(\d[\d,]*(?:\.\d{{1,2}})?)\s*"
                    rf"(?:(₹|rs\.?|rupees?|रुपये|रुपए|ರೂಪಾಯಿ|ರೂ)|({UNIT})(?![a-z]))?", re.I)
# Latin words match whole (with a plural s): "coffee" is not "fee", "current" is not "rent". Indian scripts keep
# substring matching, since Python's word boundaries split them at vowel signs.
WORD = {w: re.compile(rf"(?<![a-z]){re.escape(w)}s?(?![a-z])") for ws in CATS.values() for w in ws}


def parse(text: str) -> dict:
    t = text.lower()
    cat = next((c for c, words in CATS.items() if any(WORD[w].search(t) for w in words)), None)
    found = [m for m in AMOUNT.finditer(t) if m.group(2)]
    money = [m for m in found if m.group(1) or m.group(3)] or [m for m in found if not m.group(4)]
    amt = None
    if money:  # a number marked as rupees wins; else the first that is not a quantity
        rs, _, ps = money[0].group(2).replace(",", "").partition(".")
        amt = int(rs) * 100 + int((ps + "00")[:2])
    direction = "receive" if any(w in t for w in RECEIVE) else "pay"
    authority = any(w in f" {t} " for w in AUTHORITY)
    return {"category": cat, "max_amount_paise": amt or None, "direction": direction, "authority": authority, "source": "regex"}
