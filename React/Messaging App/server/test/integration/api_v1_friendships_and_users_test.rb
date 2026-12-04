require "test_helper"

class ApiV1FriendshipsAndUsersTest < ActionDispatch::IntegrationTest
  test "full friend request lifecycle and directory filtering" do
    alice = create_user(username: "alice_online", display_name: "Alice", last_seen_at: Time.current)
    bob = create_user(username: "bob_online", display_name: "Bob", last_seen_at: Time.current)
    charlie = create_user(username: "charlie_off", display_name: "Charlie", last_seen_at: 10.minutes.ago)

    # Search online users
    get "/api/v1/users", params: { filter: "online" }, headers: auth_headers_for(alice)
    assert_response :success
    ids = json_body["users"].map { |u| u["id"] }
    assert_includes ids, bob.id
    assert_not_includes ids, charlie.id

    # Alice sends friend request to Bob
    post "/api/v1/friendships", params: { addressee_id: bob.id }, headers: auth_headers_for(alice), as: :json
    assert_response :created
    friendship_id = json_body.dig("friendship", "id")
    assert_equal "pending", json_body.dig("friendship", "status")

    # Alice cannot accept her own outgoing request
    patch "/api/v1/friendships/#{friendship_id}", headers: auth_headers_for(alice), as: :json
    assert_response :forbidden

    # Bob sees incoming request and accepts it
    get "/api/v1/friendships", headers: auth_headers_for(bob)
    assert_response :success
    assert_equal 1, json_body["incoming_requests"].length

    patch "/api/v1/friendships/#{friendship_id}", headers: auth_headers_for(bob), as: :json
    assert_response :success
    assert_equal "accepted", json_body.dig("friendship", "status")

    # Alice sees Bob in friends filter
    get "/api/v1/users", params: { filter: "friends" }, headers: auth_headers_for(alice)
    assert_response :success
    assert_equal [ bob.id ], json_body["users"].map { |u| u["id"] }

    # Unfriend
    delete "/api/v1/friendships/#{friendship_id}", headers: auth_headers_for(alice)
    assert_response :no_content
  end
end
