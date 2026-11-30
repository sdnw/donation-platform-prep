import { useEffect, useState } from 'react'
import { createDonation, fetchFunds } from '../api/donations'
import './DonateForm.css'

// Presets are strings because `amount` is the text the user sees and types.
const PRESET_AMOUNTS = ['10', '25', '50', '100']

export default function DonateForm() {
  // TODO 5: state for: funds, fundId, amount (dollars as text), name, email, status
  //         where status is one of 'idle' | 'submitting' | 'success' | 'error', plus an error message
  const [funds, setFunds] = useState([])
  const [fundId, setFundId] = useState('')
  const [amount, setAmount] = useState('25')
  const [isCustomAmount, setIsCustomAmount] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState('idle') // 'idle' | 'submitting' | 'success' | 'error'
  const [errorMessage, setErrorMessage] = useState('')
  const [donationResult, setDonationResult] = useState(null)
  // TODO 6: an idempotency key made with crypto.randomUUID().
  //         Keep the SAME key when the user retries the same gift after an error.
  //         Make a NEW key only after a success or when the amount or fund changes.
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())
  // TODO 7: useEffect that calls fetchFunds on mount and pre-selects the fund where is_default is true
  useEffect(() => {
    let isMounted = true

    fetchFunds()
      .then((data) => {
        if (!isMounted) return
        setFunds(data)

        const defaultFund = data.find((fund) => fund.is_default) ?? data[0]
        if (defaultFund) {
          setFundId(String(defaultFund.id))
        }
      })
      .catch((err) => {
        if (!isMounted) return
        setStatus('error')
        setErrorMessage(err.message)
      })

    return () => {
      isMounted = false
    }
  }, [])

  function handleFundChange(newFundId) {
    setFundId(newFundId)
    setIdempotencyKey(crypto.randomUUID())
  }

  function handlePresetSelect(preset) {
    setIsCustomAmount(false)
    if (amount !== preset) {
      setAmount(preset)
      setIdempotencyKey(crypto.randomUUID())
    }
  }

  function handleOtherSelect() {
    setIsCustomAmount(true)
    if (PRESET_AMOUNTS.includes(amount)) {
      setAmount('')
      setIdempotencyKey(crypto.randomUUID())
    }
  }

  function handleCustomAmountChange(newAmount) {
    setAmount(newAmount)
    setIdempotencyKey(crypto.randomUUID())
  }
  // TODO 8: handleSubmit: preventDefault, turn dollars into whole cents (Math.round(Number(amount) * 100)),
  //         set status 'submitting', call createDonation, then set 'success' or 'error'
  async function handleSubmit(event) {
    event.preventDefault()
    setStatus('submitting')
    setErrorMessage('')

    const amountCents = Math.round(Number(amount) * 100)

    try {
      const created = await createDonation({
        amountCents,
        fundId: Number(fundId),
        frequency: 'one_time',
        donor: { name, email },
        idempotencyKey,
      })

      setDonationResult(created)
      setStatus('success')
      setIdempotencyKey(crypto.randomUUID())
    } catch (err) {
      setStatus('error')
      setErrorMessage(err.message)
    }
  }

  // The classNames below are styled in DonateForm.css. Keep them as you fill in the TODOs.
  return (
    <main className="donate">
      <h1>Help Support Our Mission</h1>

      <div className="donate-layout">
        <form onSubmit={handleSubmit}>
          <p className="donate-intro">Gifts are tax-deductible and fund our programs.</p>
          <h2>Donation</h2>

          {/* TODO 9a: <div className="field"> with a <label htmlFor> and a controlled <select> for the fund */}
          <div className="field">
            <label htmlFor="fund-select">Fund</label>
            <select
              id="fund-select"
              value={fundId}
              onChange={(e) => handleFundChange(e.target.value)}
              disabled={funds.length === 0 || status === 'submitting'}
              required
            >
              {funds.length === 0 ? (
                <option value="">Loading funds...</option>
              ) : (
                funds.map((fund) => (
                  <option key={fund.id} value={fund.id}>
                    {fund.name}
                  </option>
                ))
              )}
            </select>
          </div>
          {/* TODO 9b: preset amounts. A <fieldset> with <legend>Amount</legend> and one
                <label className="amount-option"><input type="radio" .../> $10</label> each for 10, 25, 50, 100,
                plus "Other amount" that shows a controlled number input (className="field").
                Picking a preset sets the same `amount` state as the typed box. */}
                <fieldset>
            <legend>Amount</legend>

            {PRESET_AMOUNTS.map((preset) => (
              <label key={preset} className="amount-option">
                <input
                  type="radio"
                  name="preset-amount"
                  value={preset}
                  checked={!isCustomAmount && amount === preset}
                  onChange={() => handlePresetSelect(preset)}
                  disabled={status === 'submitting'}
                />
                ${preset}
              </label>
            ))}

            <label className="amount-option">
              <input
                type="radio"
                name="preset-amount"
                value="other"
                checked={isCustomAmount}
                onChange={handleOtherSelect}
                disabled={status === 'submitting'}
              />
              Other amount
            </label>

            {isCustomAmount && (
              <div className="field">
                <label htmlFor="custom-amount">Other amount (USD)</label>
                <input
                  id="custom-amount"
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={amount}
                  onChange={(e) => handleCustomAmountChange(e.target.value)}
                  disabled={status === 'submitting'}
                />
              </div>
            )}
          </fieldset>
          {/* TODO 9c: two <div className="field"> blocks with controlled inputs for name and email */}
          <div className="field">
            <label htmlFor="donor-name">Name</label>
            <input
              id="donor-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={status === 'submitting'}
            />
          </div>

          <div className="field">
            <label htmlFor="donor-email">Email</label>
            <input
              id="donor-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={status === 'submitting'}
            />
          </div>
          {/* TODO 11: error message: <p role="alert" className="donate-error"> */}
          {status === 'error' && errorMessage && (
            <p role="alert" className="donate-error">
              {errorMessage}
            </p>
          )}
          {/* TODO 10: <button className="donate-button" disabled={...}>: "Donating..." while submitting */}
          <button
            type="submit"
            className="donate-button"
            disabled={status === 'submitting' || !fundId || Number(amount) <= 0}
          >
            {status === 'submitting' ? 'Donating...' : 'Donate'}
          </button>
        </form>

        <aside className="donate-summary">
          <h2>Your gift</h2>
          <div className="body">
            {/* TODO 12: before success: "Nothing yet." After success: <p className="thanks">Thank you</p>
                plus the amount and the status from the API */}
                        {status === 'success' && donationResult ? (
              <>
                <p className="thanks">Thank you</p>
                <p>Amount: ${(donationResult.amount_cents / 100).toFixed(2)}</p>
                <p>Status: {donationResult.status}</p>
              </>
            ) : (
              <p>Nothing yet.</p>
            )}
          </div>
        </aside>
      </div>
    </main>
  )
}
