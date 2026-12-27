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
  <a href="#qr-plan">QR integration</a> ·
  <a href="#sarvam">Sarvam toolkit</a> ·
  <a href="#quickstart">Run the note preview</a> ·
  <a href="docs/PRD.md">Product plan</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture and team assignments</a> ·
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

## 🎙️ At the counter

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

<a id="qr-plan"></a>

## 📲 From QR soundbox to khata

In the live pilot, the shopkeeper would keep using a compatible QR machine or soundbox. HisabSaathi would receive payment details through the merchant’s payment provider. A successful provider event establishes that money arrived. The shopkeeper explains what it was for.

```mermaid
flowchart TD
    A["📲 Customer pays at the shop QR"] --> B["Verify the provider event"]
    B --> C["Save payment ID, amount and time"]
    C --> D["🎙️ Shopkeeper adds a voice note"]
    D --> E["Saaras transcribes the note"]
    E --> F["Sarvam 105B identifies the customer and date"]
    F --> G{"One matching credit entry?"}
    G -->|Yes| H["Preview the new balance"]
    G -->|No| I["Ask the shopkeeper to clarify"]
    I --> H
    H -->|Confirm| J["Save the link once and update the khata"]
    H -->|Cancel| K["Keep the payment unallocated"]
    style A fill:#FDE68A,stroke:#B45309,color:#422006
    style D fill:#DDD6FE,stroke:#7C3AED,color:#2E1065
    style F fill:#BFDBFE,stroke:#2563EB,color:#172554
    style J fill:#A7F3D0,stroke:#059669,color:#022C22
```

**How the ledger stays accurate**

- Verify the payment provider’s signature and merchant account before accepting a successful payment. Keep the payment reference even if the shopkeeper decides to match it later.
- If two customers share a name, show both entries. If no entry fits or the amount exceeds the debt, leave the payment unallocated.
- Use the model to interpret speech. Calculate balances in integer paise from confirmed ledger entries. Enforce a unique provider and payment ID pair so a retry cannot credit the same payment twice.

[QR integration plan](docs/PRD.md#upi-qr-integration-plan) · [UPI payment flow](https://www.npci.org.in/what-we-do/upi/faqs) · [Provider webhook example](https://razorpay.com/docs/webhooks)

<a id="sarvam"></a>

## 🧰 The Sarvam toolkit

### 🟢 Code in the repo &nbsp;·&nbsp; 🟣 Planned MVP

| Product | Role in HisabSaathi |
| :--- | :--- |
| 🟢 **Sarvam 105B** | The chat example and a typed Hinglish note preview have been run live. The note preview asks `sarvam-105b-conversations` whether a note clearly describes Ramesh repaying old credit. |
| 🟢 **Saaras v4** | The note preview sends a short audio file to `saaras:v4` in code-mixed mode with automatic language detection. Verified live with the generated Marathi receipt linked above. |

### 🟠 Ideas for later releases

| Product | What we could try at the shop |
| :--- | :--- |
| 🧾 **Document AI** | Extract item quantities and rates from a supplier bill and compare them with a spoken quote. |
| 📝 **Dictate** | Turn a longer closing-time recording into a clean note for the next shift. |
| 🧭 **Sarvam Prism** | Test whether a note describes a sale, repayment or supplier expense. Use uncertain classifications to ask a follow-up question. |
| 🧪 **Token Factory** | Compare open-weight models on the same fictional shop conversations, measuring how often each identifies the correct customer and date. |
| ☎️ **Voice Agents** | Let an authenticated owner ask follow-up questions about a balance over a call. |
| 🎬 **Content Studio** | Dub the shopkeeper onboarding walkthrough into regional languages. |
| 📋 **Cowork** | Prepare a closing-time list of unmatched payments for the owner to review. |

[Explore Sarvam’s APIs](https://docs.sarvam.ai/api/getting-started/welcome) · [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon)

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
