module Api
  module V1
    class MessagesController < ApplicationController
      before_action :set_conversation
      before_action :ensure_participant!

      def index
        scope = @conversation.messages
          .includes(sender: { avatar_attachment: :blob }, image_attachment: :blob)
          .order(created_at: :asc, id: :asc)

        if params[:after_id].present?
          scope = scope.where("id > ?", params[:after_id].to_i)
        end

        if ActiveModel::Type::Boolean.new.cast(params[:mark_read])
          membership = @conversation.conversation_participants.find_by(user_id: current_user.id)
          membership&.update!(last_read_at: Time.current)
        end

        render json: {
          messages: scope.map { |msg| ApiSerializers.message_payload(msg) }
        }
      end

      def create
        message = @conversation.messages.build(
          sender: current_user,
          body: params[:body].to_s.strip
        )
        message.image.attach(params[:image]) if params[:image].present?

        if message.save
          membership = @conversation.conversation_participants.find_by(user_id: current_user.id)
          membership&.update!(last_read_at: message.created_at)

          loaded = @conversation.messages
            .includes(sender: { avatar_attachment: :blob }, image_attachment: :blob)
            .find(message.id)

          render json: { message: ApiSerializers.message_payload(loaded) }, status: :created
        else
          render json: {
            error: message.errors.full_messages.first,
            errors: message.errors.full_messages
          }, status: :unprocessable_entity
        end
      end

      def destroy
        message = @conversation.messages.find(params[:id])

        if message.message_type == "system" || message.sender_id != current_user.id
          render json: { error: "You can only delete your own messages" }, status: :forbidden
          return
        end

        message.destroy!
        latest = @conversation.messages.order(created_at: :desc, id: :desc).first
        @conversation.update_column(:last_message_at, latest ? latest.created_at : @conversation.created_at)

        head :no_content
      end

      private

      def set_conversation
        @conversation = Conversation.find(params[:conversation_id])
      end

      def ensure_participant!
        return if @conversation.participant?(current_user)

        render json: { error: "You do not have access to this conversation" }, status: :forbidden
      end
    end
  end
end
