interface ContactScore {
  score: number;
  confidence: number;
  factors: string[];
  recommendations: string[];
  priority: 'high' | 'medium' | 'low';
}

interface AccountInsights {
  health_score: number;
  growth_potential: 'high' | 'medium' | 'low';
  risk_factors: string[];
  opportunities: string[];
  next_actions: string[];
  relationship_strength: 'strong' | 'moderate' | 'weak';
  competitive_threats: string[];
}

interface OpportunityPrediction {
  win_probability: number;
  confidence: number;
  key_factors: string[];
  recommendations: string[];
  risk_factors: string[];
  timeline_prediction: string;
  deal_size_accuracy: string;
}

interface EmailContent {
  subject: string;
  body: string;
  tone: string;
  call_to_action: string;
  confidence: number;
}

class GeminiCrmService {
  private baseUrl: string;
  private tenantId: string;

  constructor() {
    this.baseUrl = import.meta.env.VITE_CRM_SERVICE_URL || 'http://localhost:8083';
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

  async scoreContact(contactId: string): Promise<ContactScore | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/crm/gemini-ai/score-contact`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ contactId })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error scoring contact:', error);
      return null;
    }
  }

  async getAccountInsights(accountId: string): Promise<AccountInsights | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/crm/gemini-ai/account-insights`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ accountId })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error getting account insights:', error);
      return null;
    }
  }

  async predictOpportunity(opportunityId: string): Promise<OpportunityPrediction | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/crm/gemini-ai/predict-opportunity`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ opportunityId })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error predicting opportunity:', error);
      return null;
    }
  }

  async generateEmail(contactId: string, purpose: string, context: any = {}): Promise<EmailContent | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/crm/gemini-ai/generate-email`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ contactId, purpose, context })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error generating email:', error);
      return null;
    }
  }

  async bulkScoreContacts(contactIds: string[]): Promise<Record<string, ContactScore> | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/crm/gemini-ai/bulk-score-contacts`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ contactIds })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error bulk scoring contacts:', error);
      return null;
    }
  }

  async getInsightsSummary(): Promise<{
    contact_scores: { high: number; medium: number; low: number };
    opportunity_predictions: { high_probability: number };
    ai_usage: { contacts_scored: number; opportunities_analyzed: number };
  } | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/crm/gemini-ai/insights-summary`, {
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

  async checkHealth(): Promise<{ status: string; gemini_configured: boolean } | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/crm/gemini-ai/health-check`, {
        method: 'GET',
        headers: this.getAuthHeaders()
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error checking CRM AI health:', error);
      return null;
    }
  }

  // Utility methods for UI components
  getScoreColor(score: number): string {
    if (score >= 80) return 'text-green-600 bg-green-50';
    if (score >= 60) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  }

  getScoreLabel(score: number): string {
    if (score >= 80) return 'Hot Lead';
    if (score >= 60) return 'Warm Lead';
    if (score >= 40) return 'Cold Lead';
    return 'Poor Lead';
  }

  getPriorityColor(priority: string): string {
    switch (priority) {
      case 'high': return 'text-red-600 bg-red-50';
      case 'medium': return 'text-yellow-600 bg-yellow-50';
      case 'low': return 'text-green-600 bg-green-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  }

  getHealthScoreColor(score: number): string {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  }

  getWinProbabilityColor(probability: number): string {
    if (probability >= 70) return 'text-green-600';
    if (probability >= 40) return 'text-yellow-600';
    return 'text-red-600';
  }

  formatConfidence(confidence: number): string {
    return `${Math.round(confidence * 100)}%`;
  }

  // Batch operations for dashboard widgets
  async getTopScoredContacts(limit: number = 10): Promise<Array<{
    id: string;
    name: string;
    score: number;
    priority: string;
  }> | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/crm/contacts?limit=${limit}&sort=aiScore&order=desc`, {
        method: 'GET',
        headers: this.getAuthHeaders()
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.contacts || [];
    } catch (error) {
      console.error('Error getting top scored contacts:', error);
      return null;
    }
  }

  async getHighProbabilityOpportunities(limit: number = 10): Promise<Array<{
    id: string;
    name: string;
    amount: number;
    win_probability: number;
    close_date: string;
  }> | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/crm/opportunities?limit=${limit}&sort=aiWinProbability&order=desc`, {
        method: 'GET',
        headers: this.getAuthHeaders()
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.opportunities || [];
    } catch (error) {
      console.error('Error getting high probability opportunities:', error);
      return null;
    }
  }

  // Real-time scoring for contact forms
  async quickScoreContact(contactData: {
    name?: string;
    email?: string;
    company?: string;
    title?: string;
    industry?: string;
  }): Promise<{ score: number; factors: string[] } | null> {
    try {
      // This would be a lightweight scoring endpoint for real-time feedback
      const response = await fetch(`${this.baseUrl}/api/crm/gemini-ai/quick-score`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ contactData })
      });

      if (!response.ok) {
        return null;
      }

      const data = await response.json();
      return data.success ? data.data : null;
    } catch (error) {
      console.error('Error quick scoring contact:', error);
      return null;
    }
  }

  // Email template suggestions
  async getEmailTemplates(purpose: string): Promise<Array<{
    id: string;
    name: string;
    subject: string;
    preview: string;
  }> | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/crm/email-templates?purpose=${purpose}`, {
        method: 'GET',
        headers: this.getAuthHeaders()
      });

      if (!response.ok) {
        return null;
      }

      const data = await response.json();
      return data.templates || [];
    } catch (error) {
      console.error('Error getting email templates:', error);
      return null;
    }
  }
}

export default new GeminiCrmService();
