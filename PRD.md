# BazaarMemory PRD and MVP

**Team:** Two builders  
**Hackathon track:** Save More Money  
**Status:** Proposed MVP for teammate review

## Product requirements

### Problem

A kirana shopkeeper may receive several payments of the same amount in a busy afternoon. The payment record shows that money arrived, while the reason for the payment may stay in a conversation. Later, the shopkeeper has to reconstruct whether the money was for today's purchase or an older udhaar balance. A missed credit can make a customer look like they still owe money. A credit applied to the wrong account can hide an unpaid balance.

### Product

**BazaarMemory lets a shopkeeper attach a spoken explanation to a payment and confirm which debt it reduces.** The shopkeeper can later ask for a balance and see the entries behind it. The distinction from voice entry alone is that the amount comes from a separate payment record and Sarvam interprets what the shopkeeper says the payment was for.

**Pitch:** A UPI payment says ₹200 arrived. BazaarMemory remembers that it was Ramesh paying back yesterday's udhaar.

### Target user and outcome

Start with an owner-operated kirana shop that keeps customer credit and accepts UPI. The core outcome is an accurate remaining balance that the owner can explain from the original credit and the linked payment. Test whether a shopkeeper can complete the match and answer the balance question within 60 seconds without help. Treat this as a demo target, pending user validation.

## MVP scope

One mobile-friendly screen, one shop, Hinglish voice input, and one flow for applying a customer payment to an open credit entry. Use fictional customers and a clearly labeled sample payment feed. The app does not initiate payments or connect to a live merchant account in the MVP.

### One-minute demo

1. Show a **sample ₹200 UPI payment** and a seeded ₹500 open credit for Ramesh from yesterday.
2. Record: “Ye Ramesh bhai ke kal ke udhaar ka hai.”
3. Show the transcript and proposed match: **Apply ₹200 to Ramesh's ₹500 credit from yesterday? ₹300 will remain.** The shopkeeper checks the details and confirms.
4. Ask: “Ramesh ka kitna udhaar baaki hai, aur kyun?” Show **₹300 remaining** and the two entries responsible for the balance. The result is still available after a refresh.

### Acceptance checks

| Scenario | Expected result |
| --- | --- |
| Unique match | The app previews the customer, original credit, payment and resulting balance. The balance changes only after confirmation. |
| Two plausible matches | The shopkeeper sees both open entries and chooses one; neither changes before confirmation. |
| No match or unintelligible audio | The app asks the user to retry or clarify and leaves the payment unallocated. |
| Duplicate confirmation or repeated sample payment | The same payment ID can be allocated only once. A double tap or retry cannot reduce the balance twice. |
| Payment exceeds the remaining balance | The app keeps it unallocated and explains the mismatch. Splitting payments or recording a customer credit balance is outside the MVP. |
| Balance question after refresh | The answer comes from saved records and shows the original credit and applied payment. |

### How it works

- **Saaras** transcribes a short voice note or balance question. **Sarvam 105B** extracts the intent, customer reference and any date hint. The app checks the result against the saved entries and asks for a choice when needed. [Sarvam models and API overview](https://docs.sarvam.ai/api/getting-started/welcome)
- Store customers, open credits, sample payments and confirmed allocations in SQLite. Store amounts in paise. Confirm the allocation and its uniqueness in one database transaction. Compute balances from saved entries; the model supplies neither payment status nor arithmetic.
- Keep `SARVAM_API_KEY` on the server in the ignored `.env`. Use fictional records in the public repo and demo.
- Later, a compatible merchant provider could supply verified payment events in place of the sample feed. Scanning the QR alone cannot confirm receipt. Provider access is still open. [NPCI UPI FAQ](https://www.npci.org.in/what-we-do/upi/faqs) · [Razorpay webhooks](https://razorpay.com/docs/webhooks)

Inventory, supplier reconciliation, graph databases, WhatsApp reminders and spoken replies are outside this demo. The first decision after the demo is whether shopkeepers find it faster to explain a payment by voice than to select its purpose manually.

## Two-person build plan

| Owner | Deliverable |
| --- | --- |
| **Teammate A — API and ledger** | Connect Saaras and 105B, seed the ledger and sample payment, implement matching and confirmation, and verify duplicate and balance behavior. |
| **Teammate B — interface and demo** | Build the sample payment view, record-and-review flow, confirmation and balance history. Prepare setup instructions and record the demo. |
| **Together — integration and submission** | Agree first on what the frontend sends for preview, confirmation and balance lookup. Connect the first end-to-end flow, test the ambiguous match and duplicate cases, then rehearse with the same seeded data. |

**Hackathon checkpoints.** Submit a **Started** update when the public repo contains a working Sarvam call. Submit a **Building** update once the full demo works and there is a live link or clip. For **Shipped**, add README setup steps and a working link or demo video, then follow the separate final submission instructions on Discord. Keep at least one meaningful commit on each active build day and leave time for submission. [Leaderboard update form and timeline](https://www.sarvam.ai/year-end-hackathon#update)
