# Testing Guide

This document explains the tests in the Wolfram Electronics project in simple terms: what they do, what they check, and how to run them.

**Why we have tests:** Tests run parts of the application automatically and check that they behave correctly. If someone changes the code later, the tests help catch mistakes before they reach real users.

---

## Where the tests are

- **Backend (server) tests** - `wolfram-electronics/backend/src/test/`  
  These test the shopping cart, order totals, registration/checkout flow.

- **Frontend (web app) tests** - `wolfram-electronics/frontend/src/utils/`  
  These test the math that calculates the cart total and number of items.

- **Concurrency tests (Docker)** - `test/`  
  These test race conditions when two users try to buy the same product. They run against the real PostgreSQL database via Docker to accurately test database locking.


---

## Backend tests (Java)

These tests run the server code in isolation or with a test database. You need Java 21 and Maven (or the projects Maven wrapper).



---

### Cart tests (`CartServiceImplTest`)

**What are we testing:** 

The shopping cart on the server: adding items, changing quantity, removing items, and making sure we never allow more than we have in stock.

**What each test checks:**

| Test | What is it testing | Why it matters |
|------|-------------------|----------------|
| Add new product to cart | When you add a product that isn't in the cart yet, the cart shows one line with the right product, quantity, and price. | Confirms that "Add to cart" creates a correct new cart line. |
| Add same product again | When you add a product that's already in the cart, the quantity increases on the same line instead of creating a duplicate line. | Confirms we don't get two lines for the same product. |
| Add more than we have in stock | When you try to add a quantity greater than available stock (e.g. 10 when we only have 5), the server rejects the request and returns an error message that says how many are available. | Prevents selling more items than we have. |
| Update quantity to more than stock | When you try to change the quantity in the cart to more than we have in stock, the server rejects it. | Same as above: no overselling. |
| Update quantity within stock | When you change the quantity to a valid number (within stock), the cart updates correctly. | Confirms the "change quantity" feature works. |
| Remove item | When you remove an item from the cart, it disappears and the cart is updated. | Confirms the "remove from cart" feature works. |
| Remove another users item | When someone tries to remove a cart item that belongs to a different user, the server refuses (forbidden). | Keeps each user's cart private and secure. |
| Clear cart | When the cart is cleared, all items are removed. | Confirms "empty cart" works correctly. |

---

### Order calculation tests (`OrderServiceImplTest`)

**What are we testing:** 

The "reserve" step of checkout: how we calculate the order total and how we handle stock when the customer proceeds to pay.

**What each test checks:**

