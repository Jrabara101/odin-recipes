require "test_helper"

class ApiV1ConversationsAndMessagesTest < ActionDispatch::IntegrationTest
  test "direct messaging, image attachment upload, polling, read receipts, and deletion" do
    alice = create_user(display_name: "Alice")
    bob = create_user(display_name: "Bob")
    outsider = create_user(display_name: "Outsider")

    post "/api/v1/conversations", params: { recipient_id: bob.id }, headers: auth_headers_for(alice), as: :json
    assert_response :created
    convo_id = json_body.dig("conversation", "id")

    # Send text message
    post "/api/v1/conversations/#{convo_id}/messages",
      params: { body: "Hello Bob!" },
      headers: auth_headers_for(alice),
      as: :json
    assert_response :created
    first_msg_id = json_body.dig("message", "id")
    assert_equal "text", json_body.dig("message", "message_type")

    # Send image message with caption
    post "/api/v1/conversations/#{convo_id}/messages",
      params: { body: "Check this out", image: sample_png_upload("photo.png") },
      headers: auth_headers_for(alice)
    assert_response :created
    image_msg_id = json_body.dig("message", "id")
    assert_equal "image", json_body.dig("message", "message_type")
    image_url = json_body.dig("message", "image_url")
    assert image_url.present?

    # Active Storage proxy serves the uploaded image
    get image_url
    assert_response :success

    # Outsider cannot read messages
    get "/api/v1/conversations/#{convo_id}/messages", headers: auth_headers_for(outsider)
    assert_response :forbidden

    # Bob sees 2 unread messages, fetches incremental messages after_id, then marks read
    get "/api/v1/conversations", headers: auth_headers_for(bob)
    assert_response :success
    assert_equal 2, json_body["conversations"].first["unread_count"]

    get "/api/v1/conversations/#{convo_id}/messages",
      params: { after_id: first_msg_id },
      headers: auth_headers_for(bob)
    assert_response :success
    assert_equal [ image_msg_id ], json_body["messages"].map { |m| m["id"] }

    post "/api/v1/conversations/#{convo_id}/read", headers: auth_headers_for(bob)
    assert_response :success

    get "/api/v1/conversations", headers: auth_headers_for(bob)
    assert_equal 0, json_body["conversations"].first["unread_count"]

    # Bob cannot delete Alice's message; Alice can
    delete "/api/v1/conversations/#{convo_id}/messages/#{first_msg_id}", headers: auth_headers_for(bob)
    assert_response :forbidden

    delete "/api/v1/conversations/#{convo_id}/messages/#{first_msg_id}", headers: auth_headers_for(alice)
    assert_response :no_content
  end

  test "group chat creation, rename, add member, and leave" do
    alice = create_user(display_name: "Alice")
    bob = create_user(display_name: "Bob")
    carol = create_user(display_name: "Carol")

    post "/api/v1/conversations", params: {
      is_group: true,
      name: "Weekend Crew",
      description: "Planning hikes",
      participant_ids: [ bob.id ]
    }, headers: auth_headers_for(alice), as: :json
    assert_response :created
    group_id = json_body.dig("conversation", "id")
    assert_equal true, json_body.dig("conversation", "is_group")
    assert_equal 2, json_body.dig("conversation", "participants").length

    # Rename group
    patch "/api/v1/conversations/#{group_id}", params: { name: "Trail Blazers" }, headers: auth_headers_for(alice), as: :json
    assert_response :success
    assert_equal "Trail Blazers", json_body.dig("conversation", "name")

    # Add Carol
    post "/api/v1/conversations/#{group_id}/participants",
      params: { user_ids: [ carol.id ] },
      headers: auth_headers_for(alice),
      as: :json
    assert_response :success
    assert_equal 3, json_body.dig("conversation", "participants").length

    # Alice leaves; Bob becomes admin
    delete "/api/v1/conversations/#{group_id}/participants/me", headers: auth_headers_for(alice)
    assert_response :no_content

    get "/api/v1/conversations/#{group_id}", headers: auth_headers_for(bob)
    assert_response :success
    assert_equal 2, json_body.dig("conversation", "participants").length
  end
end
