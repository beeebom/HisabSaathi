# HisabSaathi team build plan

Use the examples in [the shared API contract](ARCHITECTURE.md) as fixtures on both branches. Start from the same contract revision. The following milestones are ordered so either teammate can start today.

| Owner | Build | First deliverable |
| --- | --- | --- |
| Satya (backend) | Python API in `server/`, SQLite schema and seed, Sarvam calls, ledger tests under `tests/`. Serve the frontend and API from one localhost origin. | Seed an open credit and payment. Using a temporary database, prove that confirming twice leaves exactly ₹300 after restart. |
| Aditya (frontend) | Mobile HTML, CSS and JavaScript in `web/`. Own the recording, typed fallback, candidate selection, confirmation, balance history and demo recording. | Walk from the pending payment to confirmation using fictional API responses with the exact shapes below. Include cancel and ambiguous-match paths. |


## Parallel milestones

| Milestone | Satya on backend | Aditya on frontend | Ready when |
| --- | --- | --- | --- |
| 1. Payment and confirmation | Seed SQLite, implement payment lookup, preview shape, atomic confirmation and balance lookup. Use a test double for interpretation. | Build pending, choose, review, cancel and receipt screens against fixtures. Keep one API adapter for fixture and HTTP modes. | Cancel leaves ₹500. Repeating confirm gives the same receipt and ₹300 after restart. |
| 2. Listen and understand | Wire Saaras and 105B. Reject empty transcripts and validate model fields before querying credits. Exercise a real Hinglish recording and an unrelated note. | Record or upload audio, allow transcript correction, and keep typed entry available. Show each candidate and require explicit confirmation. | Both developers can follow the same transcript through preview. Ambiguity leads to selection or review. |
| 3. Translate and speak | Implement receipt-language and read-aloud routes. Run English to Hindi and Marathi translation and synthesize one receipt in each enabled language. | Add language picker and a Play button to the receipt. Keep original amounts visible and surface failures inline. | A listener checks the spoken name, amount and currency. Disabling either service leaves the saved receipt usable. |
| 4. Demonstrate | Supply reproducible setup, seed instructions, test results and the public code path for each live product. | Capture the actual end-to-end demo and list language/input/output combinations it demonstrates. | Together match each product claim to a working feature, commit and clip timestamp before submitting the project update. |

## Integration and final merge

1. Share this document and agree on a common baseline commit containing the contract. Check the current tips of the existing backend and frontend branches before bringing that baseline into each. Preserve any teammate commits. Satya owns contract edits and both review any wire-format change before using it.
2. Work independently. Aditya keeps example responses behind a single demo adapter. Satya uses the same examples in API tests, mocks Sarvam for repeatable failures and runs SQLite tests against a temporary file. Check in with each other when preview and confirmation are ready, without merging feature branches.
3. At the final step, create an integration branch from the agreed baseline, merge both reviewed branches there, and run the UI against the real local API. Open one integration PR to main once both owners sign off.
4. From a fresh seed, record a Hinglish note and inspect the live transcript. Cancel once and verify ₹500 remains. Confirm once, retry the same request, refresh, then ask the balance question and verify both source entries and ₹300. Also exercise two matching credits, no match, overpayment, stale preview, denied microphone and unavailable Sarvam. Record the demo using fictional data.
