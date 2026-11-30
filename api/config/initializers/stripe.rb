# The secret key comes from the environment and is never committed (.env is gitignored).
# Use a TEST-mode key (sk_test_...) in development.
Stripe.api_key = ENV["STRIPE_SECRET_KEY"] || (Rails.env.test? ? "sk_test_dummy_for_specs" : nil)

# Stripe signs every webhook with this secret (it starts with whsec_). We refuse unsigned requests.
Rails.application.config.x.stripe_webhook_secret =
  ENV["STRIPE_WEBHOOK_SECRET"] || (Rails.env.test? ? "whsec_dummy_for_specs" : nil)

# Safe to retry on network errors because every PaymentIntent create carries an idempotency key.
Stripe.max_network_retries = 2
