class Api::V1::Accounts::GeminiAiController < Api::V1::Accounts::BaseController
  before_action :set_conversation, only: [:suggest_reply, :analyze_sentiment, :summarize_conversation]

  def suggest_reply
    ai_service = GeminiAiService.new(@conversation)
    suggestion = ai_service.suggest_reply(params[:draft_message])

    if suggestion
      render json: {
        success: true,
        suggestion: suggestion[:content],
        confidence: suggestion[:confidence],
        suggestions: suggestion[:suggestions],
        escalate: suggestion[:escalate]
      }
    else
      render json: { success: false, error: 'Unable to generate suggestion' }, status: :unprocessable_entity
    end
  end

  def analyze_sentiment
    return render json: { error: 'Message content required' }, status: :bad_request if params[:content].blank?

    ai_service = GeminiAiService.new(@conversation)
    analysis = ai_service.analyze_sentiment(params[:content])

    if analysis
      render json: {
        success: true,
        analysis: analysis
      }
    else
      render json: { success: false, error: 'Unable to analyze sentiment' }, status: :unprocessable_entity
    end
  end

  def summarize_conversation
    ai_service = GeminiAiService.new(@conversation)
    summary = ai_service.generate_conversation_summary

    if summary
      render json: {
        success: true,
        summary: summary
      }
    else
      render json: { success: false, error: 'Unable to generate summary' }, status: :unprocessable_entity
    end
  end

  def health_check
    api_key_present = ENV['GEMINI_API_KEY'].present?
    
    render json: {
      status: api_key_present ? 'healthy' : 'configuration_missing',
      gemini_configured: api_key_present,
      timestamp: Time.current.iso8601
    }
  end

  def account_settings
    render json: {
      auto_reply_enabled: Current.account.feature_enabled?('gemini_auto_reply'),
      suggestion_enabled: Current.account.feature_enabled?('gemini_suggestions'),
      sentiment_analysis_enabled: Current.account.feature_enabled?('gemini_sentiment'),
      conversation_summary_enabled: Current.account.feature_enabled?('gemini_summary')
    }
  end

  def update_settings
    settings = params.require(:settings).permit(
      :auto_reply_enabled,
      :suggestion_enabled, 
      :sentiment_analysis_enabled,
      :conversation_summary_enabled
    )

    # Update account features
    Current.account.enable_features(extract_enabled_features(settings))
    Current.account.disable_features(extract_disabled_features(settings))

    render json: { success: true, message: 'Settings updated successfully' }
  rescue => e
    render json: { success: false, error: e.message }, status: :unprocessable_entity
  end

  private

  def set_conversation
    @conversation = Current.account.conversations.find(params[:conversation_id])
  end

  def extract_enabled_features(settings)
    features = []
    features << 'gemini_auto_reply' if settings[:auto_reply_enabled] == 'true'
    features << 'gemini_suggestions' if settings[:suggestion_enabled] == 'true'
    features << 'gemini_sentiment' if settings[:sentiment_analysis_enabled] == 'true'
    features << 'gemini_summary' if settings[:conversation_summary_enabled] == 'true'
    features
  end

  def extract_disabled_features(settings)
    features = []
    features << 'gemini_auto_reply' if settings[:auto_reply_enabled] == 'false'
    features << 'gemini_suggestions' if settings[:suggestion_enabled] == 'false'
    features << 'gemini_sentiment' if settings[:sentiment_analysis_enabled] == 'false'
    features << 'gemini_summary' if settings[:conversation_summary_enabled] == 'false'
    features
  end
end
