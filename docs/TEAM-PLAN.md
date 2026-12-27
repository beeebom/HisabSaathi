# V1 delivery and sign-off

Each person owns a feature through its screens, Python routes, failure handling and tests. The handoff is the moment the shopkeeper picks a proposed credit and presses Confirm. Both start from the [same contract](ARCHITECTURE.md) on separate feature branches.

| Priority | Primary owner | Deliverable | Dependency | Acceptance |
|---|---|---|---|---|
| P0 | Adity | **Explain and match.** Build the dashboard and explanation/review screens, typed input, preview endpoint, deterministic candidate filtering, selection and clarification. Maintain the single browser API adapter with explicit fixture/live modes. | Agreed payment and open-credit fixtures | Correct credit gives a ₹300 preview. Multiple eligible credits require selection. Cancel or unclear input leaves the ledger unchanged. |
| P0 | Satyam | **Confirm and explain the balance.** Build payment lookup, seed/reset, SQLite schema, confirm and balance endpoints, submit/retry control, success screen and history. | Agreed preview fixture | Real confirm records exactly one repayment. A repeated or racing request leaves ₹300, with both source rows present after restart. |
| P1 | Adity | Add Saaras recording and transcription, editable text and structured 105B interpretation. Own the shared Sarvam client/configuration, device microphone QA and transcript/preview regression tests. | Typed preview | A real Hinglish note reaches review; denied permission permits typing, malformed interpretation and outages permit safe retry. |
| P1 | Satyam | Add the balance-question input and questions route using the shared interpreter; ground the answer in ledger history. Own stale, conflicting and excessive allocation tests, deployment persistence and README setup. | Balance endpoint and shared interpreter | The spoken or typed question returns ₹300 and both entries. A fresh checkout and service restart pass the ledger checks. |
| P1 | Adity | Lead mobile rehearsal and recording with Satyam reviewing the saved records. | Integrated HTTPS demo | Both approve a timed 60–120 second walkthrough and the PRD evidence. |
| P2 | Satyam | If prioritized, connect the existing Translate/Bulbul examples to the saved receipt, including the language picker and playback tests. | P0/P1 pass | Audio failure leaves the amount and history available. |

## Two independent starts

- **Adity:** Work against the canonical pending payment and open-credit fixture. Implement typed preview before speech. Own the server preview store and expose a read-only lookup for Satyam’s confirmation transaction. The review screen passes only payment, preview and selected credit IDs to the confirm control.
- **Satyam:** Start with the seed, payment and balance reads. Expose the open-credit read interface for Adity. Use a fixture preview to exercise confirmation while matching is in progress. Inside the transaction, recheck the selection, freshness and current ledger rows. Implement history and questions on the same balance read.
- **Shared boundary:** Before parallel work, agree on the preview lookup (payment, transcript, eligible IDs, shown balances, expiry) and open-credit read shape. Adity owns route handlers for transcripts and preview. Satyam owns the other four routes and registers all six in the app entry point. Each adds feature-specific tests. Both review changes to shared shapes and wire the real implementations together on the integration branch.

## Tools and files

Use Python 3.12 and the existing `sarvamai==0.1.52` SDK on the server, SQLite through Python's `sqlite3` module, and HTML/CSS/JavaScript in the browser. Use `fetch` for same-origin API calls, MediaRecorder for audio, and Python's `unittest` for backend checks. Keep `SARVAM_API_KEY` in the server environment or local `.env` and serve only `web/` as static files. Keep the database outside `web/`.

These are proposed files for the work. The current `app.py` is a placeholder and the existing `examples/` scripts remain runnable.

| Owner | Server | Browser and tests |
|---|---|---|
| Adity | `server/matching.py` for transcription, interpretation, candidate selection and preview records | `web/index.html`, `web/styles.css`, `web/api.js` and `web/matching.js` for the shared page and the explain/review flow. Add matching tests in `tests/test_matching.py`. |
| Satyam | `app.py` for server startup and route wiring, `server/ledger.py` for schema, seed/reset and database operations, and `server/repayment.py` for confirmation, balance and questions | `web/repayment.js` for confirmation and history. Add database tests in `tests/test_ledger.py` and maintain `tests/test_v1_http.py`. |

## Adity · Explain and review

