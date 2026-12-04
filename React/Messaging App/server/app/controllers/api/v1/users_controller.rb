module Api
  module V1
    class UsersController < ApplicationController
      def index
        scope = User.with_attached_avatar
        scope = scope.where.not(id: current_user.id) unless ActiveModel::Type::Boolean.new.cast(params[:include_self])

        if params[:q].present?
          pattern = "%#{ActiveRecord::Base.sanitize_sql_like(params[:q].to_s.strip.downcase)}%"
          scope = scope.where(
            "LOWER(username) LIKE :q OR LOWER(display_name) LIKE :q OR LOWER(bio) LIKE :q OR LOWER(status_message) LIKE :q",
            q: pattern
          )
        end

        case params[:filter]
        when "online"
          scope = scope.online_now
        when "friends"
          scope = scope.where(id: current_user.accepted_friend_ids)
        end

        f_map = current_user.friendship_map
        users = scope.to_a.sort_by { |u| [ u.online? ? 0 : 1, u.display_name.downcase ] }

        render json: {
          users: users.map { |u| ApiSerializers.user_payload(u, current_user: current_user, friendship_map: f_map) }
        }
      end

      def show
        user = User.with_attached_avatar.find(params[:id])
        render json: {
          user: ApiSerializers.user_payload(user, current_user: current_user)
        }
      end
    end
  end
end
