import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from './useAuth';
import { ticketsApi, api as apiClient, TicketDTO } from '@/lib/api';
import { supabase } from '@/integrations/supabase/client';

interface TicketWithDetails {
  customer_first_name?: string;
  customer_last_name?: string;
  customer_phone?: string;
  customer_company?: string;
  agent_first_name?: string;
  agent_last_name?: string;
  category_name?: string;
  category_color?: string;
  organization_name?: string;
  // base fields used in UI
  id: string;
  title: string;
  status: string;
  priority: string;
  customer_email?: string;
  updated_at: string;
}


interface UseTicketsOptions {
  status?: string;
  priority?: string;
  page?: number;
  limit?: number;
}

export const useTickets = (options: UseTicketsOptions = {}) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const {
    data: ticketsData,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['tickets', options],
    queryFn: async () => {
      if (!user) throw new Error('User not authenticated');

      const params: { status?: string; priority?: string; page?: number; limit?: number } = {};
      if (options.status) params.status = options.status;
      if (options.priority) params.priority = options.priority;
      if (options.page) params.page = options.page;
      if (options.limit) params.limit = options.limit;

      const { data } = await ticketsApi.list(params);
      const list: TicketDTO[] = data?.tickets || [];

      const transformedTickets: TicketWithDetails[] = list.map((t: TicketDTO) => ({
        id: t.id,
        title: t.title || t.subject || 'Untitled',
        status: t.status || 'open',
        priority: t.priority || 'medium',
        customer_email: t.customer_email,
        updated_at: t.updated_at || t.created_at,
        customer_first_name: t.customer_first_name,
        customer_last_name: t.customer_last_name,
        customer_phone: t.customer_phone,
        customer_company: t.customer_company,
        agent_first_name: t.agent_first_name,
        agent_last_name: t.agent_last_name,
        category_name: t.category_name,
        category_color: t.category_color,
        organization_name: t.organization_name,
      }));

      const total = data?.total ?? transformedTickets.length;
      const page = options.page || 1;
      const limit = options.limit || transformedTickets.length || 20;

      return {
        tickets: transformedTickets,
        total,
        page,
        totalPages: Math.ceil((total || 0) / (limit || 1)),
      };
    },
    enabled: !!user,
    refetchInterval: 30000, // auto-refresh every 30s
    refetchOnWindowFocus: true,
  });

  // Realtime via SSE: subscribe once per user (list scope)
  useEffect(() => {
    let es: EventSource | null = null;
    let closed = false;
    const connect = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;
        const base = (apiClient.defaults.baseURL || '').replace(/\/$/, '');
        const url = `${base}/tickets/stream?access_token=${encodeURIComponent(token)}`;
        es = new EventSource(url);
        es.onmessage = (ev) => {
          try {
            const payload = JSON.parse(ev.data || '{}');
            if (payload?.type === 'created' || payload?.type === 'updated') {
              queryClient.invalidateQueries({ queryKey: ['tickets'] });
            }
            // ignore 'message' for list unless you show last activity in list
          } catch {
            // ignore parsing errors
          }
        };
        es.onerror = () => {
          es?.close();
          if (!closed) setTimeout(connect, 1500);
        };
      } catch {
        // ignore
      }
    };
    if (user) connect();
    return () => {
      closed = true;
      es?.close();
    };
  }, [user, queryClient]);

  const createTicketMutation = useMutation({
    mutationFn: async (ticketData: { subject: string; description?: string; priority?: string }) => {
      const payload = {
        subject: ticketData.subject,
        description: ticketData.description ?? '',
        priority: ticketData.priority ?? 'medium',
      };
      const { data } = await ticketsApi.create(payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
    },
  });

  const updateTicketMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<{ status: string; priority: string; assigned_agent_id: string; title: string; description: string }> }) => {
      const { data } = await ticketsApi.update(id, updates);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
    },
  });

  return {
    tickets: ticketsData?.tickets || [],
    total: ticketsData?.total || 0,
    page: ticketsData?.page || 1,
    totalPages: ticketsData?.totalPages || 1,
    isLoading,
    error,
    refetch,
    createTicket: createTicketMutation.mutate,
    updateTicket: updateTicketMutation.mutate,
    isCreating: createTicketMutation.isPending,
    isUpdating: updateTicketMutation.isPending,
  };
};

export const useTicket = (ticketId: string) => {
  const { user } = useAuth();

  const {
    data: ticketData,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['ticket', ticketId],
    queryFn: async () => {
      if (!user || !ticketId) throw new Error('Missing required data');
      const { data } = await ticketsApi.get(ticketId);
      return { ticket: data?.ticket, comments: data?.messages || [] };
    },
    enabled: !!user && !!ticketId,
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
  });

  const addCommentMutation = useMutation({
    mutationFn: async (content: string) => {
      if (!user || !ticketId) throw new Error('Missing required data');
      const { data } = await ticketsApi.addMessage(ticketId, content);
      return data;
    },
    onSuccess: () => {
      refetch();
    },
  });

  return {
    ticket: ticketData?.ticket,
    comments: ticketData?.comments || [],
    isLoading,
    error,
    refetch,
    addComment: addCommentMutation.mutate,
    isAddingComment: addCommentMutation.isPending,
  };
};

export const useTicketCategories = () => {
  const {
    data: categories,
    isLoading,
    error
  } = useQuery({
    queryKey: ['ticketCategories'],
    queryFn: async () => {
      const { data } = await ticketsApi.categories();
      return (data?.categories || []) as Array<{
        id: string;
        name: string;
        color?: string;
      }>;
    },
  });

  return {
    categories: categories || [],
    isLoading,
    error,
  };
};
