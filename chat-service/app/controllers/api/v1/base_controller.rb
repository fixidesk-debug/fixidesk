class Api::V1::BaseController < ApplicationController
  before_action :authenticate_user!, except: [:health, :status]
  before_action :set_current_tenant
  
  protected
  
  def current_tenant
    @current_tenant ||= current_user&.account
  end
  
  def set_current_tenant
    Current.account = current_tenant if current_tenant
  end
  
  def health
    render json: { status: 'ok', timestamp: Time.current }
  end
  
  def status
    render json: { status: 'running', service: 'chat-service' }
  end
end
