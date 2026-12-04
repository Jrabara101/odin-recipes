module Api
  module V1
    class AuthController < ApplicationController
      skip_before_action :authenticate_user!, only: %i[register login]

      def register
        user = User.new(register_params)
        user.last_seen_at = Time.current

        if user.save
          token = JsonWebToken.encode(user_id: user.id)
          render json: {
            token: token,
            user: ApiSerializers.user_payload(user, current_user: user, include_email: true)
          }, status: :created
        else
          render json: {
            error: user.errors.full_messages.first,
            errors: user.errors.full_messages
          }, status: :unprocessable_entity
        end
      end

      def login
        identifier = (params[:identifier] || params[:email] || params[:username]).to_s.strip.downcase
        password = params[:password].to_s

        user = User.where("email = :id OR username = :id", id: identifier).first

        if user&.authenticate(password)
          user.touch_presence!
          token = JsonWebToken.encode(user_id: user.id)
          render json: {
            token: token,
            user: ApiSerializers.user_payload(user, current_user: user, include_email: true)
          }
        else
          render json: { error: "Invalid email/username or password" }, status: :unauthorized
        end
      end

      def me
        render json: {
          user: ApiSerializers.user_payload(current_user, current_user: current_user, include_email: true)
        }
      end

      def logout
        current_user.mark_offline!
        head :no_content
      end

      private

      def register_params
        params.permit(:username, :email, :display_name, :password, :password_confirmation, :avatar_color)
      end
    end
  end
end
