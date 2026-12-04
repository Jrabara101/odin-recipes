class Message < ApplicationRecord
  MESSAGE_TYPES = %w[text image system].freeze
  ALLOWED_IMAGE_TYPES = %w[image/png image/jpeg image/gif image/webp].freeze
  MAX_IMAGE_SIZE = 5.megabytes

  belongs_to :conversation
  belongs_to :sender, class_name: "User", inverse_of: :messages
  has_one_attached :image

  before_validation :assign_message_type

  validates :message_type, inclusion: { in: MESSAGE_TYPES }
  validates :body, length: { maximum: 4000 }, allow_blank: true
  validate :body_or_image_present
  validate :acceptable_image

  after_create :touch_conversation_timestamp

  private

  def assign_message_type
    return if message_type == "system"

    self.message_type = image.attached? ? "image" : "text"
  end

  def body_or_image_present
    if body.to_s.strip.blank? && !image.attached?
      errors.add(:base, "Message must contain text or an image")
    end
  end

  def acceptable_image
    return unless image.attached?

    unless ALLOWED_IMAGE_TYPES.include?(image.blob.content_type)
      errors.add(:image, "must be a PNG, JPEG, GIF, or WebP image")
    end

    if image.blob.byte_size > MAX_IMAGE_SIZE
      errors.add(:image, "must be 5 MB or smaller")
    end
  end

  def touch_conversation_timestamp
    conversation.update_column(:last_message_at, created_at)
  end
end
