class CreateUsers < ActiveRecord::Migration[7.2]
  def change
    create_table :users do |t|
      t.string :username, null: false
      t.string :email, null: false
      t.string :password_digest, null: false
      t.string :display_name, null: false
      t.text :bio, default: "", null: false
      t.string :status_message, default: "", null: false
      t.string :avatar_color, default: "#0F766E", null: false
      t.string :presence_preference, default: "online", null: false
      t.datetime :last_seen_at

      t.timestamps
    end

    add_index :users, :username, unique: true
    add_index :users, :email, unique: true
    add_index :users, :last_seen_at
  end
end
