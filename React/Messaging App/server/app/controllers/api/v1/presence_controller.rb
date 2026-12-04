module Api
  module V1
    class PresenceController < ApplicationController
      def heartbeat
        current_user.touch_presence!
        render json: {
          user: ApiSerializers.user_payload(current_user, current_user: current_user, include_email: true),
          online_user_ids: User.online_now.pluck(:id)
        }
      end
    end
  end
end
