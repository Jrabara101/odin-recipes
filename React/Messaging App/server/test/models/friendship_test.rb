require "test_helper"

class FriendshipTest < ActiveSupport::TestCase
  test "prevents befriending self" do
    user = create_user
    friendship = Friendship.new(requester: user, addressee: user)
    assert_not friendship.valid?
  end

  test "prevents duplicate reversed friendship pairs" do
    alice = create_user
    bob = create_user
    Friendship.create!(requester: alice, addressee: bob, status: "pending")

    duplicate = Friendship.new(requester: bob, addressee: alice, status: "pending")
    assert_not duplicate.valid?
  end
end
