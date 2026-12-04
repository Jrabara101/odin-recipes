require "test_helper"

class UserTest < ActiveSupport::TestCase
  test "normalizes username and email to lowercase" do
    user = create_user(username: "  Maya_Lin  ", email: "  MAYA@Example.COM ")
    assert_equal "maya_lin", user.username
    assert_equal "maya@example.com", user.email
  end

  test "computes online status and respects invisible preference" do
    user = create_user(last_seen_at: Time.current, presence_preference: "online")
    assert user.online?
    assert_equal "online", user.effective_status

    user.update!(presence_preference: "away")
    assert user.online?
    assert_equal "away", user.effective_status

    user.update!(presence_preference: "invisible")
    assert_not user.online?
    assert_equal "offline", user.effective_status

    user.update!(presence_preference: "online", last_seen_at: 5.minutes.ago)
    assert_not user.online?
    assert_equal "offline", user.effective_status
  end

  test "rejects invalid username characters" do
    user = User.new(
      username: "bad name!",
      email: "bad@example.com",
      display_name: "Bad",
      password: "password123",
      password_confirmation: "password123"
    )
    assert_not user.valid?
    assert_includes user.errors[:username].join, "lowercase letters"
  end
end
