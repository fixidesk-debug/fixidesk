import axios, { AxiosInstance, AxiosResponse } from 'axios';

export interface ChatwootConversation {
  id: number;
  display_id: number;
  status: 'open' | 'resolved' | 'pending';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  created_at: string;
  updated_at: string;
  last_activity_at: string;
  contact: ChatwootContact;
  assignee?: ChatwootAgent;
  inbox: ChatwootInbox;
  unread_count: number;
  last_message?: ChatwootMessage;
  labels?: string[];
  team?: { id: number; name: string };
}

export interface ChatwootMessage {
  id: number;
  content: string;
  message_type: 'incoming' | 'outgoing' | 'activity';
  content_type: 'text' | 'input_select' | 'cards' | 'form' | 'article';
  private: boolean;
  status: 'sent' | 'delivered' | 'read' | 'failed';
  created_at: string;
  updated_at: string;
  sender?: ChatwootAgent | ChatwootContact;
  attachments: ChatwootAttachment[];
  conversation_id: number;
}

export interface ChatwootContact {
  id: number;
  name: string;
  email?: string;
  phone_number?: string;
  avatar_url?: string;
  additional_attributes: Record<string, any>;
}

export interface ChatwootAgent {
  id: number;
  name: string;
  email: string;
  avatar_url?: string;
}

export interface ChatwootInbox {
  id: number;
  name: string;
  channel_type: string;
  avatar_url?: string;
}

export interface ChatwootAttachment {
  id: number;
  file_type: string;
  file_url: string;
  file_name: string;
  file_size: number;
}

export interface ConversationFilters {
  status?: string;
  priority?: string;
  assignee_id?: number;
  inbox_id?: number;
  team_id?: number;
  labels?: string[];
  q?: string;
}

export interface CreateMessageRequest {
  content: string;
  message_type: 'incoming' | 'outgoing';
  private?: boolean;
  content_type?: 'text' | 'input_select' | 'cards' | 'form';
  content_attributes?: any;
}

export interface MessageCreateData {
  content: string;
  message_type: 'outgoing' | 'incoming';
  content_type?: string;
  private?: boolean;
  attachments?: File[];
}

class ChatwootService {
  private api: AxiosInstance;
  private tenantId: string | null = null;

