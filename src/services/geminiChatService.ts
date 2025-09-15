interface GeminiSuggestion {
  content: string;
  confidence: number;
  suggestions: string[];
  escalate: boolean;
}

interface SentimentAnalysis {
  sentiment: 'positive' | 'neutral' | 'negative';
  emotion: string;
  urgency: 'low' | 'medium' | 'high';
  confidence: number;
  key_concerns: string[];
}

interface ConversationSummary {
  summary: string;
  key_points: string[];
  resolution_status: 'resolved' | 'pending' | 'in_progress';
  follow_up_required: boolean;
}

interface GeminiSettings {
  auto_reply_enabled: boolean;
  suggestion_enabled: boolean;
  sentiment_analysis_enabled: boolean;
  conversation_summary_enabled: boolean;
}

class GeminiChatService {
  private baseUrl: string;
  private tenantId: string;

  constructor() {
    this.baseUrl = import.meta.env.VITE_CHAT_SERVICE_URL || 'http://localhost:3000';
    this.tenantId = this.getCurrentTenantId();
  }

  private getCurrentTenantId(): string {
    // Get tenant ID from localStorage, URL, or auth context
    return localStorage.getItem('tenantId') || 'default-tenant';
  }

  private getAuthHeaders(): Record<string, string> {
    const token = localStorage.getItem('authToken');
    return {
      'Content-Type': 'application/json',
      'X-Tenant-ID': this.tenantId,
      ...(token && { 'Authorization': `Bearer ${token}` })
    };
  }

