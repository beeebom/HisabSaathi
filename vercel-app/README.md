# HisabSaathi for Vercel

HisabSaathi records received payments against customer credit. The landing page opens a story with a fictional ₹200 payment for Ramesh’s ₹500 grocery credit. Explain the payment by voice or text, review the credit, then confirm. His ledger shows the original ₹500, the ₹200 repayment, and the ₹300 balance after refresh.

The ledger also starts with Meena and Farah. Add another customer’s credit or enter a different payment reference to try a separate journey. Review never changes a balance. Confirmation applies the whole payment to one credit entry. Customer records stay in the browser on the current site and device. Use fictional data in the public pilot.

## Run locally

Use Node.js 24. From this folder, run:

```sh
npm start
npm test
```

Open http://127.0.0.1:3000/. Typed notes and direct customer selection work without credentials.

## Deploy on Vercel

Import the repository and select `vercel-app` as the Root Directory. Use the **Other** framework preset and leave the build command unset. The repository specifies `public/` as the static output and ships the Node function under `api/`. The default demo is usable as soon as the project deploys. [Vercel project configuration](https://vercel.com/docs/project-configuration) · [Vercel Node functions](https://vercel.com/docs/functions/runtimes/node-js)

To enable live recording and Sarvam matching and receipts, set three server-side environment variables in the Vercel project:

| Variable | Value |
| --- | --- |
| `SARVAM_API_KEY` | Sarvam subscription key |
| `UPSTASH_REDIS_REST_URL` | Redis REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Redis REST token with write access for the usage counter |

Redeploy after saving them. For local provider testing, use the same variables in an ignored `.env.local` based on `.env.example`. Redis holds only a shared UTC-day allowance of up to 100 Sarvam calls per day. No credit entries, notes or audio are stored in Redis. The receipt path uses two Sarvam calls per request. Keep provider credentials on the server. [Upstash REST API](https://upstash.com/docs/redis/features/restapi)

The browser sends a recorded clip to Saaras and the edited note to Sarvam 105B when the user asks to match. Suggested customer and date are checked against local credit entries. Translate and Bulbul can generate a spoken version of the recorded balance in ten Indian languages. The optional services leave direct matching available if they fail or the daily allowance runs out.

## Payment sources

The sample simulates a received payment. For other payments, enter the reference and amount manually. Soundbox or payment aggregator integration is a future inbox source. A future provider event should be verified and deduplicated before it becomes a pending payment. Allocation still requires an explicit review and confirmation.
