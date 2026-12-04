class ApplicationController < ActionController::API
  before_action :authenticate_user!

  rescue_from ActiveRecord::RecordNotFound do
    render json: { error: "Resource not found" }, status: :not_found
  end

  rescue_from ActiveRecord::RecordInvalid do |e|
    render json: {
      error: e.record.errors.full_messages.first || "Validation failed",
      errors: e.record.errors.full_messages
    }, status: :unprocessable_entity
  end

  rescue_from ActionController::ParameterMissing do |e|
    render json: { error: e.message }, status: :bad_request
  end

  private

  attr_reader :current_user

  def authenticate_user!
    header = request.headers["Authorization"].to_s
    token = header.start_with?("Bearer ") ? header.delete_prefix("Bearer ").strip : nil
    payload = token.present? ? JsonWebToken.decode(token) : nil

    if payload && payload[:user_id]
      @current_user = User.find_by(id: payload[:user_id])
    end

    unless @current_user
      render json: { error: "Unauthorized" }, status: :unauthorized
      return
    end

    if @current_user.last_seen_at.nil? || @current_user.last_seen_at < 30.seconds.ago
      @current_user.touch_presence!
    end
  end
end
