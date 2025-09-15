import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Send, 
  Paperclip, 
  MoreVertical, 
  Phone, 
  Video, 
  Info, 
  Archive, 
  Trash2,
  User,
  Clock,
  CheckCircle,
  AlertCircle,
  MessageSquare,
  Bot,
  Smile
} from 'lucide-react';
import { chatService } from '@/lib/api';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';

interface Message {
  id: string;
  conversation_id: string;
  content: string;
  message_type: 'incoming' | 'outgoing' | 'activity' | 'template';
  sender_type: 'contact' | 'user' | 'system';
  sender_id?: string;
  sender_name?: string;
  created_at: string;
  attachments?: Attachment[];
  private?: boolean;
  source_id?: string;
}

interface Attachment {
  id: string;
  file_type: string;
  account_id: number;
  extension?: string;
  data_url: string;
  thumb_url?: string;
  file_size: number;
}

interface Conversation {
  id: string;
  account_id: number;
  inbox_id: number;
  status: 'open' | 'resolved' | 'pending';
  assignee_id?: number;
  contact_id: number;
  display_id: number;
  last_activity_at: string;
  contact_last_seen_at?: string;
  agent_last_seen_at?: string;
  unread_count: number;
  additional_attributes: any;
  custom_attributes: any;
  contact: {
    id: number;
    name: string;
    email?: string;
    phone_number?: string;
    avatar?: string;
    additional_attributes: any;
  };
  assignee?: {
    id: number;
    name: string;
    email: string;
    avatar?: string;
  };
  team?: {
    id: number;
    name: string;
  };
  meta: {
    sender?: {
      id: number;
      name: string;
      email: string;
      avatar?: string;
    };
    assignee?: {
      id: number;
      name: string;
      email: string;
      avatar?: string;
    };
  };
}

interface ChatDetailViewProps {
  conversationId: string;
  onClose?: () => void;
}

