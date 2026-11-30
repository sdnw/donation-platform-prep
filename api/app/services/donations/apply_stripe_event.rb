module Donations
  # Moves a donation's status when Stripe tells us what happened to its PaymentIntent.
  # Stripe can send the same event more than once, so this must be safe to run twice.
  class ApplyStripeEvent
    # Event type => the status a waiting donation should move to.
    # payment_intent.payment_failed is deliberately NOT here: the donor can retry the same
    # PaymentIntent and succeed, and a "failed" status is final.
    TRANSITIONS = {
      "payment_intent.succeeded" => :succeeded,
      "payment_intent.canceled" => :failed
    }.freeze

    def self.call(event)
      new(event).call
    end

    def initialize(event)
      @event = event
    end

    # Returns a symbol saying what happened, so specs and logs can tell the cases apart.
    def call
      new_status = TRANSITIONS[@event.type]
      return :ignored_type unless new_status

      donation = Donation.find_by(stripe_payment_intent_id: @event.data.object.id)
      return :unknown_donation unless donation

      # Only a waiting donation moves. A repeat, or a late event after the donation is final, changes nothing.
      return :already_final unless donation.pending? || donation.processing?

      donation.update!(status: new_status)
      :updated
    end
  end
end
