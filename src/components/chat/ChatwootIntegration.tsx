import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
// Using simple HTML entities and CSS classes for icons to avoid dependency issues
// Icons will be replaced with actual icon components when lucide-react is available
import chatwootService, { 
  ChatwootConversation, 
  ChatwootMessage, 
  ConversationFilters 
} from '@/services/chatwootService';

interface ChatwootIntegrationProps {
  tenantId: string;
  currentUserId?: number;
}

const ChatwootIntegration: React.FC<ChatwootIntegrationProps> = ({ 
  tenantId, 
  currentUserId 
}) => {
  const [conversations, setConversations] = useState<ChatwootConversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<ChatwootConversation | null>(null);
  const [messages, setMessages] = useState<ChatwootMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<ConversationFilters>({});
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (tenantId) {
      chatwootService.setTenant(tenantId);
      loadConversations();
    }
  }, [tenantId]);

  const loadConversations = useCallback(async () => {
    try {
      setLoading(true);
      const response = await chatwootService.getConversations(filters);
      setConversations(response.conversations);
    } catch (error) {
      console.error('Failed to load conversations:', error);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  const loadMessages = useCallback(async (conversationId: number) => {
    try {
      const response = await chatwootService.getConversation(conversationId);
      setMessages(response.messages);
      setSelectedConversation(response.conversation);
      
      // Mark messages as read
      await chatwootService.markMessagesAsRead(conversationId);
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  }, []);

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedConversation) return;

    try {
      const response = await chatwootService.createMessage(selectedConversation.id, {
        content: newMessage,
        message_type: 'outgoing'
      });
      
      setMessages(prev => [...prev, response.message]);
      setNewMessage('');
      
      // Update conversation in list
      setConversations(prev => 
        prev.map(conv => 
          conv.id === selectedConversation.id 
            ? { ...conv, last_message: response.message, unread_count: 0 }
            : conv
        )
      );
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  const toggleConversationStatus = async (conversationId: number) => {
    try {
      const response = await chatwootService.toggleConversationStatus(conversationId);
      
      // Update conversation in list
      setConversations(prev => 
        prev.map(conv => 
          conv.id === conversationId ? response.conversation : conv
        )
      );
      
      if (selectedConversation?.id === conversationId) {
        setSelectedConversation(response.conversation);
      }
    } catch (error) {
      console.error('Failed to toggle status:', error);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open': return 'bg-green-100 text-green-800';
      case 'resolved': return 'bg-gray-100 text-gray-800';
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'bg-red-100 text-red-800';
      case 'high': return 'bg-orange-100 text-orange-800';
      case 'medium': return 'bg-blue-100 text-blue-800';
      case 'low': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  return (
    <div className="h-full flex">
      {/* Conversations List */}
      <div className="w-1/3 border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-lg">💬</span>
            <h2 className="font-semibold">Conversations</h2>
          </div>
          
          {/* Search and Filters */}
          <div className="space-y-2">
            <div className="relative">
              <span className="absolute left-3 top-3 text-gray-400">🔍</span>
              <Input
                placeholder="Search conversations..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            
            <div className="flex gap-2">
              <select
                className="flex-1 p-2 border rounded text-sm"
                value={filters.status || ''}
                onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value || undefined }))}
                title="Filter by status"
              >
                <option value="">All Status</option>
                <option value="open">Open</option>
                <option value="resolved">Resolved</option>
                <option value="pending">Pending</option>
              </select>
              
              <select
                className="flex-1 p-2 border rounded text-sm"
                value={filters.priority || ''}
                onChange={(e) => setFilters(prev => ({ ...prev, priority: e.target.value || undefined }))}
                title="Filter by priority"
              >
                <option value="">All Priority</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="p-4 text-center text-gray-500">Loading...</div>
          ) : conversations.length === 0 ? (
            <div className="p-4 text-center text-gray-500">No conversations found</div>
          ) : (
            conversations.map((conversation) => (
              <div
                key={conversation.id}
                className={`p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50 ${
                  selectedConversation?.id === conversation.id ? 'bg-blue-50' : ''
                }`}
                onClick={() => loadMessages(conversation.id)}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center">
                      <span>👤</span>
                    </div>
                    <div>
                      <p className="font-medium text-sm">{conversation.contact.name}</p>
                      <p className="text-xs text-gray-500">#{conversation.display_id}</p>
                    </div>
                  </div>
                  
                  <div className="flex flex-col items-end gap-1">
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(conversation.status)}`}>
                      {conversation.status}
                    </span>
                    {conversation.priority && (
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getPriorityColor(conversation.priority)}`}>
                        {conversation.priority}
                      </span>
                    )}
                  </div>
                </div>
                
                {conversation.last_message && (
                  <p className="text-sm text-gray-600 truncate mb-2">
                    {conversation.last_message.content}
                  </p>
                )}
                
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>{formatTime(conversation.last_activity_at)}</span>
                  {conversation.unread_count > 0 && (
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-500 text-white">
                      {conversation.unread_count}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Chat Interface */}
      <div className="flex-1 flex flex-col">
        {selectedConversation ? (
          <>
            {/* Chat Header */}
            <div className="p-4 border-b border-gray-200 bg-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
                    <span>👤</span>
                  </div>
                  <div>
                    <h3 className="font-semibold">{selectedConversation.contact.name}</h3>
                    <p className="text-sm text-gray-500">
                      {selectedConversation.contact.email || selectedConversation.contact.phone_number}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleConversationStatus(selectedConversation.id)}
                  >
                    {selectedConversation.status === 'open' ? (
                      <>
                        <span className="mr-1">✅</span>
                        Resolve
                      </>
                    ) : (
                      <>
                        <span className="mr-1">⚠️</span>
                        Reopen
                      </>
                    )}
                  </Button>
                  
                  <Button variant="outline" size="sm">
                    <span>📞</span>
                  </Button>
                  
                  <Button variant="outline" size="sm">
                    <span>📧</span>
                  </Button>
                </div>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${
                    message.message_type === 'outgoing' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                      message.message_type === 'outgoing'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-200 text-gray-800'
                    }`}
                  >
                    <p className="text-sm">{message.content}</p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs opacity-75">
                        {formatTime(message.created_at)}
                      </span>
                      {message.message_type === 'outgoing' && (
                        <div className="flex items-center gap-1">
                          {message.status === 'read' && (
                            <span className="text-xs">✓</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Message Input */}
            <div className="p-4 border-t border-gray-200 bg-white">
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm">
                  <span>📎</span>
                </Button>
                
                <Input
                  placeholder="Type your message..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                  className="flex-1"
                />
                
                <Button onClick={sendMessage} disabled={!newMessage.trim()}>
                  <span>📤</span>
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <span className="text-5xl opacity-50 mb-4">💬</span>
              <p>Select a conversation to start chatting</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatwootIntegration;
