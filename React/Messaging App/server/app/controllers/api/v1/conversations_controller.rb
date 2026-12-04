module Api
  module V1
    class ConversationsController < ApplicationController
      before_action :set_conversation, only: %i[show update read add_participants leave]
      before_action :ensure_participant!, only: %i[show update read add_participants leave]

      def index
        conversations = current_user.conversations
          .includes(conversation_participants: { user: { avatar_attachment: :blob } })
          .order(Arel.sql("COALESCE(conversations.last_message_at, conversations.created_at) DESC"))

        f_map = current_user.friendship_map

        render json: {
          conversations: conversations.map do |convo|
            ApiSerializers.conversation_payload(convo, current_user: current_user, friendship_map: f_map)
          end
        }
      end

      def show
        render json: {
          conversation: ApiSerializers.conversation_payload(
            @conversation,
            current_user: current_user,
            friendship_map: current_user.friendship_map
          )
        }
      end

      def create
        if ActiveModel::Type::Boolean.new.cast(params[:is_group])
          create_group_conversation
        else
          create_direct_conversation
        end
      end

      def update
        unless @conversation.is_group?
          render json: { error: "Only group conversations can be edited" }, status: :unprocessable_entity
          return
        end

        previous_name = @conversation.name
        if @conversation.update(group_update_params)
          if previous_name != @conversation.name
            @conversation.messages.create!(
              sender: current_user,
              message_type: "system",
              body: "#{current_user.display_name} renamed the group to \"#{@conversation.name}\""
            )
          end

          render json: {
            conversation: ApiSerializers.conversation_payload(
              @conversation.reload,
              current_user: current_user,
              friendship_map: current_user.friendship_map
            )
          }
        else
          render json: {
            error: @conversation.errors.full_messages.first,
            errors: @conversation.errors.full_messages
          }, status: :unprocessable_entity
        end
      end

      def read
        membership = @conversation.conversation_participants.find_by!(user_id: current_user.id)
        now = Time.current
        membership.update!(last_read_at: now)
        render json: { conversation_id: @conversation.id, last_read_at: now.iso8601 }
      end

      def add_participants
        unless @conversation.is_group?
          render json: { error: "Cannot add participants to a direct message" }, status: :unprocessable_entity
          return
        end

        ids = Array(params[:user_ids]).map(&:to_i).uniq - [ current_user.id ]
        existing_ids = @conversation.conversation_participants.pluck(:user_id)
        new_users = User.where(id: ids - existing_ids).to_a

        if new_users.empty?
          render json: { error: "Select at least one new user to add" }, status: :unprocessable_entity
          return
        end

        Conversation.transaction do
          new_users.each do |user|
            @conversation.conversation_participants.create!(user: user, role: "member")
          end

          names = new_users.map(&:display_name).join(", ")
          @conversation.messages.create!(
            sender: current_user,
            message_type: "system",
            body: "#{current_user.display_name} added #{names} to the group"
          )
        end

        render json: {
          conversation: ApiSerializers.conversation_payload(
            @conversation.reload,
            current_user: current_user,
            friendship_map: current_user.friendship_map
          )
        }
      end

      def leave
        unless @conversation.is_group?
          render json: { error: "Cannot leave a direct message" }, status: :unprocessable_entity
          return
        end

        membership = @conversation.conversation_participants.find_by!(user_id: current_user.id)
        Conversation.transaction do
          membership.destroy!
          remaining = @conversation.conversation_participants.order(:created_at)

          if remaining.empty?
            @conversation.destroy!
          else
            unless remaining.exists?(role: "admin")
              remaining.first.update!(role: "admin")
            end

            @conversation.messages.create!(
              sender: current_user,
              message_type: "system",
              body: "#{current_user.display_name} left the group"
            )
          end
        end

        head :no_content
      end

      private

      def set_conversation
        @conversation = Conversation.includes(
          conversation_participants: { user: { avatar_attachment: :blob } }
        ).find(params[:id])
      end

      def ensure_participant!
        return if @conversation.participant?(current_user)

        render json: { error: "You do not have access to this conversation" }, status: :forbidden
      end

      def group_update_params
        params.permit(:name, :description)
      end

      def create_direct_conversation
        recipient_id = params[:recipient_id] || Array(params[:participant_ids]).first
        if recipient_id.blank?
          render json: { error: "A recipient is required" }, status: :unprocessable_entity
          return
        end

        recipient = User.find(recipient_id)
        if recipient.id == current_user.id
          render json: { error: "You cannot message yourself" }, status: :unprocessable_entity
          return
        end

        conversation = Conversation.find_or_create_direct!(current_user, recipient)
        loaded = Conversation.includes(
          conversation_participants: { user: { avatar_attachment: :blob } }
        ).find(conversation.id)

        render json: {
          conversation: ApiSerializers.conversation_payload(
            loaded,
            current_user: current_user,
            friendship_map: current_user.friendship_map
          )
        }, status: :created
      end

      def create_group_conversation
        name = params[:name].to_s.strip
        description = params[:description].to_s.strip
        participant_ids = Array(params[:participant_ids]).map(&:to_i).uniq - [ current_user.id ]
        members = User.where(id: participant_ids).to_a

        if name.blank?
          render json: { error: "Group name is required" }, status: :unprocessable_entity
          return
        end

        if members.empty?
          render json: { error: "Add at least one other member to create a group" }, status: :unprocessable_entity
          return
        end

        conversation = nil
        Conversation.transaction do
          conversation = Conversation.create!(
            is_group: true,
            name: name,
            description: description,
            creator: current_user,
            last_message_at: Time.current
          )
          conversation.conversation_participants.create!(
            user: current_user,
            role: "admin",
            last_read_at: Time.current
          )
          members.each do |member|
            conversation.conversation_participants.create!(user: member, role: "member")
          end
          conversation.messages.create!(
            sender: current_user,
            message_type: "system",
            body: "#{current_user.display_name} created the group \"#{conversation.name}\""
          )
        end

        loaded = Conversation.includes(
          conversation_participants: { user: { avatar_attachment: :blob } }
        ).find(conversation.id)

        render json: {
          conversation: ApiSerializers.conversation_payload(
            loaded,
            current_user: current_user,
            friendship_map: current_user.friendship_map
          )
        }, status: :created
      end
    end
  end
end
