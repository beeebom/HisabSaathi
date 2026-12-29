"""Review a synthetic repayment before writing the ledger."""
import re
import time
from contextlib import closing
from threading import Lock
from uuid import uuid4

from server.ledger import connect


class Problem(ValueError):
    def __init__(self, status, code, message):
        super().__init__(message)
        self.status = status
        self.code = code


def sample_interpreter(note):
    text = " ".join(note.casefold().strip(" .!?").split())
    if text == "ye ramesh bhai ke kal ke udhaar ka hai":
        return "ramesh", "2026-12-26"
    match = re.fullmatch(r"([\w -]+) paid (?:his|her|their) old credit", text)
    return (match[1], None) if match else (None, None)


def eligible(db, customer, date, amount):
    rows = db.execute("""
        SELECT c.id AS credit_id, u.name AS customer, c.description, c.date,
               c.amount_paise - coalesce(sum(p.amount_paise), 0) AS before_paise
        FROM credits c JOIN customers u ON u.id = c.customer_id
        LEFT JOIN allocations a ON a.credit_id = c.id
        LEFT JOIN payments p ON p.id = a.payment_id
        WHERE lower(u.name) = ? AND (? IS NULL OR c.date = ?)
        GROUP BY c.id HAVING before_paise >= ? ORDER BY c.date, c.id
    """, (customer, date, date, amount))
    return [dict(row, after_paise=row["before_paise"] - amount) for row in rows]


class Repayments:
    def __init__(self, database, interpret=sample_interpreter):
        self.database = database
        self.interpret = interpret
        self.previews = {}
        self.lock = Lock()

    def run(self, payment_id, action, payload):
        fields = {"text"} if action == "preview" else {"preview_id", "credit_id"}
        if (not isinstance(payload, dict) or payload.keys() != fields or
                any(not isinstance(v, str) or not v.strip() for v in payload.values())):
            raise Problem(400, "invalid_input", "Check the note or selected credit.")
        if action == "preview":
            note = payload["text"].strip()
            customer, date = self.interpret(note)
        with self.lock, closing(connect(self.database)) as db, db:
            now = time.monotonic()
            self.previews = {k: v for k, v in self.previews.items() if v[0] > now}
            db.execute("BEGIN IMMEDIATE" if action == "confirm" else "BEGIN")
            payment = db.execute("""
                SELECT p.amount_paise, a.credit_id, c.customer_id FROM payments p
                LEFT JOIN allocations a ON a.payment_id=p.id
                LEFT JOIN credits c ON c.id=a.credit_id WHERE p.id=?
            """, (payment_id,)).fetchone()
            if payment is None:
                raise Problem(404, "not_found", "Payment not found.")
            amount = payment["amount_paise"]
            stale = Problem(409, "stale_preview", "Payment or credit changed. Preview again.")
            if payment["credit_id"]:
                if action == "confirm" and payment["credit_id"] == payload["credit_id"]:
                    return dict(status="allocated", customer_id=payment["customer_id"], credit_id=payment["credit_id"])
                raise stale
            if action == "preview":
                choices = eligible(db, customer, date, amount)
                if not choices:
                    return dict(state="review", preview_id=None, candidates=[],
                                message="No eligible credit matched. Check the customer and note.")
                token = uuid4().hex
                self.previews[token] = (now + 300, payment_id, note, customer, date, amount, choices)
                return dict(state="match" if len(choices) == 1 else "choose",
                            preview_id=token, candidates=choices)
            preview = self.previews.get(payload["preview_id"])
            if not preview or preview[1] != payment_id or preview[5] != amount:
                raise stale
            credit = payload["credit_id"]
            current = eligible(db, preview[3], preview[4], amount)
            if not any(c["credit_id"] == credit and c in preview[6] for c in current):
                raise stale
            db.execute("INSERT INTO allocations VALUES (?, ?, ?)", (payment_id, credit, preview[2]))
            customer_id = db.execute("SELECT customer_id FROM credits WHERE id=?", (credit,)).fetchone()[0]
            return dict(status="allocated", customer_id=customer_id, credit_id=credit)
