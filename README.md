# HisabSaathi

**A voice-assisted credit ledger for India's neighbourhood shops.**

HisabSaathi helps a shopkeeper connect a received payment to the right customer's *udhaar*, review the suggested entry, and keep a clear record of what remains.

[Open the shop ledger](https://hisabsaathi-delta.vercel.app/) · [Try the Sarvam voice demo](https://hisabsaathi-shop-b4f27.mixedtick1024.chatgpt.site/) · [Watch the demo video](https://raw.githubusercontent.com/beeebom/HisabSaathi/main/docs/hisabsaathi-demo.mp4)

![HisabSaathi landing page showing a shopkeeper and an example repayment](docs/images/hisabsaathi-landing.png)

## The problem

At a busy kirana counter, customers may pay for today's purchase or repay an earlier credit. Remembering which payment belongs to which khata takes time and can lead to an incorrect balance. HisabSaathi keeps the payment, customer credit and confirmation together.

## How it works

1. **Record a payment.** Enter the amount and reference after receiving it.
2. **Explain the payment.** Speak or type who paid and what credit it was for.
3. **Review the match.** Check the customer, credit entry and remaining balance.
4. **Confirm.** Save the repayment to the customer's history.

For example, if Ramesh owes ₹500 and pays ₹200, the review shows a remaining balance of **₹300**. Confirmation saves the repayment alongside the original credit.

<details>
<summary>See the original product concept</summary>

![HisabSaathi concept illustration of a shopkeeper, ledger and a future soundbox connection](docs/images/hisabsaathi-banner.png)

![Early HisabSaathi home-screen concept](docs/images/hisabsaathi-home-screen.png)

These are early design concepts. The soundbox connection is planned.

</details>

## Try the project

| Experience | What you can try | Access |
| --- | --- | --- |
| [Shop ledger](https://hisabsaathi-delta.vercel.app/ledger.html) | Add customers and credits, record payments, review balances, download CSV statements and back up the ledger. | No sign-in. Data stays in this browser. |
| [Sarvam voice demo](https://hisabsaathi-shop-b4f27.mixedtick1024.chatgpt.site/) | Speak or type the fictional Ramesh example and review the suggested repayment. | No sign-in. |
| [Cloud shop ledger](https://hisabsaathi-shop-b4f27.mixedtick1024.chatgpt.site/shop) | Use the separate account-based ledger across devices. | Sign-in required. |

Payments are entered manually. Soundbox and payment gateway connections are planned. On the Vercel ledger, voice availability depends on the browser's speech service unless Sarvam is configured on the server. The hosted voice demo uses Sarvam for its sample flow.

## Sarvam AI

| Product | Role |
| --- | --- |
| **Saaras v4** | Transcribes a spoken payment explanation. |
| **Sarvam 105B Conversations** | Interprets the explanation and suggests a customer and credit date for review. |
| **Sarvam Translate v1** | Translates the remaining-balance label for spoken receipts. |
| **Bulbul v3** | Generates the spoken receipt. |

Ten generated ₹300 receipt samples are available in [Bengali](docs/receipts/bn-IN.wav), [Gujarati](docs/receipts/gu-IN.wav), [Hindi](docs/receipts/hi-IN.wav), [Kannada](docs/receipts/kn-IN.wav), [Malayalam](docs/receipts/ml-IN.wav), [Marathi](docs/receipts/mr-IN.wav), [Odia](docs/receipts/od-IN.wav), [Punjabi](docs/receipts/pa-IN.wav), [Tamil](docs/receipts/ta-IN.wav) and [Telugu](docs/receipts/te-IN.wav).

## Run locally

Use Node.js 24.

```sh
cd vercel-app
npm start
```

Open [http://127.0.0.1:3000/](http://127.0.0.1:3000/). Run `npm test` in the same directory. Manual entry works without a provider key.

For Vercel deployment and server-side Sarvam settings, see the [Vercel setup guide](vercel-app/README.md). The repository-root Vercel configuration serves the app at `vercel-app/public`. See [architecture](docs/ARCHITECTURE.md) for the confirmation and storage flow.
