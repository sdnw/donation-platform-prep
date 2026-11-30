# Donation Platform

A Rails API and a React app for taking one-time donations with Stripe. It is a from-scratch rebuild of a donation workflow I built for a nonprofit, written to practise the parts that matter most: money handling, idempotency and testing.

> **Status:** the donor flow works end to end in Stripe test mode. The Stripe webhook is built and tested with signed test events (not tried with real Stripe). Admin, reports and recurring gifts are **not built**. See [What is not built](#what-is-not-built).

![The donate form after a successful test-mode gift: fund dropdown, preset amounts, name and email, and a "Your gift" panel showing Thank you, $50.00, pending](docs/images/donate-form.png)

## What it does

1. The React form loads the active funds and preselects the default one.
2. The donor picks an amount, a fund and enters a name and email.
3. React sends `POST /api/v1/donations` with an `Idempotency-Key` header.
4. Rails saves a **pending** donation, then creates a Stripe PaymentIntent and returns its `client_secret`.
5. Sending the same key again returns the same donation, so a double click or retry cannot charge twice.

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|loads page| R[React app<br/>Vite, :5173]
  R -->|HTTP and JSON<br/>Idempotency-Key header| A[Rails API<br/>:3000]
  A -->|SQL| P[(PostgreSQL)]
  A -->|create PaymentIntent<br/>same idempotency key| S[Stripe]
  S -->|webhook POST<br/>signed event| A
```

- **Two apps, one job each.** React only renders and sends requests. Rails owns the rules, the database and the secret Stripe key, which never reaches the browser.
- **CORS.** The API allows only the React origin (`CORS_ORIGINS`, default `http://localhost:5173`), only under `/api/*`, with the headers `Content-Type` and `Idempotency-Key`.
- **Why a header for the key?** It describes the request, not the donation. Stripe uses the same convention.

## API

| Method and path | Purpose | Success | Errors |
| --- | --- | --- | --- |
| `GET /api/v1/funds` | Active funds for the dropdown | 200 | |
| `POST /api/v1/donations` | Create a donation and a PaymentIntent. Needs `Idempotency-Key` | 201 new, 200 replay | 400 missing header or params, 422 invalid data, 502 Stripe failed |
| `GET /api/v1/donations/:id` | Status page. Six fields, no donor details because ids are guessable | 200 | 404 |
| `POST /webhooks/stripe` | Stripe reports a finished payment. Checks the `Stripe-Signature` header, then updates the donation | 200 (also for repeats) | 400 bad or missing signature |

Every error has one shape: `{ "errors": ["..."] }`.

<details>
<summary>Example request</summary>

```http
POST /api/v1/donations
Content-Type: application/json
Idempotency-Key: 6f1c0d0e-2c1e-4d8a-9a53-0d0f6d9b7f10

{
  "donation": {
    "amount_cents": 5000,
    "fund_id": 1,
    "frequency": "one_time",
    "donor": { "name": "Kiki Cat", "email": "kiki@example.com" }
  }
}
```
</details>

## Data model

| Table | Key columns | Notes |
| --- | --- | --- |
| `donors` | `name`, `email` (unique) | A donor is found by email. A name is only set when the donor is new |
| `funds` | `name`, `slug` (unique), `active`, `is_default` | A partial unique index allows exactly one default fund |
| `donations` | `amount_cents`, `currency`, `status`, `frequency`, `donor_id`, `fund_id`, `stripe_payment_intent_id`, `idempotency_key` (unique) | Money is stored as integer cents. `stripe_payment_intent_id` is nullable because we save first and Stripe creates the id after |

## Design decisions

| Decision | Why |
| --- | --- |
| Integer cents | Floats cannot represent money exactly |
| Validation and a unique index | The validation gives a friendly error. The index is the real guarantee under concurrency |
| Save the pending donation **before** calling Stripe | Never leaves a PaymentIntent without a matching donation row |
| Same key sent to Stripe | Stripe de-duplicates as well |
| Racing requests with one key | The unique index makes one insert fail with `RecordNotUnique`, and the loser returns the winner's donation |
| 502 when Stripe fails | The donor's request was valid. The service behind us failed. The donation is marked `failed` |
| Raw Stripe errors are logged, not shown | Donors get a plain message. Internals stay in the log |
| Webhook checks the signature over the **raw** body | Anyone can POST to a public URL. The signature proves Stripe sent it, and it covers the exact bytes |
| Only a waiting donation moves status | A repeated webhook is a no-op, and a late event can never move a final status backwards. We still answer 200 so Stripe stops retrying |
| `payment_intent.payment_failed` is ignored | The donor can retry the same PaymentIntent and succeed, and `failed` is final. Only `canceled` marks a donation failed |
| `restrict_with_error` on donors and funds | Deleting a parent must never erase money history |

## Getting started

You need Ruby 3.4, Node 20+, PostgreSQL and a Stripe account in **test mode**.

```bash
# API (http://localhost:3000)
cd api
bundle install
cp .env.example .env        # then put your sk_test_ key in .env (it is gitignored)
bin/rails db:create db:migrate db:seed
bin/rails server

# Web (http://localhost:5173), in a second terminal
cd web
npm install
npm run dev
```

Open http://localhost:5173, pick an amount and donate. The PaymentIntent appears in the Stripe Dashboard (Test mode, Payments) as **Incomplete**, because the form does not collect a card yet.

**Never commit a secret key.** Only `api/.env` holds it, and `.env` is gitignored. Use `sk_test_` keys only.

### Configuration

| Variable | Where | Purpose |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | `api/.env` | Stripe test-mode secret key |
| `STRIPE_WEBHOOK_SECRET` | `api/.env` | Webhook signing secret (`whsec_`), from `stripe listen` or the dashboard |
| `CORS_ORIGINS` | API environment | Comma-separated allowed origins. Default `http://localhost:5173` |
| `VITE_API_URL` | Web environment | API base URL. Default `http://localhost:3000` |

## Tests

```bash
cd api && bundle exec rspec     # 69 examples, Stripe stubbed with WebMock
cd web && npm test              # React Testing Library, API module mocked
```

The Rails specs never reach Stripe: WebMock blocks the network and shared stubs return canned PaymentIntents. Request specs check response bodies and counts (for example "Stripe was called once"), not only status codes.

## Project layout

```
api/
  app/controllers/api/v1/   funds and donations controllers
  app/controllers/webhooks/ Stripe webhook controller
  app/services/donations/   Create (idempotency and Stripe), ApplyStripeEvent (webhook)
  app/models/               Donor, Fund, Donation
  config/initializers/      cors.rb, stripe.rb
  spec/                     models, requests, services, support/stripe_stubs.rb
web/
  src/api/donations.js      fetch helpers
  src/components/           DonateForm and its test
docs/
  BUILD_JOURNAL.md          what was built each phase and why
```

## What is not built

- Trying the webhook against real Stripe (`stripe listen` and a `whsec_` secret). The specs sign their own test events.
- Card entry with Stripe.js, so test donations stay `pending`.
- Admin login and donation list, reports, and recurring (monthly) gifts.
- Rejecting a replay whose amount or donor differs from the first request. Today the first donation simply wins.
