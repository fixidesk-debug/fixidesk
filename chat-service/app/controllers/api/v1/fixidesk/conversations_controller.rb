class Api::V1::Fixidesk::ConversationsController < Api::V1::BaseController
  include TenantScoped
  
  before_action :authenticate_user!
  before_action :set_conversation, only: [:show, :update, :destroy, :toggle_status, :assign_agent]

  def index
    @conversations = current_tenant.conversations
                                  .includes(:contact, :assignee, :inbox, :messages)
                                  .page(params[:page])
                                  .per(params[:per_page] || 25)
    
    # Apply filters
    @conversations = filter_conversations(@conversations)
    
    render json: {
      conversations: @conversations.map { |conv| conversation_json(conv) },
      meta: pagination_meta(@conversations)
    }
  end

  def show
    render json: {
      conversation: detailed_conversation_json(@conversation),
      messages: @conversation.messages.includes(:user, :contact).map { |msg| message_json(msg) }
    }
  end

  def create
    @conversation = current_tenant.conversations.build(conversation_params)
    @conversation.account_id = current_tenant.id
    
    if @conversation.save
      render json: { conversation: conversation_json(@conversation) }, status: :created
    else
      render json: { errors: @conversation.errors }, status: :unprocessable_entity
    end
  end

  def update
    if @conversation.update(conversation_params)
      render json: { conversation: conversation_json(@conversation) }
    else
      render json: { errors: @conversation.errors }, status: :unprocessable_entity
    end
  end

  def destroy
    @conversation.destroy
    head :no_content
  end

  def toggle_status
    new_status = @conversation.open? ? 'resolved' : 'open'
    @conversation.update!(status: new_status)
    
    render json: { 
      conversation: conversation_json(@conversation),
      message: "Conversation #{new_status}"
    }
  end

  def assign_agent
    agent = current_tenant.users.find(params[:agent_id])
    @conversation.update!(assignee: agent)
    
    render json: { 
      conversation: conversation_json(@conversation),
      message: "Conversation assigned to #{agent.name}"
    }
  end

  def bulk_action
    conversation_ids = params[:conversation_ids]
    action = params[:action]
    
    conversations = current_tenant.conversations.where(id: conversation_ids)
    
    case action
    when 'resolve'
      conversations.update_all(status: 'resolved')
    when 'reopen'
      conversations.update_all(status: 'open')
    when 'assign'
      agent = current_tenant.users.find(params[:agent_id])
      conversations.update_all(assignee_id: agent.id)
    end
    
    render json: { message: "Bulk action completed", count: conversations.count }
  end

  private

  def set_conversation
    @conversation = current_tenant.conversations.find(params[:id])
  rescue ActiveRecord::RecordNotFound
    render json: { error: 'Conversation not found' }, status: :not_found
  end

  def conversation_params
    params.require(:conversation).permit(
      :contact_id, :inbox_id, :assignee_id, :status, :priority,
      :additional_attributes, :custom_attributes
    )
  end

  def filter_conversations(conversations)
    conversations = conversations.where(status: params[:status]) if params[:status].present?
    conversations = conversations.where(assignee_id: params[:assignee_id]) if params[:assignee_id].present?
    conversations = conversations.where(inbox_id: params[:inbox_id]) if params[:inbox_id].present?
    conversations = conversations.where(priority: params[:priority]) if params[:priority].present?
    
    if params[:search].present?
      search_term = "%#{params[:search]}%"
      conversations = conversations.joins(:contact)
                                 .where("contacts.name ILIKE ? OR contacts.email ILIKE ?", 
                                       search_term, search_term)
    end
    
    conversations
  end

  def conversation_json(conversation)
    {
      id: conversation.id,
      display_id: conversation.display_id,
      status: conversation.status,
      priority: conversation.priority,
      created_at: conversation.created_at,
      updated_at: conversation.updated_at,
      last_activity_at: conversation.last_activity_at,
      contact: contact_json(conversation.contact),
      assignee: conversation.assignee ? user_json(conversation.assignee) : nil,
      inbox: inbox_json(conversation.inbox),
      unread_count: conversation.messages.where(message_type: 'incoming').unread.count,
      last_message: conversation.messages.last ? message_json(conversation.messages.last) : nil
    }
  end

  def detailed_conversation_json(conversation)
    conversation_json(conversation).merge(
      additional_attributes: conversation.additional_attributes,
      custom_attributes: conversation.custom_attributes,
      labels: conversation.label_list,
      team: conversation.team ? { id: conversation.team.id, name: conversation.team.name } : nil
    )
  end

  def contact_json(contact)
    return nil unless contact
    
    {
      id: contact.id,
      name: contact.name,
      email: contact.email,
      phone_number: contact.phone_number,
      avatar_url: contact.avatar.present? ? contact.avatar.url : nil,
      additional_attributes: contact.additional_attributes
    }
  end

  def user_json(user)
    {
      id: user.id,
      name: user.name,
      email: user.email,
      avatar_url: user.avatar.present? ? user.avatar.url : nil
    }
  end

  def inbox_json(inbox)
    {
      id: inbox.id,
      name: inbox.name,
      channel_type: inbox.channel_type,
      avatar_url: inbox.avatar.present? ? inbox.avatar.url : nil
    }
  end

  def message_json(message)
    {
      id: message.id,
      content: message.content,
      message_type: message.message_type,
      content_type: message.content_type,
      created_at: message.created_at,
      sender: message.sender ? user_json(message.sender) : nil,
      attachments: message.attachments.map { |att| attachment_json(att) }
    }
  end

  def attachment_json(attachment)
    {
      id: attachment.id,
      file_type: attachment.file_type,
      file_url: attachment.file.url,
      file_name: attachment.file.filename
    }
  end

  def pagination_meta(collection)
    {
      current_page: collection.current_page,
      total_pages: collection.total_pages,
      total_count: collection.total_count,
      per_page: collection.limit_value
    }
  end
end
