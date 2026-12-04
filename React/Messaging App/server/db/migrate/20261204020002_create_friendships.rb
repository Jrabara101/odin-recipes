class CreateFriendships < ActiveRecord::Migration[7.2]
  def change
    create_table :friendships do |t|
      t.references :requester, null: false, foreign_key: { to_table: :users }
      t.references :addressee, null: false, foreign_key: { to_table: :users }
      t.string :status, default: "pending", null: false

      t.timestamps
    end

    add_index :friendships, %i[requester_id addressee_id], unique: true
  end
end
