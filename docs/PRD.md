# HisabSaathi V1 · Save More Money

**User:** A kirana shopkeeper with an open customer khata and several same-value payments. A payment reference tells the owner that money arrived. The owner's explanation identifies which groceries bought on credit it pays for.

**Demo promise:** In 60–120 seconds the owner can explain a sample payment, review the proposed match, confirm it once and show why the customer owes ₹300.

## At the counter

1. Open **Sample payment DEMO-042**. Ramesh (cu1) owes ₹500 for groceries (cr1, 2026-12-26 in the fixture). The fictional ₹200 payment starts pending. The app seeds these records on first startup.
2. Say “Ye Ramesh bhai ke kal ke udhaar ka hai.” Read and edit the transcript, or type the explanation. Review customer, credit date, description, outstanding amount, payment and proposed remainder.
3. Choose an entry if several fit. Clarify if none fits. Confirm to record the payment, or cancel to leave ₹500 outstanding.
4. Reopen the app and ask “Ramesh ka kitna udhaar baaki hai, aur kyun?” Show the ₹500 credit and ₹200 repayment behind the ₹300 balance.

## Scope and evidence

P0 covers one fictional shop, one mobile journey, a simulated payment feed, matching, explicit confirmation and SQLite history. P1 connects and verifies real speech and structured interpretation plus deployment and mobile QA. Existing translated and spoken receipt CLI examples stay available. Browser receipt enhancements are P2.

Defer live UPI, payment initiation, merchant onboarding, webhooks, payment verification, inventory, suppliers, WhatsApp, analytics and multiple shops. A real merchant pilot requires separate security, privacy, authentication and payment verification assessment.

The CLI previously demonstrated Hinglish interpretation, Marathi speech transcription and Hindi/Marathi sample receipts. The local browser supports typed sample notes, preview, confirmation and persistent balance history. See the [architecture](ARCHITECTURE.md) for the wire contract and the [solo build plan](TEAM-PLAN.md) for remaining phases and release checks.

## Release acceptance

| # | Action | Observable result |
|---|---|---|
| 1 | Start from a fresh synthetic seed | DEMO-042 pending for ₹200 and Ramesh owes ₹500. |
| 2 | Speak, edit or type the canonical note | One eligible credit appears with a ₹300 preview. |
| 3 | Cancel and reopen | Original pending payment and ₹500 balance remain. |
| 4 | Confirm | One repayment appears; balance endpoint returns ₹300. |
| 5 | Double tap, retry or confirm concurrently | Exactly one repayment, including after a lost response. |
| 6 | Refresh and restart the service | Allocation and both history entries persist. |
| 7 | Ask the canonical question | Resolve cu1 and show ₹300 with the two source records. |
| 8 | Supply ambiguous or unmatched input | Select from eligible candidates or clarify and retry. |
| 9 | Try invalid amount, excess payment, stale preview or invalid credit | Reject, preserve the previous ledger, explain recovery. |
| 10 | Deny microphone, break transcription or interrupt interpretation | Typed fallback for speech failure; clear retry for interpretation failure; no ledger change. |
| 11 | Follow README from a clean checkout | Configure server secrets, run, seed/reset the disposable demo and pass tests. |
| 12 | Rehearse on target mobile browser | Complete the synthetic flow in 60–120 seconds with readable history. |
