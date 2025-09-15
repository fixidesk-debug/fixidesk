class Api::V1::Fixidesk::MessagesController < Api::V1::BaseController
  include TenantScoped
  
  before_action :authenticate_user!
  before_action :set_conversation
  before_action :set_message, only: [:show, :update, :destroy]

  def index
    @messages = @conversation.messages
                            .includes(:user, :contact, :attachments)
                            .page(params[:page])
                            .per(params[:per_page] || 50)
    
    render json: {
      messages: @messages.map { |msg| message_json(msg) },
      meta: pagination_meta(@messages)
    }
  end

  def show
    render json: { message: detailed_message_json(@message) }
  end

  def create
    @message = @conversation.messages.build(message_params)
    @message.account_id = current_tenant.id
    @message.user = current_user if params[:message][:message_type] == 'outgoing'
    
    if @message.save
      # Update conversation last activity
      @conversation.touch(:last_activity_at)
      
      # Broadcast message to real-time channels
      broadcast_message(@message)
      
      render json: { message: message_json(@message) }, status: :created
    else
      render json: { errors: @message.errors }, status: :unprocessable_entity
    end
  end

  def update
    if @message.update(message_params.except(:message_type))
      render json: { message: message_json(@message) }
    else
      render json: { errors: @message.errors }, status: :unprocessable_entity
    end
  end

  def destroy
    @message.destroy
    head :no_content
  end

  def mark_as_read
    @conversation.messages
                 .where(message_type: 'incoming')
                 .unread
                 .update_all(status: 'read')
    
    render json: { message: 'Messages marked as read' }
  end

  def send_private_note
    @message = @conversation.messages.build(
      content: params[:content],
      message_type: 'activity',
      private: true,
      user: current_user,
      account_id: current_tenant.id
    )
    
    if @message.save
      broadcast_message(@message)
      render json: { message: message_json(@message) }, status: :created
    else
      render json: { errors: @message.errors }, status: :unprocessable_entity
    end
  end

  def upload_attachment
    @attachment = @conversation.messages.build.attachments.build(attachment_params)
    @attachment.account_id = current_tenant.id
    
    if @attachment.save
      render json: { attachment: attachment_json(@attachment) }, status: :created
    else
      render json: { errors: @attachment.errors }, status: :unprocessable_entity
    end
  end

  private

  def set_conversation
    @conversation = current_tenant.conversations.find(params[:conversation_id])
  rescue ActiveRecord::RecordNotFound
    render json: { error: 'Conversation not found' }, status: :not_found
  end

  def set_message
    @message = @conversation.messages.find(params[:id])
  rescue ActiveRecord::RecordNotFound
    render json: { error: 'Message not found' }, status: :not_found
  end

  def message_params
    params.require(:message).permit(
      :content, :message_type, :content_type, :private,
      :source_id, :external_source_ids, :additional_attributes,
      attachments_attributes: [:file, :file_type]
    )
  end

  def attachment_params
    params.require(:attachment).permit(:file, :file_type)
  end

  def message_json(message)
    {
      id: message.id,
      content: message.content,
      message_type: message.message_type,
      content_type: message.content_type,
      private: message.private,
      status: message.status,
      created_at: message.created_at,
      updated_at: message.updated_at,
      sender: message.sender ? sender_json(message.sender) : nil,
      attachments: message.attachments.map { |att| attachment_json(att) },
      conversation_id: message.conversation_id
    }
  end

  def detailed_message_json(message)
    message_json(message).merge(
      additional_attributes: message.additional_attributes,
      source_id: message.source_id,
      external_source_ids: message.external_source_ids
    )
  end

  def sender_json(sender)
    case sender
    when User
      {
        id: sender.id,
        name: sender.name,
        email: sender.email,
        type: 'agent',
        avatar_url: sender.avatar.present? ? sender.avatar.url : nil
      }
    when Contact
      {
        id: sender.id,
        name: sender.name,
        email: sender.email,
        type: 'contact',
        avatar_url: sender.avatar.present? ? sender.avatar.url : nil
      }
    else
      nil
    end
  end

  def attachment_json(attachment)
    {
      id: attachment.id,
      file_type: attachment.file_type,
      file_url: attachment.file.url,
      file_name: attachment.file.filename,
      file_size: attachment.file.byte_size
    }
  end

  def broadcast_message(message)
    # Broadcast to conversation channel
    ActionCable.server.broadcast(
      "conversation_#{@conversation.id}",
      {
        type: 'message.created',
        message: message_json(message)
      }
    )
    
    # Broadcast to account channel for real-time notifications
    ActionCable.server.broadcast(
      "account_#{current_tenant.id}",
      {
        type: 'conversation.updated',
        conversation_id: @conversation.id,
        unread_count: @conversation.messages.unread.count
      }
    )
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
