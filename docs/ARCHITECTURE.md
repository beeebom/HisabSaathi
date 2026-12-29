# HisabSaathi development architecture

**First release:** a local, single-shop demo. A shopkeeper links fictional payment DEMO-042 (₹200) to Ramesh’s credit (₹500), confirms once, then reopens the app and asks why ₹300 remains. Phase 1 serves the SQLite payment and balance reads. The Python CLI example previews a typed Hinglish note.

## Runtime

The hosted home page opens a sign-in-free fictional repayment. The visitor sends the explanation to Saaras and 105B through the hosted Worker, reviews the seeded ₹500 credit, and confirms the sample. The browser stores the confirmation locally and shows both entries when reopened on that browser. The public endpoints share a daily allowance of 60 Sarvam requests. The separate `/shop` route continues to require account identity for its private ledger.

Use Python 3.12, the existing pinned Sarvam SDK, standard-library SQLite and a loopback HTTP server for the demo. The browser calls relative `/api` URLs with `fetch`. Keep the key server-side and serve static files only from `web/` once the browser UI is implemented. Keep the database and root `.env` outside that directory. Public deployment and a verified merchant feed require a separate design.

## System flow

~~~mermaid
flowchart LR
  Owner[Shopkeeper] --> UI[Mobile HTML/CSS/JS] --> API[Python API]
  API --> STT[Saaras] --> Edit[Editable transcript]
  Edit --> Interpret[Sarvam 105B]
  API -->|Typed note| Interpret
  Interpret --> Rules[Validate hints and query eligible credits]
  Rules --> Review[Owner reviews and confirms]
  Review -->|Python transaction| DB[(SQLite)]
  DB --> Answer[Balance and supporting history] --> UI
~~~

Saaras supplies words; the owner can correct them. The model supplies intent, a customer reference and a date hint from those words. Resolve relative hints against the simulated payment context. Identifiers, dates, amounts and final balances come from server records. Reject invalid model fields. On malformed output ask for clarification; on timeout return 503 with retry. Neither path can confirm.

## User and payment state

~~~mermaid
flowchart LR
  Payment --> Explain --> Review
  Review -->|One match| Confirm
  Review -->|Choose an eligible entry| Confirm
  Review -->|Clarify or retry| Explain
  Review -->|Cancel| Payment
  Confirm -->|Cancel| Payment
  Confirm -->|Committed once| Done
  Confirm -->|Stale| Payment
~~~

The UI displays Payment → Explain → Review → Confirm → Done. Pending and allocated are persistent payment states. The match, choose and review states describe a temporary suggestion. Only confirmation changes the ledger. Show loading and disable repeat submits while a request is pending. Recover an uncertain result by reloading the payment. Display amounts from the server and use payment lookup for the repayment amount on the review card.

Build the browser against the local API using the seeded sample data. Label the fictional payment and surface API errors in the page. Use synthetic data on a persistent volume and HTTPS for remote mobile microphone testing. The Sarvam client keeps the key in server configuration and redacts secrets from errors.

## Shared HTTP contract

IDs are opaque strings. All amounts are integer paise. A credit balance belongs to one entry and a customer balance sums that customer’s entries. Use JSON except for recorded audio. Payment and balance reads, typed preview and confirmation are implemented. Preview tokens expire after five minutes. Live mode connects Saaras transcription and structured 105B interpretation to the same ledger. Questions resolve a single customer and load their balance and source entries.

| Operation | Request | Successful response (HTTP 200) |
| --- | --- | --- |
| Open demo | `GET /api/payments/DEMO-042` | `{"id":"DEMO-042","amount_paise":20000,"sample":true,"status":"pending","customer_id":null}`. After confirmation return status `allocated` and the linked customer ID. |
| Transcribe | `POST /api/transcripts`, raw audio bytes, Content-Type matching the recording (audio/webm, audio/mp4 or audio/wav) | `{"text":"Ye Ramesh bhai ke kal ke udhaar ka hai","language":"hi-IN"}`. Send only after recording stops. Limit clips to 30 seconds and requests to 5 MiB. Offer typed input on microphone denial, unsupported format or transcription failure. |
| Preview | `POST /api/payments/DEMO-042/preview` with `{"text":"Ramesh paid his old credit"}` | `{"state":"match","preview_id":"p1","candidates":[{"credit_id":"cr1","customer":"Ramesh","description":"Groceries","date":"2026-12-26","before_paise":50000,"after_paise":30000}]}`. For multiple matches use `choose` with eligible candidates. For unclear intent, no eligible credit or overpayment use `review`, a null preview ID, empty candidates and a human-readable `message`. |
| Confirm selected entry | `POST /api/payments/DEMO-042/confirm` with `{"preview_id":"p1","credit_id":"cr1"}` | `{"status":"allocated","customer_id":"cu1","credit_id":"cr1"}`. Cancel simply dismisses the preview. |
| Explain a balance | `GET /api/customers/cu1/balance` | `{"customer":"Ramesh","balance_paise":30000,"entries":[{"ref":"cr1","label":"Groceries on credit","delta_paise":50000},{"ref":"DEMO-042","label":"UPI repayment","delta_paise":-20000}]}` |
| Ask by voice or text | `POST /api/questions` with `{"text":"Ramesh ka kitna baaki hai?"}` (voice uses transcripts first) | `{"state":"found","customer_id":"cu1"}`. UI fetches the balance above. If intent or customer is unclear return `{"state":"review","message":"Please specify the customer."}`. |

