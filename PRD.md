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

## UPI QR integration plan

1. **Receive the payment.** A customer scans the shop's UPI QR with their own payment app. For a live pilot, start with a reusable merchant QR from one provider whose API can report payments to BazaarMemory. Confirm the shop's access to that feature before choosing the provider. A QR scan starts the payment flow; a successful payment status comes from the merchant provider. [NPCI UPI FAQ](https://www.npci.org.in/what-we-do/upi/faqs)
2. **Capture the provider record.** BazaarMemory receives the provider's signed webhook over HTTPS, verifies it using the provider's SDK or documented procedure, and accepts only successful payments for the connected merchant. Save the provider payment ID, amount in paise, payment time and status as an unallocated payment. Use the provider and payment ID together to ignore repeated deliveries. A pending or failed payment can't reduce a balance. [Razorpay webhooks](https://razorpay.com/docs/webhooks)
3. **Propose the reason.** The shopkeeper opens the payment and says what it was for. Saaras transcribes the note and Sarvam 105B proposes a match from the shop's open credit entries. When more than one entry fits, the shopkeeper selects the right one. The amount and payment status come from the provider record.
4. **Confirm and save.** Show the payment, customer, credit entry and remaining balance. On confirmation, store the link and its transcript so the shopkeeper can explain the balance later. If the shopkeeper cancels, the payment stays unallocated.

**MVP boundary.** Use one labeled sample event with the same payment fields. Run Sarvam interpretation and confirmation for real. Live merchant onboarding, provider credentials, webhook verification and refunds or reversals belong to the live pilot. Verify those flows before using real payments.

## Two-person build plan

| Owner | Deliverable |
| --- | --- |
| **Teammate A — API and ledger** | Connect Saaras and 105B, seed the ledger and sample payment, implement matching and confirmation, and verify duplicate and balance behavior. |
| **Teammate B — interface and demo** | Build the sample payment view, record-and-review flow, confirmation and balance history. Prepare setup instructions and record the demo. |
| **Together — integration and submission** | Agree first on what the frontend sends for preview, confirmation and balance lookup. Connect the first end-to-end flow, test the ambiguous match and duplicate cases, then rehearse with the same seeded data. |

**Start in parallel.** A defines three operations: preview a match, confirm it, and fetch a balance with its source entries. B builds the screens against sample responses while A connects Sarvam and SQLite. Use the same seeded ₹200 payment and ₹500 credit on both sides. The first joint milestone is a live Hinglish recording that produces a correct preview, a confirmed allocation and a ₹300 balance that survives a refresh. B then records that flow and handles the leaderboard update.

## Leaderboard and submission plan

The leaderboard contributes **10%** of the final score and judges' review contributes **90%**. Sarvam's live page now lists no overall points cap. For tied scores, the earlier first project update or social post ranks higher. Use the live scoring table for point values. [Live leaderboard and points](https://www.sarvam.ai/year-end-hackathon#points)

| Target date (IST) | Build milestone | Evidence to share |
| --- | --- | --- |
| **Dec 25** | A adds the working Sarvam API entry point to the public repo. B documents what the project does and how to run that first call. | Verify the repo opens when signed out. Once there's a real API integration in public code, send the first project update promptly using the registered Luma email and agreed team name. |
| **Dec 26** | A connects Saaras and 105B. B connects the sample payment, recording and review screen. | Push a meaningful change. Share a short clip of Hinglish voice input becoming a proposed payment match. |
| **Dec 27** | Both connect confirmation, ledger history and the voice balance question. | Push the working flow. Send a project update with a live URL or a clip showing the ₹500 → ₹300 demo. List the Sarvam products actually used. |
| **Dec 28** | A checks wrong matches, retries and duplicate payments. B improves onboarding and verifies the instructions on a fresh setup. | Push the fixes and record one credible product observation for Sarvam feedback if a reproducible issue surfaces. |
| **Dec 29** | Freeze the demo. Finish README setup steps, link the live app if ready and record the final walkthrough. | Push release-ready changes. Send the latest project update and submit a distinct social post showing the finished flow. Submit the final entry early if Discord instructions are available. |
| **Dec 30** | Check the final submission and leave time for corrections. | Follow the Discord submission instructions and verify receipt. The leaderboard form is for progress updates. |

- **Project updates.** Teammate B handles the form. Both teammates use the same team name. The email submitting the update must already appear on the leaderboard. Sarvam currently estimates roughly three hours for review, with no reviews from midnight to 8 a.m. IST. Check the entry after review before resending. [Project update form](https://www.sarvam.ai/year-end-hackathon#update)
- **Social posts.** Tag `@SarvamAI` and `@SarvamForDevs`, add `#SarvamYearEndHackathon`, and submit each post URL through the separate form. Each post counts once after review. If there is substantive product feedback, submit it through the feedback form, which currently lists a one-time 10-point award. [Social and feedback forms](https://www.sarvam.ai/year-end-hackathon#update)
- **Protect the demo.** Make Saaras and 105B visible in the working flow and README. Add another product or language only if it makes the demo better and the core checks already pass. Ship one reliable flow first.
