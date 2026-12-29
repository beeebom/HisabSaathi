"""Local HTTP entry point for the HisabSaathi demo."""

import argparse
import json
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from server import ledger
from server.repayment import Problem, Repayments, sample_interpreter
from server.speech import Speech


class DemoHandler(BaseHTTPRequestHandler):
    def __init__(self, *args, database):
        self.database = database
        super().__init__(*args)

    def do_GET(self):
        if self.path == "/api/mode":
            self.json_response(200, {"live": self.server.speech is not None})
            return
        if urlsplit(self.path).path == "/":
            body = Path(__file__).with_name("web").joinpath("index.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        match urlsplit(self.path).path.split("/"):
            case ["", "api", "payments", payment_id] if payment_id:
                result = ledger.payment(self.database, payment_id)
            case ["", "api", "customers", customer_id, "balance"] if customer_id:
                result = ledger.balance(self.database, customer_id)
            case _:
                result = None

        status = 200
        if result is None:
            status = 404
            result = {"error": "not_found", "message": "Demo record or route not found."}
        self.json_response(status, result)

    def do_POST(self):
        try:
            host = self.headers.get("Host", "")
            port = self.server.server_port
            if host not in {f"127.0.0.1:{port}", f"localhost:{port}"} or self.headers.get("Origin") not in (None, "http://" + host):
                raise Problem(403, "invalid_origin", "Use the local demo address.")
            match urlsplit(self.path).path.split("/"):
                case ["", "api", "transcripts"]:
                    mime = self.headers.get_content_type()
                    if mime not in ("audio/webm", "audio/mp4", "audio/wav"):
                        raise Problem(415, "invalid_type", "Use WebM, MP4 or WAV audio.")
                    data = self.read_body(5 * 1024 * 1024)
                    if not self.server.speech:
                        raise Problem(503, "offline", "Start the app with --live to transcribe audio.")
                    self.json_response(200, self.server.speech.transcribe(data, mime))
                    return
                case ["", "api", "questions"]:
                    action = "question"
                case ["", "api", "customers", customer_id, "receipt"]:
                    action = "receipt"
                case ["", "api", "payments", payment_id, ("preview" | "confirm") as action]:
                    pass
                case _:
                    raise Problem(404, "not_found", "Unknown route.")
            if self.headers.get_content_type() != "application/json":
                raise Problem(415, "invalid_type", "Send a JSON request.")
            payload = json.loads(self.read_body(8192).decode())
            if action == "receipt":
                if not self.server.speech:
                    raise Problem(503, "offline", "Start the app with --live for spoken receipts.")
                from examples.receipt import LANGUAGES, receipt
                if not isinstance(payload, dict) or set(payload) != {"language"} or payload["language"] not in LANGUAGES:
                    raise Problem(400, "invalid_language", "Select a receipt language.")
                balance = ledger.balance(self.database, customer_id)
                if balance is None:
                    raise Problem(404, "not_found", "Customer not found.")
                try:
                    _, audio = receipt(self.server.speech.client, payload["language"],
                                       balance["customer"], balance["balance_paise"])
                except Exception:
                    raise Problem(503, "provider_unavailable", "Receipt unavailable. Retry shortly.") from None
                self.send_response(200)
                self.send_header("Content-Type", "audio/wav")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(audio)))
                self.end_headers()
                self.wfile.write(audio)
                return
            if action == "question":
                if not isinstance(payload, dict) or set(payload) != {"text"} or not isinstance(payload["text"], str) or not payload["text"].strip():
                    raise Problem(400, "invalid_input", "Enter a balance question.")
                question = payload["text"].strip()
                if self.server.speech:
                    name, _ = self.server.speech.interpret(question, "balance")
                else:
                    canonical = "ramesh ka kitna udhaar baaki hai, aur kyun"
                    name = "ramesh" if question.casefold().rstrip("?") == canonical else None
                result = ledger.resolve_customer(self.database, name)
            else:
                result = self.server.repayments.run(payment_id, action, payload)
        except Problem as error:
            self.json_response(error.status, dict(error=error.code, message=str(error)))
        except (ValueError, RecursionError):
            self.json_response(400, dict(error="invalid_input", message="Invalid JSON request."))
        else:
            self.json_response(200, result)

    def read_body(self, limit):
        length = int(self.headers.get("Content-Length", 0))
        if length > limit:
            raise Problem(413, "too_large", "Request is too large.")
        if length <= 0:
            raise Problem(400, "empty_request", "Send a non-empty request.")
        return self.rfile.read(length)

    def json_response(self, status, result):
        body = json.dumps(result).encode("utf-8")
        self.send_response(status)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def create_server(database, port, speech=None):
    ledger.seed(database)
    server = ThreadingHTTPServer(("127.0.0.1", port), partial(DemoHandler, database=database))
    server.speech = speech
    interpret = partial(speech.interpret, expected="repayment") if speech else sample_interpreter
    server.repayments = Repayments(database, interpret)
    return server


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, default=Path(__file__).with_name("hisabsaathi.sqlite3"))
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--live", action="store_true", help="Send submitted notes and recordings to Sarvam")
    args = parser.parse_args()
    speech = None
    if args.live:
        try:
            from examples.payment_note import SarvamAI, api_key
        except ImportError:
            parser.error("Install sarvamai==0.1.52 to use --live")
        key = api_key()
        if not key:
            parser.error("Set SARVAM_API_KEY in the environment or root .env")
        speech = Speech(SarvamAI(api_subscription_key=key, timeout=25))
    with create_server(args.db, args.port, speech) as server:
        print(f"HisabSaathi listening on http://127.0.0.1:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
