require "test_helper"

class ConversationTest < ActiveSupport::TestCase
  test "find_or_create_direct! deduplicates regardless of argument order" do
    alice = create_user
    bob = create_user

    first = Conversation.find_or_create_direct!(alice, bob)
    second = Conversation.find_or_create_direct!(bob, alice)

    assert_equal first.id, second.id
    assert_equal 2, first.conversation_participants.count
  end

  test "calculates unread counts excluding own and system messages" do
    alice = create_user
    bob = create_user
    convo = Conversation.find_or_create_direct!(alice, bob)
    convo.conversation_participants.find_by!(user: alice).update!(last_read_at: 2.minutes.ago)

    convo.messages.create!(sender: bob, body: "Earlier", created_at: 3.minutes.ago)
    convo.messages.create!(sender: bob, body: "Unread 1", created_at: 1.minute.ago)
    convo.messages.create!(sender: alice, body: "My own", created_at: 30.seconds.ago)
    convo.messages.create!(sender: bob, message_type: "system", body: "System", created_at: 10.seconds.ago)

    assert_equal 1, convo.unread_count_for(alice)
  end
end
