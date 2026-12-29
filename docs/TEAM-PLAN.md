# HisabSaathi solo build plan

Build each phase on the current working branch. Run its checks before moving on and capture a short demo when the core journey works. The release goal is a 60–120 second walkthrough from a ₹200 sample payment to a confirmed ₹300 remainder, with both ledger entries visible.

| Phase | Deliverable | Done when |
| --- | --- | --- |
| 1 · Ledger and read API | Seed SQLite at startup with Ramesh’s ₹500 credit and pending sample payment DEMO-042 for ₹200. Provide payment and balance reads over loopback HTTP. | Both routes return the documented records. A restart preserves saved rows. Unknown records return 404. |
| 2 · Typed repayment | Implement the typed preview, a short-lived selection and atomic confirmation. Add a single mobile-friendly page for the note, review, confirmation and saved history. Use an injected interpreter in tests. | Cancel leaves ₹500. Confirm once leaves ₹300. A retry or concurrent submission returns the original allocation. Stale, invalid and excessive requests leave the ledger intact. Both source entries survive restart. |
| 3 · Sarvam voice and questions | Wire structured 105B interpretation and Saaras transcription into the same typed flow. Add the balance question. | A real Hinglish recording reaches an editable transcript and correct review. Ambiguous input asks for clarification. Denied microphone access allows typing, provider outages allow retry, and the question resolves to the stored ₹300 balance and its two source entries. |
| 4 · Rehearse and submit | Run the clean-checkout instructions, rehearse on a phone, record the journey and collect working demo evidence. Test persistence and microphone permissions on HTTPS if sharing a live mobile demo. | Complete the timed walkthrough with fictional data and assemble the public repo, setup instructions and demo for submission. |
| Optional · Localized receipt | Connect the existing Translate and Bulbul examples to the stored balance. | A verified Hindi or Marathi receipt speaks the saved amount. Failed audio leaves the on-screen balance available. |

## Current checkpoint

Phases 1 and 2 are implemented. Open the local homepage to review and confirm the sample typed repayment. Run `python app.py` and use the payment and balance URLs in the [README](../README.md). Start with an unused `--db` path for a disposable fresh seed. The read API and restart are covered by offline HTTP tests. The confirmation and question journey tests pass against a fresh offline server.

Phase 3 is implemented locally. The live HTTP checks used the existing Marathi sample WAV and a typed Hinglish note and question. Next, rehearse with a real Hinglish recording on the target phone, including denied microphone access, then capture the timed demo. Keep Sarvam credentials server-side.

The [PRD](PRD.md) tracks release acceptance. Live merchant UPI, Document AI and multi-shop support are outside this demo. Keep translated and spoken receipts optional until the core voice journey passes.
