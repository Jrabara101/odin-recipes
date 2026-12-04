require "zlib"
require "stringio"

# Generates a valid RGB PNG gradient card in pure Ruby (zero native dependencies)
def build_gradient_png(width, height, top_rgb, bottom_rgb, accent_rgb)
  raw_rows = String.new(capacity: height * (1 + width * 3))
  height.times do |y|
    raw_rows << "\x00"
    t = y.to_f / [ height - 1, 1 ].max
    width.times do |x|
      u = x.to_f / [ width - 1, 1 ].max
      # Blend base vertical gradient with a soft radial accent glow
      dx = u - 0.72
      dy = t - 0.34
      glow = [ 1.0 - Math.sqrt(dx * dx + dy * dy) * 2.1, 0.0 ].max ** 2

      r = ((top_rgb[0] * (1 - t) + bottom_rgb[0] * t) * (1 - glow * 0.55) + accent_rgb[0] * glow * 0.55).round.clamp(0, 255)
      g = ((top_rgb[1] * (1 - t) + bottom_rgb[1] * t) * (1 - glow * 0.55) + accent_rgb[1] * glow * 0.55).round.clamp(0, 255)
      b = ((top_rgb[2] * (1 - t) + bottom_rgb[2] * t) * (1 - glow * 0.55) + accent_rgb[2] * glow * 0.55).round.clamp(0, 255)
      raw_rows << r.chr << g.chr << b.chr
    end
  end

  chunk = ->(type, data) do
    [ data.bytesize ].pack("N") + type + data + [ Zlib.crc32(type + data) ].pack("N")
  end

  ihdr = [ width, height, 8, 2, 0, 0, 0 ].pack("NNCCCCC")
  idat = Zlib::Deflate.deflate(raw_rows)

  "\x89PNG\r\n\x1A\n".b + chunk.call("IHDR", ihdr) + chunk.call("IDAT", idat) + chunk.call("IEND", "")
end

puts "Seeding Relay Messaging App demo data..."

seed_users = [
  {
    username: "maya",
    email: "maya@relay.app",
    display_name: "Maya Lin",
    bio: "Product designer & frontend tinkerer. Obsessed with warm typography, tactile interfaces, and oat cortados.",
    status_message: "Polishing the new messaging studio",
    avatar_color: "#0F766E",
    presence_preference: "online",
    last_seen_at: Time.current
  },
  {
    username: "liam",
    email: "liam@relay.app",
    display_name: "Liam Patel",
    bio: "Full-stack Rails & React builder. Always down to pair on API design or grab ramen.",
    status_message: "Reviewing REST endpoints",
    avatar_color: "#1D4ED8",
    presence_preference: "online",
    last_seen_at: 20.seconds.ago
  },
  {
    username: "sofia",
    email: "sofia@relay.app",
    display_name: "Sofia Chen",
    bio: "Photographer & creative technologist. Sharing color palettes, street film, and weekend hike spots.",
    status_message: "Editing twilight film rolls",
    avatar_color: "#B45309",
    presence_preference: "away",
    last_seen_at: 45.seconds.ago
  },
  {
    username: "noah",
    email: "noah@relay.app",
    display_name: "Noah Brooks",
    bio: "Systems engineer who likes clean schemas, quiet keyboards, and long bicycle climbs.",
    status_message: "Deep work until 4pm",
    avatar_color: "#6D28D9",
    presence_preference: "busy",
    last_seen_at: 30.seconds.ago
  },
  {
    username: "priya",
    email: "priya@relay.app",
    display_name: "Priya Nair",
    bio: "Community builder & writer documenting open-source learning journeys.",
    status_message: "Drafting release notes",
    avatar_color: "#BE123C",
    presence_preference: "online",
    last_seen_at: 18.minutes.ago
  }
]

users = {}
seed_users.each do |attrs|
  user = User.find_or_initialize_by(username: attrs[:username])
  if user.new_record?
    user.assign_attributes(attrs.merge(password: "password123", password_confirmation: "password123"))
    user.save!
  else
    user.update!(last_seen_at: attrs[:last_seen_at], presence_preference: attrs[:presence_preference])
  end
  users[attrs[:username]] = user
end

maya  = users["maya"]
liam  = users["liam"]
sofia = users["sofia"]
noah  = users["noah"]
priya = users["priya"]

# Friendships (idempotent)
def ensure_friendship(requester, addressee, status)
  existing = Friendship.between(requester.id, addressee.id)
  return existing if existing

  Friendship.create!(requester: requester, addressee: addressee, status: status)
end

ensure_friendship(maya, liam, "accepted")
ensure_friendship(maya, sofia, "accepted")
ensure_friendship(noah, maya, "pending") # Incoming friend request for Maya
ensure_friendship(liam, sofia, "accepted")
ensure_friendship(liam, noah, "accepted")