export default function ChatDetailView({ conversationId, onClose }: ChatDetailViewProps) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [messageType, setMessageType] = useState<'text' | 'private_note'>('text');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (conversationId) {
      loadConversation();
      loadMessages();
    }
  }, [conversationId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadConversation = async () => {
    try {
      const response = await chatService.conversations.get(conversationId);
      setConversation(response.data);
    } catch (error) {
      console.error('Error loading conversation:', error);
      toast.error('Failed to load conversation details');
      // Load mock conversation for demo
      setConversation({
        id: conversationId,
        account_id: 1,
        inbox_id: 1,
        status: 'open',
        contact_id: 1,
        display_id: 1001,
        last_activity_at: new Date().toISOString(),
        unread_count: 0,
        additional_attributes: {},
        custom_attributes: {},
        contact: {
          id: 1,
          name: 'John Doe',
          email: 'john.doe@example.com',
          phone_number: '+1234567890',
          additional_attributes: {}
        },
        meta: {}
      });
    }
  };

  const loadMessages = async () => {
    setLoading(true);
    try {
      const response = await chatService.messages.list(conversationId);
      setMessages(response.data?.messages || []);
    } catch (error) {
      console.error('Error loading messages:', error);
      toast.error('Failed to load messages');
      // Load mock messages for demo
      setMessages([
        {
          id: '1',
          conversation_id: conversationId,
          content: 'Hello! I need help with my account setup.',
          message_type: 'incoming',
          sender_type: 'contact',
          sender_name: 'John Doe',
          created_at: new Date(Date.now() - 3600000).toISOString()
        },
        {
          id: '2',
          conversation_id: conversationId,
          content: 'Hi John! I\'d be happy to help you with your account setup. What specific issue are you experiencing?',
          message_type: 'outgoing',
          sender_type: 'user',
          sender_name: 'Support Agent',
          created_at: new Date(Date.now() - 3500000).toISOString()
        },
        {
          id: '3',
          conversation_id: conversationId,
          content: 'I\'m having trouble connecting my email integration.',
          message_type: 'incoming',
          sender_type: 'contact',
          sender_name: 'John Doe',
          created_at: new Date(Date.now() - 3400000).toISOString()
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim()) return;

    setSending(true);
    try {
      const messageData = {
        content: newMessage,
        message_type: messageType === 'private_note' ? 'activity' : 'outgoing',
        private: messageType === 'private_note'
      };

      await chatService.messages.send(conversationId, messageData);
      
      // Add message to local state for immediate feedback
      const tempMessage: Message = {
        id: Date.now().toString(),
        conversation_id: conversationId,
        content: newMessage,
        message_type: messageType === 'private_note' ? 'activity' : 'outgoing',
        sender_type: messageType === 'private_note' ? 'system' : 'user',
        sender_name: messageType === 'private_note' ? 'Private Note' : 'You',
        created_at: new Date().toISOString(),
        private: messageType === 'private_note'
      };
      
      setMessages(prev => [...prev, tempMessage]);
      setNewMessage('');
      toast.success('Message sent successfully');
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleFileUpload = () => {
    fileInputRef.current?.click();
  };

  const getMessageIcon = (message: Message) => {
    if (message.sender_type === 'system') {
      return <Bot className="h-4 w-4" />;
    }
    if (message.message_type === 'activity') {
      return <AlertCircle className="h-4 w-4" />;
    }
    return <User className="h-4 w-4" />;
  };

  const getMessageBubbleClass = (message: Message) => {
    if (message.private) {
      return 'bg-yellow-50 border-yellow-200 text-yellow-800';
    }
    if (message.message_type === 'incoming') {
      return 'bg-gray-100 text-gray-900';
    }
    if (message.message_type === 'outgoing') {
      return 'bg-blue-600 text-white';
    }
    return 'bg-gray-50 text-gray-600';
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      open: { color: 'bg-green-100 text-green-800', label: 'Open' },
      resolved: { color: 'bg-blue-100 text-blue-800', label: 'Resolved' },
      pending: { color: 'bg-yellow-100 text-yellow-800', label: 'Pending' }
    };
    
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.open;
    
    return (
      <Badge className={config.color}>
        {config.label}
      </Badge>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2">Loading conversation...</span>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">Conversation not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full max-h-[800px]">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center space-x-3">
          <Avatar>
            <AvatarImage src={conversation.contact.avatar} />
            <AvatarFallback>
              {conversation.contact.name.split(' ').map(n => n[0]).join('')}
            </AvatarFallback>
          </Avatar>
          <div>
            <h3 className="font-semibold">{conversation.contact.name}</h3>
            <div className="flex items-center space-x-2 text-sm text-gray-500">
              <span>{conversation.contact.email}</span>
              {conversation.contact.phone_number && (
                <>
                  <span>•</span>
                  <span>{conversation.contact.phone_number}</span>
                </>
              )}
            </div>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          {getStatusBadge(conversation.status)}
          <Button variant="ghost" size="sm">
            <Phone className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm">
            <Video className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm">
            <Info className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${
                message.message_type === 'outgoing' ? 'justify-end' : 'justify-start'
              }`}
            >
              <div
                className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${getMessageBubbleClass(
                  message
                )}`}
              >
                <div className="flex items-center space-x-2 mb-1">
                  {getMessageIcon(message)}
                  <span className="text-xs font-medium">{message.sender_name}</span>
                  <span className="text-xs opacity-70">
                    {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
                  </span>
                </div>
                <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                
                {message.attachments && message.attachments.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {message.attachments.map((attachment) => (
                      <div
                        key={attachment.id}
                        className="flex items-center space-x-2 p-2 bg-white bg-opacity-20 rounded"
                      >
                        <Paperclip className="h-4 w-4" />
                        <span className="text-xs truncate">
                          Attachment.{attachment.extension}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      {/* Message Input */}
      <div className="border-t p-4">
        <div className="flex items-center space-x-2 mb-2">
          <Select value={messageType} onValueChange={(value: any) => setMessageType(value)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="text">Reply</SelectItem>
              <SelectItem value="private_note">Private Note</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        <div className="flex items-end space-x-2">
          <div className="flex-1">
            <Textarea
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={
                messageType === 'private_note'
                  ? 'Add a private note...'
                  : 'Type your message...'
              }
              rows={3}
              className="resize-none"
            />
          </div>
          
          <div className="flex flex-col space-y-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleFileUpload}
              disabled={sending}
            >
              <Paperclip className="h-4 w-4" />
            </Button>
            
            <Button
              onClick={handleSendMessage}
              disabled={!newMessage.trim() || sending}
              size="sm"
            >
              {sending ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
        
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          multiple
          onChange={(e) => {
            // Handle file upload
            console.log('Files selected:', e.target.files);
          }}
        />
      </div>

      {/* Conversation Actions */}
      <div className="border-t p-4 bg-gray-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Button variant="outline" size="sm">
              <Archive className="h-4 w-4 mr-2" />
              Archive
            </Button>
            <Button variant="outline" size="sm">
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </Button>
          </div>
          
          <div className="flex items-center space-x-2">
            <Select value={conversation.status} onValueChange={(value) => {
              // Handle status change
              console.log('Status changed to:', value);
            }}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
              </SelectContent>
            </Select>
            
            {conversation.assignee ? (
              <div className="flex items-center space-x-2 text-sm">
                <span>Assigned to:</span>
                <Avatar className="h-6 w-6">
                  <AvatarImage src={conversation.assignee.avatar} />
                  <AvatarFallback className="text-xs">
                    {conversation.assignee.name.split(' ').map(n => n[0]).join('')}
                  </AvatarFallback>
                </Avatar>
                <span>{conversation.assignee.name}</span>
              </div>
            ) : (
              <Button variant="outline" size="sm">
                Assign
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
