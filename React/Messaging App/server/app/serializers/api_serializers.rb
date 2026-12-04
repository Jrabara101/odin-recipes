module ApiSerializers
  extend self

  def attachment_path(attachment)
    return nil unless attachment.attached?

    Rails.application.routes.url_helpers.rails_storage_proxy_path(attachment, only_path: true)
  end

  def user_payload(user, current_user: nil, friendship_map: nil, include_email: false)
    friendship = nil
    friendship_status = "none"

    if current_user && current_user.id != user.id
      friendship = friendship_map ? friendship_map[user.id] : Friendship.between(current_user.id, user.id)
      if friendship
        friendship_status =
          if friendship.status == "accepted"
            "friends"
          elsif friendship.requester_id == current_user.id
            "outgoing_pending"
          else
            "incoming_pending"
          end
      end
    elsif current_user && current_user.id == user.id
      friendship_status = "self"
    end

    data = {
      id: user.id,
      username: user.username,
      display_name: user.display_name,
      bio: user.bio.to_s,
      status_message: user.status_message.to_s,
      avatar_color: user.avatar_color,
      avatar_url: attachment_path(user.avatar),
      presence_preference: user.presence_preference,
      effective_status: user.effective_status,
      is_online: user.online?,
      last_seen_at: user.last_seen_at&.iso8601,
      created_at: user.created_at&.iso8601,
      friendship_status: friendship_status,
      friendship_id: friendship&.id
    }

    data[:email] = user.email if include_email || (current_user && current_user.id == user.id)
    data
  end

  def sender_payload(user)
    {
      id: user.id,
      username: user.username,
      display_name: user.display_name,
      avatar_color: user.avatar_color,
      avatar_url: attachment_path(user.avatar),
      effective_status: user.effective_status,
      is_online: user.online?
    }
  end

  def message_payload(message)
    {
      id: message.id,
      conversation_id: message.conversation_id,
      sender_id: message.sender_id,
      body: message.body.to_s,
      message_type: message.message_type,
      image_url: attachment_path(message.image),
      image_filename: message.image.attached? ? message.image.filename.to_s : nil,
      created_at: message.created_at&.iso8601,
      sender: sender_payload(message.sender)
    }
  end

  def friendship_payload(friendship, current_user:)
    other = friendship.other_user(current_user)
    {
      id: friendship.id,
      status: friendship.status,
      requester_id: friendship.requester_id,
      addressee_id: friendship.addressee_id,
      created_at: friendship.created_at&.iso8601,
      user: user_payload(other, current_user: current_user, friendship_map: { other.id => friendship })
    }
  end

  def conversation_payload(conversation, current_user:, friendship_map: nil, last_message: nil, unread_count: nil)
    memberships = conversation.conversation_participants.sort_by(&:created_at)
    participants_list = memberships.map do |cp|
      user_payload(cp.user, current_user: current_user, friendship_map: friendship_map).merge(
        role: cp.role,
        joined_at: cp.created_at&.iso8601,
        last_read_at: cp.last_read_at&.iso8601
      )
    end

    other_user =
      unless conversation.is_group?
        participants_list.find { |p| p[:id] != current_user.id }
      end

    resolved_last = last_message || conversation.messages.includes(:sender, image_attachment: :blob).order(created_at: :desc, id: :desc).first
    resolved_unread = unread_count.nil? ? conversation.unread_count_for(current_user) : unread_count

    {
      id: conversation.id,
      is_group: conversation.is_group?,
      name: conversation.is_group? ? conversation.name : (other_user ? other_user[:display_name] : "Direct Message"),
      description: conversation.description.to_s,
      creator_id: conversation.creator_id,
      last_message_at: (conversation.last_message_at || conversation.created_at)&.iso8601,
      created_at: conversation.created_at&.iso8601,
      unread_count: resolved_unread,
      other_user: other_user,
      participants: participants_list,
      last_message: resolved_last ? message_payload(resolved_last) : nil
    }
  end
end
