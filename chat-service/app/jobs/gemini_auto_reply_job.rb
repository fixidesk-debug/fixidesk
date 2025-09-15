class GeminiAutoReplyJob < ApplicationJob
  queue_as :default

  def perform(message_id)
    message = Message.find_by(id: message_id)
    return unless message&.incoming?

    conversation = message.conversation
    return unless conversation
    return if conversation.status == 'resolved'

    # Skip if agent is currently active in conversation
    return if agent_recently_active?(conversation)

    # Skip if auto-reply is disabled for this account
    return unless auto_reply_enabled?(conversation.account)

    # Generate AI response
    ai_service = GeminiAiService.new(conversation)
    ai_response = ai_service.generate_auto_reply(message)

    if ai_response
      Rails.logger.info "Gemini AI auto-reply sent for message #{message_id}"
      
      # Update conversation with AI interaction flag
      conversation.update(
        additional_attributes: conversation.additional_attributes.merge(
          'ai_auto_reply_count' => (conversation.additional_attributes['ai_auto_reply_count'] || 0) + 1,
          'last_ai_reply_at' => Time.current.iso8601
        )
      )
    end
  rescue => e
    Rails.logger.error "GeminiAutoReplyJob failed for message #{message_id}: #{e.message}"
    Bugsnag.notify(e) if defined?(Bugsnag)
  end

  private

  def agent_recently_active?(conversation)
    # Check if any agent was active in last 5 minutes
    recent_activity = conversation.messages
                                 .where(message_type: 'outgoing')
                                 .where('created_at > ?', 5.minutes.ago)
                                 .exists?

    # Also check for agent presence/typing indicators
    recent_presence = conversation.events
                                 .where(name: ['agent_typing', 'agent_presence'])
                                 .where('created_at > ?', 2.minutes.ago)
                                 .exists?

    recent_activity || recent_presence
  end

  def auto_reply_enabled?(account)
    # Check account feature flags
    return true if account.feature_enabled?('gemini_auto_reply')
    
    # Check environment variable fallback
    ENV['GEMINI_AUTO_REPLY_ENABLED'] == 'true'
  end
end
