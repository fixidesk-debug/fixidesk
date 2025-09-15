import { supabase } from '../integrations/supabase/client';

const CRM_SERVICE_URL = import.meta.env.VITE_CRM_SERVICE_URL || 'http://localhost:8083';

export interface Contact {
  id: string;
  name: string;
  emailAddress?: string;
  phoneNumber?: string;
  accountName?: string;
  title?: string;
  description?: string;
  createdAt: string;
  modifiedAt: string;
}

export interface Account {
  id: string;
  name: string;
  emailAddress?: string;
  phoneNumber?: string;
  website?: string;
  industry?: string;
  type?: string;
  description?: string;
  createdAt: string;
  modifiedAt: string;
}

export interface Lead {
  id: string;
  firstName: string;
  lastName: string;
  emailAddress?: string;
  phoneNumber?: string;
  accountName?: string;
  title?: string;
  status: string;
  source?: string;
  description?: string;
  createdAt: string;
  modifiedAt: string;
}

export interface Opportunity {
  id: string;
  name: string;
  amount?: number;
  stage: string;
  closeDate?: string;
  probability?: number;
  accountName?: string;
  description?: string;
  createdAt: string;
  modifiedAt: string;
}

export interface CrmStats {
  contacts: number;
  accounts: number;
  leads: number;
  opportunities: number;
  totalRevenue: number;
  pipelineValue: number;
}

export interface CreateContactRequest {
  name: string;
  emailAddress?: string;
  phoneNumber?: string;
  accountName?: string;
  title?: string;
  description?: string;
}

export interface CreateAccountRequest {
  name: string;
  emailAddress?: string;
  phoneNumber?: string;
  website?: string;
  industry?: string;
  type?: string;
  description?: string;
}

export interface CreateLeadRequest {
  firstName: string;
  lastName: string;
  emailAddress?: string;
  phoneNumber?: string;
  accountName?: string;
  title?: string;
  status?: string;
  source?: string;
  description?: string;
}

export interface CreateOpportunityRequest {
  name: string;
  amount?: number;
  stage: string;
  closeDate?: string;
  probability?: number;
  accountName?: string;
  description?: string;
}

class CrmService {
  private async getHeaders(): Promise<HeadersInit> {
    const { data: { session } } = await supabase.auth.getSession();
    const tenantId = session?.user?.user_metadata?.tenant_id || 'default';
    
    return {
      'Content-Type': 'application/json',
      'X-Tenant-ID': tenantId,
      'Authorization': `Bearer ${session?.access_token || ''}`
    };
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers = await this.getHeaders();
    
    const response = await fetch(`${CRM_SERVICE_URL}${endpoint}`, {
      ...options,
      headers: {
        ...headers,
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`CRM API Error: ${response.status} - ${error}`);
    }

    return response.json();
  }

  // Contacts
  async getContacts(params?: { offset?: number; limit?: number; search?: string }) {
    const queryParams = new URLSearchParams();
    if (params?.offset) queryParams.append('offset', params.offset.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.search) queryParams.append('search', params.search);

    return this.request<{
      list: Contact[];
      total: number;
      offset: number;
      limit: number;
    }>(`/api/v1/contacts?${queryParams}`);
  }

  async createContact(data: CreateContactRequest): Promise<Contact> {
    return this.request<Contact>('/api/v1/contacts', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateContact(id: string, data: Partial<CreateContactRequest>): Promise<Contact> {
    return this.request<Contact>(`/api/v1/contacts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteContact(id: string): Promise<void> {
    await this.request(`/api/v1/contacts/${id}`, {
      method: 'DELETE',
    });
  }

  // Accounts
  async getAccounts(params?: { offset?: number; limit?: number; search?: string }) {
    const queryParams = new URLSearchParams();
    if (params?.offset) queryParams.append('offset', params.offset.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.search) queryParams.append('search', params.search);

    return this.request<{
      list: Account[];
      total: number;
      offset: number;
      limit: number;
    }>(`/api/v1/accounts?${queryParams}`);
  }

  async createAccount(data: CreateAccountRequest): Promise<Account> {
    return this.request<Account>('/api/v1/accounts', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateAccount(id: string, data: Partial<CreateAccountRequest>): Promise<Account> {
    return this.request<Account>(`/api/v1/accounts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteAccount(id: string): Promise<void> {
    await this.request(`/api/v1/accounts/${id}`, {
      method: 'DELETE',
    });
  }

  // Leads
  async getLeads(params?: { offset?: number; limit?: number; status?: string }) {
    const queryParams = new URLSearchParams();
    if (params?.offset) queryParams.append('offset', params.offset.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.status) queryParams.append('status', params.status);

    return this.request<{
      list: Lead[];
      total: number;
      offset: number;
      limit: number;
    }>(`/api/v1/leads?${queryParams}`);
  }

  async createLead(data: CreateLeadRequest): Promise<Lead> {
    return this.request<Lead>('/api/v1/leads', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateLead(id: string, data: Partial<CreateLeadRequest>): Promise<Lead> {
    return this.request<Lead>(`/api/v1/leads/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteLead(id: string): Promise<void> {
    await this.request(`/api/v1/leads/${id}`, {
      method: 'DELETE',
    });
  }

  // Opportunities
  async getOpportunities(params?: { offset?: number; limit?: number; stage?: string }) {
    const queryParams = new URLSearchParams();
    if (params?.offset) queryParams.append('offset', params.offset.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.stage) queryParams.append('stage', params.stage);

    return this.request<{
      list: Opportunity[];
      total: number;
      offset: number;
      limit: number;
    }>(`/api/v1/opportunities?${queryParams}`);
  }

  async createOpportunity(data: CreateOpportunityRequest): Promise<Opportunity> {
    return this.request<Opportunity>('/api/v1/opportunities', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateOpportunity(id: string, data: Partial<CreateOpportunityRequest>): Promise<Opportunity> {
    return this.request<Opportunity>(`/api/v1/opportunities/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteOpportunity(id: string): Promise<void> {
    await this.request(`/api/v1/opportunities/${id}`, {
      method: 'DELETE',
    });
  }

  // Dashboard Stats
  async getDashboardStats(): Promise<CrmStats> {
    return this.request<CrmStats>('/api/v1/dashboard/stats');
  }
}

export const crmService = new CrmService();
