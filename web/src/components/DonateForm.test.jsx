import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import DonateForm from './DonateForm'
import * as api from '../api/donations'

vi.mock('../api/donations')

it('submits a $50 donation in cents and shows a thank-you', async () => {
  const user = userEvent.setup()

  api.fetchFunds.mockResolvedValue([
    { id: 1, name: 'General Fund', slug: 'general', is_default: true },
  ])
  api.createDonation.mockResolvedValue({ id: 7, status: 'pending', amount_cents: 5000 })

  render(<DonateForm />)

  // Wait until the funds have loaded, so the default fund is selected.
  await screen.findByRole('option', { name: 'General Fund' })

  await user.click(screen.getByLabelText('$50'))
  await user.type(screen.getByLabelText('Name'), 'Kiki Cat')
  await user.type(screen.getByLabelText('Email'), 'kiki@example.com')
  await user.click(screen.getByRole('button', { name: 'Donate' }))

  expect(api.createDonation).toHaveBeenCalledWith(
    expect.objectContaining({
      amountCents: 5000,
      fundId: 1,
      donor: { name: 'Kiki Cat', email: 'kiki@example.com' },
      idempotencyKey: expect.any(String),
    }),
  )
  expect(await screen.findByText('Thank you')).toBeInTheDocument()
})
