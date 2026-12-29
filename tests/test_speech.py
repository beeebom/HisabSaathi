import unittest
from unittest.mock import Mock

from server.repayment import Problem
from server.speech import Speech


class SpeechTests(unittest.TestCase):
    def test_only_valid_expected_intent_reaches_the_ledger(self):
        client = Mock()
        reply = client.chat.completions_v2.return_value
        message = Mock()
        reply.choices = [Mock(message=message)]
        speech = Speech(client)
        message.content = '{"intent":"repayment","customer":"Ramesh","date":"2026-12-26"}'
        self.assertEqual(speech.interpret("sample", "repayment"), ("ramesh", "2026-12-26"))
        self.assertEqual(speech.interpret("sample", "balance"), (None, None))
        for value in ('{}', 'invalid', '{"intent":"repayment","customer":"Ramesh","date":"yesterday"}'):
            message.content = value
            self.assertEqual(speech.interpret("sample", "repayment"), (None, None))

    def test_provider_errors_allow_retry(self):
        client = Mock()
        speech = Speech(client)
        client.chat.completions_v2.side_effect = TimeoutError()
        client.speech_to_text.transcribe.side_effect = TimeoutError()
        for call in (lambda: speech.interpret("sample", "balance"),
                     lambda: speech.transcribe(b"clip", "audio/webm")):
            with self.assertRaises(Problem) as error:
                call()
            self.assertEqual(error.exception.status, 503)
