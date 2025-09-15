import { supabase } from '../integrations/supabase/client';

const MARKETING_SERVICE_URL = import.meta.env.VITE_MARKETING_SERVICE_URL || 'http://localhost:8084';

export interface Campaign {
  id: string;
  name: string;
  description?: string;
  isPublished: boolean;
  dateAdded: string;
  dateModified?: string;
}

export interface Contact {
  id: string;
  firstname: string;
  lastname: string;
  email?: string;
  phone?: string;
  company?: string;
  dateAdded: string;
  dateModified?: string;
}

export interface Email {
  id: string;
  name: string;
  subject: string;
  emailType: string;
  dateAdded: string;
  dateModified?: string;
}

export interface MarketingStats {
  contacts: number;
  campaigns: number;
  activeCampaigns: number;
  emails: number;
}

export interface CreateCampaignRequest {
  name: string;
  description?: string;
  isPublished?: boolean;
}

export interface CreateContactRequest {
  firstname: string;
  lastname: string;
  email?: string;
  phone?: string;
  company?: string;
}

export interface CreateEmailRequest {
  name: string;
  subject: string;
  content: string;
}

class MarketingService {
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
    
    const response = await fetch(`${MARKETING_SERVICE_URL}${endpoint}`, {
      ...options,
      headers: {
        ...headers,
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Marketing API Error: ${response.status} - ${error}`);
    }

    return response.json();
  }

  // Campaigns
  async getCampaigns(params?: { offset?: number; limit?: number; search?: string }) {
    const queryParams = new URLSearchParams();
    if (params?.offset) queryParams.append('offset', params.offset.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.search) queryParams.append('search', params.search);

    return this.request<{
      campaigns: Campaign[];
      total: number;
      offset: number;
      limit: number;
    }>(`/api/campaigns?${queryParams}`);
  }

  async createCampaign(data: CreateCampaignRequest): Promise<Campaign> {
    return this.request<Campaign>('/api/campaigns', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateCampaign(id: string, data: Partial<CreateCampaignRequest>): Promise<Campaign> {
    return this.request<Campaign>(`/api/campaigns/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteCampaign(id: string): Promise<void> {
    await this.request(`/api/campaigns/${id}`, {
      method: 'DELETE',
    });
  }

  // Contacts
  async getContacts(params?: { offset?: number; limit?: number; search?: string }) {
    const queryParams = new URLSearchParams();
    if (params?.offset) queryParams.append('offset', params.offset.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.search) queryParams.append('search', params.search);

    return this.request<{
      contacts: Contact[];
      total: number;
      offset: number;
      limit: number;
    }>(`/api/contacts?${queryParams}`);
  }

  async createContact(data: CreateContactRequest): Promise<Contact> {
    return this.request<Contact>('/api/contacts', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateContact(id: string, data: Partial<CreateContactRequest>): Promise<Contact> {
    return this.request<Contact>(`/api/contacts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteContact(id: string): Promise<void> {
    await this.request(`/api/contacts/${id}`, {
      method: 'DELETE',
    });
  }

  // Emails
  async getEmails(params?: { offset?: number; limit?: number }) {
    const queryParams = new URLSearchParams();
    if (params?.offset) queryParams.append('offset', params.offset.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());

    return this.request<{
      emails: Email[];
      total: number;
      offset: number;
      limit: number;
    }>(`/api/emails?${queryParams}`);
  }

  async createEmail(data: CreateEmailRequest): Promise<Email> {
    return this.request<Email>('/api/emails', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateEmail(id: string, data: Partial<CreateEmailRequest>): Promise<Email> {
    return this.request<Email>(`/api/emails/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteEmail(id: string): Promise<void> {
    await this.request(`/api/emails/${id}`, {
      method: 'DELETE',
    });
  }

  // Dashboard Stats
  async getDashboardStats(): Promise<MarketingStats> {
    return this.request<MarketingStats>('/api/dashboard/stats');
  }

  // Campaign Actions
  async publishCampaign(id: string): Promise<Campaign> {
    return this.request<Campaign>(`/api/campaigns/${id}/publish`, {
      method: 'POST',
    });
  }

  async unpublishCampaign(id: string): Promise<Campaign> {
    return this.request<Campaign>(`/api/campaigns/${id}/unpublish`, {
      method: 'POST',
    });
  }

  async sendEmail(emailId: string, contactIds: string[]): Promise<void> {
    await this.request(`/api/emails/${emailId}/send`, {
      method: 'POST',
      body: JSON.stringify({ contactIds }),
    });
  }
}

export const marketingService = new MarketingService();
