import json
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from threading import Thread
from urllib.error import HTTPError
from urllib.request import urlopen

from app import create_server
from server.ledger import connect


class LedgerReads(unittest.TestCase):
    def test_sample_reads_and_restart(self):
        with tempfile.TemporaryDirectory() as directory:
            database = Path(directory) / "demo.sqlite3"
            self.check_server(database, "pending", 50000, [("cr1", 50000)])

            # Seed a confirmed repayment to test restart persistence independently of the write API.
            with closing(connect(database)) as db, db:
                db.execute("INSERT INTO allocations VALUES ('DEMO-042', 'cr1', 'Test note')")

            self.check_server(database, "allocated", 30000, [("cr1", 50000), ("DEMO-042", -20000)])

    def check_server(self, database, status, amount, entries):
        with create_server(database, 0) as server:
            thread = Thread(target=server.serve_forever)
            thread.start()
            base = f"http://127.0.0.1:{server.server_port}"
            try:
                with urlopen(base + "/api/payments/DEMO-042", timeout=5) as response:
                    self.assertEqual(json.load(response), {
                        "id": "DEMO-042", "amount_paise": 20000, "sample": True,
                        "status": status, "customer_id": "cu1" if status == "allocated" else None,
                    })
                with urlopen(base + "/api/customers/cu1/balance", timeout=5) as response:
                    balance = json.load(response)
                self.assertEqual((balance["customer"], balance["balance_paise"]), ("Ramesh", amount))
                self.assertCountEqual([(row["ref"], row["delta_paise"]) for row in balance["entries"]], entries)
                for path in ("/api/payments/missing", "/api/customers/missing/balance", "/.env"):
                    with self.subTest(path=path), self.assertRaises(HTTPError) as error:
                        urlopen(base + path, timeout=5)
                    with error.exception as response:
                        self.assertEqual(response.code, 404)
                        self.assertEqual(json.load(response)["error"], "not_found")
            finally:
                server.shutdown()
                thread.join()
