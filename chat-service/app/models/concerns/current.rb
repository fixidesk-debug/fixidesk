class Current < ActiveSupport::CurrentAttributes
  attribute :account, :account_id, :user, :user_id
  
  def account_id
    account&.id || super
  end
  
  def user_id
    user&.id || super
  end
  
  # Set tenant context for the current request
  def self.set_tenant(account)
    self.account = account
    self.account_id = account&.id
  end
  
  # Set user context for the current request
  def self.set_user(user)
    self.user = user
    self.user_id = user&.id
  end
  
  # Clear all context
  def self.clear_context
    self.account = nil
    self.account_id = nil
    self.user = nil
    self.user_id = nil
  end
end
