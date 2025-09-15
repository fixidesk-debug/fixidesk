import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  MessageSquare, 
  Users, 
  Phone, 
  Mail, 
  Search, 
  Filter,
  Send,
  Paperclip,
  Smile,
  MoreHorizontal,
  UserPlus,
  Tag,
  Clock,
  CheckCircle2,
  AlertCircle,
  Zap
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { MarketingAPI } from '@/services/marketingApi';
import { supabase } from '@/integrations/supabase/client';

interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_name: string;
  sender_type: 'customer' | 'agent' | 'system';
  content: string;
  type: 'text' | 'image' | 'file' | 'system';
  timestamp: string;
  status: 'sent' | 'delivered' | 'read';
  metadata?: {
    channel?: string;
    campaign_id?: string;
    lead_score?: number;
  };
}

interface Conversation {
  id: string;
  contact_id: string;
  contact_name: string;
  contact_email: string;
  contact_phone?: string;
  contact_company?: string;
  channel: 'webchat' | 'whatsapp' | 'email' | 'sms' | 'facebook' | 'instagram';
  status: 'active' | 'pending' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  assigned_to?: string;
  tags: string[];
  last_message: string;
  last_message_time: string;
  unread_count: number;
  lead_score: number;
  campaign_source?: string;
  created_at: string;
}

interface Contact {
  id: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  lead_score: number;
  status: 'lead' | 'prospect' | 'customer';
  tags: string[];
  last_interaction: string;
  campaigns: string[];
  conversations_count: number;
}