# Direct conversation: Maya <-> Liam
dm_maya_liam = Conversation.find_or_create_direct!(maya, liam)
if dm_maya_liam.messages.empty?
  t0 = 42.minutes.ago
  dm_maya_liam.messages.create!(
    sender: liam,
    body: "Hey Maya! The Rails 7.2 REST API is live—auth, friends, groups, and Active Storage image uploads are all wired up.",
    created_at: t0
  )
  dm_maya_liam.messages.create!(
    sender: maya,
    body: "Amazing! Just hooked up the React workspace and dark mode tokens. Can you drop a quick preview card so I can verify the image lightbox?",
    created_at: t0 + 4.minutes
  )
  img_msg = dm_maya_liam.messages.build(
    sender: liam,
    body: "Here's the twilight teal study I generated for the launch banner.",
    created_at: t0 + 9.minutes
  )
  img_msg.image.attach(
    io: StringIO.new(build_gradient_png(360, 220, [ 15, 118, 110 ], [ 23, 37, 84 ], [ 245, 158, 11 ])),
    filename: "twilight-study.png",
    content_type: "image/png"
  )
  img_msg.save!

  dm_maya_liam.messages.create!(
    sender: liam,
    body: "Click the image to test the full-screen lightbox—and try pasting or dragging a new photo into the composer below!",
    created_at: t0 + 12.minutes
  )

  # Mark read up to Maya's message so Maya sees 2 unread messages on first login
  dm_maya_liam.conversation_participants.find_by!(user: maya).update!(last_read_at: t0 + 5.minutes)
  dm_maya_liam.conversation_participants.find_by!(user: liam).update!(last_read_at: t0 + 12.minutes)
end

# Direct conversation: Maya <-> Sofia
dm_maya_sofia = Conversation.find_or_create_direct!(maya, sofia)
if dm_maya_sofia.messages.empty?
  t1 = 2.hours.ago
  dm_maya_sofia.messages.create!(
    sender: sofia,
    body: "Captured a warm amber palette on my walk home—thinking of using it for our weekend photo zine.",
    created_at: t1
  )
  amber_msg = dm_maya_sofia.messages.build(
    sender: sofia,
    body: "Golden hour tones.",
    created_at: t1 + 3.minutes
  )
  amber_msg.image.attach(
    io: StringIO.new(build_gradient_png(360, 220, [ 180, 83, 9 ], [ 124, 45, 18 ], [ 253, 224, 71 ])),
    filename: "golden-hour-palette.png",
    content_type: "image/png"
  )
  amber_msg.save!

  dm_maya_sofia.messages.create!(
    sender: maya,
    body: "Love how rich those tones look against the warm stone surface. Let's bring it up in the Design Guild group!",
    created_at: t1 + 10.minutes
  )

  dm_maya_sofia.conversation_participants.find_by!(user: maya).update!(last_read_at: t1 + 11.minutes)
  dm_maya_sofia.conversation_participants.find_by!(user: sofia).update!(last_read_at: t1 + 5.minutes)
end

# Group chat: Odin Design Guild (Maya, Liam, Sofia, Noah)
group = Conversation.find_by(is_group: true, name: "Odin Design Guild")
unless group
  t2 = 90.minutes.ago
  group = Conversation.create!(
    is_group: true,
    name: "Odin Design Guild",
    description: "Critiques, color studies, and full-stack demos for our Relay showcase.",
    creator: maya,
    last_message_at: t2
  )
  group.conversation_participants.create!(user: maya, role: "admin", last_read_at: t2 + 15.minutes)
  group.conversation_participants.create!(user: liam, role: "member", last_read_at: t2 + 30.minutes)
  group.conversation_participants.create!(user: sofia, role: "member", last_read_at: t2 + 25.minutes)
  group.conversation_participants.create!(user: noah, role: "member", last_read_at: t2 + 10.minutes)

  group.messages.create!(
    sender: maya,
    message_type: "system",
    body: "Maya Lin created the group \"Odin Design Guild\"",
    created_at: t2
  )
  group.messages.create!(
    sender: maya,
    body: "Welcome everyone! Drop screenshots, color studies, or API ideas here anytime.",
    created_at: t2 + 2.minutes
  )
  group.messages.create!(
    sender: noah,
    body: "Just tested presence heartbeats and group membership controls—everything feels super snappy.",
    created_at: t2 + 18.minutes
  )
  group.messages.create!(
    sender: sofia,
    body: "Adding Priya later once she wraps the release notes. Also check out the Shared Media tab in the info drawer!",
    created_at: t2 + 24.minutes
  )
end

puts "Seeded #{User.count} users, #{Friendship.count} friendships, #{Conversation.count} conversations, and #{Message.count} messages."
