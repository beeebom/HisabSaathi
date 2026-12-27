# HisabSaathi team build plan

Use the examples in [the shared API contract](ARCHITECTURE.md) as fixtures on both branches. Start from the same contract revision. The following milestones are ordered so either teammate can start today.

| Owner | Build | First deliverable |
| --- | --- | --- |
| Satya (backend) | Python API in `server/`, SQLite schema and seed, Sarvam calls, ledger tests under `tests/`. Serve the frontend and API from one localhost origin. | Seed an open credit and payment. Using a temporary database, prove that confirming twice leaves exactly ₹300 after restart. |
| Aditya (frontend) | Mobile HTML, CSS and JavaScript in `web/`. Own the recording, typed fallback, candidate selection, confirmation, balance history and demo recording. | Walk from the pending payment to confirmation using fictional API responses with the shared API contract. Include cancel and ambiguous-match paths. |


## Build order for December 27–30

The dates are targets. Finish the payment flow first so every product operates on the same fictional transaction. The CLI matched a typed Hinglish note with 105B. Translate and Bulbul generated Hindi and Marathi balance receipts. Saaras transcribed the Marathi sample, and 105B left the payment unallocated. The saved ledger, browser flow and Document AI trial remain open. [Run the examples and play the samples](../README.md).

| Target | Satya builds on backend | Aditya builds on frontend | Demonstrate before moving on |
| --- | --- | --- | --- |
| Dec 27 · Ledger foundation | Seed Ramesh’s ₹500 credit and pending ₹200 payment DEMO-042. Implement payment lookup, preview, atomic confirmation and balance history in SQLite. | Use the contract examples to build pending payment, preview, candidate choice, cancel and receipt screens. Put HTTP calls behind one adapter. | Cancel leaves ₹500. Confirming twice and reopening the app leaves ₹300 with both source entries visible. |
| Dec 27 · Sarvam 105B | Extend the typed-note example to extract repayment intent, customer and date hint. Validate the reply and resolve candidates in SQLite. Support typed balance questions through the questions route. | Add a note box and a balance-question box. Show the proposed match, ask for a choice if two credits fit, and leave unclear payments pending. | A live Hinglish note suggests Ramesh. An unrelated note leaves the payment pending. The balance question retrieves the saved entries. |
| Dec 28 · Saaras | Connect short audio to the transcript route. Pass the owner-reviewed text into the same preview or question route. | Add record, stop, edit transcript and submit. Keep typed input available if microphone access fails. | Use an actual recording to reach a correct preview. Correct a mistranscribed name before submitting and verify the corrected text reaches matching. |
| Dec 29 · Sarvam Translate | Translate the receipt label from English to Hindi and Marathi. Assemble the receipt with the stored customer and amount. | Add a receipt language selector and keep the original balance visible if translation fails. | Open the same confirmed payment in all three languages. A reader checks each translated label and every receipt shows Ramesh and ₹300. |
| Dec 29 · Bulbul | Generate WAV audio from the confirmed receipt in the selected language. Return audio through the receipt/audio route. | Add a Play button, playback controls and retry on failure. | Listen to each enabled language and check name, amount and currency. Replaying the receipt leaves the ledger unchanged. |
| Optional · Document AI | Once the four live checks pass, extract the name and amount from one fictional handwritten khata page. Check both fields against the source before designing an import endpoint. | Prepare a legible sample showing Ramesh and ₹500. If extraction succeeds, show the image beside an editable draft for review. | Demonstrate a real scan and extraction side by side. If the account cannot process the scan or the fields are unusable, retain the seeded credit and spend the remaining time on the final demo. |
| Dec 30 · Final integration | Supply setup instructions and a reproducible seed. Point to the code and successful run for each demonstrated product. | Switch the UI adapter to the real API and record the flow. Collect one clip timestamp per working product and list the languages checked. | Both owners run the merge checklist below and review the claims in the project update against the recording. |

## Integration and final merge

1. Share this document and agree on a common baseline commit containing the contract. Check the current tips of the existing backend and frontend branches before bringing that baseline into each. Preserve any teammate commits. Satya owns contract edits and both review any wire-format change before using it.
2. Work independently. Aditya keeps example responses behind a single demo adapter. Satya uses the same examples in API tests, mocks Sarvam for repeatable failures and runs SQLite tests against a temporary file. Check in with each other when preview and confirmation are ready, without merging feature branches.
3. At the final step, create an integration branch from the agreed baseline, merge both reviewed branches there, and run the UI against the real local API. Open one integration PR to main once both owners sign off.
4. From a fresh seed, record a Hinglish note and inspect the live transcript. Cancel once and verify ₹500 remains. Confirm once, retry the same request, refresh, then ask the balance question and verify both source entries and ₹300. Also exercise two matching credits, no match, overpayment, stale preview, denied microphone and unavailable Sarvam. Record the demo using fictional data.
