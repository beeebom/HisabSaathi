![HisabSaathi — a kirana shopkeeper speaks into a phone beside a ₹200 QR soundbox and an open ledger](docs/images/hisabsaathi-banner.png)

<p align="center">
  <strong>Aapki dukaan ka digital saathi</strong><br>
  A smart memory ledger for India's small shops
</p>

<p align="center">
  <img alt="Sarvam AI Year-End Hackathon" src="https://img.shields.io/badge/Sarvam_AI-Year--End_Hackathon-7042CF?style=for-the-badge">
  <img alt="Track: Save More Money" src="https://img.shields.io/badge/Track-Save_More_Money-087960?style=for-the-badge">
  <img alt="Python" src="https://img.shields.io/badge/Python-306998?style=for-the-badge&logo=python&logoColor=white">
  <img alt="Development: Building" src="https://img.shields.io/badge/Development-Building-C34D16?style=for-the-badge">
</p>

<p align="center">
  <a href="#at-the-counter">Demo story</a> ·
  <a href="docs/TEAM-PLAN.md">Team and release gates</a> ·

  <a href="#quickstart">Run the note preview</a> ·
  <a href="docs/PRD.md">Product plan</a> ·
  <a href="docs/ARCHITECTURE.md">API and architecture</a> ·
  <a href="docs/FORM-ANSWERS.md">Hackathon answers</a>
</p>

## 🏪 Two ₹200 payments. Which one was for yesterday’s udhaar?

At a busy kirana counter, one customer buys groceries and another pays off an old debt. The soundbox announces the same amount twice. By closing time, the shopkeeper has to remember which payment belongs in whose khata.

**HisabSaathi** is designed to keep a spoken explanation alongside the payment reference and the original credit entry. That gives the shopkeeper a way to check a balance, explain it to a customer and avoid collecting the same debt twice.

### Building milestone · December 27

A shopkeeper can preview a fictional repayment and listen to a sample balance in Hindi or Marathi. These two CLI examples use the same fictional ₹500 credit and ₹200 payment. Confirmation and persistent ledger history are upcoming milestones.

| Product | Reproducible evidence |
| --- | --- |
| Sarvam 105B | [Payment note preview](examples/payment_note.py) matched a typed Hinglish repayment. A spoken balance statement returned “Needs review.” |
| Saaras v4 | The same preview transcribed the generated Marathi receipt as “रमेश, उर्वरित शिल्लक ₹300.” and detected mr-IN. |
| Sarvam Translate | [Receipt example](examples/receipt.py) translated “Remaining balance” as “शेष राशि” in Hindi and “उर्वरित शिल्लक” in Marathi. The sample amount comes from Python. |
| Bulbul v3 | Listen to the generated speech: [Hindi WAV](docs/receipt-hi.wav) · [Marathi WAV](docs/receipt-mr.wav). |

After the [SDK and key setup](#quickstart), run these from the repository root. Choose a new output filename each time.

~~~sh
python examples/receipt.py hi-IN receipt-hi-demo.wav
python examples/receipt.py mr-IN receipt-mr-demo.wav
python examples/payment_note.py --audio docs/receipt-mr.wav
~~~

<a id="at-the-counter"></a>

## 🎙️ At the counter · planned mobile walkthrough

<img align="right" width="285" src="docs/images/hisabsaathi-home-screen.png" alt="Home screen concept showing the microphone, a ₹300 balance for Ramesh and a supplier reminder">

**1 · A payment arrives**<br>
The demo shows a sample ₹200 UPI credit with reference <code>DEMO-042</code>. It’s waiting to be matched.

**2 · The shopkeeper speaks**

> “Ye Ramesh bhai ke kal ke udhaar ka hai.”<br>
> *This is for Ramesh’s credit from yesterday.*

**3 · HisabSaathi asks for confirmation**

> Apply ₹200 to Ramesh’s ₹500 entry from yesterday?<br>
> **₹300 will remain.**

**4 · Later, the shopkeeper asks**

> “Ramesh ka kitna baaki hai, aur kyun?”<br>
> *How much does Ramesh still owe, and why?*

After confirmation, the answer includes the entries behind it.

<br clear="right">

| Ramesh’s khata | Reference | Amount |
| :--- | :--- | ---: |
| Yesterday · Groceries on credit | Original entry | ₹500 |
| Today · UPI repayment | `DEMO-042` | −₹200 |
| **Still owed** | | **₹300** |

<a id="quickstart"></a>

## ⚡ Run the note preview

Use Python 3.12 and a [Sarvam API key](https://docs.sarvam.ai/api/getting-started/quickstart). From the repository root, install the SDK version used for the first successful call.

```sh
python -m pip install sarvamai==0.1.52
```

Create a local `.env` file in the repository root beside `README.md` and paste your key after the equals sign. The script also accepts an existing environment variable. Git ignores the local `.env` file.

```dotenv
SARVAM_API_KEY=
```

Try a typed Hinglish or Hindi note first. The sample record is fixed: `DEMO-042` is ₹200 and Ramesh has ₹500 of old credit. A clear repayment note should preview ₹300; an unrelated note should stay unallocated. The model's suggestion is never saved.

```sh
python examples/payment_note.py --text "Ye Ramesh bhai ke kal ke udhaar ka hai"
python examples/payment_note.py --text "रमेश ने पुराने उधार के लिए भुगतान किया"
```

For speech, record a note of at most 30 seconds in a [Saaras supported language](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/how-to/specify-language-codes). It detects the language and prints the transcript before the suggested match. Supported audio formats include WAV, MP3, M4A and WebM.

```sh
python examples/payment_note.py --audio path/to/note.wav
```

The original live-verified greeting remains available with `python examples/sarvam_chat.py`. The preview is an early API demo; matching against stored entries, confirmation, duplicate protection and balance history are the next build steps.

## V1 development and tests

Use Python 3.12 with the SDK above. Copy the blank [.env.example](.env.example) to .env only on a fresh checkout and configure SARVAM_API_KEY locally. Keep the key on the server. To exercise the existing examples offline through mocks:

~~~sh
python -m unittest discover -s tests -v
~~~

The mobile app, HTTP server and database seed/reset command are pending. Running app.py prints a setup message. The CLI uses fictional sample values and does not create a database. For V1, Satyam will provide a disposable demo database reset command and idempotent seed; Adity will provide explicit fixture and live browser modes. Fixture responses follow the API contract. Live mode must surface service failures. Publish the final run, reset and mode-selection commands here once implemented.

Once a local HTTP implementation exists, start it against an isolated fresh demo seed with a repeatable interpreter response for the canonical note. Set HISAB_TEST_PORT to its loopback port to opt into the integration tests. **Reset to the fresh fixture before each command**; the journey test confirms the synthetic payment.

~~~powershell
$env:HISAB_TEST_PORT = '8000'
python tests/test_v1_http.py V1Journey.test_invalid_confirmation
python tests/test_v1_http.py V1Journey.test_journey_and_retries
~~~

Use only fictional data for public testing; verify HTTPS microphone permission and persistence before sharing a mobile demo. See the [release gates and ownership](docs/TEAM-PLAN.md).