Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  namespace :api do
    namespace :v1 do
      get "health", to: "health#index"

      post "auth/register", to: "auth#register"
      post "auth/login", to: "auth#login"
      get "auth/me", to: "auth#me"
      delete "auth/logout", to: "auth#logout"

      resource :profile, only: %i[show update]
      post "presence/heartbeat", to: "presence#heartbeat"

      resources :users, only: %i[index show]
      resources :friendships, only: %i[index create update destroy]

      resources :conversations, only: %i[index show create update] do
        member do
          post :read
          post :participants, action: :add_participants
          delete "participants/me", action: :leave
        end

        resources :messages, only: %i[index create destroy]
      end
    end
  end
end
