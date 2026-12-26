"""Preview whether a sample UPI payment belongs to Ramesh's old credit."""

import argparse
import os
import sys
from pathlib import Path

from sarvamai import SarvamAI


def api_key():
    key = os.environ.get("SARVAM_API_KEY", "").strip()
    if key:
        return key
    env_file = Path(__file__).resolve().parents[1] / ".env"
    if env_file.is_file():
        for line in env_file.read_text(encoding="utf-8-sig").splitlines():
            name, _, value = line.partition("=")
            if name.strip() == "SARVAM_API_KEY":
                return value.strip()
    return ""


def preview(client, note):
    reply = client.chat.completions_v2(
        model="sarvam-105b-conversations",
        messages=[
            {"role": "system", "content": (
                "You review a fictional shop payment note in any Indian language. "
                "Answer MATCH only if the note clearly says this payment repays "
                "Ramesh's earlier udhaar/credit. Otherwise answer REVIEW. "
                "Return exactly one word: MATCH or REVIEW."
            )},
            {"role": "user", "content": note},
        ],
        max_tokens=12,
    )
    return (reply.choices[0].message.content or "").strip().upper() == "MATCH"


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--text", help="Type a payment note in any supported language")
    source.add_argument("--audio", type=Path, help="Short voice note, up to 30 seconds")
    args = parser.parse_args()

    if args.text is not None and not args.text.strip():
        parser.error("--text cannot be empty")
    if args.audio and (not args.audio.is_file() or args.audio.stat().st_size == 0):
        parser.error("--audio must be an existing, non-empty file")
    key = api_key()
    if not key:
        parser.error("Set SARVAM_API_KEY or put it in the root .env file")

    client = SarvamAI(api_subscription_key=key)
    note = args.text
    if args.audio:
        with args.audio.open("rb") as audio:
            result = client.speech_to_text.transcribe(
                file=audio, model="saaras:v4", mode="codemix"
            )
        note = (result.transcript or "").strip()
        print(f"Detected language: {result.language_code or 'unknown'}")
    if not note:
        raise SystemExit("No words detected. Retry with a clearer note.")

    print(f"Note: {note}")
    if preview(client, note):
        print("Suggested match: sample payment DEMO-042 (₹200) → Ramesh's ₹500 credit")
        print("Preview balance: ₹300. No ledger entry was changed.")
    else:
        print("Needs review: the sample payment remains unallocated.")


if __name__ == "__main__":
    main()
