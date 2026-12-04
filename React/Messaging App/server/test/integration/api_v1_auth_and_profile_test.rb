require "test_helper"

class ApiV1AuthAndProfileTest < ActionDispatch::IntegrationTest
  test "register, fetch me, update profile with avatar, and logout" do
    post "/api/v1/auth/register", params: {
      username: "alex_dev",
      email: "alex@relay.test",
      display_name: "Alex Rivera",
      password: "password123",
      password_confirmation: "password123"
    }, as: :json

    assert_response :created
    token = json_body["token"]
    assert token.present?
    assert_equal "alex_dev", json_body.dig("user", "username")

    headers = { "Authorization" => "Bearer #{token}" }

    get "/api/v1/auth/me", headers: headers
    assert_response :success
    assert_equal "alex@relay.test", json_body.dig("user", "email")

    patch "/api/v1/profile", headers: headers, params: {
      display_name: "Alex R.",
      bio: "Building full-stack messaging",
      status_message: "Online now",
      presence_preference: "away",
      avatar: sample_png_upload("avatar.png")
    }
    assert_response :success
    assert_equal "Alex R.", json_body.dig("user", "display_name")
    assert_equal "away", json_body.dig("user", "effective_status")
    avatar_url = json_body.dig("user", "avatar_url")
    assert avatar_url.present?

    get avatar_url
    assert_response :success

    patch "/api/v1/profile", headers: headers, params: { remove_avatar: "true" }
    assert_response :success
    assert_nil json_body.dig("user", "avatar_url")

    delete "/api/v1/auth/logout", headers: headers
    assert_response :no_content
    assert_not User.find_by!(username: "alex_dev").online?
  end

  test "login accepts username or email and rejects bad password" do
    user = create_user(username: "casey", email: "casey@relay.test")

    post "/api/v1/auth/login", params: { identifier: "casey", password: "password123" }, as: :json
    assert_response :success
    assert json_body["token"].present?

    post "/api/v1/auth/login", params: { identifier: "casey@relay.test", password: "wrong" }, as: :json
    assert_response :unauthorized
  end

  test "unauthenticated requests return 401" do
    get "/api/v1/conversations"
    assert_response :unauthorized
  end
end
