const axios = require('axios');
const crypto = require('crypto');

class MauticService {
  constructor() {
    this.baseURL = process.env.MAUTIC_URL || 'http://mautic:8080';
    this.username = process.env.MAUTIC_USERNAME || 'admin';
    this.password = process.env.MAUTIC_PASSWORD || 'mautic';
    this.apiToken = null;
    this.tokenExpiry = null;
  }

  async authenticate() {
    try {
      const response = await axios.post(`${this.baseURL}/oauth/v2/token`, {
        grant_type: 'client_credentials',
        client_id: process.env.MAUTIC_CLIENT_ID,
        client_secret: process.env.MAUTIC_CLIENT_SECRET
      });
      
      this.apiToken = response.data.access_token;
      this.tokenExpiry = Date.now() + (response.data.expires_in * 1000);
      return this.apiToken;
    } catch (error) {
      console.error('Mautic authentication failed:', error.message);
      throw error;
    }
  }

  async getHeaders() {
    if (!this.apiToken || Date.now() >= this.tokenExpiry) {
      await this.authenticate();
    }
    
    return {
      'Authorization': `Bearer ${this.apiToken}`,
      'Content-Type': 'application/json'
    };
  }

  // Contact Management
  async getContacts(params = {}) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/contacts`, {
        headers,
        params: {
          limit: params.limit || 100,
          start: params.start || 0,
          search: params.search || '',
          orderBy: params.orderBy || 'id',
          orderByDir: params.orderByDir || 'ASC'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch contacts:', error.message);
      throw error;
    }
  }

  async createContact(contactData) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/contacts/new`, contactData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create contact:', error.message);
      throw error;
    }
  }

  async updateContact(contactId, contactData) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.patch(`${this.baseURL}/api/contacts/${contactId}/edit`, contactData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update contact:', error.message);
      throw error;
    }
  }

  async deleteContact(contactId) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.delete(`${this.baseURL}/api/contacts/${contactId}/delete`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to delete contact:', error.message);
      throw error;
    }
  }

  // Campaign Management
  async getCampaigns(params = {}) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/campaigns`, {
        headers,
        params: {
          limit: params.limit || 100,
          start: params.start || 0,
          search: params.search || ''
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch campaigns:', error.message);
      throw error;
    }
  }

  async createCampaign(campaignData) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/campaigns/new`, campaignData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create campaign:', error.message);
      throw error;
    }
  }

  async addContactToCampaign(campaignId, contactId) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/campaigns/${campaignId}/contact/${contactId}/add`, {}, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to add contact to campaign:', error.message);
      throw error;
    }
  }

  // Email Management
  async getEmails(params = {}) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/emails`, {
        headers,
        params: {
          limit: params.limit || 100,
          start: params.start || 0,
          search: params.search || ''
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch emails:', error.message);
      throw error;
    }
  }

  async createEmail(emailData) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/emails/new`, emailData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create email:', error.message);
      throw error;
    }
  }

  async sendEmail(emailId, contactIds = []) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/emails/${emailId}/contact/send`, {
        contacts: contactIds
      }, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to send email:', error.message);
      throw error;
    }
  }

  // Segment Management
  async getSegments(params = {}) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/segments`, {
        headers,
        params: {
          limit: params.limit || 100,
          start: params.start || 0
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch segments:', error.message);
      throw error;
    }
  }

  async createSegment(segmentData) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/segments/new`, segmentData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create segment:', error.message);
      throw error;
    }
  }

  // Form Management
  async getForms(params = {}) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/forms`, {
        headers,
        params: {
          limit: params.limit || 100,
          start: params.start || 0
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch forms:', error.message);
      throw error;
    }
  }

  async createForm(formData) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/forms/new`, formData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create form:', error.message);
      throw error;
    }
  }

  // Analytics & Reports
  async getCampaignStats(campaignId) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/campaigns/${campaignId}/stats`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch campaign stats:', error.message);
      throw error;
    }
  }

  async getEmailStats(emailId) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/emails/${emailId}/stats`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch email stats:', error.message);
      throw error;
    }
  }

  async getContactActivity(contactId) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/contacts/${contactId}/activity`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch contact activity:', error.message);
      throw error;
    }
  }

  // Lead Scoring
  async getPointActions() {
    try {
      const headers = await this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/points`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch point actions:', error.message);
      throw error;
    }
  }

  async createPointAction(pointData) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/points/new`, pointData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create point action:', error.message);
      throw error;
    }
  }

  // Landing Pages
  async getPages(params = {}) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/pages`, {
        headers,
        params: {
          limit: params.limit || 100,
          start: params.start || 0
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch pages:', error.message);
      throw error;
    }
  }

  async createPage(pageData) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/pages/new`, pageData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create page:', error.message);
      throw error;
    }
  }

  // Webhook Management
  async createWebhook(webhookData) {
    try {
      const headers = await this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/hooks/new`, webhookData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create webhook:', error.message);
      throw error;
    }
  }

  // Utility Methods
  async healthCheck() {
    try {
      const response = await axios.get(`${this.baseURL}/api/stats`);
      return { status: 'healthy', data: response.data };
    } catch (error) {
      return { status: 'unhealthy', error: error.message };
    }
  }

  generateWebhookSignature(payload, secret) {
    return crypto.createHmac('sha256', secret).update(payload).digest('hex');
  }

  verifyWebhookSignature(payload, signature, secret) {
    const expectedSignature = this.generateWebhookSignature(payload, secret);
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
  }

  // Health check method
  async getHealth() {
    try {
      // Simple health check - return service status
      return {
        service: 'Mautic',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        baseURL: this.baseURL,
        authenticated: !!this.apiToken
      };
    } catch (error) {
      return {
        service: 'Mautic',
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error.message
      };
    }
  }
}

module.exports = MauticService;
