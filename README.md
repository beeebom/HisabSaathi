![HisabSaathi — a kirana shopkeeper speaks into a phone beside a ₹200 QR soundbox and an open ledger](docs/images/hisabsaathi-banner.png)

<p align="center">
  <strong>Aapki dukaan ka digital saathi</strong><br>
  A voice ledger for India's small shops
</p>

<p align="center">
  <img alt="Sarvam AI Year-End Hackathon" src="https://img.shields.io/badge/Sarvam_AI-Year--End_Hackathon-7042CF?style=for-the-badge">
  <img alt="Track: Save More Money" src="https://img.shields.io/badge/Track-Save_More_Money-087960?style=for-the-badge">
  <img alt="Python" src="https://img.shields.io/badge/Python-306998?style=for-the-badge&logo=python&logoColor=white">
  <img alt="Development: Building" src="https://img.shields.io/badge/Development-Building-C34D16?style=for-the-badge">
</p>

<p align="center">
  <a href="vercel-app/README.md">Vercel app and setup</a> ·
  <a href="#at-the-counter">Demo story</a> ·
  <a href="docs/TEAM-PLAN.md">Solo build plan</a> ·

  <a href="#quickstart">Run the note preview</a> ·
  <a href="docs/PRD.md">Product plan</a> ·
  <a href="docs/ARCHITECTURE.md">API and architecture</a> ·
  <a href="docs/FORM-ANSWERS.md">Hackathon answers</a>
</p>

## 🏪 Two ₹200 payments. Which one was for yesterday’s udhaar?

At a busy kirana counter, one customer buys groceries and another pays off an old debt. The soundbox announces the same amount twice. By closing time, the shopkeeper has to remember which payment belongs in whose khata.

**HisabSaathi** is designed to keep a spoken explanation alongside the payment reference and the original credit entry. That gives the shopkeeper a way to check a balance, explain it to a customer and avoid collecting the same debt twice.

### Building milestone · December 27

A shopkeeper can preview a fictional repayment and listen to a sample balance in Hindi or Marathi. These two CLI examples use the same fictional ₹500 credit and ₹200 payment. The local browser demo now previews typed repayments, confirms once and displays persistent ledger history.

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

The original live-verified greeting remains available with `python examples/sarvam_chat.py`. The CLI preview uses fixed sample values. The local app now reads the sample payment and balance history from SQLite.

## Vercel rebuild

The new black-and-purple landing page and multi-customer ledger live in [`vercel-app/`](vercel-app/README.md). Run `npm start` inside that directory to try the sample story and manual inbox. For Vercel set the Root Directory to `vercel-app`. The deployment guide covers the optional Sarvam and Redis environment variables.

## Live pilot and demo

Open the [hosted pilot](https://hisabsaathi-shop-b4f27.mixedtick1024.chatgpt.site) to try the ₹200 sample without signing in. Record or type the explanation, review Ramesh’s ₹500 credit, and confirm to see ₹300. The sample stays saved in the same browser. **Private shop ledger** opens the separate signed-in experience. The [demo video](docs/hisabsaathi-demo.mp4) shows the local Sarvam flow from a typed Hinglish note through confirmation to a spoken receipt.

### Ten Indian languages for spoken receipts

The local app uses Sarvam Translate and Bulbul to generate spoken receipts from the saved balance. All ten links below are verified WAV outputs for the fictional ₹300 balance.

| Language | Sample | Language | Sample |
| --- | --- | --- | --- |
| Bengali | [Audio](docs/receipts/bn-IN.wav) | Gujarati | [Audio](docs/receipts/gu-IN.wav) |
| Hindi | [Audio](docs/receipts/hi-IN.wav) | Kannada | [Audio](docs/receipts/kn-IN.wav) |
| Malayalam | [Audio](docs/receipts/ml-IN.wav) | Marathi | [Audio](docs/receipts/mr-IN.wav) |
| Odia | [Audio](docs/receipts/od-IN.wav) | Punjabi | [Audio](docs/receipts/pa-IN.wav) |
| Tamil | [Audio](docs/receipts/ta-IN.wav) | Telugu | [Audio](docs/receipts/te-IN.wav) |

Run `python app.py --live`, confirm the sample repayment, select a language under the saved balance and choose **Generate spoken receipt**. The amount comes from SQLite.

## V1 development and tests

The hosted pilot lives in [hosted/](hosted/). It starts with an empty ledger for each signed-in shopkeeper. Add credit, record a received payment with its reference, and review the customer and credit entry before linking it. Balances and history follow the account across devices. Recorded payments are entered manually.

Run `node --test hosted/test/ledger.test.mjs` with Node 24 to exercise the hosted Worker and its SQL migration locally. Run `node hosted/build.mjs` to produce the Sites Worker bundle. The hosted app uses the Sites sign-in and D1 database bindings. Voice and AI are optional and use the hosted `SARVAM_API_KEY` secret when configured.

Use Python 3.12. Phase 1 seeds a local SQLite database on startup and needs no API key or third-party packages.

~~~powershell
python app.py
~~~

Open http://127.0.0.1:8000/ and review the prefilled sample note. Cancel to leave ₹500 outstanding, or confirm to see the ₹300 balance and its two source entries. Phase 2 supports the sample English and Hinglish notes with offline rules. For live speech and free-form notes, install the pinned SDK, configure SARVAM_API_KEY and run `python app.py --live`. Record a note for up to 30 seconds or type it. Review the transcript before submitting. After confirmation, record or type a balance question to see the saved entries. Live mode sends submitted notes and recordings to Sarvam. In another terminal, read the fictional ₹200 payment and Ramesh’s ₹500 balance.

~~~powershell
Invoke-RestMethod http://127.0.0.1:8000/api/payments/DEMO-042
Invoke-RestMethod http://127.0.0.1:8000/api/customers/cu1/balance
~~~

The default database is `hisabsaathi.sqlite3` next to `app.py`. To start with a fresh seed, pass `--db` an unused path. For example, use `python app.py --db "$env:TEMP/hisabsaathi-$([guid]::NewGuid()).sqlite3"`. Use `--port` when running a second instance.

Install the SDK above to run the full offline test discovery, including the mocked CLI test. For live Sarvam examples, copy [.env.example](.env.example) to `.env` on a fresh checkout and set `SARVAM_API_KEY` there.

~~~sh
python -m unittest discover -s tests -v
~~~

The opt-in full-journey tests cover preview, confirmation and balance questions. Start the offline server with a fresh `--db` path for each run and set `HISAB_TEST_PORT` to its loopback port. The journey test confirms the synthetic payment.

~~~powershell
$env:HISAB_TEST_PORT = '8000'
python tests/test_v1_http.py V1Journey.test_invalid_confirmation
python tests/test_v1_http.py V1Journey.test_journey_and_retries
~~~

Use only fictional data for public testing. Verify HTTPS microphone permission and persistence before sharing a mobile demo. See the [solo build plan](docs/TEAM-PLAN.md).
