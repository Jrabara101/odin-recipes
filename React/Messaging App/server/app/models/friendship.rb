class Friendship < ApplicationRecord
  STATUSES = %w[pending accepted].freeze

  belongs_to :requester, class_name: "User", inverse_of: :sent_friendships
  belongs_to :addressee, class_name: "User", inverse_of: :received_friendships

  validates :status, inclusion: { in: STATUSES }
  validate :cannot_friend_self
  validate :no_duplicate_pair, on: :create

  scope :pending, -> { where(status: "pending") }
  scope :accepted, -> { where(status: "accepted") }
  scope :for_user, ->(user_id) { where("requester_id = :id OR addressee_id = :id", id: user_id) }

  def self.between(user_a_id, user_b_id)
    where(
      "(requester_id = :a AND addressee_id = :b) OR (requester_id = :b AND addressee_id = :a)",
      a: user_a_id,
      b: user_b_id
    ).first
  end

  def other_user(current_user)
    requester_id == current_user.id ? addressee : requester
  end

  private

  def cannot_friend_self
    if requester_id.present? && requester_id == addressee_id
      errors.add(:addressee_id, "cannot be yourself")
    end
  end

  def no_duplicate_pair
    return if requester_id.blank? || addressee_id.blank?

    if Friendship.between(requester_id, addressee_id).present?
      errors.add(:base, "A friendship or pending request already exists between these users")
    end
  end
end
