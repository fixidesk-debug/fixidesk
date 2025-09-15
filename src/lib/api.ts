import axios from 'axios';
import { supabase } from '@/integrations/supabase/client';

// API Configuration - Native Server Deployment
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3217';
const CRM_BASE_URL = import.meta.env.VITE_CRM_URL || 'http://localhost:8083';
const MARKETING_BASE_URL = import.meta.env.VITE_MARKETING_URL || 'http://localhost:8084';
const CHAT_BASE_URL = import.meta.env.VITE_CHAT_URL || 'http://localhost:3000';
const AI_ORCHESTRATOR_URL = import.meta.env.VITE_AI_ORCHESTRATOR_URL || 'http://localhost:8787';
const AUTOMATION_BASE_URL = import.meta.env.VITE_AUTOMATION_URL || 'http://localhost:3001';
const WEBSOCKET_URL = import.meta.env.VITE_WEBSOCKET_URL || 'ws://localhost:8888/ws';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Create separate API clients for different services
export const crmApi = axios.create({
  baseURL: CRM_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const marketingApi = axios.create({
  baseURL: MARKETING_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const chatApi = axios.create({
  baseURL: CHAT_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const aiOrchestratorApi = axios.create({
  baseURL: AI_ORCHESTRATOR_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const automationApi = axios.create({
  baseURL: AUTOMATION_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Auth interceptor function
const addAuthInterceptor = (apiClient: typeof api) => {
  apiClient.interceptors.request.use(async (config) => {
    let token = localStorage.getItem('auth_token') || '';
    try {
      if (!token) {
        const { data } = await supabase.auth.getSession();
        token = data.session?.access_token || '';
      }
    } catch (e) {
      // No session available; proceed without token
    }

    if (token) {
      const mergedHeaders = {
        ...(config.headers || {}),
        Authorization: `Bearer ${token}`,
      } as unknown;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      config.headers = mergedHeaders as any;
    }
    return config;
  });
};

// Add auth interceptors to all API clients
addAuthInterceptor(api);
addAuthInterceptor(crmApi);
addAuthInterceptor(marketingApi);
addAuthInterceptor(chatApi);
addAuthInterceptor(aiOrchestratorApi);
addAuthInterceptor(automationApi);

// Response interceptor function
const addResponseInterceptor = (apiClient: typeof api) => {
  apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401) {
        localStorage.removeItem('auth_token');
        window.location.href = '/login';
      }
      return Promise.reject(error);
    }
  );
};

// Add response interceptors to all API clients
addResponseInterceptor(api);
addResponseInterceptor(crmApi);
addResponseInterceptor(marketingApi);
addResponseInterceptor(chatApi);
addResponseInterceptor(aiOrchestratorApi);
addResponseInterceptor(automationApi);

// API Services
export type TicketsListParams = {
  status?: string;
  priority?: string;
  page?: number;
  limit?: number;
};

// DTOs
export type TicketDTO = {
  id: string;
  title?: string;
  subject?: string;
  status?: string;
  priority?: string;
  customer_email?: string;
  updated_at?: string;
  created_at?: string;
  customer_first_name?: string;
  customer_last_name?: string;
  customer_phone?: string;
  customer_company?: string;
  agent_first_name?: string;
  agent_last_name?: string;
  category_name?: string;
  category_color?: string;
  organization_name?: string;
};

export type TicketMessageDTO = {
  id: string;
  ticket_id: string;
  org_id?: string;
  user_id?: string;
  role?: string;
  content: string;
  created_at?: string;
};

export type TicketListResponse = {
  tickets: TicketDTO[];
  total?: number;
};

export type TicketGetResponse = {
  ticket: TicketDTO;
  messages: TicketMessageDTO[];
};

export type CategoryDTO = {
  id: string;
  name: string;
  color?: string;
};
export type CategoriesResponse = { categories: CategoryDTO[] };
export const authApi = {
  login: (credentials: { email: string; password: string }) =>
    api.post('/auth/login', credentials),
  
  register: (data: { name: string; email: string; password: string; company: string }) =>
    api.post('/auth/register', data),
  
  forgotPassword: (email: string) =>
    api.post('/auth/forgot-password', { email }),
  
  me: () => api.get('/auth/me'),
};

export const ticketsApi = {
  list: (params?: TicketsListParams) =>
    api.get<TicketListResponse>('/tickets', { params }),
  
  get: (id: string) => api.get<TicketGetResponse>(`/tickets/${id}`),
  
  create: (data: { subject: string; description: string; priority: string }) =>
    api.post<TicketDTO>('/tickets', data),
  
  update: (id: string, data: Partial<{ status: string; priority: string; assignee: string }>) =>
    api.patch<TicketDTO>(`/tickets/${id}`, data),
  
  addMessage: (id: string, content: string) =>
    api.post<{ queued: boolean; message: TicketMessageDTO }>(`/tickets/${id}/messages`, { content }),
  
  categories: () => api.get<CategoriesResponse>('/ticket-categories')
};

export const analyticsApi = {
  overview: () => api.get<{
    tickets_total: number;
    calls_total: number;
    ai_usage_today: number;
    crm_leads_total: number;
  }>('/analytics/overview'),
  tickets: (period: string) => api.get<{
    period: string;
    series: Array<{ date: string; opened: number; resolved: number }>;
  }>(`/analytics/tickets?period=${period}`),
  calls: (period: string) => api.get<{
    period: string;
    series: Array<{ date: string; total: number; success_rate: number }>;
  }>(`/analytics/calls?period=${period}`),
};

export const settingsApi = {
  profile: {
    get: () => api.get<{ id?: string; first_name?: string; last_name?: string; email?: string; org_id?: string }>(
      '/settings/profile'
    ),
    update: (data: { name: string; email: string }) =>
      api.patch<{ ok: boolean; profile?: { id: string; first_name?: string; last_name?: string; email?: string } }>(
        '/settings/profile',
        data
      ),
  },
  
  company: {
    get: () => api.get<{ name?: string; domain?: string; logo?: string }>('/settings/company'),
    update: (data: { name: string; domain: string; logo?: string }) =>
      api.patch<{ ok: boolean; company?: { name?: string; domain?: string; logo?: string } }>(
        '/settings/company',
        data
      ),
  },
  
  integrations: {
    get: () => api.get<Record<string, { enabled: boolean }>>('/settings/integrations'),
    toggle: (integration: string, enabled: boolean) =>
      api.patch<{ ok: boolean }>(`/settings/integrations/${integration}`, { enabled }),
  },
  
  billing: {
    get: () => api.get<{ plan: string; next_invoice?: string; usage?: Record<string, unknown> }>(
      '/settings/billing'
    ),
    updatePlan: (plan: string) =>
      api.post<{ ok: boolean; plan: string }>('/settings/billing/plan', { plan }),
  },
};

// AI API
export const aiApi = {
  ask: (prompt: string, context?: unknown) =>
    api.post('/ai/ask', { prompt, context }),
  streamUrl: () => `${API_BASE_URL}/ai/stream`,
};

// Automations (Activepieces) API
export const automationsApi = {
  listFlows: () => api.get<Array<{ id: string; name?: string; displayName?: string }>>(
    '/automations/flows'
  ),
  startFlow: (id: string) => api.post<{ ok?: boolean; id?: string }>(`/automations/flows/${id}/start`),
  stopFlow: (id: string) => api.post<{ ok?: boolean; id?: string }>(`/automations/flows/${id}/stop`),
  listExecutions: () => api.get<Array<{ id?: string; executionId?: string; status?: string; state?: string; startedAt?: string; startTime?: string }>>(
    '/automations/executions'
  ),
};

// CRM API
export const crmService = {
  contacts: {
    list: () => crmApi.get('/api/contacts'),
    get: (id: string) => crmApi.get(`/api/contacts/${id}`),
    create: (data: any) => crmApi.post('/api/contacts', data),
    update: (id: string, data: any) => crmApi.patch(`/api/contacts/${id}`, data),
    delete: (id: string) => crmApi.delete(`/api/contacts/${id}`),
  },
  leads: {
    list: () => crmApi.get('/api/leads'),
    get: (id: string) => crmApi.get(`/api/leads/${id}`),
    create: (data: any) => crmApi.post('/api/leads', data),
    update: (id: string, data: any) => crmApi.patch(`/api/leads/${id}`, data),
  },
  opportunities: {
    list: () => crmApi.get('/api/opportunities'),
    get: (id: string) => crmApi.get(`/api/opportunities/${id}`),
    create: (data: any) => crmApi.post('/api/opportunities', data),
    update: (id: string, data: any) => crmApi.patch(`/api/opportunities/${id}`, data),
  },
};

// Marketing API
export const marketingService = {
  campaigns: {
    list: () => marketingApi.get('/api/campaigns'),
    get: (id: string) => marketingApi.get(`/api/campaigns/${id}`),
    create: (data: any) => marketingApi.post('/api/campaigns', data),
    update: (id: string, data: any) => marketingApi.patch(`/api/campaigns/${id}`, data),
    delete: (id: string) => marketingApi.delete(`/api/campaigns/${id}`),
  },
  contacts: {
    list: () => marketingApi.get('/api/contacts'),
    get: (id: string) => marketingApi.get(`/api/contacts/${id}`),
    create: (data: any) => marketingApi.post('/api/contacts', data),
    update: (id: string, data: any) => marketingApi.patch(`/api/contacts/${id}`, data),
  },
  emails: {
    list: () => marketingApi.get('/api/emails'),
    send: (data: any) => marketingApi.post('/api/emails/send', data),
  },
};

// Chat API
export const chatService = {
  conversations: {
    list: () => chatApi.get('/api/v1/accounts/1/conversations'),
    get: (id: string) => chatApi.get(`/api/v1/accounts/1/conversations/${id}`),
    create: (data: any) => chatApi.post('/api/v1/accounts/1/conversations', data),
  },
  messages: {
    list: (conversationId: string) => chatApi.get(`/api/v1/accounts/1/conversations/${conversationId}/messages`),
    send: (conversationId: string, data: any) => chatApi.post(`/api/v1/accounts/1/conversations/${conversationId}/messages`, data),
  },
  contacts: {
    list: () => chatApi.get('/api/v1/accounts/1/contacts'),
    get: (id: string) => chatApi.get(`/api/v1/accounts/1/contacts/${id}`),
    create: (data: any) => chatApi.post('/api/v1/accounts/1/contacts', data),
  },
  getStats: () => chatApi.get('/api/v1/accounts/1/reports/conversations'),
  getAgents: () => chatApi.get('/api/v1/accounts/1/agents'),
};

// AI Orchestrator API
export const aiOrchestratorService = {
  analyze: (data: any) => aiOrchestratorApi.post('/analyze', data),
  suggest: (data: any) => aiOrchestratorApi.post('/suggest-reply', data),
  escalate: (data: any) => aiOrchestratorApi.post('/escalate', data),
  workflow: {
    trigger: (workflowId: string, data: any) => aiOrchestratorApi.post(`/workflow/${workflowId}/trigger`, data),
    status: (workflowId: string) => aiOrchestratorApi.get(`/workflow/${workflowId}/status`),
  },
  analytics: {
    getSystemAnalytics: () => aiOrchestratorApi.get('/analytics'),
    getTenantAnalytics: (tenantId: string, timeRange = '30d') => 
      aiOrchestratorApi.get(`/analytics/${tenantId}?timeRange=${timeRange}`),
    getAIPerformance: (tenantId: string, timeRange = '30d') => 
      aiOrchestratorApi.get(`/api/unified/ai-performance/${tenantId}?timeRange=${timeRange}`),
    getCRMAnalytics: (tenantId: string) => 
      aiOrchestratorApi.get(`/api/unified/crm-analytics/${tenantId}`),
    getMarketingAnalytics: (tenantId: string) => 
      aiOrchestratorApi.get(`/api/unified/marketing-analytics/${tenantId}`),
    getRealtimeMetrics: (tenantId: string) => 
      aiOrchestratorApi.get(`/api/unified/realtime-metrics/${tenantId}`),
  },
};

// Automation API
export const automationService = {
  workflows: {
    list: () => automationApi.get('/api/workflows'),
    get: (id: string) => automationApi.get(`/api/workflows/${id}`),
    create: (data: any) => automationApi.post('/api/workflows', data),
    update: (id: string, data: any) => automationApi.patch(`/api/workflows/${id}`, data),
    trigger: (id: string, data: any) => automationApi.post(`/api/workflows/${id}/trigger`, data),
  },
  executions: {
    list: () => automationApi.get('/api/executions'),
    get: (id: string) => automationApi.get(`/api/executions/${id}`),
  },
};

// Dashboard API
export const dashboardApi = {
  recentActivity: () => api.get<{ activities: Array<{ id: string; type: 'ticket' | 'call' | 'chat'; title: string; description: string; created_at: string; priority: 'low' | 'medium' | 'high'; }> }>(
    '/dashboard/recent-activity'
  ),
  teamMembers: () => api.get<{ members: Array<{ id: string; first_name: string; last_name: string; is_active?: boolean; last_login?: string; }> }>(
    '/dashboard/team-members'
  ),
};

// WebSocket connection
export class WebSocketService {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectInterval = 5000;

  connect(): Promise<WebSocket> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(WEBSOCKET_URL);
        
        this.ws.onopen = () => {
          console.log('WebSocket connected');
          this.reconnectAttempts = 0;
          resolve(this.ws!);
        };
        
        this.ws.onclose = () => {
          console.log('WebSocket disconnected');
          this.handleReconnect();
        };
        
        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          reject(error);
        };
      } catch (error) {
        reject(error);
      }
    });
  }
  
  private handleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      setTimeout(() => {
        console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
        this.connect();
      }, this.reconnectInterval);
    }
  }
  
  send(data: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }
  
  onMessage(callback: (data: any) => void) {
    if (this.ws) {
      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          callback(data);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };
    }
  }
  
  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export const websocketService = new WebSocketService();