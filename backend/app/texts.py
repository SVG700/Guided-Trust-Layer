"""Fixed wording for every state and action (design/02-experience.md §2).

Kannada and Hindi: NEEDS NATIVE-SPEAKER CHECK. Never use the words safe / fraud / scam here.
"""
STATE = {
    "VERIFIED": {"en": "VERIFIED", "kn": "ಪರಿಶೀಲಿಸಲಾಗಿದೆ", "hi": "सत्यापित"},
    "UNVERIFIED": {"en": "NOT CONFIRMED", "kn": "ದೃಢಪಟ್ಟಿಲ್ಲ", "hi": "पुष्टि नहीं"},
    "CAUTION": {"en": "CAUTION", "kn": "ಎಚ್ಚರಿಕೆ", "hi": "सावधान"},
    "STOP_ADVISED": {"en": "STOP ADVISED", "kn": "ನಿಲ್ಲಿಸಲು ಸಲಹೆ", "hi": "रुकने की सलाह"},
}
LINE = {
    "verified": {"en": "Confirmed by {issuer} at this place.", "kn": "{issuer} ಈ ಸ್ಥಳದಲ್ಲಿ ಇವರನ್ನು ದೃಢಪಡಿಸಿದೆ.",
                 "hi": "{issuer} ने इस जगह पर इनकी पुष्टि की है।"},
    "verified_offsite": {"en": "Confirmed by {issuer}.", "kn": "{issuer} ಇವರನ್ನು ದೃಢಪಡಿಸಿದೆ.", "hi": "{issuer} ने इनकी पुष्टि की है।"},
    "change_confirmed": {"en": "New account confirmed by {issuer}.", "kn": "ಹೊಸ ಖಾತೆಯನ್ನು {issuer} ದೃಢಪಡಿಸಿದೆ.",
                         "hi": "नए खाते की पुष्टि {issuer} ने की है।"},
    "unverified": {"en": "We have no record of this payee. That alone does not mean anything is wrong. Check the name.",
                   "kn": "ಈ ಪಾವತಿದಾರರ ದಾಖಲೆ ನಮ್ಮಲ್ಲಿ ಇಲ್ಲ. ಅಷ್ಟು ಮಾತ್ರಕ್ಕೆ ತಪ್ಪು ಎಂದಲ್ಲ. ಹೆಸರು ನೋಡಿ.",
                   "hi": "हमारे पास इस प्राप्तकर्ता का रिकॉर्ड नहीं है। सिर्फ़ इससे कुछ गलत नहीं है। नाम देख लें।"},
    "stop": {"en": "This payee's registration was withdrawn. We advise you not to pay.",
             "kn": "ಈ ಪಾವತಿದಾರರ ನೋಂದಣಿ ಹಿಂಪಡೆಯಲಾಗಿದೆ. ಪಾವತಿಸದಿರಲು ಸಲಹೆ.",
             "hi": "इस प्राप्तकर्ता का पंजीकरण वापस ले लिया गया है। हमारी सलाह: भुगतान न करें।"},
    "stop_flag": {"en": "This payee has been reported by a partner bank. We advise you not to pay.",
                  "kn": "ಈ ಪಾವತಿದಾರರ ಬಗ್ಗೆ ಪಾಲುದಾರ ಬ್ಯಾಂಕ್ ವರದಿ ಮಾಡಿದೆ. ಪಾವತಿಸದಿರಲು ಸಲಹೆ.",
                  "hi": "इस प्राप्तकर्ता की शिकायत एक साझेदार बैंक ने की है। हमारी सलाह: भुगतान न करें।"},
    "stop_risk": {"en": "Banks have marked this UPI ID as high-risk. We advise you not to pay.",
                  "kn": "ಬ್ಯಾಂಕ್‌ಗಳು ಈ UPI ID ಅನ್ನು ಅಪಾಯಕಾರಿ ಎಂದು ಗುರುತಿಸಿವೆ. ಪಾವತಿಸದಿರಲು ಸಲಹೆ.",
                  "hi": "बैंकों ने इस UPI ID को जोखिम वाला बताया है। हमारी सलाह: भुगतान न करें।"},
    "wrong_place": {"en": "This QR is not registered for this place.", "kn": "ಈ QR ಈ ಸ್ಥಳಕ್ಕೆ ನೋಂದಾಯಿತವಾಗಿಲ್ಲ.",
                    "hi": "यह QR इस जगह के लिए पंजीकृत नहीं है।"},
    "wrong_place_elsewhere": {"en": "This QR is registered at {elsewhere}, not here.", "kn": "ಈ QR {elsewhere} ನಲ್ಲಿ ನೋಂದಾಯಿತವಾಗಿದೆ, ಇಲ್ಲಿ ಅಲ್ಲ.",
                              "hi": "यह QR {elsewhere} के लिए पंजीकृत है, यहाँ के लिए नहीं।"},
    "msid_mismatch": {"en": "This QR names a shop that this account is not registered to.", "kn": "ಈ QR ಹೆಸರಿಸಿರುವ ಅಂಗಡಿಗೆ ಈ ಖಾತೆ ನೋಂದಾಯಿತವಾಗಿಲ್ಲ.",
                      "hi": "यह QR जिस दुकान का नाम लेता है, यह खाता उसके लिए पंजीकृत नहीं है।"},
    "retired": {"en": "This account is no longer used by {payee}. Ask them for their current QR.", "kn": "{payee} ಈ ಖಾತೆಯನ್ನು ಈಗ ಬಳಸುತ್ತಿಲ್ಲ. ಅವರ ಈಗಿನ QR ಕೇಳಿ.",
                "hi": "{payee} अब इस खाते का उपयोग नहीं करते। उनका मौजूदा QR माँगें।"},
    "stale": {"en": "We could not confirm this payee's registration right now. Check the name.", "kn": "ಈಗ ಈ ಪಾವತಿದಾರರ ನೋಂದಣಿ ದೃಢಪಡಿಸಲು ಆಗಲಿಲ್ಲ. ಹೆಸರು ನೋಡಿ.",
              "hi": "अभी इस प्राप्तकर्ता का पंजीकरण पक्का नहीं हो सका। नाम देख लें।"},
    "category": {"en": "You said {intent}. This payee is listed as {category}.", "kn": "ನೀವು {intent} ಎಂದಿರಿ. ಈ ಪಾವತಿದಾರರು {category}.",
                 "hi": "आपने {intent} कहा। यह प्राप्तकर्ता {category} है।"},
    "amount": {"en": "You said ₹{said}. This asks for ₹{amt}.", "kn": "ನೀವು ₹{said} ಎಂದಿರಿ. ಇಲ್ಲಿ ₹{amt} ಕೇಳಲಾಗಿದೆ.",
               "hi": "आपने ₹{said} कहा। यहाँ ₹{amt} माँगे गए हैं।"},
    "receive_trick": {"en": "You are SENDING ₹{amt}. You will not receive money. A PIN is only for sending.",
                      "kn": "ನೀವು ₹{amt} ಕಳುಹಿಸುತ್ತಿದ್ದೀರಿ. ನಿಮಗೆ ಹಣ ಬರುವುದಿಲ್ಲ. PIN ಹಣ ಕಳುಹಿಸಲು ಮಾತ್ರ.",
                      "hi": "आप ₹{amt} भेज रहे हैं। आपको पैसे नहीं मिलेंगे। PIN सिर्फ़ भेजने के लिए है।"},
    "call_new_payee": {"en": "You are on a call and paying someone new. Take a moment. Banks never ask for payment or PIN on a call.",
                       "kn": "ನೀವು ಕರೆಯಲ್ಲಿದ್ದೀರಿ, ಹೊಸಬರಿಗೆ ಪಾವತಿಸುತ್ತಿದ್ದೀರಿ. ಸ್ವಲ್ಪ ಸಮಯ ತೆಗೆದುಕೊಳ್ಳಿ. ಬ್ಯಾಂಕ್ ಕರೆಯಲ್ಲಿ ಹಣ ಅಥವಾ PIN ಕೇಳುವುದಿಲ್ಲ.",
                       "hi": "आप कॉल पर हैं और किसी नए को भुगतान कर रहे हैं। थोड़ा रुकिए। बैंक कॉल पर कभी पैसे या PIN नहीं माँगता।"},
    "call_new_payee_big": {"en": "You are on a call and sending a large amount to a new account. Hang up first. If you pay while still on this call, the payment locks until your trusted person checks it.",
                           "kn": "ನೀವು ಕರೆಯಲ್ಲಿದ್ದೀರಿ, ಹೊಸ ಖಾತೆಗೆ ದೊಡ್ಡ ಮೊತ್ತ ಕಳುಹಿಸುತ್ತಿದ್ದೀರಿ. ಮೊದಲು ಕರೆ ಕಡಿತಗೊಳಿಸಿ. ಕರೆಯಲ್ಲಿದ್ದುಕೊಂಡೇ ಪಾವತಿಸಿದರೆ, ನಿಮ್ಮ ನಂಬಿಕೆಯ ವ್ಯಕ್ತಿ ನೋಡುವವರೆಗೆ ಈ ಪಾವತಿ ತಡೆಹಿಡಿಯಲಾಗುತ್ತದೆ.",
                           "hi": "आप कॉल पर हैं और किसी नए खाते में बड़ी रकम भेज रहे हैं। पहले कॉल काटिए। अगर कॉल पर रहते हुए भुगतान करेंगे, तो यह भुगतान आपके भरोसेमंद व्यक्ति के देखने तक रुक जाएगा।"},
    "call_lock": {"en": "Stop. No police, CBI, RBI or court officer ever asks for money on a call. 'Digital arrest' does not exist. Hang up. This payment stays locked until {contact} says it is OK.",
                  "kn": "ನಿಲ್ಲಿ. ಪೊಲೀಸ್, CBI, RBI ಅಥವಾ ನ್ಯಾಯಾಲಯದ ಯಾವ ಅಧಿಕಾರಿಯೂ ಕರೆಯಲ್ಲಿ ಹಣ ಕೇಳುವುದಿಲ್ಲ. 'ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್' ಎಂಬುದೇ ಇಲ್ಲ. ಕರೆ ಕಡಿತಗೊಳಿಸಿ. {contact} ಸರಿ ಎನ್ನುವವರೆಗೆ ಈ ಪಾವತಿ ತಡೆಹಿಡಿಯಲಾಗಿದೆ.",
                  "hi": "रुकिए। पुलिस, CBI, RBI या कोर्ट का कोई अधिकारी कॉल पर कभी पैसे नहीं माँगता। 'डिजिटल अरेस्ट' जैसा कुछ नहीं होता। कॉल काटिए। यह भुगतान तब तक रुका है जब तक {contact} हाँ नहीं कहते।"},
    "call_lock_wait": {"en": "Stop. No police, CBI, RBI or court officer ever asks for money on a call. 'Digital arrest' does not exist. Hang up. This payment stays locked for {hours} hours after the call ends.",
                       "kn": "ನಿಲ್ಲಿ. ಪೊಲೀಸ್, CBI, RBI ಅಥವಾ ನ್ಯಾಯಾಲಯದ ಯಾವ ಅಧಿಕಾರಿಯೂ ಕರೆಯಲ್ಲಿ ಹಣ ಕೇಳುವುದಿಲ್ಲ. 'ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್' ಎಂಬುದೇ ಇಲ್ಲ. ಕರೆ ಕಡಿತಗೊಳಿಸಿ. ಕರೆ ಮುಗಿದ ನಂತರ {hours} ಗಂಟೆ ಈ ಪಾವತಿ ತಡೆಹಿಡಿಯಲಾಗಿದೆ.",
                       "hi": "रुकिए। पुलिस, CBI, RBI या कोर्ट का कोई अधिकारी कॉल पर कभी पैसे नहीं माँगता। 'डिजिटल अरेस्ट' जैसा कुछ नहीं होता। कॉल काटिए। कॉल खत्म होने के बाद {hours} घंटे तक यह भुगतान रुका रहेगा।"},
    "account_changed": {"en": "This is not the account you usually pay. Please check with them directly first.",
                        "kn": "ನೀವು ಸಾಮಾನ್ಯವಾಗಿ ಪಾವತಿಸುವ ಖಾತೆ ಇದಲ್ಲ. ಮೊದಲು ಅವರನ್ನೇ ನೇರವಾಗಿ ಕೇಳಿ.",
                        "hi": "यह वह खाता नहीं है जिसमें आप आमतौर पर भुगतान करते हैं। पहले उनसे सीधे पूछ लें।"},
}
DIRECTION = {"en": "You are SENDING ₹{amt}", "kn": "ನೀವು ₹{amt} ಕಳುಹಿಸುತ್ತಿದ್ದೀರಿ", "hi": "आप ₹{amt} भेज रहे हैं"}
DIRECTION_ANY = {"en": "You are SENDING money", "kn": "ನೀವು ಹಣ ಕಳುಹಿಸುತ್ತಿದ್ದೀರಿ", "hi": "आप पैसे भेज रहे हैं"}  # amount not known yet
CATEGORY = {
    "food": {"en": "food shop", "kn": "ಊಟದ ಅಂಗಡಿ", "hi": "खाने की दुकान"},
    "grocery": {"en": "grocery shop", "kn": "ದಿನಸಿ ಅಂಗಡಿ", "hi": "किराना दुकान"},
    "parking": {"en": "parking", "kn": "ಪಾರ್ಕಿಂಗ್", "hi": "पार्किंग"},
    "pharmacy": {"en": "medical shop", "kn": "ಔಷಧಿ ಅಂಗಡಿ", "hi": "दवा की दुकान"},
    "electronics": {"en": "electronics shop", "kn": "ಎಲೆಕ್ಟ್ರಾನಿಕ್ಸ್ ಅಂಗಡಿ", "hi": "इलेक्ट्रॉनिक्स दुकान"},
    "fees": {"en": "college or school", "kn": "ಕಾಲೇಜು ಅಥವಾ ಶಾಲೆ", "hi": "कॉलेज या स्कूल"},
    "donation": {"en": "temple or charity", "kn": "ದೇವಸ್ಥಾನ ಅಥವಾ ದತ್ತಿ", "hi": "मंदिर या दान संस्था"},
    "rent": {"en": "rent", "kn": "ಬಾಡಿಗೆ", "hi": "किराया"},
    "society": {"en": "housing society", "kn": "ವಸತಿ ಸಂಘ", "hi": "हाउसिंग सोसाइटी"},
}


