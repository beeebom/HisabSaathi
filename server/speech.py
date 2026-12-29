"""Sarvam adapters for the local, fictional shop."""
import json
from datetime import date

from server.repayment import Problem


def unavailable():
    return Problem(503, "provider_unavailable", "Sarvam is unavailable. Keep your text and retry.")


class Speech:
    def __init__(self, client):
        self.client = client

    def interpret(self, text, expected):
        prompt = (
            'Read a fictional shop note. Return only a JSON object with exactly intent, customer, date. '
            'intent is repayment for an explicit payment of existing credit, balance for a question '
            'about money owed, otherwise unclear. customer is the named person in Latin script '
            'or null if uncertain. date is the credit date as YYYY-MM-DD or null. '
            'The fictional shop day is 2026-12-27. Do not invent a customer or date.'
            ' In a shopkeeper payment explanation, "kal ke udhaar ka hai" means this payment '
            'is for yesterday\'s credit. Ignore honorifics such as bhai when extracting the name.'
        )
        try:
            reply = self.client.chat.completions_v2(
                model="sarvam-105b-conversations", temperature=0, max_tokens=512,
                response_format={"type": "json_object"},
                messages=[{"role": "system", "content": prompt}, {"role": "user", "content": text}],
            )
        except Exception:
            raise unavailable() from None
        try:
            data = json.loads(reply.choices[0].message.content)
            if not isinstance(data, dict) or set(data) != {"intent", "customer", "date"}:
                return None, None
            customer, hint = data["customer"], data["date"]
            if data["intent"] != expected or not isinstance(customer, str) or not customer.strip():
                return None, None
            if hint is not None and date.fromisoformat(hint).isoformat() != hint:
                return None, None
            return customer.strip().lower(), hint
        except (ValueError, TypeError, IndexError, AttributeError, RecursionError):
            return None, None

    def transcribe(self, audio, mime):
        try:
            result = self.client.speech_to_text.transcribe(
                file=("recording." + mime.split("/")[1], audio, mime),
                model="saaras:v4", mode="codemix",
            )
        except Exception:
            raise unavailable() from None
        text = (result.transcript or "").strip()
        if not text:
            raise Problem(400, "empty_transcript", "No speech detected. Record again or type.")
        return {"text": text, "language": result.language_code or "unknown"}
