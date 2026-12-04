module Api
  module V1
    class FriendshipsController < ApplicationController
      def index
        friendships = Friendship.for_user(current_user.id)
          .includes(
            requester: { avatar_attachment: :blob },
            addressee: { avatar_attachment: :blob }
          )
          .order(created_at: :desc)

        friends = []
        incoming_requests = []
        outgoing_requests = []

        friendships.each do |friendship|
          payload = ApiSerializers.friendship_payload(friendship, current_user: current_user)
          if friendship.status == "accepted"
            friends << payload
          elsif friendship.addressee_id == current_user.id
            incoming_requests << payload
          else
            outgoing_requests << payload
          end
        end

        friends.sort_by! { |f| [ f[:user][:is_online] ? 0 : 1, f[:user][:display_name].downcase ] }

        render json: {
          friends: friends,
          incoming_requests: incoming_requests,
          outgoing_requests: outgoing_requests
        }
      end

      def create
        addressee = User.find(params.require(:addressee_id))
        if addressee.id == current_user.id
          render json: { error: "You cannot add yourself as a friend" }, status: :unprocessable_entity
          return
        end

        existing = Friendship.between(current_user.id, addressee.id)
        if existing
          if existing.status == "pending" && existing.addressee_id == current_user.id
            existing.update!(status: "accepted")
          end
          render json: { friendship: ApiSerializers.friendship_payload(existing, current_user: current_user) }
          return
        end

        friendship = Friendship.create!(
          requester: current_user,
          addressee: addressee,
          status: "pending"
        )

        render json: {
          friendship: ApiSerializers.friendship_payload(friendship, current_user: current_user)
        }, status: :created
      end

      def update
        friendship = Friendship.find(params[:id])
        unless friendship.addressee_id == current_user.id && friendship.status == "pending"
          render json: { error: "Only the recipient can accept a pending friend request" }, status: :forbidden
          return
        end

        friendship.update!(status: "accepted")
        render json: {
          friendship: ApiSerializers.friendship_payload(friendship, current_user: current_user)
        }
      end

      def destroy
        friendship = Friendship.find(params[:id])
        unless friendship.requester_id == current_user.id || friendship.addressee_id == current_user.id
          render json: { error: "Forbidden" }, status: :forbidden
          return
        end

        friendship.destroy!
        head :no_content
      end
    end
  end
end
