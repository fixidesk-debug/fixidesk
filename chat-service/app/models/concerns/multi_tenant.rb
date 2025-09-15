module MultiTenant
  extend ActiveSupport::Concern

  included do
    # Add tenant_id to all models for multi-tenancy
    belongs_to :tenant, class_name: 'Account', foreign_key: 'account_id', optional: false
    
    # Scope all queries to current tenant
    default_scope { where(account_id: Current.account_id) if Current.account_id }
    
    # Validate tenant association
    validates :account_id, presence: true
    
    # Set tenant before validation
    before_validation :set_tenant_id, on: :create
  end

  class_methods do
    # Override find methods to include tenant scoping
    def find_by_tenant(id, tenant_id)
      where(account_id: tenant_id).find(id)
    end

    def for_tenant(tenant_id)
      where(account_id: tenant_id)
    end

    # Unscoped access for admin operations
    def unscoped_for_tenant
      unscoped
    end
  end

  private

  def set_tenant_id
    self.account_id ||= Current.account_id if Current.account_id
  end
end
