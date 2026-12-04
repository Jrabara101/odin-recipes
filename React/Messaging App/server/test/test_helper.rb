ENV["RAILS_ENV"] ||= "test"
require_relative "../config/environment"
require "rails/test_help"

module ActiveSupport
  class TestCase
    parallelize(workers: 1)

    def create_user(attrs = {})
      suffix = SecureRandom.hex(4)
      defaults = {
        username: "user_#{suffix}",
        email: "user_#{suffix}@relay.test",
        display_name: "User #{suffix}",
        password: "password123",
        password_confirmation: "password123",
        last_seen_at: Time.current
      }
      User.create!(defaults.merge(attrs))
    end

    def sample_png_upload(filename = "sample.png")
      fixture_path = Rails.root.join("test/fixtures/files/sample.png")
      unless File.exist?(fixture_path)
        png_bytes = Base64.decode64(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        )
        File.binwrite(fixture_path, png_bytes)
      end
      Rack::Test::UploadedFile.new(fixture_path, "image/png", true, original_filename: filename)
    end
  end
end

module ActionDispatch
  class IntegrationTest
    def auth_headers_for(user)
      token = JsonWebToken.encode(user_id: user.id)
      { "Authorization" => "Bearer #{token}" }
    end

    def json_body
      JSON.parse(response.body)
    end
  end
end
