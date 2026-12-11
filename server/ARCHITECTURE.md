# Architecture and Implementation Details

## 1. Backend Architecture

I followed a layered architecture in my project to keep the backend organised and make the code easier to maintain. The main layers are routes, controllers, services, models, middleware, and utilities.

### Routes

Routes define the API endpoints through which the frontend communicates with the backend.

I used Express Router to organise endpoints based on their functionality. For example, I have separate route files for authentication, contracts, milestones, wallets, webhooks, and ledger operations.

Each route uses an appropriate HTTP method. GET is used to retrieve information, while POST is used for operations such as creating contracts, funding milestones, and releasing payments.

The routes forward incoming requests to the corresponding controllers.

### Controllers

Controllers act as an intermediary between routes and services.

They receive HTTP requests, extract the required information from the request, call the appropriate service function, and send the response back to the frontend.

I kept the controllers relatively thin because the main business logic is handled in the service layer. This makes the code easier to understand and maintain.

### Services

The service layer contains the main business logic of the application.

In my Escrow Portal, operations such as creating contracts, funding milestones, releasing payments, processing refunds, handling deposits, and retrieving ledger entries are handled through services.

I separated this logic from the controllers so that the business rules are not mixed with HTTP request and response handling.

Since the application handles financial transactions, important operations are performed and validated on the backend rather than relying on the frontend.

### Models

I used MongoDB as the database and Mongoose as the ODM library to interact with it.

I created separate models for users, contracts, transactions, and deposits. Each model defines the structure and validation rules for its corresponding data.

For example, the User model stores user details, roles, and wallet balances. The Contract model stores contract information and its associated milestones. The Transaction model maintains the financial history, while the Deposit model stores deposit references to prevent duplicate credits.

### Middleware

Middleware functions execute between receiving an HTTP request and processing it.

In my project, I use middleware for authentication, role-based authorization, input validation, and centralized error handling.

The `protect` middleware verifies the user's JWT token, while `requireRole` checks whether the user has permission to perform a particular action.

I use Zod through the validation middleware to validate incoming data. Finally, the error-handling middleware provides consistent error responses.

This keeps request validation, authentication, and error handling separate from the main business logic.

### Utilities

The utils folder contains reusable helper functions used throughout the backend.

I have three important utility files:

- `settlement.js` contains the `calculateSplit` function, which calculates the platform fee, primary vendor payout, and sub-vendor payout.
- `AppError.js` is used to create custom application errors with appropriate HTTP status codes.
- `asyncHandler.js` handles errors from asynchronous route operations and forwards them to the centralized error-handling middleware.

These utilities reduce code duplication and make the backend easier to maintain.

### Configuration and Environment Variables

The config folder contains the database configuration file, `db.js`. It establishes a connection between my Node.js backend and MongoDB using Mongoose.

I use environment variables to store configuration values outside the source code. My `.env` file contains the MongoDB connection string, JWT secret, and webhook secret.

These values are accessed using `process.env`. I also use `.gitignore` to prevent the actual `.env` file from being uploaded to GitHub. Instead, I provide an `.env.example` file with placeholder values.

---

## 2. Data Modelling and Trade-offs

I made a few design decisions while structuring the database.

I stored milestones inside the Contract document because each contract has only one to three milestones. This makes it easier to retrieve a contract along with its milestones and update a milestone's status without managing a separate collection.

If a contract had hundreds of milestones, embedding them could make the document too large and difficult to manage. In that case, a separate collection might be more suitable.

I also stored wallet balances directly in the User document instead of creating a separate Wallet collection. This allows me to update balances using atomic MongoDB operations and keeps the wallet information together with the user.

A separate Wallet collection could provide more flexibility in a larger application, but it was not necessary for this project.

### Money Representation

I used integer paise to store all monetary amounts instead of decimal rupees.

For example, ₹100 is stored as 10,000 paise.

This avoids floating-point rounding issues and helps ensure that the platform fee and vendor payouts add up exactly to the original milestone amount.

### Indexing and Ledger Design

I added three indexes to the Transaction model to improve ledger queries:

1. User and creation date – to retrieve a user's transactions in date order.
2. User, transaction type, and creation date – to filter transactions by type.
3. Contract and creation date – to retrieve transactions belonging to a particular contract.

I also used a unique index on `bankReferenceId` in the Deposit model to prevent duplicate deposits.

Ledger entries are append-only. I used Mongoose pre-hooks to block updates and deletions so that existing financial records cannot be modified or removed through the application.

The platform fee entry has `user: null` because it belongs to the platform rather than an individual user.

---

## 3. Wallet Management and Milestone Operations

My project maintains two wallet balances:

- `availableBalance` represents the money a client can currently spend.
- `lockedBalance` represents money reserved for funded milestones.

When a client funds a milestone, the amount moves from the available balance to the locked balance.

When the milestone is released, the locked amount is distributed among the primary vendor, optional sub-vendor, and platform fee.

If the milestone is refunded, the locked amount is transferred back to the client's available balance.

### Contract Creation

A client can create a contract by selecting a vendor, entering the contract details, and defining its milestones.

Each milestone has a title, amount, and initial `PENDING` status.

The backend validates the request and processes it through the contract service. The contract and its embedded milestones are then stored in MongoDB using Mongoose.

