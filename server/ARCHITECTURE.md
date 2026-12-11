## 1. Data modeling and trade-offs
I stored milestones inside the contract because each contract has only 1–3 milestones. This makes it easier to update a milestone's status without managing a separate collection. If a contract had hundreds of milestones, the document could become too large and difficult to manage.
I stored the wallet balances directly in the User document instead of creating a separate Wallet collection. This allows balance updates using atomic operations and helps prevent users from spending more than their available balance. A separate Wallet collection could provide more flexibility, but it was not necessary for this project.
I used integer paise to store all monetary amounts instead of decimal rupees. For example, ₹100 is stored as 10000 paise. This avoids floating-point rounding errors and helps ensure that the platform fee and vendor payouts always add up exactly to the original milestone amount.
edger entries have three indexes to make queries faster. The first index uses user and creation date to retrieve a user's transactions in date order. The second uses user, transaction type, and creation date to filter transactions by type. The third uses contract and creation date to retrieve transactions belonging to a contract. I also used a unique index on bankReferenceId in the Deposit model to prevent duplicate deposits. Ledger entries are append-only, so updates and deletions are blocked using Mongoose pre-hooks. The platform fee has user: null because it belongs to the platform, not an individual user.

Section 2: Concurrency and money integrity
The release process runs inside a MongoDB transaction. First, it checks for a milestone with FUNDED status and atomically changes its status to RELEASED using findOneAndUpdate. This prevents two requests from releasing the same milestone because only one request can successfully match the FUNDED status. If no milestone matches, the request returns a 409 conflict error.

Next, the client's locked balance is debited using $inc with a $gte condition to prevent the balance from becoming negative. The primary vendor is credited first, followed by the sub-vendor if one exists. The platform fee is also calculated. Finally, the transaction ledger entries are inserted.
If nine requests try to release the same milestone at the same time, only one can successfully change its status from FUNDED to RELEASED. The remaining requests either find no matching FUNDED milestone or encounter a write conflict. These requests receive a 409 conflict response. If an error occurs while crediting the vendors, the transaction is rolled back, so no partial balance or ledger updates are saved.

Checking the milestone status in JavaScript before updating it would create a race condition because multiple requests could read FUNDED before any of them updates it. The atomic database operation prevents this problem. I used MongoDB Atlas because transactions require a replica set, which is not supported by a standalone MongoDB server.

Section 3 — Webhook idempotency
The webhook uses a unique index on bankReferenceId to prevent duplicate deposits. The deposit record is inserted first inside a MongoDB transaction, followed by the update to the user's available balance and the creation of a ledger entry. If two identical webhook requests arrive at the same time, the database allows only one insert. The other request receives a duplicate key error (11000), which I catch and return as credited: false. This prevents the same deposit from being credited twice.

Inserting the deposit record first is important because it ensures that the deposit record and balance update happen together. If I checked whether the reference already existed and then inserted it, two simultaneous requests could both pass the check and credit the same deposit.

Section 4 — Redux state and optimistic rollback

The frontend uses three Redux slices: auth, wallet, and contracts. The auth slice manages login, registration, and user details. The wallet slice manages available and locked balances. The contracts slice manages contract data and milestone operations.

I used createSelector to calculate the split preview. It recomputes the result only when the active contract or target milestone changes, instead of recalculating it on every render.

When a milestone action starts, the contracts slice saves the previous milestone status using the request ID and updates the status optimistically. At the same time, the wallet slice calculates the expected balance changes and stores the delta using the same request ID. If the request fails, the contracts slice restores the previous milestone status, and the wallet slice reverses that specific request's balance changes. If the request succeeds, the server's wallet balances replace the optimistic values, while any other pending changes are reapplied. I reverse individual deltas instead of restoring the entire wallet snapshot because other requests may still be in progress.

One limitation: The split calculation formula exists in both the frontend and backend. If the formula changes, both implementations must be updated to keep them consistent.

## 5. AI usage disclosure
I used AI assistance for initial project scaffolding, boilerplate code, and guidance while implementing the backend transactions and frontend Redux logic. However, I had to debug and fix issues during implementation. For example, the error handler crashed because the AppError status value was not numeric. I also fixed frontend integration issues involving missing Redux exports and API responses. I checked the terminal and browser errors while testing the application.


When a milestone action starts, the contracts slice saves the previous milestone status using the request ID and updates the status optimistically. At the same time, the wallet slice calculates the expected balance changes and stores the delta using the same request ID. If the request fails, the contracts slice restores the previous milestone status, and the wallet slice reverses that specific request's balance changes. If the request succeeds, the server's wallet balances replace the optimistic values, while any other pending changes are reapplied. I reverse individual deltas instead of restoring the entire wallet snapshot because other requests may still be in progress.

One limitation: The split calculation formula exists in both the frontend and backend. If the formula changes, both implementations must be updated to keep them consistent.



## 5. AI usage disclosure


I used AI assistance for initial project scaffolding, boilerplate code, and guidance while implementing the backend transactions and frontend Redux logic. However, I had to debug and fix issues during implementation. For example, the error handler crashed because the AppError status value was not numeric. I also fixed frontend integration issues involving missing Redux exports and API responses. I checked the terminal and browser errors while testing the application.


I tested the application manually by registering and logging in, funding milestones, releasing milestones, checking the split calculations, and verifying wallet balances. I also tested webhook replay to confirm that duplicate deposits were not credited twice. The concurrency script sent 10 simultaneous release requests and confirmed that only one succeeded. I checked vendor permissions and ledger entries through the frontend.