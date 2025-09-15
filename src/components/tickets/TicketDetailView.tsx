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
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Send, 
  Bot, 
  CheckCircle, 
  XCircle, 
  Edit, 
  AlertTriangle, 
  Clock, 
  User, 
  Phone, 
  Mail, 
  Building, 
  Calendar,
  ArrowUp,
  MessageSquare,
  Lightbulb,
  ThumbsUp,
  ThumbsDown,
  ExternalLink
} from 'lucide-react';
import { ticketsApi, aiOrchestratorService } from '@/lib/api';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';

interface TicketMessage {
  id: string;
  ticket_id: string;
  content: string;
  role: 'customer' | 'agent' | 'system';
  user_id?: string;
  created_at: string;
  updated_at?: string;
}

interface Ticket {
  id: string;
  title: string;
  subject: string;
  status: 'open' | 'pending' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  customer_email: string;
  customer_first_name?: string;
  customer_last_name?: string;
  customer_phone?: string;
  customer_company?: string;
  agent_first_name?: string;
  agent_last_name?: string;
  category_name?: string;
  category_color?: string;
  created_at: string;
  updated_at: string;
}

interface AISuggestion {
  id: string;
  type: 'reply' | 'action' | 'escalation';
  confidence: number;
  content: string;
  reasoning: string;
  sources: string[];
  suggested_actions?: string[];
  escalation_reason?: string;
  priority_change?: string;
  status_change?: string;
}

interface TicketDetailViewProps {
  ticketId: string;
  onClose?: () => void;
}

