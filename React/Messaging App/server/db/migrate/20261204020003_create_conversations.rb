class CreateConversations < ActiveRecord::Migration[7.2]
  def change
    create_table :conversations do |t|
      t.string :name
      t.text :description, default: "", null: false
      t.boolean :is_group, default: false, null: false
      t.string :direct_key
      t.references :creator, null: true, foreign_key: { to_table: :users }
      t.datetime :last_message_at

      t.timestamps
    end

    add_index :conversations, :direct_key, unique: true
    add_index :conversations, :last_message_at
  end
end
