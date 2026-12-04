class ConversationParticipant < ApplicationRecord
  ROLES = %w[admin member].freeze

  belongs_to :conversation
  belongs_to :user

  validates :user_id, uniqueness: { scope: :conversation_id }
  validates :role, inclusion: { in: ROLES }
end
