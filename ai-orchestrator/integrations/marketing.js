const axios = require('axios');

class MarketingAPI {
  constructor() {
    this.baseURL = process.env.MARKETING_SERVICE_URL || 'http://localhost:8084';
    this.apiKey = process.env.MARKETING_API_KEY || '';
  }

  async getCampaigns(tenantId = 'default') {
    try {
      const response = await axios.get(`${this.baseURL}/api/campaigns`, {
        headers: {
          'x-tenant-id': tenantId,
          'Authorization': `Bearer ${this.apiKey}`
        }
      });
      return response.data;
    } catch (error) {
      console.error('Marketing API - Get campaigns error:', error.message);
      return { campaigns: [], total: 0 };
    }
  }

  async getContacts(tenantId = 'default') {
    try {
      const response = await axios.get(`${this.baseURL}/api/contacts`, {
        headers: {
          'x-tenant-id': tenantId,
          'Authorization': `Bearer ${this.apiKey}`
        }
      });
      return response.data;
    } catch (error) {
      console.error('Marketing API - Get contacts error:', error.message);
      return { contacts: [], total: 0 };
    }
  }

  async getAnalytics(tenantId = 'default', timeRange = '30d') {
    try {
      const response = await axios.get(`${this.baseURL}/api/analytics`, {
        params: { timeRange },
        headers: {
          'x-tenant-id': tenantId,
          'Authorization': `Bearer ${this.apiKey}`
        }
      });
      return response.data;
    } catch (error) {
      console.error('Marketing API - Get analytics error:', error.message);
      return {
        campaigns: { total: 0, active: 0, completed: 0 },
        contacts: { total: 0, engaged: 0, unsubscribed: 0 },
        performance: { openRate: 0, clickRate: 0, conversionRate: 0 }
      };
    }
  }

  async createContact(contactData, tenantId = 'default') {
    try {
      const response = await axios.post(`${this.baseURL}/api/contacts`, contactData, {
        headers: {
          'x-tenant-id': tenantId,
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Marketing API - Create contact error:', error.message);
      return { success: false, error: error.message };
    }
  }

  async updateContact(contactId, updateData, tenantId = 'default') {
    try {
      const response = await axios.put(`${this.baseURL}/api/contacts/${contactId}`, updateData, {
        headers: {
          'x-tenant-id': tenantId,
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Marketing API - Update contact error:', error.message);
      return { success: false, error: error.message };
    }
  }

  async triggerCampaign(campaignId, tenantId = 'default') {
    try {
      const response = await axios.post(`${this.baseURL}/api/campaigns/${campaignId}/trigger`, {}, {
        headers: {
          'x-tenant-id': tenantId,
          'Authorization': `Bearer ${this.apiKey}`
        }
      });
      return response.data;
    } catch (error) {
      console.error('Marketing API - Trigger campaign error:', error.message);
      return { success: false, error: error.message };
    }
  }
}

module.exports = { MarketingAPI };