| Test | What is it testing | Why it matters |
|------|-------------------|----------------|
| Order total is correct | When you reserve several items, the total price is the sum of (each items price × its quantity). | Ensures the customer is charged the right amount. |
| Empty cart cannot be reserved | When someone tries to reserve with no items, the server rejects the request. | Stops invalid or empty orders. |
| All items out of stock | When every item in the reserve request is out of stock, the server returns an error (e.g. "all items unavailable"). | Customer gets a clear message instead of an empty or broken order. |
| Some items out of stock | When only some items have enough stock, the server creates an order for what *is* available and returns a list of "unavailable" items (what we couldn't reserve). | Customer can see what was reserved and what wasn't, and we don't oversell. |

---

### Payment integration tests (`OrderServiceImplTest`)

**What are we testing:** 

The payment flow that uses Stripe: creating a checkout session (so the customer can pay) and handling webhooks (when Stripe tells us a payment succeeded or failed). These tests do **not** call the real Stripe API. They only check that we validate inputs correctly and reject invalid requests before any payment is attempted.

**What each test checks:**

| Test | What is it testing | Why it matters |
|------|-------------------|----------------|
| Order not found | When we try to create a checkout session for an order that doesn't exist, the server rejects the request. | Avoids errors and confusion when the order ID is wrong. |
| Order not in PENDING_PAYMENT | When the order has already been paid (or cancelled), we refuse to create a new checkout session. | Prevents creating duplicate payment sessions for the same order. |
| Order already has Stripe session | When we already created a Stripe session for this order, we refuse to create another one. | Avoids duplicate payment links and keeps our records consistent. |
| Order belongs to different user | When a logged-in user tries to create a checkout session for another user's order, the server refuses. | Keeps each user's orders private and secure. |
| Invalid webhook signature | When Stripe sends a webhook (e.g. "payment completed"), we verify the request is really from Stripe using a signature. If the signature is invalid, we reject it. | Prevents fake or tampered webhook calls from updating our orders. |

---

### Registration and checkout flow tests (`CriticalUserFlowIntegrationTest`)

**What are we testing:** 

Full user journeys over HTTP: signing up, logging in, and going through checkout (add to cart -> reserve). These tests use a test database and fake external services (e.g. reCAPTCHA, email) so we dont need the real ones.

**What each test checks:**

| Test | What is it testing | Why it matters |
|------|-------------------|----------------|
| Register then login | A new user can register with email/password and then log in and receive tokens. | Confirms the sign-up and login flow works end-to-end. |
| Duplicate email | If someone tries to register again with the same email, the server returns "conflict" (e.g. 409). | We don't create duplicate accounts for the same email. |
| Full checkout flow | After registering and logging in, the user can add a product to the cart and then call "reserve"; the server returns a successful reserve with an order ID and no unavailable items. | Confirms the path from login -> cart -> reserve works as expected. |

---

## Concurrency tests (Docker)

**What are we testing:** 

What happens when two users try to reserve the same limited-stock product at the exact same time. These tests verify that the database locking mechanism prevents overselling.

**Why Docker?** Concurrency tests require a real PostgreSQL database because the pessimistic locking (`SELECT ... FOR UPDATE`) behaves differently in H2 (used for unit tests) vs PostgreSQL. Running against Docker ensures we test the actual production behaviour.

**How to run:**


1. Open the test dashboard in your browser:
   ```
   http://localhost:3001
   ```

2. Click the buttons to run tests, or visit directly:
   - `http://localhost:3001/run/checkout` - Single product test
   - `http://localhost:3001/run/multi-product` - Multi-product test
   - `http://localhost:3001/run/all` - Run all tests

**What the tests check:**

| Test | What is it testing | Why it matters |
|------|-------------------|----------------|
| Single product checkout | Two users send reserve requests simultaneously for a product with 1 unit in stock. Only one should succeed; the other should get an error or "unavailable" response. | Prevents overselling - the most critical e-commerce bug. |
| Multi-product with mixed stock | Both users want 3 products. Products 1 & 2 have plenty of stock, product 3 has only 1. Both should get products 1 & 2, but only one should get product 3. | Ensures partial fulfillment works correctly under concurrent load. |

---

## Frontend tests (Vitest)

**What are we testing:** 

The small functions that compute the cart total price and the total number of items. These are used by the cart screen so the customer sees the right totals.

**How to run frontend tests:**

```bash
cd wolfram-electronics/frontend
npm test
```

**What each test checks:**

| Test | What is it testing | Why it matters |
|------|-------------------|----------------|
| Empty cart total | An empty cart has total price 0 and total items 0. | Avoids showing wrong numbers when the cart is empty. |
| Single item | One item with a given price and quantity gives the correct total (price × quantity) and item count. | Basic math is correct for one product. |
| Multiple items | Several items in the cart: total price is the sum of (price × quantity) for each, and total items is the sum of quantities. | The summary at the bottom of the cart is correct. |
| Decimal prices | Totals are correct when prices have decimals (e.g. 99.99 × 2). | Prices display and add up correctly. |

---


---

## Approach to testing

This section describes the overall approach to testing used in this project.

**Layered testing.** We use different kinds of tests for different purposes:

- **Unit tests** - Test one piece of logic in isolation (e.g. cart add/remove, order total calculation, payment validation). Dependencies (database, external services) are mocked so tests run quickly and don't need real Stripe, email, or reCAPTCHA.
- **Integration tests** - Test full user flows over HTTP (register -> login -> add to cart -> reserve). These use a test database (H2) and mocked external services, so we can verify that the whole path works without calling real Stripe or sending real emails.
- **Concurrency tests (Docker)** - Test race conditions using the real PostgreSQL database via Docker. These cannot run with H2 because pessimistic locking behaves differently.
- **Frontend unit tests** - Test pure calculation helpers (cart total, item count) that don't depend on the network or backend.

**Focus on critical paths** 

Tests are concentrated on behaviour that affects money, stock, and security: cart logic, order totals, reserve/checkout, payment validation, registration, and **concurrency** (preventing overselling).

**Mock external services** 

Automated tests do not call real Stripe, email servers, reCAPTCHA, or RabbitMQ. Those are mocked or disabled. This keeps tests fast, repeatable, and independent of network or API keys. Real payment flows are validated manually or in staging with Stripe test mode.

**Security checks** 

Tests explicitly verify that we reject invalid or unauthorized requests: wrong users cart, wrong users order, invalid webhook signatures. This helps ensure that changes to the code don't weaken these checks.

**Concentrate on the most important** 

The test suite aims for a small set of tests that cover the most important behaviour. It is not meant to achieve full coverage of every line of code. New features or risky changes should add tests where it makes sense.

---




## Summary

- **Backend unit tests** - Cart behaviour (add, update, remove, stock limits), order/reserve logic (totals, stock, partial reserves), and payment integration (checkout session validation, webhook signature).
- **Backend integration tests** - Registration, login, and checkout flows.
- **Concurrency tests (Docker)** - Two simultaneous reserve requests to ensure we dont oversell. Run via web dashboard at `http://localhost:3001`.
- **Frontend tests** - Cart total and item count calculations.

