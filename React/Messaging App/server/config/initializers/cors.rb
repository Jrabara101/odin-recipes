# Configure CORS so the split React frontend can talk to the Rails REST API.
# In production, set CORS_ORIGINS to a comma-separated list of allowed origins
# (e.g. "https://relay-chat.vercel.app,http://localhost:5173").

Rails.application.config.middleware.insert_before 0, Rack::Cors do
  allow do
    allowed_origins = ENV.fetch(
      "CORS_ORIGINS",
      "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"
    ).split(",").map(&:strip).reject(&:empty?)

    origins(*allowed_origins)

    resource "*",
      headers: :any,
      expose: [ "Authorization" ],
      methods: %i[get post put patch delete options head]
  end
end
