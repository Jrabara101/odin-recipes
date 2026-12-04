module Api
  module V1
    class ProfilesController < ApplicationController
      def show
        render json: {
          user: ApiSerializers.user_payload(current_user, current_user: current_user, include_email: true)
        }
      end

      def update
        current_user.assign_attributes(profile_params)

        if ActiveModel::Type::Boolean.new.cast(params[:remove_avatar])
          current_user.avatar.purge if current_user.avatar.attached?
        elsif params[:avatar].present?
          current_user.avatar.attach(params[:avatar])
        end

        if current_user.save
          current_user.touch_presence!
          render json: {
            user: ApiSerializers.user_payload(current_user.reload, current_user: current_user, include_email: true)
          }
        else
          render json: {
            error: current_user.errors.full_messages.first,
            errors: current_user.errors.full_messages
          }, status: :unprocessable_entity
        end
      end

      private

      def profile_params
        params.permit(:display_name, :username, :bio, :status_message, :avatar_color, :presence_preference)
      end
    end
  end
end