  async suggestReply(conversationId: string, draftMessage?: string): Promise<GeminiSuggestion | null> {
    try {
      // Mock response for development when backend is not available
      if (this.baseUrl.includes('localhost:3000') || this.baseUrl.includes('localhost')) {
        return {
          content: "Thank you for contacting us. I understand your concern and I'm here to help you resolve this issue.",
          confidence: 0.85,
          suggestions: [
            "Let me look into this for you right away.",
            "I can help you with that. Could you provide more details?",
            "I apologize for any inconvenience. Let me assist you with this."
          ],
          escalate: false
        };
      }

      const response = await fetch(`${this.baseUrl}/api/v1/fixidesk/gemini_ai/suggest_reply`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({
          conversation_id: conversationId,
          draft_message: draftMessage
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success) {
        return {
          content: data.suggestion,
          confidence: data.confidence,
          suggestions: data.suggestions || [],
          escalate: data.escalate || false
        };
      }

      return null;
    } catch (error) {
      console.error('Error getting AI suggestion:', error);
      return null;
    }
  }

  async analyzeSentiment(conversationId: string, messageContent: string): Promise<SentimentAnalysis | null> {
    try {
      // Mock response for development when backend is not available
      if (this.baseUrl.includes('localhost:3000') || this.baseUrl.includes('localhost')) {
        return {
          sentiment: 'neutral',
          emotion: 'concerned',
          urgency: 'medium',
          confidence: 0.78,
          key_concerns: ['billing issue', 'account access']
        };
      }

      const response = await fetch(`${this.baseUrl}/api/v1/fixidesk/gemini_ai/analyze_sentiment`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({
          conversation_id: conversationId,
          content: messageContent
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success) {
        return data.analysis;
      }

      return null;
    } catch (error) {
      console.error('Error analyzing sentiment:', error);
      return null;
    }
  }

  async summarizeConversation(conversationId: string): Promise<ConversationSummary | null> {
    try {
      // Mock response for development when backend is not available
      if (this.baseUrl.includes('localhost:3000') || this.baseUrl.includes('localhost')) {
        return {
          summary: "Customer contacted support regarding billing discrepancy. Issue was resolved by adjusting the account balance and providing explanation of charges.",
          key_points: [
            "Billing inquiry about unexpected charges",
            "Account balance adjustment required",
            "Customer satisfied with resolution"
          ],
          resolution_status: 'resolved',
          follow_up_required: false
        };
      }

      const response = await fetch(`${this.baseUrl}/api/v1/fixidesk/gemini_ai/summarize_conversation`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({
          conversation_id: conversationId
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success) {
        return data.summary;
      }

      return null;
    } catch (error) {
      console.error('Error generating summary:', error);
      return null;
    }
  }

  async getSettings(): Promise<any> {
    try {
      // Mock response for development when backend is not available
      if (this.baseUrl.includes('localhost:3000') || this.baseUrl.includes('localhost')) {
        return {
          auto_suggest: true,
          sentiment_analysis: true,
          conversation_summary: true,
          escalation_threshold: 0.7,
          response_tone: 'professional',
          language: 'en'
        };
      }

      const response = await fetch(`${this.baseUrl}/api/v1/fixidesk/gemini_ai/account_settings`, {
        method: 'GET',
        headers: this.getAuthHeaders()
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.settings || {};
    } catch (error) {
      console.error('Error getting Gemini settings:', error);
      // Return mock settings as fallback
      return {
        auto_suggest: true,
        sentiment_analysis: true,
        conversation_summary: true,
        escalation_threshold: 0.7,
        response_tone: 'professional',
        language: 'en'
      };
    }
  }

  async updateSettings(settings: Partial<GeminiSettings>): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/v1/fixidesk/gemini_ai/update_settings`, {
        method: 'PATCH',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ settings })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success;
    } catch (error) {
      console.error('Error updating Gemini settings:', error);
      return false;
    }
  }

  async checkHealth(): Promise<{ status: string; gemini_configured: boolean } | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/v1/fixidesk/gemini_ai/health_check`, {
        method: 'GET',
        headers: this.getAuthHeaders()
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error checking Gemini health:', error);
      return null;
    }
  }

  // Real-time suggestion for typing agents
  async getTypingSuggestion(conversationId: string, currentInput: string): Promise<string[]> {
    if (currentInput.length < 3) return [];

    try {
      const suggestion = await this.suggestReply(conversationId, currentInput);
      
      if (suggestion && suggestion.confidence > 0.6) {
        // Return sentence completions or suggestions
        return [suggestion.content];
      }

      return [];
    } catch (error) {
      console.error('Error getting typing suggestion:', error);
      return [];
    }
  }

  // Batch analyze multiple messages for sentiment trends
  async batchAnalyzeSentiment(conversationId: string, messages: { id: string; content: string }[]): Promise<Map<string, SentimentAnalysis>> {
    const results = new Map<string, SentimentAnalysis>();

    // Process in batches to avoid overwhelming the API
    const batchSize = 5;
    for (let i = 0; i < messages.length; i += batchSize) {
      const batch = messages.slice(i, i + batchSize);
      
      const promises = batch.map(async (message) => {
        const analysis = await this.analyzeSentiment(conversationId, message.content);
        if (analysis) {
          results.set(message.id, analysis);
        }
      });

      await Promise.all(promises);
      
      // Small delay between batches
      if (i + batchSize < messages.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    return results;
  }

  // Get conversation insights
  async getConversationInsights(conversationId: string): Promise<{
    sentiment_trend: SentimentAnalysis[];
    escalation_risk: number;
    suggested_actions: string[];
    key_topics: string[];
  } | null> {
    try {
      // This would be a custom endpoint that provides comprehensive insights
      const response = await fetch(`${this.baseUrl}/api/v1/fixidesk/conversations/${conversationId}/ai_insights`, {
        method: 'GET',
        headers: this.getAuthHeaders()
      });

      if (!response.ok) {
        return null;
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting conversation insights:', error);
      return null;
    }
  }

  // Auto-complete for canned responses
  async suggestCannedResponse(query: string): Promise<{ id: string; title: string; content: string; relevance: number }[]> {
    try {
      const response = await fetch(`${this.baseUrl}/api/v1/fixidesk/canned_responses/ai_suggest`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ query })
      });

      if (!response.ok) {
        return [];
      }

      const data = await response.json();
      return data.suggestions || [];
    } catch (error) {
      console.error('Error suggesting canned responses:', error);
      return [];
    }
  }

  // Smart message categorization
  async categorizeMessage(messageContent: string): Promise<{
    category: string;
    subcategory: string;
    priority: 'low' | 'medium' | 'high';
    confidence: number;
  } | null> {
    try {
      const analysis = await this.analyzeSentiment('temp', messageContent);
      
      if (!analysis) return null;

      // Simple categorization logic (in production, this would be more sophisticated)
      let category = 'general';
      let priority: 'low' | 'medium' | 'high' = 'medium';

      if (analysis.key_concerns.some(concern => 
        ['billing', 'payment', 'charge'].some(keyword => concern.toLowerCase().includes(keyword))
      )) {
        category = 'billing';
        priority = 'high';
      } else if (analysis.key_concerns.some(concern => 
        ['bug', 'error', 'broken', 'not working'].some(keyword => concern.toLowerCase().includes(keyword))
      )) {
        category = 'technical';
        priority = analysis.urgency === 'high' ? 'high' : 'medium';
      } else if (analysis.key_concerns.some(concern => 
        ['refund', 'cancel', 'return'].some(keyword => concern.toLowerCase().includes(keyword))
      )) {
        category = 'returns';
        priority = 'medium';
      }

      return {
        category,
        subcategory: analysis.emotion,
        priority,
        confidence: analysis.confidence
      };
    } catch (error) {
      console.error('Error categorizing message:', error);
      return null;
    }
  }
}

export default new GeminiChatService();
