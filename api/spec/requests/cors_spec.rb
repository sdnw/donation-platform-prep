require "rails_helper"

RSpec.describe "CORS", type: :request do
  let(:allowed_origin) { "http://localhost:5173" }

  def preflight(origin)
    options "/api/v1/donations", headers: {
      "Origin" => origin,
      "Access-Control-Request-Method" => "POST",
      "Access-Control-Request-Headers" => "content-type,idempotency-key"
    }
  end

  it "lets the React origin send a POST with the Idempotency-Key header" do
    preflight(allowed_origin)

    expect(response.headers["Access-Control-Allow-Origin"]).to eq(allowed_origin)
    expect(response.headers["Access-Control-Allow-Headers"].downcase).to include("idempotency-key")
  end

  it "does not allow any other origin" do
    preflight("https://evil.example.com")

    expect(response.headers["Access-Control-Allow-Origin"]).to be_nil
  end

  it "adds the allow header to a normal response for the React origin" do
    create(:fund)

    get "/api/v1/funds", headers: { "Origin" => allowed_origin }

    expect(response.headers["Access-Control-Allow-Origin"]).to eq(allowed_origin)
  end
end
