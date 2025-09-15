const axios = require('axios');

class ChatwootService {
  constructor() {
    this.baseURL = process.env.CHATWOOT_URL || 'http://chatwoot:3000';
    this.apiToken = process.env.CHATWOOT_API_TOKEN || '';
    this.accountId = process.env.CHATWOOT_ACCOUNT_ID || '1';
  }

  getHeaders() {
    return {
      'api_access_token': this.apiToken,
      'Content-Type': 'application/json'
    };
  }

  // Account Management
  async getAccountDetails() {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch account details:', error.message);
      throw error;
    }
  }

  async updateAccount(accountData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.patch(`${this.baseURL}/api/v1/accounts/${this.accountId}`, accountData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update account:', error.message);
      throw error;
    }
  }

  // Agent Management
  async getAgents() {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}/agents`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch agents:', error.message);
      throw error;
    }
  }

  async createAgent(agentData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/accounts/${this.accountId}/agents`, agentData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create agent:', error.message);
      throw error;
    }
  }

  async updateAgent(agentId, agentData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.patch(`${this.baseURL}/api/v1/accounts/${this.accountId}/agents/${agentId}`, agentData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update agent:', error.message);
      throw error;
    }
  }

  async deleteAgent(agentId) {
    try {
      const headers = this.getHeaders();
      const response = await axios.delete(`${this.baseURL}/api/v1/accounts/${this.accountId}/agents/${agentId}`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to delete agent:', error.message);
      throw error;
    }
  }

  // Inbox Management
  async getInboxes() {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}/inboxes`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch inboxes:', error.message);
      throw error;
    }
  }

  async createInbox(inboxData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/accounts/${this.accountId}/inboxes`, inboxData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create inbox:', error.message);
      throw error;
    }
  }

  async updateInbox(inboxId, inboxData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.patch(`${this.baseURL}/api/v1/accounts/${this.accountId}/inboxes/${inboxId}`, inboxData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update inbox:', error.message);
      throw error;
    }
  }

  async deleteInbox(inboxId) {
    try {
      const headers = this.getHeaders();
      const response = await axios.delete(`${this.baseURL}/api/v1/accounts/${this.accountId}/inboxes/${inboxId}`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to delete inbox:', error.message);
      throw error;
    }
  }

  // Conversation Management
  async getConversations(params = {}) {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}/conversations`, {
        headers,
        params: {
          status: params.status || 'open',
          assignee_type: params.assignee_type || 'all',
          page: params.page || 1,
          inbox_id: params.inbox_id || null,
          team_id: params.team_id || null,
          labels: params.labels || []
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch conversations:', error.message);
      throw error;
    }
  }

  async getConversation(conversationId) {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}/conversations/${conversationId}`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch conversation:', error.message);
      throw error;
    }
  }

  async updateConversation(conversationId, conversationData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.patch(`${this.baseURL}/api/v1/accounts/${this.accountId}/conversations/${conversationId}`, conversationData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update conversation:', error.message);
      throw error;
    }
  }

  async assignConversation(conversationId, agentId) {
    try {
      const headers = this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/accounts/${this.accountId}/conversations/${conversationId}/assignments`, {
        assignee_id: agentId
      }, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to assign conversation:', error.message);
      throw error;
    }
  }

  async toggleConversationStatus(conversationId, status = 'resolved') {
    try {
      const headers = this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/accounts/${this.accountId}/conversations/${conversationId}/toggle_status`, {
        status
      }, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to toggle conversation status:', error.message);
      throw error;
    }
  }

  // Message Management
  async getMessages(conversationId) {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}/conversations/${conversationId}/messages`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch messages:', error.message);
      throw error;
    }
  }

  async createMessage(conversationId, messageData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/accounts/${this.accountId}/conversations/${conversationId}/messages`, messageData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create message:', error.message);
      throw error;
    }
  }

  async deleteMessage(conversationId, messageId) {
    try {
      const headers = this.getHeaders();
      const response = await axios.delete(`${this.baseURL}/api/v1/accounts/${this.accountId}/conversations/${conversationId}/messages/${messageId}`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to delete message:', error.message);
      throw error;
    }
  }

  // Contact Management
  async getContacts(params = {}) {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}/contacts`, {
        headers,
        params: {
          page: params.page || 1,
          sort: params.sort || 'name'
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
      const headers = this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/accounts/${this.accountId}/contacts`, contactData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create contact:', error.message);
      throw error;
    }
  }

  async updateContact(contactId, contactData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.patch(`${this.baseURL}/api/v1/accounts/${this.accountId}/contacts/${contactId}`, contactData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update contact:', error.message);
      throw error;
    }
  }

  async deleteContact(contactId) {
    try {
      const headers = this.getHeaders();
      const response = await axios.delete(`${this.baseURL}/api/v1/accounts/${this.accountId}/contacts/${contactId}`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to delete contact:', error.message);
      throw error;
    }
  }

  async getContactConversations(contactId) {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}/contacts/${contactId}/conversations`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch contact conversations:', error.message);
      throw error;
    }
  }

  // Team Management
  async getTeams() {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}/teams`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch teams:', error.message);
      throw error;
    }
  }

  async createTeam(teamData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/accounts/${this.accountId}/teams`, teamData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create team:', error.message);
      throw error;
    }
  }

  async updateTeam(teamId, teamData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.patch(`${this.baseURL}/api/v1/accounts/${this.accountId}/teams/${teamId}`, teamData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update team:', error.message);
      throw error;
    }
  }

  async deleteTeam(teamId) {
    try {
      const headers = this.getHeaders();
      const response = await axios.delete(`${this.baseURL}/api/v1/accounts/${this.accountId}/teams/${teamId}`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to delete team:', error.message);
      throw error;
    }
  }

  // Label Management
  async getLabels() {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}/labels`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch labels:', error.message);
      throw error;
    }
  }

  async createLabel(labelData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/accounts/${this.accountId}/labels`, labelData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create label:', error.message);
      throw error;
    }
  }

  async updateLabel(labelId, labelData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.patch(`${this.baseURL}/api/v1/accounts/${this.accountId}/labels/${labelId}`, labelData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update label:', error.message);
      throw error;
    }
  }

  async deleteLabel(labelId) {
    try {
      const headers = this.getHeaders();
      const response = await axios.delete(`${this.baseURL}/api/v1/accounts/${this.accountId}/labels/${labelId}`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to delete label:', error.message);
      throw error;
    }
  }

  // Canned Response Management
  async getCannedResponses() {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}/canned_responses`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch canned responses:', error.message);
      throw error;
    }
  }

  async createCannedResponse(cannedResponseData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/accounts/${this.accountId}/canned_responses`, cannedResponseData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create canned response:', error.message);
      throw error;
    }
  }

  async updateCannedResponse(cannedResponseId, cannedResponseData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.patch(`${this.baseURL}/api/v1/accounts/${this.accountId}/canned_responses/${cannedResponseId}`, cannedResponseData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update canned response:', error.message);
      throw error;
    }
  }

  async deleteCannedResponse(cannedResponseId) {
    try {
      const headers = this.getHeaders();
      const response = await axios.delete(`${this.baseURL}/api/v1/accounts/${this.accountId}/canned_responses/${cannedResponseId}`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to delete canned response:', error.message);
      throw error;
    }
  }

  // Automation Rules
  async getAutomationRules() {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}/automation_rules`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch automation rules:', error.message);
      throw error;
    }
  }

  async createAutomationRule(ruleData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/accounts/${this.accountId}/automation_rules`, ruleData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create automation rule:', error.message);
      throw error;
    }
  }

  async updateAutomationRule(ruleId, ruleData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.patch(`${this.baseURL}/api/v1/accounts/${this.accountId}/automation_rules/${ruleId}`, ruleData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update automation rule:', error.message);
      throw error;
    }
  }

  async deleteAutomationRule(ruleId) {
    try {
      const headers = this.getHeaders();
      const response = await axios.delete(`${this.baseURL}/api/v1/accounts/${this.accountId}/automation_rules/${ruleId}`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to delete automation rule:', error.message);
      throw error;
    }
  }

  // Reports and Analytics
  async getAccountReports(params = {}) {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v2/accounts/${this.accountId}/reports`, {
        headers,
        params: {
          metric: params.metric || 'conversations_count',
          type: params.type || 'account',
          since: params.since || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          until: params.until || new Date().toISOString()
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch account reports:', error.message);
      throw error;
    }
  }

  async getAgentReports(params = {}) {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v2/accounts/${this.accountId}/reports/agents`, {
        headers,
        params: {
          since: params.since || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          until: params.until || new Date().toISOString()
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch agent reports:', error.message);
      throw error;
    }
  }

  async getInboxReports(params = {}) {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v2/accounts/${this.accountId}/reports/inboxes`, {
        headers,
        params: {
          since: params.since || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          until: params.until || new Date().toISOString()
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch inbox reports:', error.message);
      throw error;
    }
  }

  async getLabelReports(params = {}) {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v2/accounts/${this.accountId}/reports/labels`, {
        headers,
        params: {
          since: params.since || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          until: params.until || new Date().toISOString()
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch label reports:', error.message);
      throw error;
    }
  }

  async getTeamReports(params = {}) {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v2/accounts/${this.accountId}/reports/teams`, {
        headers,
        params: {
          since: params.since || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          until: params.until || new Date().toISOString()
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch team reports:', error.message);
      throw error;
    }
  }

  // CSAT (Customer Satisfaction) Surveys
  async getCSATReports(params = {}) {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v2/accounts/${this.accountId}/reports/csat`, {
        headers,
        params: {
          since: params.since || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          until: params.until || new Date().toISOString()
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch CSAT reports:', error.message);
      throw error;
    }
  }

  // Dashboard Analytics
  async getDashboardData() {
    try {
      const [conversations, agents, inboxes, contacts, reports] = await Promise.all([
        this.getConversations({ status: 'open' }),
        this.getAgents(),
        this.getInboxes(),
        this.getContacts(),
        this.getAccountReports()
      ]);

      return {
        summary: {
          openConversations: conversations.data?.meta?.count || 0,
          totalAgents: agents.length || 0,
          totalInboxes: inboxes.length || 0,
          totalContacts: contacts.meta?.count || 0
        },
        recentConversations: conversations.data?.payload || [],
        agents: agents || [],
        inboxes: inboxes || [],
        reports: reports || {}
      };
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error.message);
      throw error;
    }
  }

  // Utility Methods
  async healthCheck() {
    try {
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}`);
      return { status: 'healthy', data: response.data };
    } catch (error) {
      return { status: 'unhealthy', error: error.message };
    }
  }

  // Webhook Management
  async createWebhook(webhookData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.post(`${this.baseURL}/api/v1/accounts/${this.accountId}/webhooks`, webhookData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to create webhook:', error.message);
      throw error;
    }
  }

  async getWebhooks() {
    try {
      const headers = this.getHeaders();
      const response = await axios.get(`${this.baseURL}/api/v1/accounts/${this.accountId}/webhooks`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch webhooks:', error.message);
      throw error;
    }
  }

  async updateWebhook(webhookId, webhookData) {
    try {
      const headers = this.getHeaders();
      const response = await axios.patch(`${this.baseURL}/api/v1/accounts/${this.accountId}/webhooks/${webhookId}`, webhookData, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to update webhook:', error.message);
      throw error;
    }
  }

  async deleteWebhook(webhookId) {
    try {
      const headers = this.getHeaders();
      const response = await axios.delete(`${this.baseURL}/api/v1/accounts/${this.accountId}/webhooks/${webhookId}`, { headers });
      return response.data;
    } catch (error) {
      console.error('Failed to delete webhook:', error.message);
      throw error;
    }
  }

  // Health check method
  async getHealth() {
    try {
      return {
        service: 'Chatwoot',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        baseURL: this.baseURL,
        authenticated: !!this.apiAccessToken
      };
    } catch (error) {
      return {
        service: 'Chatwoot',
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error.message
      };
    }
  }
}

module.exports = ChatwootService;
