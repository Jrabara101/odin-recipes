class CreateMessages < ActiveRecord::Migration[7.2]
  def change
    create_table :messages do |t|
      t.references :conversation, null: false, foreign_key: true
      t.references :sender, null: false, foreign_key: { to_table: :users }
      t.text :body
      t.string :message_type, default: "text", null: false

      t.timestamps
    end

    add_index :messages, %i[conversation_id created_at]
  end
end
