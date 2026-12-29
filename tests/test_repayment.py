import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path

from server import ledger
from server.repayment import Problem, Repayments


class RepaymentTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.db = Path(temp.name) / "ledger.db"
        ledger.seed(self.db)
        self.service = Repayments(self.db)
        self.note = {"text": "Ramesh paid his old credit"}

    def call(self, action, data):
        return self.service.run("DEMO-042", action, data)

    def selection(self):
        p = self.call("preview", self.note)
        return {"preview_id": p["preview_id"], "credit_id": "cr1"}

    def test_confirm_once_and_reopen(self):
        selected = self.selection()
        self.assertEqual(ledger.balance(self.db, "cu1")["balance_paise"], 50000)
        with ThreadPoolExecutor(2) as pool:
            receipts = list(pool.map(lambda _: self.call("confirm", selected), range(2)))
        self.assertEqual(receipts[0], receipts[1])
        ledger.seed(self.db)
        self.assertEqual(ledger.balance(self.db, "cu1")["balance_paise"], 30000)
        self.assertEqual(ledger.payment(self.db, "DEMO-042")["status"], "allocated")
        with self.assertRaises(Problem):
            self.call("confirm", selected | {"credit_id": "other"})

    def test_clarify_choose_stale_and_excess(self):
        self.assertEqual(self.call("preview", {"text": "not Ramesh"})["state"], "review")
        with closing(ledger.connect(self.db)) as db, db:
            db.execute("INSERT INTO credits VALUES ('cr2','cu1','2026-12-26','Rice',40000)")
        self.assertEqual(self.call("preview", self.note)["state"], "choose")
        selected = self.selection()
        with closing(ledger.connect(self.db)) as db, db:
            db.execute("UPDATE credits SET amount_paise=10000")
        with self.assertRaises(Problem) as error:
            self.call("confirm", selected)
        self.assertEqual(error.exception.status, 409)
        self.assertEqual(self.call("preview", self.note)["state"], "review")
        self.assertEqual(ledger.payment(self.db, "DEMO-042")["status"], "pending")
