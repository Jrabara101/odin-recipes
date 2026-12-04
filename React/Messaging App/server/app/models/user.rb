class User < ApplicationRecord
  ONLINE_WINDOW = 2.minutes
  PRESENCE_PREFERENCES = %w[online away busy invisible].freeze
  AVATAR_COLORS = %w[
    #0F766E
    #1D4ED8
    #B45309
    #BE123C
    #6D28D9
    #047857
    #334155
    #C2410C
  ].freeze
  ALLOWED_AVATAR_TYPES = %w[image/png image/jpeg image/gif image/webp].freeze
  MAX_AVATAR_SIZE = 5.megabytes

  has_secure_password
  has_one_attached :avatar

  has_many :conversation_participants, dependent: :destroy
  has_many :conversations, through: :conversation_participants
  has_many :messages, foreign_key: :sender_id, dependent: :destroy, inverse_of: :sender
  has_many :created_conversations, class_name: "Conversation", foreign_key: :creator_id, dependent: :nullify, inverse_of: :creator
  has_many :sent_friendships, class_name: "Friendship", foreign_key: :requester_id, dependent: :destroy, inverse_of: :requester
  has_many :received_friendships, class_name: "Friendship", foreign_key: :addressee_id, dependent: :destroy, inverse_of: :addressee

  before_validation :normalize_fields

  validates :username,
    presence: true,
    uniqueness: { case_sensitive: false },
    length: { in: 3..24 },
    format: { with: /\A[a-z0-9_]+\z/, message: "only allows lowercase letters, numbers, and underscores" }
  validates :email,
    presence: true,
    uniqueness: { case_sensitive: false },
    format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :display_name, presence: true, length: { in: 1..50 }
  validates :bio, length: { maximum: 280 }, allow_blank: true
  validates :status_message, length: { maximum: 80 }, allow_blank: true
  validates :presence_preference, inclusion: { in: PRESENCE_PREFERENCES }
  validates :password, length: { minimum: 6 }, if: -> { new_record? || password.present? }
  validate :acceptable_avatar

  scope :online_now, -> { where("last_seen_at >= ?", ONLINE_WINDOW.ago).where.not(presence_preference: "invisible") }

  def recently_active?
    last_seen_at.present? && last_seen_at >= ONLINE_WINDOW.ago
  end

  def online?
    recently_active? && presence_preference != "invisible"
  end

  def effective_status
    return "offline" unless online?

    presence_preference
  end

  def touch_presence!
    update_column(:last_seen_at, Time.current)
  end

  def mark_offline!
    update_column(:last_seen_at, 10.minutes.ago)
  end

  def accepted_friend_ids
    Friendship.accepted.for_user(id).pluck(:requester_id, :addressee_id).map do |req_id, addr_id|
      req_id == id ? addr_id : req_id
    end
  end

  def friends
    User.where(id: accepted_friend_ids)
  end

  def friendship_map
    Friendship.for_user(id).each_with_object({}) do |friendship, map|
      other_id = friendship.requester_id == id ? friendship.addressee_id : friendship.requester_id
      map[other_id] = friendship
    end
  end

  private

  def normalize_fields
    self.username = username.to_s.strip.downcase if username.present?
    self.email = email.to_s.strip.downcase if email.present?
    self.display_name = display_name.to_s.strip if display_name.present?
    self.status_message = status_message.to_s.strip if status_message.present?
    self.bio = bio.to_s.strip if bio.present?
    self.avatar_color = AVATAR_COLORS.sample if avatar_color.blank?
    self.presence_preference = "online" if presence_preference.blank?
  end

  def acceptable_avatar
    return unless avatar.attached?

    unless ALLOWED_AVATAR_TYPES.include?(avatar.blob.content_type)
      errors.add(:avatar, "must be a PNG, JPEG, GIF, or WebP image")
    end

    if avatar.blob.byte_size > MAX_AVATAR_SIZE
      errors.add(:avatar, "must be 5 MB or smaller")
    end
  end
end
