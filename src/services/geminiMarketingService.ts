interface CampaignContent {
  subject_lines: string[];
  email_body: string;
  call_to_action: string;
  tone: string;
  confidence: number;
  personalization_suggestions: string[];
}

interface CampaignOptimization {
  recommendations: string[];
  predicted_improvement: number;
  suggested_changes: {
    subject_line: string;
    content: string;
    timing: string;
    segmentation: string;
  };
  risk_factors: string[];
  priority_actions: string[];
}

interface AudienceSegmentation {
  segments: Array<{
    name: string;
    size: number;
    characteristics: string[];
    messaging_approach: string;
    value_proposition: string;
  }>;
  recommendations: string[];
  personalization_opportunities: string[];
}

interface PerformancePrediction {
  predicted_open_rate: number;
  predicted_click_rate: number;
  predicted_conversion_rate: number;
  predicted_unsubscribe_rate: number;
  confidence: number;
  factors: string[];
  benchmarks: {
    industry_average_open: number;
    industry_average_click: number;
  };
  optimization_potential: number;
}

interface PersonalizedContent {
  personalized_content: string;
  personalization_score: number;
  changes_made: string[];
  additional_opportunities: string[];
}

interface SentimentAnalysis {
  overall_sentiment: 'positive' | 'neutral' | 'negative';
  sentiment_score: number;
  key_themes: string[];
  positive_aspects: string[];
  negative_aspects: string[];
  recommendations: string[];
  emotional_triggers: string[];
}

interface AbTestVariations {
  variations: Array<{
    name: string;
    changes: string;
    content: string;
    hypothesis: string;
  }>;
  test_hypotheses: string[];
  success_metrics: string[];
  recommended_split: string;
}

class GeminiMarketingService {
  private baseUrl: string;
  private tenantId: string;

  constructor() {
    this.baseUrl = import.meta.env.VITE_MARKETING_SERVICE_URL || 'http://localhost:8084';
    this.tenantId = this.getCurrentTenantId();
  }