export default function TicketDetailView({ ticketId, onClose }: TicketDetailViewProps) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [aiSuggestion, setAiSuggestion] = useState<AISuggestion | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingAI, setLoadingAI] = useState(false);
  const [sending, setSending] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [editingSuggestion, setEditingSuggestion] = useState(false);
  const [editedContent, setEditedContent] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ticketId) {
      loadTicket();
    }
  }, [ticketId]);

  useEffect(() => {
    if (messages.length > 0) {
      generateAISuggestion();
    }
  }, [messages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadTicket = async () => {
    setLoading(true);
    try {
      const response = await ticketsApi.get(ticketId);
      setTicket(response.data.ticket);
      setMessages(response.data.messages || []);
    } catch (error) {
      console.error('Error loading ticket:', error);
      toast.error('Failed to load ticket details');
      // Load mock data for demo
      setTicket({
        id: ticketId,
        title: 'Email Integration Issue',
        subject: 'Unable to connect email integration',
        status: 'open',
        priority: 'high',
        customer_email: 'john.doe@example.com',
        customer_first_name: 'John',
        customer_last_name: 'Doe',
        customer_phone: '+1234567890',
        customer_company: 'Tech Corp',
        category_name: 'Technical Support',
        category_color: '#3B82F6',
        created_at: new Date(Date.now() - 3600000).toISOString(),
        updated_at: new Date().toISOString()
      });
      
      setMessages([
        {
          id: '1',
          ticket_id: ticketId,
          content: 'Hi, I\'m having trouble setting up my email integration. I keep getting an authentication error when trying to connect my Gmail account.',
          role: 'customer',
          created_at: new Date(Date.now() - 3600000).toISOString()
        },
        {
          id: '2',
          ticket_id: ticketId,
          content: 'Hello John, thank you for contacting us. I\'ll help you resolve the email integration issue. Can you please tell me which specific error message you\'re seeing?',
          role: 'agent',
          created_at: new Date(Date.now() - 3500000).toISOString()
        },
        {
          id: '3',
          ticket_id: ticketId,
          content: 'The error says "Authentication failed: Invalid credentials". I\'ve double-checked my email and password, and they\'re correct.',
          role: 'customer',
          created_at: new Date(Date.now() - 3400000).toISOString()
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const generateAISuggestion = async () => {
    setLoadingAI(true);
    try {
      const response = await aiOrchestratorService.suggest({
        ticket_id: ticketId,
        messages: messages,
        context: {
          customer_info: {
            name: `${ticket?.customer_first_name} ${ticket?.customer_last_name}`,
            email: ticket?.customer_email,
            company: ticket?.customer_company
          },
          ticket_info: {
            subject: ticket?.subject,
            priority: ticket?.priority,
            category: ticket?.category_name
          }
        }
      });
      
      setAiSuggestion(response.data.suggestion);
    } catch (error) {
      console.error('Error generating AI suggestion:', error);
      // Generate mock AI suggestion for demo
      setAiSuggestion({
        id: 'ai-1',
        type: 'reply',
        confidence: 0.87,
        content: 'It sounds like you might need to enable "Less secure app access" in your Gmail settings or use an App Password instead of your regular password. For Gmail integration, I recommend:\n\n1. Go to your Google Account settings\n2. Navigate to Security > 2-Step Verification\n3. Generate an App Password specifically for FixiDesk\n4. Use this App Password instead of your regular password\n\nWould you like me to guide you through this process step by step?',
        reasoning: 'Based on the authentication error with Gmail, this is typically caused by security settings. The customer has confirmed credentials are correct, so it\'s likely a Google security policy issue.',
        sources: [
          'Gmail Integration Documentation',
          'Common Authentication Issues KB',
          'Google App Password Setup Guide'
        ],
        suggested_actions: [
          'Send setup guide link',
          'Schedule screen share session',
          'Escalate to technical team'
        ]
      });
    } finally {
      setLoadingAI(false);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async (content?: string) => {
    const messageContent = content || newMessage;
    if (!messageContent.trim()) return;

    setSending(true);
    try {
      await ticketsApi.addMessage(ticketId, messageContent);
      
      // Add message to local state for immediate feedback
      const tempMessage: TicketMessage = {
        id: Date.now().toString(),
        ticket_id: ticketId,
        content: messageContent,
        role: 'agent',
        created_at: new Date().toISOString()
      };
      
      setMessages(prev => [...prev, tempMessage]);
      setNewMessage('');
      setAiSuggestion(null); // Clear suggestion after sending
      toast.success('Message sent successfully');
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleApproveSuggestion = () => {
    if (aiSuggestion) {
      if (editingSuggestion) {
        handleSendMessage(editedContent);
        setEditingSuggestion(false);
        setEditedContent('');
      } else {
        handleSendMessage(aiSuggestion.content);
      }
    }
  };

  const handleRejectSuggestion = () => {
    setAiSuggestion(null);
    toast.info('AI suggestion rejected');
  };

  const handleEscalateTicket = async () => {
    try {
      await aiOrchestratorService.escalate({
        ticket_id: ticketId,
        reason: aiSuggestion?.escalation_reason || 'Manual escalation requested',
        priority: 'high',
        notes: `Escalated from AI suggestion. Original issue: ${ticket?.subject}`
      });
      
      // Update ticket status
      await ticketsApi.update(ticketId, { 
        status: 'pending',
        priority: 'high'
      });
      
      toast.success('Ticket escalated successfully');
      loadTicket(); // Reload to get updated status
    } catch (error) {
      console.error('Error escalating ticket:', error);
      toast.error('Failed to escalate ticket');
    }
  };

  const handleEditSuggestion = () => {
    setEditingSuggestion(true);
    setEditedContent(aiSuggestion?.content || '');
  };

  const getPriorityBadge = (priority: string) => {
    const priorityConfig = {
      low: { color: 'bg-gray-100 text-gray-800', label: 'Low' },
      medium: { color: 'bg-blue-100 text-blue-800', label: 'Medium' },
      high: { color: 'bg-orange-100 text-orange-800', label: 'High' },
      urgent: { color: 'bg-red-100 text-red-800', label: 'Urgent' }
    };
    
    const config = priorityConfig[priority as keyof typeof priorityConfig] || priorityConfig.medium;
    
    return (
      <Badge className={config.color}>
        {config.label}
      </Badge>
    );
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      open: { color: 'bg-green-100 text-green-800', label: 'Open' },
      pending: { color: 'bg-yellow-100 text-yellow-800', label: 'Pending' },
      resolved: { color: 'bg-blue-100 text-blue-800', label: 'Resolved' },
      closed: { color: 'bg-gray-100 text-gray-800', label: 'Closed' }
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
        <span className="ml-2">Loading ticket...</span>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">Ticket not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full max-h-[900px]">
      {/* Header */}
      <div className="p-6 border-b bg-white">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center space-x-3 mb-2">
              <h1 className="text-2xl font-bold">{ticket.title}</h1>
              {getStatusBadge(ticket.status)}
              {getPriorityBadge(ticket.priority)}
            </div>
            <p className="text-gray-600 mb-4">{ticket.subject}</p>
            
            {/* Customer Info */}
            <div className="flex items-center space-x-6 text-sm">
              <div className="flex items-center space-x-2">
                <User className="h-4 w-4 text-gray-400" />
                <span>{ticket.customer_first_name} {ticket.customer_last_name}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Mail className="h-4 w-4 text-gray-400" />
                <span>{ticket.customer_email}</span>
              </div>
              {ticket.customer_phone && (
                <div className="flex items-center space-x-2">
                  <Phone className="h-4 w-4 text-gray-400" />
                  <span>{ticket.customer_phone}</span>
                </div>
              )}
              {ticket.customer_company && (
                <div className="flex items-center space-x-2">
                  <Building className="h-4 w-4 text-gray-400" />
                  <span>{ticket.customer_company}</span>
                </div>
              )}
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <Select value={ticket.status} onValueChange={(value) => {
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
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
            
            <Select value={ticket.priority} onValueChange={(value) => {
              // Handle priority change
              console.log('Priority changed to:', value);
            }}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* AI Suggestion Banner */}
      {aiSuggestion && (
        <div className="p-4 bg-blue-50 border-b">
          <Alert className="border-blue-200">
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                <Bot className="h-5 w-5 text-blue-600" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <h4 className="font-semibold text-blue-900">AI Suggestion</h4>
                    <Badge variant="outline" className="text-xs">
                      {Math.round(aiSuggestion.confidence * 100)}% confidence
                    </Badge>
                    {aiSuggestion.type === 'escalation' && (
                      <Badge className="bg-red-100 text-red-800">
                        <ArrowUp className="h-3 w-3 mr-1" />
                        Escalation Recommended
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center space-x-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setAiSuggestion(null)}
                    >
                      <XCircle className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                
                <AlertDescription>
                  {editingSuggestion ? (
                    <div className="space-y-3">
                      <Textarea
                        value={editedContent}
                        onChange={(e) => setEditedContent(e.target.value)}
                        rows={4}
                        className="w-full"
                      />
                      <div className="flex items-center space-x-2">
                        <Button size="sm" onClick={handleApproveSuggestion}>
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Send Edited Response
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => {
                            setEditingSuggestion(false);
                            setEditedContent('');
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-blue-800 whitespace-pre-wrap">
                        {aiSuggestion.content}
                      </p>
                      
                      <div className="flex items-center space-x-2 text-xs text-blue-700">
                        <Lightbulb className="h-3 w-3" />
                        <span className="font-medium">Reasoning:</span>
                        <span>{aiSuggestion.reasoning}</span>
                      </div>
                      
                      {aiSuggestion.sources.length > 0 && (
                        <div className="flex items-center space-x-2 text-xs text-blue-700">
                          <ExternalLink className="h-3 w-3" />
                          <span className="font-medium">Sources:</span>
                          <span>{aiSuggestion.sources.join(', ')}</span>
                        </div>
                      )}
                      
                      <div className="flex items-center space-x-2">
                        <Button size="sm" onClick={handleApproveSuggestion}>
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Send Response
                        </Button>
                        <Button variant="outline" size="sm" onClick={handleEditSuggestion}>
                          <Edit className="h-4 w-4 mr-2" />
                          Edit & Send
                        </Button>
                        {aiSuggestion.type === 'escalation' && (
                          <Button variant="outline" size="sm" onClick={handleEscalateTicket}>
                            <ArrowUp className="h-4 w-4 mr-2" />
                            Escalate Ticket
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={handleRejectSuggestion}>
                          <ThumbsDown className="h-4 w-4 mr-2" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  )}
                </AlertDescription>
              </div>
            </div>
          </Alert>
          
          {loadingAI && (
            <div className="flex items-center space-x-2 mt-2 text-sm text-blue-600">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
              <span>Generating AI suggestion...</span>
            </div>
          )}
        </div>
      )}

      {/* Messages */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${
                message.role === 'agent' ? 'justify-end' : 'justify-start'
              }`}
            >
              <div className="flex items-start space-x-3 max-w-2xl">
                {message.role === 'customer' && (
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>
                      {ticket.customer_first_name?.[0]}{ticket.customer_last_name?.[0]}
                    </AvatarFallback>
                  </Avatar>
                )}
                
                <div
                  className={`px-4 py-3 rounded-lg ${
                    message.role === 'customer'
                      ? 'bg-gray-100 text-gray-900'
                      : message.role === 'agent'
                      ? 'bg-blue-600 text-white'
                      : 'bg-yellow-50 text-yellow-800 border border-yellow-200'
                  }`}
                >
                  <div className="flex items-center space-x-2 mb-1">
                    <span className="text-xs font-medium opacity-70">
                      {message.role === 'customer' 
                        ? `${ticket.customer_first_name} ${ticket.customer_last_name}`
                        : message.role === 'agent'
                        ? 'Support Agent'
                        : 'System'
                      }
                    </span>
                    <span className="text-xs opacity-50">
                      {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
                    </span>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                </div>
                
                {message.role === 'agent' && (
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>SA</AvatarFallback>
                  </Avatar>
                )}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      {/* Message Input */}
      <div className="border-t p-4 bg-white">
        <div className="flex items-end space-x-3">
          <div className="flex-1">
            <Textarea
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Type your response..."
              rows={3}
              className="resize-none"
              onKeyPress={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
            />
          </div>
          
          <Button
            onClick={() => handleSendMessage()}
            disabled={!newMessage.trim() || sending}
            size="lg"
          >
            {sending ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
        
        <div className="flex items-center justify-between mt-3 text-sm text-gray-500">
          <div className="flex items-center space-x-4">
            <span>Press Enter to send, Shift+Enter for new line</span>
          </div>
          
          <div className="flex items-center space-x-2">
            <Clock className="h-4 w-4" />
            <span>Created {formatDistanceToNow(new Date(ticket.created_at), { addSuffix: true })}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
