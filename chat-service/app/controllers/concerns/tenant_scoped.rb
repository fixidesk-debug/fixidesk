module TenantScoped
  extend ActiveSupport::Concern

  included do
    before_action :set_current_tenant
    before_action :authenticate_tenant!
  end

  private

  def set_current_tenant
    tenant_id = extract_tenant_id
    if tenant_id
      @current_tenant = Account.find_by(id: tenant_id)
      Current.set_tenant(@current_tenant)
    end
  end

  def extract_tenant_id
    # Try to get tenant from various sources
    tenant_id = request.headers['X-Tenant-ID'] ||
                params[:tenant_id] ||
                extract_tenant_from_subdomain ||
                extract_tenant_from_token

    tenant_id
  end

  def extract_tenant_from_subdomain
    # Extract tenant from subdomain (e.g., tenant1.fixidesk.com)
    subdomain = request.subdomain
    return nil if subdomain.blank? || subdomain == 'www'
    
    Account.find_by(domain: subdomain)&.id
  end

  def extract_tenant_from_token
    # Extract tenant from JWT token if present
    token = request.headers['Authorization']&.gsub('Bearer ', '')
    return nil unless token

    begin
      decoded_token = JWT.decode(token, Rails.application.secrets.secret_key_base, true, algorithm: 'HS256')
      decoded_token[0]['tenant_id']
    rescue JWT::DecodeError
      nil
    end
  end

  def authenticate_tenant!
    unless @current_tenant
      render json: { error: 'Tenant not found or not specified' }, status: :unauthorized
    end
  end

  def current_tenant
    @current_tenant
  end
end