export function ChatGrid() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterChannel, setFilterChannel] = useState<string>('all');
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      loadConversations();
      loadContacts();
      setupRealtimeSubscription();
    }
  }, [user]);

  useEffect(() => {
    if (selectedConversation) {
      loadMessages(selectedConversation);
    }
  }, [selectedConversation]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadConversations = async () => {
    try {
      setLoading(true);
      
      // Load conversations from Supabase
      const { data: conversationsData, error } = await supabase
        .from('conversations')
        .select(`
          *,
          contacts (
            id,
            name,
            email,
            phone,
            company
          ),
          messages (
            content,
            created_at,
            sender_type
          )
        `)
        .eq('user_id', user?.id)
        .order('updated_at', { ascending: false });

      if (error) throw error;

      // Transform data to match our interface
      const transformedConversations: Conversation[] = conversationsData?.map(conv => ({
        id: conv.id,
        contact_id: conv.contact_id,
        contact_name: conv.contacts?.name || 'Unknown',
        contact_email: conv.contacts?.email || '',
        contact_phone: conv.contacts?.phone,
        contact_company: conv.contacts?.company,
        channel: conv.channel || 'webchat',
        status: conv.status || 'active',
        priority: conv.priority || 'medium',
        assigned_to: conv.assigned_to,
        tags: conv.tags || [],
        last_message: conv.messages?.[0]?.content || 'No messages',
        last_message_time: conv.messages?.[0]?.created_at || conv.created_at,
        unread_count: conv.unread_count || 0,
        lead_score: conv.lead_score || 0,
        campaign_source: conv.campaign_source,
        created_at: conv.created_at
      })) || [];

      setConversations(transformedConversations);
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadContacts = async () => {
    try {
      // Load contacts from marketing system
      const marketingContacts = await MarketingAPI.getContacts(100);
      
      // Transform to our contact format
      const transformedContacts: Contact[] = marketingContacts.map(contact => ({
        id: contact.id.toString(),
        name: `${contact.firstname || ''} ${contact.lastname || ''}`.trim(),
        email: contact.email,
        phone: contact.phone,
        company: contact.company,
        lead_score: contact.points || 0,
        status: contact.stage === 'customer' ? 'customer' : contact.points > 50 ? 'prospect' : 'lead',
        tags: contact.tags || [],
        last_interaction: contact.last_active || contact.date_added,
        campaigns: contact.campaigns || [],
        conversations_count: 0 // Will be calculated
      }));

      setContacts(transformedContacts);
    } catch (error) {
      console.error('Error loading contacts:', error);
    }
  };

  const loadMessages = async (conversationId: string) => {
    try {
      const { data: messagesData, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) throw error;

      const transformedMessages: ChatMessage[] = messagesData?.map(msg => ({
        id: msg.id,
        conversation_id: msg.conversation_id,
        sender_id: msg.sender_id,
        sender_name: msg.sender_name || 'Unknown',
        sender_type: msg.sender_type || 'customer',
        content: msg.content,
        type: msg.type || 'text',
        timestamp: msg.created_at,
        status: msg.status || 'sent',
        metadata: msg.metadata || {}
      })) || [];

      setMessages(transformedMessages);
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  const setupRealtimeSubscription = () => {
    const channel = supabase
      .channel('chat-updates')
      .on('postgres_changes', 
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const newMessage = payload.new as any;
          if (newMessage.conversation_id === selectedConversation) {
            setMessages(prev => [...prev, {
              id: newMessage.id,
              conversation_id: newMessage.conversation_id,
              sender_id: newMessage.sender_id,
              sender_name: newMessage.sender_name || 'Unknown',
              sender_type: newMessage.sender_type || 'customer',
              content: newMessage.content,
              type: newMessage.type || 'text',
              timestamp: newMessage.created_at,
              status: newMessage.status || 'sent',
              metadata: newMessage.metadata || {}
            }]);
          }
          // Update conversation list
          loadConversations();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedConversation) return;

    try {
      const messageData = {
        conversation_id: selectedConversation,
        sender_id: user?.id,
        sender_name: user?.user_metadata?.full_name || user?.email,
        sender_type: 'agent',
        content: newMessage.trim(),
        type: 'text',
        status: 'sent'
      };

      const { data, error } = await supabase
        .from('messages')
        .insert([messageData])
        .select()
        .single();

      if (error) throw error;

      // Update conversation timestamp
      await supabase
        .from('conversations')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', selectedConversation);

      setNewMessage('');
      
      // Trigger automation workflows
      await triggerAutomation(selectedConversation, messageData);
      
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  const triggerAutomation = async (conversationId: string, message: any) => {
    try {
      // Get conversation details
      const conversation = conversations.find(c => c.id === conversationId);
      if (!conversation) return;

      // Check for automation triggers
      const automationData = {
        trigger: 'message_sent',
        conversation_id: conversationId,
        contact_id: conversation.contact_id,
        message_content: message.content,
        lead_score: conversation.lead_score,
        channel: conversation.channel,
        tags: conversation.tags
      };

      // Call automation API
      await fetch('/api/automation/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(automationData)
      });

      // Update lead score based on interaction
      await updateLeadScore(conversation.contact_id, 'message_received');
      
    } catch (error) {
      console.error('Error triggering automation:', error);
    }
  };

  const updateLeadScore = async (contactId: string, action: string) => {
    try {
      const scoreIncrease = {
        'message_received': 5,
        'message_sent': 3,
        'file_shared': 10,
        'email_opened': 2,
        'link_clicked': 8
      }[action] || 1;

      // Update in marketing system
      await MarketingAPI.updateContactScore(contactId, scoreIncrease);
      
      // Refresh conversations to show updated scores
      loadConversations();
    } catch (error) {
      console.error('Error updating lead score:', error);
    }
  };

  const createConversationFromContact = async (contact: Contact) => {
    try {
      const conversationData = {
        contact_id: contact.id,
        user_id: user?.id,
        channel: 'webchat',
        status: 'active',
        priority: contact.lead_score > 80 ? 'high' : contact.lead_score > 40 ? 'medium' : 'low',
        lead_score: contact.lead_score,
        tags: contact.tags
      };

      const { data, error } = await supabase
        .from('conversations')
        .insert([conversationData])
        .select()
        .single();

      if (error) throw error;

      await loadConversations();
      setSelectedConversation(data.id);
    } catch (error) {
      console.error('Error creating conversation:', error);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const getChannelIcon = (channel: string) => {
    const icons = {
      webchat: MessageSquare,
      whatsapp: MessageSquare,
      email: Mail,
      sms: MessageSquare,
      facebook: MessageSquare,
      instagram: MessageSquare
    };
    const Icon = icons[channel as keyof typeof icons] || MessageSquare;
    return <Icon className="h-4 w-4" />;
  };

  const getStatusColor = (status: string) => {
    const colors = {
      active: 'bg-green-100 text-green-800',
      pending: 'bg-yellow-100 text-yellow-800',
      resolved: 'bg-blue-100 text-blue-800',
      closed: 'bg-gray-100 text-gray-800'
    };
    return colors[status as keyof typeof colors] || colors.active;
  };

  const getPriorityColor = (priority: string) => {
    const colors = {
      urgent: 'bg-red-100 text-red-800',
      high: 'bg-orange-100 text-orange-800',
      medium: 'bg-yellow-100 text-yellow-800',
      low: 'bg-green-100 text-green-800'
    };
    return colors[priority as keyof typeof colors] || colors.medium;
  };

  const filteredConversations = conversations.filter(conv => {
    const matchesSearch = conv.contact_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         conv.contact_email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         conv.last_message.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || conv.status === filterStatus;
    const matchesChannel = filterChannel === 'all' || conv.channel === filterChannel;
    
    return matchesSearch && matchesStatus && matchesChannel;
  });

  return (
    <div className="flex h-[calc(100vh-8rem)] bg-background">
      {/* Sidebar - Conversations & Contacts */}
      <div className="w-1/3 border-r border-border flex flex-col">
        <Tabs defaultValue="conversations" className="flex-1 flex flex-col">
          <div className="p-4 border-b border-border">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="conversations">Conversations</TabsTrigger>
              <TabsTrigger value="contacts">Contacts</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="conversations" className="flex-1 flex flex-col mt-0">
            {/* Search and Filters */}
            <div className="p-4 space-y-3 border-b border-border">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search conversations..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                />
              </div>
              <div className="flex gap-2">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm border border-input bg-background rounded-md"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
                <select
                  value={filterChannel}
                  onChange={(e) => setFilterChannel(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm border border-input bg-background rounded-md"
                >
                  <option value="all">All Channels</option>
                  <option value="webchat">Web Chat</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">Email</option>
                  <option value="sms">SMS</option>
                </select>
              </div>
            </div>

            {/* Conversations List */}
            <div className="flex-1 overflow-y-auto">
              {filteredConversations.map((conversation) => (
                <div
                  key={conversation.id}
                  onClick={() => setSelectedConversation(conversation.id)}
                  className={`p-4 border-b border-border cursor-pointer hover:bg-muted/50 transition-colors ${
                    selectedConversation === conversation.id ? 'bg-muted' : ''
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white text-sm font-semibold">
                        {conversation.contact_name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div>
                        <div className="font-medium text-sm">{conversation.contact_name}</div>
                        <div className="text-xs text-muted-foreground">{conversation.contact_company}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {getChannelIcon(conversation.channel)}
                      {conversation.unread_count > 0 && (
                        <Badge variant="destructive" className="text-xs px-1 py-0 h-5 min-w-5">
                          {conversation.unread_count}
                        </Badge>
                      )}
                    </div>
                  </div>
                  
                  <div className="text-sm text-muted-foreground mb-2 line-clamp-2">
                    {conversation.last_message}
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge className={getStatusColor(conversation.status)} variant="secondary">
                        {conversation.status}
                      </Badge>
                      <Badge className={getPriorityColor(conversation.priority)} variant="secondary">
                        {conversation.priority}
                      </Badge>
                      {conversation.lead_score > 0 && (
                        <Badge variant="outline" className="text-xs">
                          {conversation.lead_score} pts
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(conversation.last_message_time).toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="contacts" className="flex-1 flex flex-col mt-0">
            <div className="p-4 border-b border-border">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search contacts..."
                  className="pl-9"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="p-4 border-b border-border hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-gradient-to-br from-green-500 to-teal-600 rounded-full flex items-center justify-center text-white text-sm font-semibold">
                        {contact.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div>
                        <div className="font-medium text-sm">{contact.name}</div>
                        <div className="text-xs text-muted-foreground">{contact.company}</div>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => createConversationFromContact(contact)}
                    >
                      <MessageSquare className="h-4 w-4" />
                    </Button>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {contact.status}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {contact.lead_score} pts
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {contact.conversations_count} chats
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {selectedConversation ? (
          <>
            {/* Chat Header */}
            <div className="p-4 border-b border-border bg-muted/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {(() => {
                    const conversation = conversations.find(c => c.id === selectedConversation);
                    return conversation ? (
                      <>
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold">
                          {conversation.contact_name.split(' ').map(n => n[0]).join('')}
                        </div>
                        <div>
                          <div className="font-semibold">{conversation.contact_name}</div>
                          <div className="text-sm text-muted-foreground flex items-center gap-2">
                            {getChannelIcon(conversation.channel)}
                            <span>{conversation.contact_email}</span>
                            {conversation.lead_score > 0 && (
                              <Badge variant="outline" className="text-xs">
                                {conversation.lead_score} pts
                              </Badge>
                            )}
                          </div>
                        </div>
                      </>
                    ) : null;
                  })()}
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm">
                    <Phone className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm">
                    <Mail className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm">
                    <Tag className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.sender_type === 'agent' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[70%] rounded-lg px-4 py-2 ${
                      message.sender_type === 'agent'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    <div className="text-sm">{message.content}</div>
                    <div className="flex items-center justify-between mt-1">
                      <div className="text-xs opacity-70">
                        {new Date(message.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                      {message.sender_type === 'agent' && (
                        <div className="ml-2">
                          {message.status === 'read' && <CheckCircle2 className="h-3 w-3" />}
                          {message.status === 'delivered' && <CheckCircle2 className="h-3 w-3 opacity-50" />}
                          {message.status === 'sent' && <Clock className="h-3 w-3 opacity-50" />}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input */}
            <div className="p-4 border-t border-border">
              <div className="flex items-end gap-2">
                <div className="flex-1 relative">
                  <Input
                    placeholder="Type your message..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                    className="pr-20"
                  />
                  <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center gap-1">
                    <Button variant="ghost" size="sm">
                      <Paperclip className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm">
                      <Smile className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <Button onClick={sendMessage} disabled={!newMessage.trim()}>
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">Select a conversation</h3>
              <p className="text-muted-foreground">
                Choose a conversation from the sidebar to start chatting
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

