const axios = require('axios');
const crypto = require('crypto');

class EspoCRMService {
  constructor() {
    this.baseURL = process.env.ESPOCRM_URL || 'http://espocrm:8080';
    this.apiKey = process.env.ESPOCRM_API_KEY || '';
    this.secretKey = process.env.ESPOCRM_SECRET_KEY || '';
    this.username = process.env.ESPOCRM_USERNAME || 'admin';
    this.password = process.env.ESPOCRM_PASSWORD || 'admin';
  }

  getAuthHeaders() {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const hash = crypto.createHmac('sha256', this.secretKey)
      .update(timestamp + this.username)
      .digest('hex');

    return {
      'X-Api-Key': this.apiKey,
      'X-Timestamp': timestamp,
      'X-Authorization': `${this.username}:${hash}`,
      'Content-Type': 'application/json'
    };
  }

  // Account Management
  async getAccounts(params = {}) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/Account`, {
        headers,
        params: {
          maxSize: params.limit || 50,
          offset: params.offset || 0,
          where: params.where || [],
          orderBy: params.orderBy || 'createdAt',
          order: params.order || 'desc'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch accounts:', error.message);
      throw error;
    }
  }

  async createAccount(accountData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/Account`, accountData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create account:', error.message);
      throw error;
    }
  }

  async updateAccount(accountId, accountData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.put(`${this.baseURL}/api/v1/Account/${accountId}`, accountData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update account:', error.message);
      throw error;
    }
  }

  async deleteAccount(accountId) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.delete(`${this.baseURL}/api/v1/Account/${accountId}`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to delete account:', error.message);
      throw error;
    }
  }

  // Contact Management
  async getContacts(params = {}) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/Contact`, {
        headers,
        params: {
          maxSize: params.limit || 50,
          offset: params.offset || 0,
          where: params.where || [],
          orderBy: params.orderBy || 'createdAt',
          order: params.order || 'desc'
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
      const headers = this.getAuthHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/Contact`, contactData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create contact:', error.message);
      throw error;
    }
  }

  async updateContact(contactId, contactData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.put(`${this.baseURL}/api/v1/Contact/${contactId}`, contactData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update contact:', error.message);
      throw error;
    }
  }

  // Lead Management
  async getLeads(params = {}) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/Lead`, {
        headers,
        params: {
          maxSize: params.limit || 50,
          offset: params.offset || 0,
          where: params.where || [],
          orderBy: params.orderBy || 'createdAt',
          order: params.order || 'desc'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch leads:', error.message);
      throw error;
    }
  }

  async createLead(leadData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/Lead`, leadData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create lead:', error.message);
      throw error;
    }
  }

  async convertLead(leadId, conversionData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/Lead/${leadId}/convert`, conversionData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to convert lead:', error.message);
      throw error;
    }
  }

  // Opportunity Management
  async getOpportunities(params = {}) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/Opportunity`, {
        headers,
        params: {
          maxSize: params.limit || 50,
          offset: params.offset || 0,
          where: params.where || [],
          orderBy: params.orderBy || 'createdAt',
          order: params.order || 'desc'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch opportunities:', error.message);
      throw error;
    }
  }

  async createOpportunity(opportunityData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/Opportunity`, opportunityData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create opportunity:', error.message);
      throw error;
    }
  }

  async updateOpportunity(opportunityId, opportunityData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.put(`${this.baseURL}/api/v1/Opportunity/${opportunityId}`, opportunityData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update opportunity:', error.message);
      throw error;
    }
  }

  // Task Management
  async getTasks(params = {}) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/Task`, {
        headers,
        params: {
          maxSize: params.limit || 50,
          offset: params.offset || 0,
          where: params.where || [],
          orderBy: params.orderBy || 'dateStart',
          order: params.order || 'asc'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch tasks:', error.message);
      throw error;
    }
  }

  async createTask(taskData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/Task`, taskData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create task:', error.message);
      throw error;
    }
  }

  async updateTask(taskId, taskData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.put(`${this.baseURL}/api/v1/Task/${taskId}`, taskData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update task:', error.message);
      throw error;
    }
  }

  // Meeting Management
  async getMeetings(params = {}) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/Meeting`, {
        headers,
        params: {
          maxSize: params.limit || 50,
          offset: params.offset || 0,
          where: params.where || [],
          orderBy: params.orderBy || 'dateStart',
          order: params.order || 'asc'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch meetings:', error.message);
      throw error;
    }
  }

  async createMeeting(meetingData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/Meeting`, meetingData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create meeting:', error.message);
      throw error;
    }
  }

  // Email Management
  async getEmails(params = {}) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/Email`, {
        headers,
        params: {
          maxSize: params.limit || 50,
          offset: params.offset || 0,
          where: params.where || [],
          orderBy: params.orderBy || 'dateSent',
          order: params.order || 'desc'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch emails:', error.message);
      throw error;
    }
  }

  async sendEmail(emailData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/Email`, {
        ...emailData,
        status: 'Sending'
      }, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to send email:', error.message);
      throw error;
    }
  }

  // Document Management
  async getDocuments(params = {}) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/Document`, {
        headers,
        params: {
          maxSize: params.limit || 50,
          offset: params.offset || 0,
          where: params.where || [],
          orderBy: params.orderBy || 'createdAt',
          order: params.order || 'desc'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch documents:', error.message);
      throw error;
    }
  }

  async uploadDocument(documentData, fileBuffer) {
    try {
      const headers = this.getAuthHeaders();
      const formData = new FormData();
      formData.append('file', fileBuffer, documentData.name);
      formData.append('name', documentData.name);
      formData.append('type', documentData.type || 'Document');

      const response = await axios.post(`${this.baseURL}/api/v1/Document`, formData, {
        headers: {
          ...headers,
          'Content-Type': 'multipart/form-data'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to upload document:', error.message);
      throw error;
    }
  }

  // Campaign Management
  async getCampaigns(params = {}) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/Campaign`, {
        headers,
        params: {
          maxSize: params.limit || 50,
          offset: params.offset || 0,
          where: params.where || [],
          orderBy: params.orderBy || 'createdAt',
          order: params.order || 'desc'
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
      const headers = this.getAuthHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/Campaign`, campaignData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create campaign:', error.message);
      throw error;
    }
  }

  // Target List Management
  async getTargetLists(params = {}) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/TargetList`, {
        headers,
        params: {
          maxSize: params.limit || 50,
          offset: params.offset || 0,
          where: params.where || [],
          orderBy: params.orderBy || 'createdAt',
          order: params.order || 'desc'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch target lists:', error.message);
      throw error;
    }
  }

  async createTargetList(targetListData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/TargetList`, targetListData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create target list:', error.message);
      throw error;
    }
  }

  // Case Management
  async getCases(params = {}) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/Case`, {
        headers,
        params: {
          maxSize: params.limit || 50,
          offset: params.offset || 0,
          where: params.where || [],
          orderBy: params.orderBy || 'createdAt',
          order: params.order || 'desc'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch cases:', error.message);
      throw error;
    }
  }

  async createCase(caseData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/Case`, caseData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create case:', error.message);
      throw error;
    }
  }

  // Knowledge Base
  async getKnowledgeBaseArticles(params = {}) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/KnowledgeBaseArticle`, {
        headers,
        params: {
          maxSize: params.limit || 50,
          offset: params.offset || 0,
          where: params.where || [],
          orderBy: params.orderBy || 'createdAt',
          order: params.order || 'desc'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch knowledge base articles:', error.message);
      throw error;
    }
  }

  async createKnowledgeBaseArticle(articleData) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/KnowledgeBaseArticle`, articleData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create knowledge base article:', error.message);
      throw error;
    }
  }

  // Reports and Analytics
  async getReports() {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/Report`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch reports:', error.message);
      throw error;
    }
  }

  async runReport(reportId, params = {}) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/Report/${reportId}/run`, {
        headers,
        params
      });
      return response.data;
    } catch (error) {
      console.error('Failed to run report:', error.message);
      throw error;
    }
  }

  // Dashboard Analytics
  async getDashboardData() {
    try {
      const [accounts, contacts, leads, opportunities, tasks] = await Promise.all([
        this.getAccounts({ limit: 10 }),
        this.getContacts({ limit: 10 }),
        this.getLeads({ limit: 10 }),
        this.getOpportunities({ limit: 10 }),
        this.getTasks({ limit: 10 })
      ]);

      return {
        summary: {
          totalAccounts: accounts.total || 0,
          totalContacts: contacts.total || 0,
          totalLeads: leads.total || 0,
          totalOpportunities: opportunities.total || 0,
          totalTasks: tasks.total || 0
        },
        recentAccounts: accounts.list || [],
        recentContacts: contacts.list || [],
        recentLeads: leads.list || [],
        recentOpportunities: opportunities.list || [],
        recentTasks: tasks.list || []
      };
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error.message);
      throw error;
    }
  }

  // Utility Methods
  async healthCheck() {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/App/user`, { headers });
      return { status: 'healthy', data: response.data };
    } catch (error) {
      return { status: 'unhealthy', error: error.message };
    }
  }

  async getMetadata(entityType) {
    try {
      const headers = this.getAuthHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/Metadata`, {
        headers,
        params: { entityType }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch metadata:', error.message);
      throw error;
    }
  }

  // Health check method
  async getHealth() {
    try {
      return {
        service: 'EspoCRM',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        baseURL: this.baseURL,
        authenticated: !!this.apiKey
      };
    } catch (error) {
      return {
        service: 'EspoCRM',
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error.message
      };
    }
  }
}

module.exports = EspoCRMService;
