import { useState, useEffect, useCallback } from 'react';
import chatwootService, { 
  ChatwootConversation, 
  ChatwootMessage, 
  ConversationFilters,
  CreateMessageRequest 
} from '@/services/chatwootService';

interface UseChatwootConversationsProps {
  tenantId: string;
  filters?: ConversationFilters;
  enabled?: boolean;
}

export const useChatwootConversations = ({ 
  tenantId, 
  filters = {}, 
  enabled = true 
}: UseChatwootConversationsProps) => {
  const [conversations, setConversations] = useState<ChatwootConversation[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Set tenant context when hook initializes
  useEffect(() => {
    if (tenantId) {
      chatwootService.setTenant(tenantId);
    }
  }, [tenantId]);

  // Fetch conversations
  const fetchConversations = useCallback(async () => {
    if (!enabled || !tenantId) return;
    
    try {
      setIsLoading(true);
      setError(null);
      const response = await chatwootService.getConversations(filters);
      setConversations(response.conversations);
      setTotalCount(response.meta?.total_count || response.conversations.length);
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsLoading(false);
    }
  }, [tenantId, filters, enabled]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Create conversation
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<Error | null>(null);
  
  const createConversation = useCallback(async (data: any) => {
    try {
      setIsCreating(true);
      setCreateError(null);
      const response = await chatwootService.createConversation(data);
      setConversations(prev => [response.conversation, ...prev]);
      setTotalCount(prev => prev + 1);
      return response;
    } catch (err) {
      setCreateError(err as Error);
      throw err;
    } finally {
      setIsCreating(false);
    }
  }, []);

  // Update conversation
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<Error | null>(null);
  
  const updateConversation = useCallback(async ({ id, data }: { id: number; data: any }) => {
    try {
      setIsUpdating(true);
      setUpdateError(null);
      const response = await chatwootService.updateConversation(id, data);
      setConversations(prev => 
        prev.map(conv => conv.id === id ? response.conversation : conv)
      );
      return response;
    } catch (err) {
      setUpdateError(err as Error);
      throw err;
    } finally {
      setIsUpdating(false);
    }
  }, []);

  // Toggle conversation status
  const [isToggling, setIsToggling] = useState(false);
  
  const toggleStatus = useCallback(async (conversationId: number) => {
    try {
      setIsToggling(true);
      const response = await chatwootService.toggleConversationStatus(conversationId);
      setConversations(prev => 
        prev.map(conv => conv.id === conversationId ? response.conversation : conv)
      );
      return response;
    } catch (err) {
      throw err;
    } finally {
      setIsToggling(false);
    }
  }, []);

  // Assign conversation
  const [isAssigning, setIsAssigning] = useState(false);
  
  const assignConversation = useCallback(async ({ conversationId, agentId }: { conversationId: number; agentId: number }) => {
    try {
      setIsAssigning(true);
      const response = await chatwootService.assignConversation(conversationId, agentId);
      setConversations(prev => 
        prev.map(conv => conv.id === conversationId ? response.conversation : conv)
      );
      return response;
    } catch (err) {
      throw err;
    } finally {
      setIsAssigning(false);
    }
  }, []);

  return {
    // Data
    conversations,
    totalCount,
    
    // Loading states
    isLoading,
    isCreating,
    isUpdating,
    isToggling,
    isAssigning,
    
    // Error states
    error,
    createError,
    updateError,
    
    // Actions
    refetch: fetchConversations,
    createConversation,
    updateConversation,
    toggleStatus,
    assignConversation
  };
};

interface UseChatwootMessagesProps {
  tenantId: string;
  conversationId: number | null;
  enabled?: boolean;
}

export const useChatwootMessages = ({ 
  tenantId, 
  conversationId, 
  enabled = true 
}: UseChatwootMessagesProps) => {
  const [conversation, setConversation] = useState<ChatwootConversation | null>(null);
  const [messages, setMessages] = useState<ChatwootMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Fetch conversation with messages
  const fetchMessages = useCallback(async () => {
    if (!enabled || !tenantId || !conversationId) return;
    
    try {
      setIsLoading(true);
      setError(null);
      const response = await chatwootService.getConversation(conversationId);
      setConversation(response.conversation);
      setMessages(response.messages);
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsLoading(false);
    }
  }, [tenantId, conversationId, enabled]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Send message
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<Error | null>(null);
  
  const sendMessage = useCallback(async (data: CreateMessageRequest) => {
    if (!conversationId) return;
    
    try {
      setIsSending(true);
      setSendError(null);
      const response = await chatwootService.createMessage(conversationId, data);
      setMessages(prev => [...prev, response.message]);
      
      // Update conversation's last message
      if (conversation) {
        setConversation(prev => prev ? {
          ...prev,
          last_message: response.message,
          unread_count: 0
        } : null);
      }
      
      return response;
    } catch (err) {
      setSendError(err as Error);
      throw err;
    } finally {
      setIsSending(false);
    }
  }, [conversationId, conversation]);

  // Update message
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<Error | null>(null);
  
  const updateMessage = useCallback(async ({ messageId, data }: { messageId: number; data: any }) => {
    if (!conversationId) return;
    
    try {
      setIsUpdating(true);
      setUpdateError(null);
      const response = await chatwootService.updateMessage(conversationId, messageId, data);
      setMessages(prev => 
        prev.map(msg => msg.id === messageId ? response.message : msg)
      );
      return response;
    } catch (err) {
      setUpdateError(err as Error);
      throw err;
    } finally {
      setIsUpdating(false);
    }
  }, [conversationId]);

  // Mark messages as read
  const markAsRead = useCallback(async () => {
    if (!conversationId) return;
    
    try {
      await chatwootService.markMessagesAsRead(conversationId);
      setConversation(prev => prev ? { ...prev, unread_count: 0 } : null);
    } catch (err) {
      console.error('Failed to mark messages as read:', err);
    }
  }, [conversationId]);

  // Auto-mark as read when conversation is selected
  useEffect(() => {
    if (conversationId && conversation?.unread_count && conversation.unread_count > 0) {
      markAsRead();
    }
  }, [conversationId, conversation?.unread_count, markAsRead]);

  return {
    // Data
    conversation,
    messages,
    
    // Loading states
    isLoading,
    isSending,
    isUpdating,
    
    // Error states
    error,
    sendError,
    updateError,
    
    // Actions
    refetch: fetchMessages,
    sendMessage,
    updateMessage,
    markAsRead
  };
};

// Real-time events hook
export const useChatwootRealtime = (tenantId: string) => {
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!tenantId) return;

    let eventSource: EventSource;

    const connectToRealtime = () => {
      try {
        eventSource = chatwootService.subscribeToEvents((event) => {
          console.log('Received Chatwoot event:', event);
          // Handle real-time events here
          // For now, just log them
        });
        
        setIsConnected(true);
      } catch (error) {
        console.error('Failed to connect to Chatwoot realtime:', error);
        setIsConnected(false);
      }
    };

    connectToRealtime();

    return () => {
      if (eventSource) {
        eventSource.close();
        setIsConnected(false);
      }
    };
  }, [tenantId]);

  return { isConnected };
};