  constructor(baseURL: string = 'http://localhost:3000') {
    this.api = axios.create({
      baseURL: `${baseURL}/api/v1/fixidesk`,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Add request interceptor to include tenant ID
    this.api.interceptors.request.use((config) => {
      if (this.tenantId) {
        config.headers['X-Tenant-ID'] = this.tenantId;
      }
      
      // Add auth token if available
      const token = localStorage.getItem('auth_token');
      if (token) {
        config.headers['Authorization'] = `Bearer ${token}`;
      }
      
      return config;
    });

    // Add response interceptor for error handling
    this.api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          // Handle unauthorized access
          localStorage.removeItem('auth_token');
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    );
  }

  setTenant(tenantId: string) {
    this.tenantId = tenantId;
  }

  setAuthToken(token: string) {
    localStorage.setItem('auth_token', token);
  }

  // Conversations API
  async getConversations(filters: ConversationFilters = {}): Promise<{
    conversations: ChatwootConversation[];
    meta: any;
  }> {
    const response = await this.api.get('/conversations', { params: filters });
    return response.data;
  }

  async getConversation(id: number): Promise<{
    conversation: ChatwootConversation;
    messages: ChatwootMessage[];
  }> {
    const response = await this.api.get(`/conversations/${id}`);
    return response.data;
  }

  async createConversation(data: {
    contact_id: number;
    inbox_id: number;
    assignee_id?: number;
    status?: string;
    priority?: string;
  }): Promise<{ conversation: ChatwootConversation }> {
    const response = await this.api.post('/conversations', { conversation: data });
    return response.data;
  }

  async updateConversation(id: number, data: Partial<ChatwootConversation>): Promise<{
    conversation: ChatwootConversation;
  }> {
    const response = await this.api.patch(`/conversations/${id}`, { conversation: data });
    return response.data;
  }

  async toggleConversationStatus(id: number): Promise<{
    conversation: ChatwootConversation;
    message: string;
  }> {
    const response = await this.api.patch(`/conversations/${id}/toggle_status`);
    return response.data;
  }

  async assignAgent(conversationId: number, agentId: number): Promise<{
    conversation: ChatwootConversation;
    message: string;
  }> {
    const response = await this.api.patch(`/conversations/${conversationId}/assign_agent`, {
      agent_id: agentId,
    });
    return response.data;
  }

  async bulkAction(conversationIds: number[], action: string, agentId?: number): Promise<{
    message: string;
    count: number;
  }> {
    const response = await this.api.patch('/conversations/bulk_action', {
      conversation_ids: conversationIds,
      action,
      agent_id: agentId,
    });
    return response.data;
  }

  // Messages API
  async getMessages(conversationId: number, page = 1, perPage = 50): Promise<{
    messages: ChatwootMessage[];
    meta: any;
  }> {
    const response = await this.api.get(`/conversations/${conversationId}/messages`, {
      params: { page, per_page: perPage },
    });
    return response.data;
  }

  async createMessage(conversationId: number, data: MessageCreateData): Promise<{
    message: ChatwootMessage;
  }> {
    const formData = new FormData();
    formData.append('message[content]', data.content);
    formData.append('message[message_type]', data.message_type);
    
    if (data.content_type) {
      formData.append('message[content_type]', data.content_type);
    }
    
    if (data.private !== undefined) {
      formData.append('message[private]', data.private.toString());
    }

    // Handle file attachments
    if (data.attachments && data.attachments.length > 0) {
      data.attachments.forEach((file, index) => {
        formData.append(`message[attachments_attributes][${index}][file]`, file);
      });
    }

    const response = await this.api.post(`/conversations/${conversationId}/messages`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    // Mark messages as read
    await this.markMessagesAsRead(conversationId);
    return response.data;
  }

  async markMessagesAsRead(conversationId: number): Promise<void> {
    await this.api.post(`/conversations/${conversationId}/messages/read`);
  }

  async sendPrivateNote(conversationId: number, content: string): Promise<{
    message: ChatwootMessage;
  }> {
    const response = await this.api.post(`/conversations/${conversationId}/messages/send_private_note`, {
      content,
    });
    return response.data;
  }

  async uploadAttachment(conversationId: number, file: File): Promise<{
    attachment: ChatwootAttachment;
  }> {
    const formData = new FormData();
    formData.append('attachment[file]', file);

    const response = await this.api.post(
      `/conversations/${conversationId}/messages/upload_attachment`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  }

  // Contacts API
  async getContacts(search?: string): Promise<ChatwootContact[]> {
    const response = await this.api.get('/contacts', {
      params: search ? { search } : {},
    });
    return response.data.contacts || response.data;
  }

  async getContact(id: number): Promise<ChatwootContact> {
    const response = await this.api.get(`/contacts/${id}`);
    return response.data.contact || response.data;
  }

  async createContact(data: Partial<ChatwootContact>): Promise<ChatwootContact> {
    const response = await this.api.post('/contacts', { contact: data });
    return response.data.contact || response.data;
  }

  // Agents API
  async getAgents(): Promise<ChatwootAgent[]> {
    const response = await this.api.get('/agents');
    return response.data.agents || response.data;
  }

  // Inboxes API
  async getInboxes(): Promise<ChatwootInbox[]> {
    const response = await this.api.get('/inboxes');
    return response.data.inboxes || response.data;
  }

  // Labels API
  async getLabels(): Promise<string[]> {
    const response = await this.api.get('/labels');
    return response.data.labels || response.data;
  }

  // Canned Responses API
  async getCannedResponses(): Promise<any[]> {
    const response = await this.api.get('/canned_responses');
    return response.data.canned_responses || response.data;
  }

  // Real-time events
  async getEvents(): Promise<any[]> {
    const response = await this.api.get('/events');
    return response.data.events || response.data;
  }

  // Analytics/Reports
  async getConversationReports(params: any = {}): Promise<any> {
    const response = await this.api.get('/reports/conversations', { params });
    return response.data;
  }

  async getAgentReports(params: any = {}): Promise<any> {
    const response = await this.api.get('/reports/agents', { params });
    return response.data;
  }

  async getInboxReports(params: any = {}): Promise<any> {
    const response = await this.api.get('/reports/inboxes', { params });
    return response.data;
  }
}

// Create singleton instance
const chatwootService = new ChatwootService(
  process.env.REACT_APP_CHATWOOT_URL || 'http://localhost:3000'
);

export default chatwootService;
