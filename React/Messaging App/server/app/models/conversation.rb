class Conversation < ApplicationRecord
  belongs_to :creator, class_name: "User", optional: true, inverse_of: :created_conversations
  has_many :conversation_participants, dependent: :destroy
  has_many :participants, through: :conversation_participants, source: :user
  has_many :messages, dependent: :destroy

  validates :name, presence: true, length: { maximum: 60 }, if: :is_group?
  validates :description, length: { maximum: 240 }, allow_blank: true
  validates :direct_key, uniqueness: true, allow_nil: true

  def self.direct_key_for(user_a_id, user_b_id)
    [ user_a_id.to_i, user_b_id.to_i ].sort.join(":")
  end

  def self.find_or_create_direct!(user_a, user_b)
    raise ArgumentError, "Cannot start a direct conversation with yourself" if user_a.id == user_b.id

    key = direct_key_for(user_a.id, user_b.id)
    existing = find_by(direct_key: key)
    return existing if existing

    transaction do
      convo = create!(is_group: false, direct_key: key, creator: user_a)
      convo.conversation_participants.create!(user: user_a, role: "member", last_read_at: Time.current)
      convo.conversation_participants.create!(user: user_b, role: "member")
      convo
    end
  rescue ActiveRecord::RecordNotUnique
    find_by!(direct_key: key)
  end

  def participant?(user)
    conversation_participants.exists?(user_id: user.id)
  end

  def unread_count_for(user)
    membership = conversation_participants.find { |cp| cp.user_id == user.id } ||
      conversation_participants.find_by(user_id: user.id)
    return 0 unless membership

    scope = messages.where.not(sender_id: user.id).where.not(message_type: "system")
    scope = scope.where("created_at > ?", membership.last_read_at) if membership.last_read_at.present?
    scope.count
  end
end
