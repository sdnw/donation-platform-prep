import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import DonateForm from './DonateForm'
import * as api from '../api/donations'

vi.mock('../api/donations')

// The one test the plan asks for. Write it yourself:
// TODO 13: fetchFunds resolves with [{ id: 1, name: 'General Fund', slug: 'general', is_default: true }]
// TODO 14: createDonation resolves with { id: 7, status: 'pending' }
// TODO 15: render <DonateForm />, type an amount, name and email, click the Donate button
// TODO 16: expect createDonation toHaveBeenCalled, with amountCents 5000 for "$50"
// TODO 17: expect the "Thank you" message to appear (use `await screen.findByText(...)`)