1. **Dashboard and typed note (P0).** Load `GET /api/payments/DEMO-042` through the shared browser adapter. Show the reference, amount and status with a **Sample payment** label. For a pending payment, collect a typed explanation. For an allocated payment, open the saved history using the returned customer ID.
2. **Preview (P0).** Implement `POST /api/payments/DEMO-042/preview` using an injected interpreter for local tests. Take its customer, purpose and optional date hint, then check the payment and eligible open credits using the agreed read functions. Calculate the before and after amounts in paise on the server. Return `match` for one candidate, `choose` for several and `review` for unclear or invalid matches. Save only the temporary preview. Test an ambiguous note, no match, an already allocated payment and an overpayment.
3. **Review card and handoff (P0).** Show the candidate name, date, description, outstanding credit, payment and projected balance from the API. Let the owner pick a candidate when prompted. Cancel dismisses the card and clears the selection. Send the payment ID, preview ID and selected credit ID to Satyam's confirm control.
4. **Voice and live interpretation (P1).** Record a short clip and post the raw audio to `POST /api/transcripts` with the agreed content type and limits. Use Saaras v4 on the server. Let the shopkeeper edit the transcript and submit it through the same typed preview path. Wire 105B for structured interpretation, validating fields before querying the ledger. Test real Hinglish speech, denied permission, malformed responses and provider timeouts. Keep typing available during speech failures.

## Satyam · Confirm and explain the balance

1. **Seed and reads (P0).** Add SQLite tables and constraints from the architecture. Provide an idempotent seed and a reset command for disposable demo data. Seed Ramesh's ₹500 credit (`cu1`, `cr1`) and pending sample payment `DEMO-042` for ₹200. Implement payment lookup and the credit read interface Adity needs to match. Implement `GET /api/customers/cu1/balance` from recorded credit and repayment rows.
2. **Confirm once (P0).** Implement `POST /api/payments/DEMO-042/confirm`. Before integration, exercise it using a fixture preview with the agreed schema. In one SQLite write transaction, check for an existing allocation, then validate the preview, selected credit and current outstanding amount for a pending payment. Insert one allocation per payment. A retry for the same credit returns the original success; a conflicting selection or stale preview returns the documented error. Test concurrent writes, overpayment and rollback.
3. **Confirm controls and history (P0).** Disable Confirm while the request is running. On success load the balance endpoint and show the original ₹500 credit, ₹200 repayment and ₹300 remaining. After a timeout or conflict, reload the payment to find out whether it was saved. Verify both source entries after refresh and server restart.
4. **Balance question (P1).** Add the question field and `POST /api/questions`. Use the shared interpreter and, for voice, the same transcript route. Resolve the customer against the ledger. On `found`, load their balance and source entries. On `review`, ask the shopkeeper to clarify.

## First shared run

1. Agree the open-credit read shape and preview lookup fields before editing the integration points. Adity owns the shared HTML shell and API adapter. Satyam owns startup and route registration. Agree on the DOM containers and confirm handoff before working in parallel.
2. Build against fixtures on separate feature branches. Adity supplies the temporary preview shape; Satyam supplies the payment and open-credit shape. Review changes to these shapes together.
3. Wire the real implementations on the integration branch. From a fresh seed, run the typed flow first. Cancel and verify ₹500 remains, then confirm twice and restart to verify one repayment and ₹300 owed. Run the HTTP suite as documented in the [README](../README.md).
4. Repeat on the target phone with real speech, including the denied-microphone path. Review the evidence together before signing off. Add optional translated and spoken receipts only after the core release checks pass.

## Integration order and test record

Review contract changes together before either branch adopts them. Use an integration branch and reviewed changes. Run regressions from a disposable fresh seed, then test real speech on the target phone over HTTPS. Both owners review evidence before merging the release.

- Existing offline CLI test: verifies the mocked transcription/match path and an uncertain model answer. Previously observed live CLI outputs are listed in README.
- New opt-in HTTP tests exercise the canonical journey, concurrent confirmation/retry and invalid credit/amount requests. Run each against a freshly reset local demo as described in README. They remain pending until the HTTP service and reset tooling exist.
- Still pending: database constraints and overpayment fixtures, stale preview/changed balance, ambiguous/no match, service restart/outages, mobile permissions, clean install, HTTPS and timed rehearsal.
- **No-go for mobile V1.** app.py is a placeholder. There is no implemented HTTP service, persistent ledger, seed/reset command or browser adapter. Passing CLI tests covers the examples only.
- Decisions for both owners: approve the contract fixture date as the simulated shop day’s previous day, choose preview lifetime, and choose a target phone/browser and HTTPS host with persistent storage. Receipt UI stays P2 unless an explicit submission requirement changes priority.

Verification on Dec 27: Python unittest discovery found three tests. One CLI test passed, two HTTP tests were skipped because no seeded V1 service exists, and zero tests failed. Browser, persistence and release acceptance remain unverified.
