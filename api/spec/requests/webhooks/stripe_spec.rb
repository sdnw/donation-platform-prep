require "rails_helper"

RSpec.describe "POST /webhooks/stripe", type: :request do
  let(:secret) { Rails.configuration.x.stripe_webhook_secret }
  let!(:donation) { create(:donation, stripe_payment_intent_id: "pi_test_1") }

  def event_payload(type: "payment_intent.succeeded", intent_id: "pi_test_1", event_id: "evt_1")
    {
      id: event_id,
      object: "event",
      type: type,
      data: { object: { id: intent_id, object: "payment_intent" } }
    }.to_json
  end

  # Builds the same Stripe-Signature header Stripe would send for this exact body.
  def signature_for(payload, signing_secret = secret)
    timestamp = Time.now
    signature = Stripe::Webhook::Signature.compute_signature(timestamp, payload, signing_secret)
    Stripe::Webhook::Signature.generate_header(timestamp, signature)
  end

  def post_event(payload, signature: signature_for(payload))
    headers = { "Content-Type" => "application/json" }
    headers["Stripe-Signature"] = signature if signature
    post "/webhooks/stripe", params: payload, headers: headers
  end

  it "moves a pending donation to succeeded" do
    post_event(event_payload)

    expect(response).to have_http_status(:ok)
    expect(donation.reload.status).to eq("succeeded")
  end

  it "ignores a repeated event and still answers 200" do
    payload = event_payload
    post_event(payload)

    expect { post_event(payload) }.not_to(change { donation.reload.updated_at })

    expect(response).to have_http_status(:ok)
    expect(donation.reload.status).to eq("succeeded")
    expect(Donation.count).to eq(1)
  end

  it "rejects a request signed with the wrong secret" do
    payload = event_payload
    post_event(payload, signature: signature_for(payload, "whsec_someone_else"))

    expect(response).to have_http_status(:bad_request)
    expect(response.parsed_body["errors"]).to include("Invalid webhook")
    expect(donation.reload.status).to eq("pending")
  end

  it "rejects a request with no signature header" do
    post_event(event_payload, signature: nil)

    expect(response).to have_http_status(:bad_request)
    expect(donation.reload.status).to eq("pending")
  end

  it "rejects a body that was changed after it was signed" do
    signed = signature_for(event_payload)
    post_event(event_payload(intent_id: "pi_other"), signature: signed)

    expect(response).to have_http_status(:bad_request)
    expect(donation.reload.status).to eq("pending")
  end

  it "answers 200 and changes nothing for a payment intent we do not know" do
    post_event(event_payload(intent_id: "pi_unknown"))

    expect(response).to have_http_status(:ok)
    expect(donation.reload.status).to eq("pending")
  end

  it "answers 200 and changes nothing for an event type we do not handle" do
    post_event(event_payload(type: "charge.refunded"))

    expect(response).to have_http_status(:ok)
    expect(donation.reload.status).to eq("pending")
  end

  it "does not mark a donation failed when only one payment attempt failed" do
    post_event(event_payload(type: "payment_intent.payment_failed"))

    expect(response).to have_http_status(:ok)
    expect(donation.reload.status).to eq("pending")
  end

  it "marks a donation failed when the payment intent is canceled" do
    post_event(event_payload(type: "payment_intent.canceled"))

    expect(donation.reload.status).to eq("failed")
  end

  it "does not move a succeeded donation backwards when a late canceled event arrives" do
    donation.succeeded!

    post_event(event_payload(type: "payment_intent.canceled", event_id: "evt_2"))

    expect(response).to have_http_status(:ok)
    expect(donation.reload.status).to eq("succeeded")
  end
end