Errors use `{"error":"stale_preview","message":"Payment or credit changed. Preview again."}`. Use 400 for invalid input, 404 for unknown records, 409 for expired/stale previews or conflicting allocations, 413/415 for oversized/unsupported audio and 503 when Sarvam is unavailable. On 409 reload the payment. On 503 retain the typed note for retry. Never show an API failure as a successful match.

## Backend decisions

1. Seed once with stable IDs. Store customers (ID, name), credits (ID, customer FK, date, description, original amount), payments (ID, source, external reference, amount), and allocations (payment ID primary key, credit FK, confirmed note). Enforce positive amounts, foreign keys and unique (source, external reference). Index customer names, credits by customer and allocations by credit. Derive balances using SQL sums and joins.
2. Saaras produces the transcript. 105B extracts purpose, customer and optional date hint. Validate fields, then query eligible ledger rows. Amounts, identifiers and balances come from SQLite. Preserve the existing CLI and its test while implementing the API. A `MATCH` from the single-customer example alone cannot identify a ledger row.
3. Hold short-lived preview records in server memory with payment, note, eligible IDs and shown balances. A restart invalidates outstanding previews. Within one SQLite write transaction, check for an existing allocation first. Return success for a retry to the same credit, conflict for a different credit. Otherwise validate the preview, chosen ID and current balance, insert once and commit. A failed check leaves both records untouched.

## Sarvam integration contract

Saaras and 105B are core. Receipt translation and playback are P2. A recording becomes a reviewed repayment, and the shopkeeper can read or hear the confirmed receipt in a chosen language. The leaderboard reviews actual product use in public code. It contributes 10% of the final score. Record a successful live example for each claimed feature. Multiple languages through one API demonstrate language coverage; the organizer determines the points. [Official scoring](https://www.sarvam.ai/year-end-hackathon#points)

| Product and server-side SDK call | Input and output | Current evidence |
| --- | --- | --- |
| Saaras v4, speech_to_text.transcribe | Send the uploaded file, model saaras:v4 and mode codemix. Return transcript and detected language_code. Let the owner correct text before preview. | Transcribed the generated Marathi receipt live and detected mr-IN. A shopkeeper recording remains to test. |
| Sarvam 105B, chat.completions_v2 | Send the reviewed note and request structured intent, customer name and optional date hint from sarvam-105b-conversations. Accept only known intents and validate field types. Unclear replies go to review. Resolve names and dates against the shop ledger. | The simpler CLI match ran live in Hinglish. The live HTTP flow matched a typed Hinglish repayment and resolved the follow-up balance question. |
| Sarvam Translate, text.translate | Translate the receipt phrase “Remaining balance” from en-IN to the selected language using sarvam-translate:v1. Read translated_text. Combine the translated label with the stored customer name and formatted amount. Reuse a successful translation for the same label and language. | Live CLI runs translated the receipt label into Hindi and Marathi. |
| Bulbul, text_to_speech.convert | Send the assembled receipt text, selected language_code, model bulbul:v3, speaker shubh and output_audio_codec wav. Decode the returned base64 audio before serving it to the browser. | Generated Hindi and Marathi WAV receipts live. Browser playback and listener review remain to test. |

All provider calls use the server’s existing Sarvam key. Only fictional shop data is needed for the demo. Start with English, Hindi and Marathi receipt output. Hinglish is an input example. Enable each output language after someone checks a real receipt in that language. [Sarvam model documentation](https://docs.sarvam.ai/api/getting-started/welcome)

### Optional P2 receipt routes

Both routes are read-only operations on the ledger. They work after a page refresh with the customer ID returned by payment lookup. The server formats rupees from integer paise and preserves fractional rupees when present.

| Operation | Request | Response |
| --- | --- | --- |
| Show localized receipt | POST /api/customers/cu1/receipt with JSON {"language":"hi-IN"} | 200 application/json, e.g. {"customer":"Ramesh","language":"hi-IN","label":"शेष राशि","balance_paise":30000,"display_amount":"₹300"}. Wording may vary. For en-IN use the source label directly. |
| Play receipt | POST /api/customers/cu1/receipt/audio with JSON {"language":"hi-IN"} | 200 audio/wav containing the spoken customer, balance label and current amount. Build the text from the same receipt function. The browser plays the response as an audio blob. |

Reject unsupported language codes with 400 and unknown customers with 404. If translation or synthesis fails, return 503 using the shared JSON error envelope. The browser retains the original balance and source entries and offers retry. Retrying playback must never submit a confirmation.

## Confirmation and error details

Use SQLite foreign keys, positive integer-paise checks and one allocation per payment. Seed once. Start a write transaction before checking an existing allocation. A retry for its original credit returns the existing 200 receipt; a different target returns 409. For a pending payment recheck its status, preview expiry, payment binding, selected candidate membership, credit existence and shown versus current outstanding amount under that same lock. Reject nonpositive or excessive amounts. Commit the allocation and its note together; roll back on any failure. Never accept monetary overrides in request JSON.

Missing resources return 404. A changed or expired selection returns 409. Reject malformed JSON, blank notes, missing IDs and unexpected amount fields with 400. Return the existing error/message envelope. After a successful confirm, fetch the balance endpoint for the authoritative amount and entries. Questions resolve a customer then use this same read path.

See the [solo build plan](TEAM-PLAN.md) for release gates. Document extraction and merchant integration are outside V1.
