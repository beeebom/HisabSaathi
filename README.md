# HisabSaathi

**A voice-assisted credit ledger for kirana shops.** A ₹200 payment arrives. Which customer’s udhaar did it settle? HisabSaathi lets the shopkeeper explain the payment, review the suggested credit entry and confirm it before the customer’s balance changes.

[Try the multi-customer ledger](https://hisabsaathi-delta.vercel.app/) · [Try the voice demo](https://hisabsaathi-shop-b4f27.mixedtick1024.chatgpt.site/) · [Watch the 48-second walkthrough](https://raw.githubusercontent.com/beeebom/HisabSaathi/main/docs/hisabsaathi-demo.mp4)

## Shop ledger

Open the ledger to start with an empty shop. Add customer credits, record received payments, and review each repayment before saving. Download a customer statement as CSV or back up the whole ledger and restore it in an empty browser workspace. Existing entries stay on the current browser and device.

Dictation uses Sarvam when configured or a supported browser speech service. A separate [cloud ledger](https://hisabsaathi-shop-b4f27.mixedtick1024.chatgpt.site/shop) supports signed-in users. Soundbox and gateway ingestion are planned.

## Speech and language support

Saaras transcribes the shopkeeper’s note. Sarvam 105B interprets it, and the ledger checks the suggested customer against eligible credit entries. For spoken receipts, Sarvam Translate supplies the balance label and Bulbul reads the amount aloud. The walkthrough uses fictional shop data.

**Listen to a ₹300 receipt:** [Bengali](docs/receipts/bn-IN.wav) · [Gujarati](docs/receipts/gu-IN.wav) · [Hindi](docs/receipts/hi-IN.wav) · [Kannada](docs/receipts/kn-IN.wav) · [Malayalam](docs/receipts/ml-IN.wav) · [Marathi](docs/receipts/mr-IN.wav) · [Odia](docs/receipts/od-IN.wav) · [Punjabi](docs/receipts/pa-IN.wav) · [Tamil](docs/receipts/ta-IN.wav) · [Telugu](docs/receipts/te-IN.wav)

## Run locally

Use Node.js 24. From the repository root:

```sh
cd vercel-app
npm start
```

Open http://127.0.0.1:3000/. Run `npm test` in the same directory. The manual flow works without credentials. See the [setup guide](vercel-app/README.md) for live Sarvam configuration and the [architecture](docs/ARCHITECTURE.md) for how confirmations are checked.
