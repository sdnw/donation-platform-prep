module Webhooks
  # Stripe calls this server to server, so there is no CORS and no Idempotency-Key.
  # The proof the request is really from Stripe is the signature header.
  class StripeController < ApplicationController
    def create
      # The signature is computed over the exact raw bytes, so never use the parsed params here.
      event = ::Stripe::Webhook.construct_event(
        request.raw_post,
        request.headers["Stripe-Signature"],
        Rails.configuration.x.stripe_webhook_secret
      )

      outcome = Donations::ApplyStripeEvent.call(event)
      Rails.logger.info("Stripe webhook #{event.id} #{event.type}: #{outcome}")

      # 200 even for repeats and unknown donations, so Stripe stops retrying.
      head :ok
    rescue JSON::ParserError, ::Stripe::SignatureVerificationError
      render_error("Invalid webhook", :bad_request)
    end
  end
end