  private getCurrentTenantId(): string {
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

  async generateCampaignContent(campaignData: any, audienceData: any): Promise<CampaignContent | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/marketing/gemini-ai/generate-campaign-content`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ campaign: campaignData, audience: audienceData })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error generating campaign content:', error);
      return null;
    }
  }

  async optimizeCampaign(campaignId: string): Promise<CampaignOptimization | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/marketing/gemini-ai/optimize-campaign`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ campaign_id: campaignId })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error optimizing campaign:', error);
      return null;
    }
  }

  async segmentAudience(contacts: any[]): Promise<AudienceSegmentation | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/marketing/gemini-ai/segment-audience`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ contacts })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error segmenting audience:', error);
      return null;
    }
  }

  async predictPerformance(campaignData: any, historicalData: any): Promise<PerformancePrediction | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/marketing/gemini-ai/predict-performance`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ campaign: campaignData, historical: historicalData })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error predicting performance:', error);
      return null;
    }
  }

  async personalizeContent(contactId: string, templateContent: string): Promise<PersonalizedContent | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/marketing/gemini-ai/personalize-content`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ contact_id: contactId, template_content: templateContent })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error personalizing content:', error);
      return null;
    }
  }

  async analyzeSentiment(campaignId: string): Promise<SentimentAnalysis | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/marketing/gemini-ai/analyze-sentiment`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ campaign_id: campaignId })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error analyzing sentiment:', error);
      return null;
    }
  }

  async generateAbTests(originalContent: any): Promise<AbTestVariations | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/marketing/gemini-ai/generate-ab-tests`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ content: originalContent })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error generating A/B tests:', error);
      return null;
    }
  }

  async bulkPersonalize(contactIds: string[], templateContent: string): Promise<Record<string, PersonalizedContent> | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/marketing/gemini-ai/bulk-personalize`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ contact_ids: contactIds, template_content: templateContent })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error bulk personalizing:', error);
      return null;
    }
  }

  async getInsightsSummary(): Promise<{
    campaigns_optimized: number;
    emails_personalized: number;
    recent_activities: Array<{
      type: string;
      description: string;
      created_at: string;
    }>;
    ai_usage: {
      content_generation: number;
      personalization: number;
      optimization: number;
    };
  } | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/marketing/gemini-ai/insights-summary`, {
        method: 'GET',
        headers: this.getAuthHeaders()
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error getting insights summary:', error);
      return null;
    }
  }

  async checkHealth(): Promise<{
    status: string;
    gemini_configured: boolean;
    features: Record<string, boolean>;
  } | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/marketing/gemini-ai/health-check`, {
        method: 'GET',
        headers: this.getAuthHeaders()
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error checking marketing AI health:', error);
      return null;
    }
  }

  // Utility methods for UI components
  getSentimentColor(sentiment: string): string {
    switch (sentiment) {
      case 'positive': return 'text-green-600 bg-green-50';
      case 'negative': return 'text-red-600 bg-red-50';
      default: return 'text-yellow-600 bg-yellow-50';
    }
  }

  getPerformanceColor(rate: number, benchmark: number): string {
    if (rate > benchmark * 1.2) return 'text-green-600';
    if (rate > benchmark * 0.8) return 'text-yellow-600';
    return 'text-red-600';
  }

  getConfidenceColor(confidence: number): string {
    if (confidence >= 0.8) return 'text-green-600';
    if (confidence >= 0.6) return 'text-yellow-600';
    return 'text-red-600';
  }

  formatPercentage(value: number): string {
    return `${Math.round(value * 100) / 100}%`;
  }

  formatConfidence(confidence: number): string {
    return `${Math.round(confidence * 100)}%`;
  }

  // Campaign content generation helpers
  async generateSubjectLines(campaignType: string, audience: string, count: number = 5): Promise<string[]> {
    try {
      const campaignData = { type: campaignType, goal: 'engagement' };
      const audienceData = { segment: audience };
      
      const content = await this.generateCampaignContent(campaignData, audienceData);
      return content?.subject_lines.slice(0, count) || [];
    } catch (error) {
      console.error('Error generating subject lines:', error);
      return [];
    }
  }

  // Performance benchmarking
  async getBenchmarks(industry: string): Promise<{
    open_rate: number;
    click_rate: number;
    conversion_rate: number;
    unsubscribe_rate: number;
  } | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/marketing/benchmarks?industry=${industry}`, {
        method: 'GET',
        headers: this.getAuthHeaders()
      });

      if (!response.ok) {
        return null;
      }

      const data = await response.json();
      return data.benchmarks || null;
    } catch (error) {
      console.error('Error getting benchmarks:', error);
      return null;
    }
  }

  // Smart content suggestions
  async getContentSuggestions(contentType: string, audience: any): Promise<Array<{
    title: string;
    description: string;
    content_preview: string;
    engagement_score: number;
  }> | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/marketing/content-suggestions`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ type: contentType, audience })
      });

      if (!response.ok) {
        return null;
      }

      const data = await response.json();
      return data.suggestions || [];
    } catch (error) {
      console.error('Error getting content suggestions:', error);
      return null;
    }
  }

  // Campaign performance tracking
  async trackCampaignPerformance(campaignId: string): Promise<{
    metrics: {
      sent: number;
      delivered: number;
      opened: number;
      clicked: number;
      converted: number;
      unsubscribed: number;
    };
    rates: {
      open_rate: number;
      click_rate: number;
      conversion_rate: number;
      unsubscribe_rate: number;
    };
    ai_predictions: {
      predicted_vs_actual: Record<string, { predicted: number; actual: number }>;
      accuracy_score: number;
    };
  } | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/marketing/campaigns/${campaignId}/performance`, {
        method: 'GET',
        headers: this.getAuthHeaders()
      });

      if (!response.ok) {
        return null;
      }

      const data = await response.json();
      return data.performance || null;
    } catch (error) {
      console.error('Error tracking campaign performance:', error);
      return null;
    }
  }
}

export default new GeminiMarketingService();