### Milestone Service

The `milestoneService.js` file contains the main financial business logic of my escrow application. It implements three operations: funding, releasing, and refunding milestones.

**Funding**

The `fund` function moves money from the client's available balance to their locked balance.

It checks that the milestone is in the `PENDING` state and that the client has sufficient funds before creating an `ESCROW_LOCK` transaction entry.

**Release**

The `release` function distributes the locked amount between the primary vendor, optional sub-vendor, and platform.

It uses an atomic conditional update to prevent duplicate releases and a balance guard to prevent the client's locked balance from becoming negative.

It also creates the corresponding payout and platform fee entries in the transaction ledger.

**Refund**

The `refund` function returns the locked amount to the client's available balance.

It allows the client or primary vendor to initiate a refund, provided the milestone is still in the `FUNDED` state.

All three operations use a reusable transaction helper built with Mongoose sessions and MongoDB transactions. This ensures that related financial database changes either commit together or roll back together.

---

## 4. Concurrency and Money Integrity

Since my application handles money, preventing duplicate payments and inconsistent wallet balances was one of the main challenges.

The release process runs inside a MongoDB transaction.

First, it checks for a milestone with `FUNDED` status and atomically changes its status to `RELEASED` using `findOneAndUpdate()`.

This prevents two requests from releasing the same milestone because only one request can successfully match the `FUNDED` status. If another request tries to release it, it will no longer find a matching milestone and will receive a 409 Conflict response. Concurrent requests may also encounter a database write conflict.

Next, the client's locked balance is debited using `$inc` with a `$gte` condition. This ensures that the balance is sufficient before deducting the amount.

The primary vendor is credited first, followed by the sub-vendor if one exists. The platform fee is also calculated, and the corresponding transaction ledger entries are inserted.

All these operations happen inside the same database transaction. If an operation fails, the transaction is rolled back so that partial balance or ledger updates are not committed.

Checking the milestone status in JavaScript before updating it would create a race condition because multiple requests could read `FUNDED` before any of them updates it.

Using an atomic conditional database update avoids this problem.

I used MongoDB Atlas because transactions require a replica set configuration, which is not available with a standalone MongoDB server.

### Concurrency Testing

I created a separate concurrency test script that sends ten simultaneous release requests for the same milestone using `Promise.all()`.

The expected result is that one request succeeds with HTTP 200, while the remaining nine receive HTTP 409 Conflict responses.

The script also checks the vendors' wallet balances to confirm that they receive exactly one payout each, rather than being paid multiple times.

This helped me verify that the release operation prevents duplicate payments under concurrent requests.

---

## 5. Webhook Idempotency

My project handles wallet deposits through a webhook endpoint.

When the backend receives a deposit notification, it first verifies the webhook secret.

The deposit service then inserts a deposit record, updates the user's available balance, and creates a `DEPOSIT` entry in the transaction ledger.

These operations are performed inside a MongoDB transaction to maintain consistency.

To prevent duplicate credits, I use a unique index on `bankReferenceId`.

If the same deposit notification arrives again, MongoDB rejects the duplicate insert with error code `11000`. I catch this error and return `credited: false` without crediting the wallet again.

Inserting the deposit record first is important because it makes the unique index the first safeguard against duplicate processing.

If I simply checked whether the reference already existed before inserting it, two simultaneous requests could both pass the check and attempt to credit the same deposit.

---

## 6. Redux State Management and Optimistic Rollback

The frontend uses three Redux slices: `authSlice`, `walletSlice`, and `contractsSlice`.

- The auth slice manages login, registration, and user details.
- The wallet slice manages available and locked balances.
- The contracts slice manages contract data, milestone operations, and their statuses.

I used `createSelector` to calculate the split preview. It recomputes the result only when the active contract or target milestone changes, instead of recalculating it unnecessarily.

### Optimistic Updates

When a milestone action starts, the contracts slice saves the previous milestone status using the request ID and updates the status optimistically.

At the same time, the wallet slice calculates the expected balance changes and stores the delta using the same request ID.

If the request fails, the contracts slice restores the previous milestone status, and the wallet slice reverses that specific request's balance changes.

If the request succeeds, the server's wallet balances replace the optimistic values, while any other pending changes are reapplied.

I reverse individual deltas instead of restoring the entire wallet snapshot because other requests may still be in progress. Restoring the whole snapshot could accidentally undo another request's changes.

One limitation is that the split calculation formula exists in both the frontend and backend. If the formula changes, both implementations must be updated to keep them consistent.

---

## 7. AI Usage and Testing

I used AI assistance for initial project scaffolding, boilerplate code, and guidance while implementing the backend transactions and frontend Redux logic.

However, I also had to debug and fix issues during implementation. For example, the error handler crashed because the `AppError` status value was not numeric. I also fixed frontend integration issues involving missing Redux exports and API responses.

I used terminal output and browser errors to identify and resolve these issues.

I tested the application manually by registering and logging in, funding milestones, releasing milestones, checking split calculations, and verifying wallet balances.

I also tested webhook replay to confirm that duplicate deposits were not credited twice. The concurrency script sent ten simultaneous release requests and confirmed that only one succeeded.

Finally, I checked vendor permissions and ledger entries through the frontend.