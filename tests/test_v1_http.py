"""Black-box contract tests. Opt in only on a freshly seeded local demo."""
import json
import os
import unittest
from concurrent.futures import ThreadPoolExecutor
from urllib.error import HTTPError
from urllib.request import Request, urlopen

PORT = os.getenv("HISAB_TEST_PORT")
PAYMENT = "/api/payments/DEMO-042"
BALANCE = "/api/customers/cu1/balance"


def call(path, payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    request = Request(f"http://127.0.0.1:{int(PORT)}{path}", data=data,
                      headers={"Content-Type": "application/json"})
    with urlopen(request, timeout=30) as response:
        return json.load(response)


@unittest.skipUnless(PORT, "requires a freshly seeded local V1 API")
class V1Journey(unittest.TestCase):
    def setUp(self):
        payment = call(PAYMENT)
        self.assertTrue(payment["sample"])
        self.assertEqual((payment["status"], payment["amount_paise"]), ("pending", 20000))
        self.before = call(BALANCE)
        self.assertEqual(self.before["balance_paise"], 50000)
        preview = call(PAYMENT + "/preview", {"text": "Ye Ramesh bhai ke kal ke udhaar ka hai."})
        self.assertEqual(preview["state"], "match")
        candidate, = preview["candidates"]
        self.assertEqual((candidate["credit_id"], candidate["after_paise"]), ("cr1", 30000))
        self.selection = {"preview_id": preview["preview_id"], "credit_id": "cr1"}
        self.assertEqual(call(BALANCE), self.before)

    def test_invalid_confirmation(self):
        for change, statuses in [({"credit_id": "missing"}, (404, 409)),
                                 ({"amount_paise": -1}, (400,)),
                                 ({"preview_id": "expired-or-unknown"}, (409,))]:
            with self.subTest(change=change), self.assertRaises(HTTPError) as error:
                call(PAYMENT + "/confirm", self.selection | change)
            self.assertIn(error.exception.code, statuses)
            self.assertEqual(call(BALANCE), self.before)
            self.assertEqual(call(PAYMENT)["status"], "pending")

    def test_journey_and_retries(self):
        with ThreadPoolExecutor(max_workers=2) as pool:
            requests = [pool.submit(call, PAYMENT + "/confirm", self.selection) for _ in range(2)]
            receipts = [job.result() for job in requests]
        self.assertEqual(receipts[0], receipts[1])
        self.assertEqual(call(PAYMENT + "/confirm", self.selection), receipts[0])
        self.assertEqual(call(PAYMENT)["status"], "allocated")
        question = call("/api/questions", {"text": "Ramesh ka kitna udhaar baaki hai, aur kyun?"})
        self.assertEqual(question, {"state": "found", "customer_id": "cu1"})
        balance = call(BALANCE)
        self.assertEqual(balance["balance_paise"], 30000)
        self.assertCountEqual([(row["ref"], row["delta_paise"]) for row in balance["entries"]],
                              [("cr1", 50000), ("DEMO-042", -20000)])


if __name__ == "__main__":
    unittest.main()
