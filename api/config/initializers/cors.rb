# Browsers block a page on one origin from calling an API on another unless the API says it is allowed.
# Only the React app's origin is allowed, never "*".
# Set CORS_ORIGINS (comma separated) in production. The default is the Vite dev server.
allowed_origins = ENV.fetch("CORS_ORIGINS", "http://localhost:5173").split(",").map(&:strip)

Rails.application.config.middleware.insert_before 0, Rack::Cors do
  allow do
    origins(*allowed_origins)

    # Only the donor-facing API. The Stripe webhook is server to server and needs no CORS.
    resource "/api/*",
             headers: %w[Content-Type Idempotency-Key],
             methods: %i[get post options],
             max_age: 600
  end
end
