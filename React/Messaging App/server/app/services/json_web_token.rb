class JsonWebToken
  ALGORITHM = "HS256"

  def self.secret_key
    ENV.fetch("JWT_SECRET") { Rails.application.secret_key_base }
  end

  def self.encode(payload, exp = 7.days.from_now)
    data = payload.merge(exp: exp.to_i)
    JWT.encode(data, secret_key, ALGORITHM)
  end

  def self.decode(token)
    decoded, = JWT.decode(token, secret_key, true, { algorithm: ALGORITHM })
    ActiveSupport::HashWithIndifferentAccess.new(decoded)
  rescue JWT::DecodeError, JWT::ExpiredSignature
    nil
  end
end