def rupees(paise: int | None) -> str:
    if not paise:
        return "0"
    r, p = divmod(paise, 100)
    return f"{r:,}" + (f".{p:02d}" if p else "")


def render(state, action, reasons, lang, payee_name, issuer_name, amount_paise, intent, payee_category, elsewhere=None,
           contact=None, cooling_hours=24):
    lang = lang if lang in ("en", "kn", "hi") else "en"
    cat = lambda c: CATEGORY.get(c, {}).get(lang, c or "")
    if action == "ADVISE_STOP":
        key = "stop" if "REVOKED" in reasons else "stop_risk" if "BANK_RISK_FLAG" in reasons else "stop_flag"
    elif action == "HOLD_CONFIRM_CHANGE":
        key = "account_changed"
    elif action == "LOCK_OFF_CALL":
        key = "call_lock" if contact else "call_lock_wait"
    elif action == "HOLD_ASK_SOMEONE":
        key = "call_new_payee_big" if "HANG_UP_OR_LOCK" in reasons else "call_new_payee"
    elif action == "CONFIRM_PLACE":
        key = "msid_mismatch" if "MSID_MISMATCH" in reasons else "wrong_place_elsewhere" if elsewhere else "wrong_place"
    elif action == "DIRECTION_WARN":
        key = "receive_trick"
    elif action == "EXPLAIN_CONFIRM":
        key = "category" if "CATEGORY_MISMATCH" in reasons else "amount"
    elif state == "VERIFIED":
        key = ("change_confirmed" if "CHANGE_CONFIRMED_BY_ISSUER" in reasons
               else "verified" if action == "FAST_LANE" else "verified_offsite")
    else:
        key = "retired" if "DESTINATION_RETIRED" in reasons else "stale" if "STALE_STATUS" in reasons else "unverified"
    line = LINE[key][lang].format(
        issuer=issuer_name or "", elsewhere=elsewhere or "", payee=payee_name or "", amt=rupees(amount_paise), category=cat(payee_category),
        intent=cat(intent.category) if intent else "", said=rupees(intent.max_amount_paise) if intent else "",
        contact=contact or "", hours=cooling_hours)
    direction = DIRECTION[lang].format(amt=rupees(amount_paise)) if amount_paise else DIRECTION_ANY[lang]
    voice = " ".join(x for x in (payee_name and key != "retired" and f"{payee_name}.", line, "" if key == "receive_trick" else direction + ".") if x)
    return {"lang": lang, "headline": STATE[state][lang], "line": line, "direction": direction, "voice_line": voice}
