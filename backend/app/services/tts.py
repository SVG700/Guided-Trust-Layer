"""Natural voice for spoken verdicts: Sarvam Bulbul, neural voices for Indian English, Hindi and Kannada.

Optional: with no GTL_SARVAM_API_KEY the app speaks with the phone's own voice. Only the verdict line the server
wrote is sent (payee name, verdict, direction); never the payer's identity, location or the amount typed.
"""
import base64
import hashlib

import httpx

from .. import config

URL = "https://api.sarvam.ai/text-to-speech"
LANG = {"en": "en-IN", "hi": "hi-IN", "kn": "kn-IN"}
CACHE = config.ROOT / "backend" / "tts_cache"  # the same lines repeat a lot: synthesise each once


def enabled() -> bool:
    return bool(config.SARVAM_API_KEY)


def mp3(text: str, lang: str) -> bytes:
    body = {"text": text[:2500], "language_code": LANG.get(lang, "en-IN"), "model": config.SARVAM_MODEL,
            "output_audio_codec": "mp3", "pace": 0.95}
    if config.SARVAM_SPEAKER:
        body["speaker"] = config.SARVAM_SPEAKER
    f = CACHE / (hashlib.sha256(repr(sorted(body.items())).encode()).hexdigest()[:32] + ".mp3")
    if f.exists():
        return f.read_bytes()
    r = httpx.post(URL, json=body, headers={"api-subscription-key": config.SARVAM_API_KEY}, timeout=20)
    r.raise_for_status()
    audio = base64.b64decode(r.json()["audios"][0])
    CACHE.mkdir(exist_ok=True)
    f.write_bytes(audio)
    return audio
