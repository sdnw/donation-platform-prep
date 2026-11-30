const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

// Sends one donation to the Rails API.
// The Idempotency-Key header is what makes a retry safe: the same key always gets the same donation back.
export async function createDonation({ amountCents, fundId, frequency, donor, idempotencyKey }) {
  const response = await fetch(`${API_URL}/api/v1/donations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({
      donation: {
        amount_cents: amountCents,
        fund_id: fundId,
        frequency,
        donor: { name: donor.name, email: donor.email },
      },
    }),
  })

  // The body might not be JSON (for example a proxy error page), so don't let parsing crash us.
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    // The API always answers { errors: [...] }, so show the first message.
    throw new Error(body?.errors?.[0] ?? 'Something went wrong. Please try again.')
  }

  return body
}

// Loads the active funds for the dropdown: GET /api/v1/funds
export async function fetchFunds() {
  const response = await fetch(`${API_URL}/api/v1/funds`)

  if (!response.ok) {
    throw new Error('Could not load funds.')
  }

  return response.json()
}
