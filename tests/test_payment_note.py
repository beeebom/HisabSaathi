import io
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "examples"))
import payment_note


class PaymentNoteTest(unittest.TestCase):
    def test_audio_preview_and_uncertain_model_answer(self):
        client = SimpleNamespace(
            speech_to_text=SimpleNamespace(transcribe=lambda **kwargs: SimpleNamespace(
                transcript="रमेश का पुराना उधार", language_code="hi-IN"
            )),
            chat=SimpleNamespace(completions_v2=lambda **kwargs: SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content="MATCH"))]
            )),
        )
        with tempfile.TemporaryDirectory() as directory:
            audio = Path(directory) / "note.wav"
            audio.write_bytes(b"sample")
            output = io.StringIO()
            with patch.object(payment_note, "api_key", return_value="test"), \
                 patch.object(payment_note, "SarvamAI", return_value=client), \
                 patch.object(sys, "argv", ["payment_note.py", "--audio", str(audio)]), \
                 patch("sys.stdout", output):
                payment_note.main()
        self.assertIn("Detected language: hi-IN", output.getvalue())
        self.assertIn("Preview balance: ₹300", output.getvalue())

        client.chat.completions_v2 = lambda **kwargs: SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content="Maybe MATCH"))]
        )
        self.assertFalse(payment_note.preview(client, "unclear note"))


if __name__ == "__main__":
    unittest.main()
