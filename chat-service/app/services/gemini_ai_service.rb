require 'net/http'
require 'json'

class GeminiAiService
  include Rails.application.routes.url_helpers

  GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent'
  
  def initialize(conversation = nil)
    @conversation = conversation
    @api_key = ENV['GEMINI_API_KEY']
    @account = conversation&.account
  end

  def generate_response(message_content, context = {})
    return nil unless @api_key.present?

    begin
      # Build context for AI response
      conversation_context = build_conversation_context
      customer_context = build_customer_context
      
      # Create system prompt
      system_prompt = build_system_prompt(conversation_context, customer_context, context)
      
      # Generate AI response
      response = call_gemini_api(system_prompt, message_content)
      
      if response && response['candidates']&.first&.dig('content', 'parts')&.first&.dig('text')
        ai_response = response['candidates'].first['content']['parts'].first['text']
        
        # Post-process response
        processed_response = post_process_response(ai_response)
        
        # Log AI interaction
        log_ai_interaction(message_content, processed_response, context)
        
        return {
          content: processed_response,
          confidence: calculate_confidence(response),
          suggestions: extract_suggestions(ai_response),
          escalate: should_escalate?(ai_response, context)
        }
      end
    rescue => e
      Rails.logger.error "Gemini AI Service Error: #{e.message}"
      return nil
    end

    nil
  end

  def generate_auto_reply(incoming_message)
    return nil unless should_auto_reply?

    context = {
      auto_reply: true,
      message_type: incoming_message.message_type,
      customer_waiting_time: calculate_waiting_time(incoming_message)
    }

    ai_response = generate_response(incoming_message.content, context)
    
    if ai_response && !ai_response[:escalate]
      create_ai_reply(ai_response[:content], incoming_message)
    end
  end

  def suggest_reply(agent_message_draft = nil)
    return nil unless @conversation

    recent_messages = @conversation.messages
                                 .where(message_type: 'incoming')
                                 .order(created_at: :desc)
                                 .limit(3)

    return nil if recent_messages.empty?

    latest_message = recent_messages.first
    context = {
      suggestion_mode: true,
      agent_draft: agent_message_draft,
      urgency: determine_urgency(latest_message)
    }

    generate_response(latest_message.content, context)
  end

  def analyze_sentiment(message_content)
    return nil unless @api_key.present?

    prompt = build_sentiment_analysis_prompt(message_content)
    
    begin
      response = call_gemini_api(prompt, message_content)
      
      if response && response['candidates']&.first&.dig('content', 'parts')&.first&.dig('text')
        analysis_text = response['candidates'].first['content']['parts'].first['text']
        parse_sentiment_analysis(analysis_text)
      end
    rescue => e
      Rails.logger.error "Sentiment Analysis Error: #{e.message}"
      return { sentiment: 'neutral', confidence: 0.5 }
    end
  end

  def generate_conversation_summary
    return nil unless @conversation

    messages = @conversation.messages
                           .where.not(message_type: 'activity')
                           .order(created_at: :asc)
                           .limit(50)

    conversation_text = messages.map do |msg|
      sender = msg.message_type == 'incoming' ? 'Customer' : 'Agent'
      "#{sender}: #{msg.content}"
    end.join("\n")

    prompt = build_summary_prompt(conversation_text)
    
    begin
      response = call_gemini_api(prompt, conversation_text)
      
      if response && response['candidates']&.first&.dig('content', 'parts')&.first&.dig('text')
        summary = response['candidates'].first['content']['parts'].first['text']
        
        return {
          summary: summary,
          key_points: extract_key_points(summary),
          resolution_status: determine_resolution_status(summary),
          follow_up_required: requires_follow_up?(summary)
        }
      end
    rescue => e
      Rails.logger.error "Conversation Summary Error: #{e.message}"
      return nil
    end
  end

  private

  def call_gemini_api(system_prompt, user_message)
    uri = URI("#{GEMINI_API_URL}?key=#{@api_key}")
    
    http = Net::HTTP.new(uri.host, uri.port)
    http.use_ssl = true
    
    request = Net::HTTP::Post.new(uri)
    request['Content-Type'] = 'application/json'
    
    request.body = {
      contents: [
        {
          parts: [
            { text: system_prompt },
            { text: "Customer message: #{user_message}" }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 1024,
        stopSequences: []
      },
      safetySettings: [
        {
          category: "HARM_CATEGORY_HARASSMENT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        },
        {
          category: "HARM_CATEGORY_HATE_SPEECH", 
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        },
        {
          category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        },
        {
          category: "HARM_CATEGORY_DANGEROUS_CONTENT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        }
      ]
    }.to_json

    response = http.request(request)
    JSON.parse(response.body) if response.code == '200'
  end

  def build_system_prompt(conversation_context, customer_context, context = {})
    company_name = @account&.name || 'FixiDesk'
    
    prompt = <<~PROMPT
      You are an AI customer service assistant for #{company_name}. You are helping customers through chat support.

      GUIDELINES:
      - Be helpful, professional, and empathetic
      - Keep responses concise and clear (2-3 sentences max)
      - Use the customer's name when available
      - If you cannot resolve an issue, suggest escalation to a human agent
      - Always maintain a friendly and supportive tone
      - Focus on solving the customer's immediate concern

      COMPANY CONTEXT:
      - Company: #{company_name}
      - Industry: Customer Support Platform
      - Values: Excellence, Empathy, Efficiency

      CONVERSATION CONTEXT:
      #{conversation_context}

      CUSTOMER CONTEXT:
      #{customer_context}
    PROMPT

    if context[:auto_reply]
      prompt += "\n\nThis is an AUTO-REPLY. Acknowledge the message and provide immediate help or set expectations."
    elsif context[:suggestion_mode]
      prompt += "\n\nThis is a SUGGESTION for an agent. Provide a helpful response suggestion."
    end

    if context[:urgency] == 'high'
      prompt += "\n\nThis appears to be an URGENT issue. Prioritize quick resolution or escalation."
    end

    prompt
  end

  def build_conversation_context
    return "New conversation" unless @conversation

    message_count = @conversation.messages.count
    last_agent_response = @conversation.messages
                                      .where(message_type: 'outgoing')
                                      .order(created_at: :desc)
                                      .first

    context = "Conversation has #{message_count} messages. "
    
    if last_agent_response
      time_since_last_response = Time.current - last_agent_response.created_at
      context += "Last agent response was #{time_since_last_response.to_i / 60} minutes ago. "
    else
      context += "No previous agent responses. "
    end

    # Add conversation status
    context += "Status: #{@conversation.status}. "
    
    # Add recent message context
    recent_messages = @conversation.messages
                                  .where(message_type: 'incoming')
                                  .order(created_at: :desc)
                                  .limit(3)
    
    if recent_messages.any?
      context += "Recent customer messages: "
      recent_messages.reverse.each_with_index do |msg, index|
        context += "#{index + 1}. #{msg.content.truncate(100)} "
      end
    end

    context
  end

  def build_customer_context
    return "New customer" unless @conversation&.contact

    contact = @conversation.contact
    context = ""

    if contact.name.present?
      context += "Customer: #{contact.name}. "
    end

    if contact.email.present?
      context += "Email: #{contact.email}. "
    end

    # Add customer conversation history
    previous_conversations = Conversation.where(contact: contact)
                                       .where.not(id: @conversation.id)
                                       .count

    if previous_conversations > 0
      context += "Has #{previous_conversations} previous conversations. "
    else
      context += "First-time customer. "
    end

    # Add custom attributes if available
    if contact.custom_attributes.present?
      context += "Customer details: #{contact.custom_attributes.to_json}. "
    end

    context
  end

  def build_sentiment_analysis_prompt(message_content)
    <<~PROMPT
      Analyze the sentiment and emotion in this customer message. Respond with JSON format:
      {
        "sentiment": "positive|neutral|negative",
        "emotion": "happy|frustrated|angry|confused|satisfied|worried",
        "urgency": "low|medium|high",
        "confidence": 0.0-1.0,
        "key_concerns": ["concern1", "concern2"]
      }

      Message to analyze: "#{message_content}"
    PROMPT
  end

  def build_summary_prompt(conversation_text)
    <<~PROMPT
      Summarize this customer service conversation. Include:
      1. Main issue or request
      2. Key points discussed
      3. Resolution provided (if any)
      4. Customer satisfaction level
      5. Follow-up actions needed

      Conversation:
      #{conversation_text}

      Provide a concise summary in 2-3 paragraphs.
    PROMPT
  end

  def post_process_response(response)
    # Remove any unwanted formatting
    cleaned = response.gsub(/\*\*/, '').gsub(/\*/, '')
    
    # Ensure proper punctuation
    cleaned = cleaned.strip
    cleaned += '.' unless cleaned.end_with?('.', '!', '?')
    
    # Limit length for chat context
    if cleaned.length > 500
      sentences = cleaned.split('. ')
      cleaned = sentences.first(2).join('. ') + '.'
    end

    cleaned
  end

  def calculate_confidence(response)
    # Simple confidence calculation based on response structure
    return 0.5 unless response

    if response['candidates']&.first&.dig('finishReason') == 'STOP'
      0.8
    else
      0.6
    end
  end

  def extract_suggestions(response)
    # Extract any action suggestions from the response
    suggestions = []
    
    if response.include?('escalate') || response.include?('transfer')
      suggestions << 'escalate_to_agent'
    end
    
    if response.include?('follow up') || response.include?('callback')
      suggestions << 'schedule_followup'
    end
    
    if response.include?('email') || response.include?('send')
      suggestions << 'send_email'
    end

    suggestions
  end

  def should_escalate?(response, context)
    escalation_keywords = ['escalate', 'transfer', 'human agent', 'supervisor', 'manager']
    
    return true if escalation_keywords.any? { |keyword| response.downcase.include?(keyword) }
    return true if context[:urgency] == 'high'
    return true if context[:customer_waiting_time] && context[:customer_waiting_time] > 30.minutes

    false
  end

  def should_auto_reply?
    return false unless @conversation
    return false if @conversation.status == 'resolved'
    
    # Check if account has auto-reply enabled
    @account&.feature_enabled?('auto_reply') || 
    ENV['GEMINI_AUTO_REPLY_ENABLED'] == 'true'
  end

  def calculate_waiting_time(message)
    last_outgoing = @conversation.messages
                                .where(message_type: 'outgoing')
                                .order(created_at: :desc)
                                .first

    return 0 unless last_outgoing

    Time.current - last_outgoing.created_at
  end

  def determine_urgency(message)
    urgent_keywords = ['urgent', 'emergency', 'asap', 'immediately', 'critical', 'broken', 'not working']
    
    if urgent_keywords.any? { |keyword| message.content.downcase.include?(keyword) }
      'high'
    elsif message.content.include?('?')
      'medium'
    else
      'low'
    end
  end

  def create_ai_reply(content, original_message)
    return unless @conversation

    # Create AI bot user if not exists
    ai_bot = find_or_create_ai_bot

    message_params = {
      content: content,
      message_type: 'outgoing',
      sender: ai_bot,
      content_type: 'text',
      private: false
    }

    message = @conversation.messages.create!(message_params)
    
    # Trigger message created event
    Rails.application.event_store.publish(
      Events::MessageCreated.new(data: message.push_event_data),
      stream_name: "account_#{@conversation.account_id}"
    )

    message
  end

  def find_or_create_ai_bot
    AgentBot.find_or_create_by(
      account: @account,
      name: 'Gemini AI Assistant'
    ) do |bot|
      bot.description = 'AI-powered customer service assistant'
      bot.outgoing_url = nil
    end
  end

  def parse_sentiment_analysis(analysis_text)
    begin
      # Try to parse JSON response
      parsed = JSON.parse(analysis_text)
      
      {
        sentiment: parsed['sentiment'] || 'neutral',
        emotion: parsed['emotion'] || 'neutral',
        urgency: parsed['urgency'] || 'medium',
        confidence: parsed['confidence'] || 0.7,
        key_concerns: parsed['key_concerns'] || []
      }
    rescue JSON::ParserError
      # Fallback parsing
      sentiment = case analysis_text.downcase
                 when /positive|happy|satisfied|good/
                   'positive'
                 when /negative|angry|frustrated|upset|bad/
                   'negative'
                 else
                   'neutral'
                 end

      {
        sentiment: sentiment,
        emotion: 'neutral',
        urgency: 'medium',
        confidence: 0.6,
        key_concerns: []
      }
    end
  end

  def extract_key_points(summary)
    # Simple extraction of key points from summary
    sentences = summary.split(/[.!?]/).map(&:strip).reject(&:empty?)
    sentences.first(3) # Return first 3 sentences as key points
  end

  def determine_resolution_status(summary)
    resolved_indicators = ['resolved', 'solved', 'fixed', 'completed', 'satisfied']
    pending_indicators = ['pending', 'waiting', 'follow up', 'escalated']

    summary_lower = summary.downcase

    if resolved_indicators.any? { |indicator| summary_lower.include?(indicator) }
      'resolved'
    elsif pending_indicators.any? { |indicator| summary_lower.include?(indicator) }
      'pending'
    else
      'in_progress'
    end
  end

  def requires_follow_up?(summary)
    follow_up_indicators = ['follow up', 'callback', 'check back', 'monitor', 'update']
    summary.downcase.split.any? { |word| follow_up_indicators.any? { |indicator| word.include?(indicator) } }
  end

  def log_ai_interaction(input, output, context)
    return unless @conversation

    Rails.logger.info "Gemini AI Interaction - Conversation: #{@conversation.id}, Input: #{input.truncate(100)}, Output: #{output.truncate(100)}, Context: #{context}"
    
    # Store interaction in conversation additional attributes for analytics
    interactions = @conversation.additional_attributes['ai_interactions'] || []
    interactions << {
      timestamp: Time.current.iso8601,
      input: input.truncate(200),
      output: output.truncate(200),
      context: context
    }
    
    # Keep only last 10 interactions
    interactions = interactions.last(10)
    
    @conversation.update(
      additional_attributes: @conversation.additional_attributes.merge(
        'ai_interactions' => interactions
      )
    )
  end
end
