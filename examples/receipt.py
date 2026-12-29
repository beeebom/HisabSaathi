"""Create a localized, spoken receipt for the fictional DEMO-042 scenario."""

import argparse
import base64
import sys
from pathlib import Path

from sarvamai import SarvamAI

if __package__:
    from .payment_note import api_key
else:
    from payment_note import api_key

LANGUAGES = (
    "bn-IN", "gu-IN", "hi-IN", "kn-IN", "ml-IN",
    "mr-IN", "od-IN", "pa-IN", "ta-IN", "te-IN",
)


def receipt(client, language, customer="Ramesh", balance_paise=30000):
    label = client.text.translate(
        input="Remaining balance", source_language_code="en-IN",
        target_language_code=language, model="sarvam-translate:v1",
    ).translated_text.strip()
    if not label:
        raise ValueError("Empty receipt translation")
    rupees, paise = divmod(balance_paise, 100)
    amount = f"{rupees}.{paise:02d}" if paise else str(rupees)
    text = f"{customer}. {label}: ₹{amount}."
    result = client.text_to_speech.convert(
        text=text, language_code=language, model="bulbul:v3",
        speaker="shubh", output_audio_codec="wav",
    )
    audio = base64.b64decode(result.audios[0], validate=True)
    if audio[:4] != b"RIFF" or audio[8:12] != b"WAVE" or len(audio) <= 44:
        raise ValueError("Expected WAV audio from Bulbul")
    return text, audio


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("language", choices=LANGUAGES)
    parser.add_argument("output", type=Path, help="New WAV file")
    args = parser.parse_args()
    key = api_key()
    if not key or args.output.exists():
        parser.error("Set SARVAM_API_KEY and choose an unused output path")
    text, audio = receipt(SarvamAI(api_subscription_key=key), args.language)
    with args.output.open("xb") as file:
        file.write(audio)
    sys.stdout.reconfigure(encoding="utf-8")
    print(f"Sample DEMO-042 | {args.language} | {text}")
