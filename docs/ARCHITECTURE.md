# How a repayment is saved

The [Vercel app](../vercel-app/README.md) starts with a fictional incoming payment. A shopkeeper can also record a payment they have already received by entering its reference and amount.

1. **Explain.** The shopkeeper types a note, records one when live speech is enabled, or chooses a customer. Recorded speech goes through Saaras and the transcript can be edited.
2. **Review.** The app checks the suggested customer against their open credits. If several entries fit, the shopkeeper picks one. The preview shows the original outstanding amount, repayment and projected remainder.
3. **Confirm.** The ledger rechecks the selected entry and the payment amount before saving. Repeating a confirmation for the same payment and credit preserves a single repayment. A stale selection needs a new review.
4. **Reopen.** The customer balance is the sum of credits and confirmed repayments. Amounts are stored as integer paise. The Vercel ledger persists in the current browser and origin.

[Ledger logic](../vercel-app/public/ledger.mjs) · [Server-side Sarvam handler](../vercel-app/api/sarvam.mjs) · [Regression tests](../vercel-app/test/flow.test.mjs)

The [hosted voice pilot](../hosted/src/worker.mjs) provides a sign-in-free fictional repayment and a separate authenticated shop ledger backed by D1.
