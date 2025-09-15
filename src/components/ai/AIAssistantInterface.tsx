import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  Bot, 
  Send, 
  Mic, 
  MicOff, 
  Copy, 
  ThumbsUp, 
  ThumbsDown,
  Zap,
  Brain,
  Lightbulb,
  Target,
  TrendingUp,
  Users,
  MessageSquare,
  Phone,
  Mail,
  Settings,
  Play,
  Pause,
  Square,
  RefreshCw,
  Download,
  Share,
  Sparkles,
  Clock,
  CheckCircle,
  AlertTriangle,
  Info
} from 'lucide-react';
import { aiOrchestratorService, automationService } from '@/lib/api';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  type?: 'text' | 'suggestion' | 'automation' | 'analysis';
  metadata?: {
    confidence?: number;
    sources?: string[];
    actions?: Array<{ label: string; action: () => void }>;
  };
}

interface AutomationSuggestion {
  id: string;
  title: string;
  description: string;
  category: 'workflow' | 'response' | 'escalation' | 'routing';
  confidence: number;
  estimatedSavings: string;
  complexity: 'low' | 'medium' | 'high';
  prerequisites: string[];
  steps: Array<{ step: string; description: string }>;
}

interface AICapability {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  category: 'analysis' | 'automation' | 'prediction' | 'optimization';
  available: boolean;
}

export default function AIAssistantInterface() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [automationSuggestions, setAutomationSuggestions] = useState<AutomationSuggestion[]>([]);
  const [selectedContext, setSelectedContext] = useState('general');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const aiCapabilities: AICapability[] = [
    {
      id: 'sentiment-analysis',
      name: 'Sentiment Analysis',
      description: 'Analyze customer emotions and satisfaction levels',
      icon: <Brain className="h-4 w-4" />,
      category: 'analysis',
      available: true
    },
    {
      id: 'auto-routing',
      name: 'Smart Routing',
      description: 'Automatically route tickets to the best agent',
      icon: <Target className="h-4 w-4" />,
      category: 'automation',
      available: true
    },
    {
      id: 'response-suggestions',
      name: 'Response Suggestions',
      description: 'Generate contextual response recommendations',
      icon: <Lightbulb className="h-4 w-4" />,
      category: 'automation',
      available: true
    },
    {
      id: 'churn-prediction',
      name: 'Churn Prediction',
      description: 'Identify customers at risk of churning',
      icon: <TrendingUp className="h-4 w-4" />,
      category: 'prediction',
      available: true
    },
    {
      id: 'workload-optimization',
      name: 'Workload Optimization',
      description: 'Optimize agent schedules and capacity',
      icon: <Users className="h-4 w-4" />,
      category: 'optimization',
      available: true
    },
    {
      id: 'knowledge-extraction',
      name: 'Knowledge Extraction',
      description: 'Extract insights from conversation history',
      icon: <Sparkles className="h-4 w-4" />,
      category: 'analysis',
      available: false
    }
  ];

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    loadAutomationSuggestions();
    // Add welcome message
    setMessages([{
      id: '1',
      role: 'assistant',
      content: 'Hello! I\'m your AI assistant. I can help you analyze support data, suggest automations, predict trends, and optimize your operations. What would you like to explore today?',
      timestamp: new Date(),
      type: 'text'
    }]);
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadAutomationSuggestions = async () => {
    try {
      // Mock automation suggestions
      const suggestions: AutomationSuggestion[] = [
        {
          id: '1',
          title: 'Auto-categorize Billing Inquiries',
          description: 'Automatically categorize and route billing-related tickets to the billing team',
          category: 'routing',
          confidence: 92,
          estimatedSavings: '8 hours/week',
          complexity: 'low',
          prerequisites: ['Billing team setup', 'Category definitions'],
          steps: [
            { step: 'Define billing keywords', description: 'Create list of billing-related terms' },
            { step: 'Set up routing rules', description: 'Configure automatic assignment rules' },
            { step: 'Test and refine', description: 'Monitor accuracy and adjust as needed' }
          ]
        },
        {
          id: '2',
          title: 'Smart Response Templates',
          description: 'Generate contextual response templates based on ticket content and history',
          category: 'response',
          confidence: 87,
          estimatedSavings: '12 hours/week',
          complexity: 'medium',
          prerequisites: ['Response template library', 'Agent training'],
          steps: [
            { step: 'Analyze common responses', description: 'Identify frequently used response patterns' },
            { step: 'Create dynamic templates', description: 'Build templates with variable placeholders' },
            { step: 'Implement suggestion engine', description: 'Deploy AI-powered template suggestions' }
          ]
        },
        {
          id: '3',
          title: 'Escalation Prediction',
          description: 'Predict which tickets are likely to escalate and proactively assign senior agents',
          category: 'escalation',
          confidence: 78,
          estimatedSavings: '15 hours/week',
          complexity: 'high',
          prerequisites: ['Historical escalation data', 'Senior agent availability'],
          steps: [
            { step: 'Train prediction model', description: 'Use historical data to train ML model' },
            { step: 'Define escalation criteria', description: 'Set thresholds for escalation probability' },
            { step: 'Implement proactive routing', description: 'Route high-risk tickets to senior agents' }
          ]
        }
      ];

      setAutomationSuggestions(suggestions);
    } catch (error) {
      console.error('Error loading automation suggestions:', error);
    }
  };

  const handleSendMessage = async () => {
    if (!input.trim()) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date(),
      type: 'text'
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      // Simulate AI response
      await new Promise(resolve => setTimeout(resolve, 1500));

      const aiResponse: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: generateAIResponse(input),
        timestamp: new Date(),
        type: 'text',
        metadata: {
          confidence: Math.floor(Math.random() * 20) + 80,
          sources: ['Knowledge Base', 'Historical Data', 'Best Practices'],
          actions: [
            { label: 'Apply Suggestion', action: () => toast.success('Suggestion applied') },
            { label: 'Learn More', action: () => toast.info('Opening documentation') }
          ]
        }
      };

      setMessages(prev => [...prev, aiResponse]);
    } catch (error) {
      console.error('Error getting AI response:', error);
      toast.error('Failed to get AI response');
    } finally {
      setIsLoading(false);
    }
  };

  const generateAIResponse = (userInput: string): string => {
    const input = userInput.toLowerCase();
    
    if (input.includes('ticket') || input.includes('support')) {
      return 'Based on your ticket data, I can see that response times have improved by 18% this month. I recommend implementing automated categorization for billing inquiries, which could save an additional 8 hours per week. Would you like me to set up this automation?';
    }
    
    if (input.includes('customer') || input.includes('satisfaction')) {
      return 'Customer satisfaction is currently at 4.6/5, which is above your target. However, I\'ve identified 3 customers at high risk of churning. I suggest proactive outreach to TechCorp Inc. (85% churn risk) within the next 24 hours.';
    }
    
    if (input.includes('automation') || input.includes('workflow')) {
      return 'I\'ve analyzed your current workflows and identified 3 automation opportunities that could save 35 hours per week total. The highest impact would be implementing smart ticket routing based on content analysis. Shall I create a detailed implementation plan?';
    }
    
    if (input.includes('analytics') || input.includes('report')) {
      return 'Your support metrics show strong performance with room for optimization. Peak hours are 2-4 PM with 23% of daily volume. Adding 2 agents during this window could reduce response time by 40%. I can generate a detailed staffing recommendation report.';
    }
    
    return 'I understand you\'re looking for insights about your support operations. I can help with ticket analysis, automation suggestions, performance optimization, and predictive analytics. What specific area would you like to explore?';
  };

  const handleVoiceInput = () => {
    if (!isListening) {
      setIsListening(true);
      // Mock voice recognition
      setTimeout(() => {
        setInput('Show me automation opportunities for our support team');
        setIsListening(false);
        toast.success('Voice input captured');
      }, 2000);
    } else {
      setIsListening(false);
    }
  };

  const handleCopyMessage = (content: string) => {
    navigator.clipboard.writeText(content);
    toast.success('Message copied to clipboard');
  };

  const handleFeedback = (messageId: string, positive: boolean) => {
    toast.success(positive ? 'Thanks for the positive feedback!' : 'Thanks for the feedback. I\'ll improve.');
  };

  const implementAutomation = async (suggestion: AutomationSuggestion) => {
    try {
      toast.loading('Implementing automation...');
      
      // Simulate implementation
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      toast.success(`${suggestion.title} has been implemented successfully!`);
      
      // Add implementation message to chat
      const implementationMessage: ChatMessage = {
        id: Date.now().toString(),
        role: 'assistant',
        content: `I've successfully implemented "${suggestion.title}". This automation is now active and will start processing tickets according to the defined rules. You can monitor its performance in the automation dashboard.`,
        timestamp: new Date(),
        type: 'automation',
        metadata: {
          confidence: 95,
          actions: [
            { label: 'View Dashboard', action: () => toast.info('Opening automation dashboard') },
            { label: 'Configure Settings', action: () => toast.info('Opening settings') }
          ]
        }
      };
      
      setMessages(prev => [...prev, implementationMessage]);
    } catch (error) {
      toast.error('Failed to implement automation');
    }
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center">
            <Bot className="h-8 w-8 mr-3 text-blue-600" />
            AI Assistant
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Your intelligent support operations assistant
          </p>
        </div>
        
        <div className="flex items-center space-x-3">
          <Select value={selectedContext} onValueChange={setSelectedContext}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="general">General</SelectItem>
              <SelectItem value="tickets">Tickets</SelectItem>
              <SelectItem value="analytics">Analytics</SelectItem>
              <SelectItem value="automation">Automation</SelectItem>
            </SelectContent>
          </Select>
          
          <Button variant="outline" size="sm">
            <Settings className="h-4 w-4 mr-2" />
            Settings
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chat Interface */}
        <div className="lg:col-span-2">
          <Card className="h-[600px] flex flex-col">
            <CardHeader>
              <CardTitle className="flex items-center">
                <MessageSquare className="h-5 w-5 mr-2" />
                AI Chat
              </CardTitle>
              <CardDescription>
                Ask questions, get insights, and receive automation suggestions
              </CardDescription>
            </CardHeader>
            
            <CardContent className="flex-1 flex flex-col">
              {/* Messages */}
              <div className="flex-1 overflow-y-auto space-y-4 mb-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`flex items-start space-x-2 max-w-[80%] ${message.role === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
                      <Avatar className="h-8 w-8">
                        {message.role === 'user' ? (
                          <AvatarFallback>U</AvatarFallback>
                        ) : (
                          <AvatarFallback className="bg-blue-100 text-blue-600">
                            <Bot className="h-4 w-4" />
                          </AvatarFallback>
                        )}
                      </Avatar>
                      
                      <div className={`rounded-lg p-3 ${
                        message.role === 'user' 
                          ? 'bg-blue-600 text-white' 
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100'
                      }`}>
                        <p className="text-sm">{message.content}</p>
                        
                        {message.metadata && (
                          <div className="mt-2 space-y-2">
                            {message.metadata.confidence && (
                              <div className="flex items-center space-x-2">
                                <Badge variant="outline" className="text-xs">
                                  {message.metadata.confidence}% confident
                                </Badge>
                              </div>
                            )}
                            
                            {message.metadata.actions && (
                              <div className="flex flex-wrap gap-1">
                                {message.metadata.actions.map((action, index) => (
                                  <Button
                                    key={index}
                                    variant="outline"
                                    size="sm"
                                    className="text-xs h-6"
                                    onClick={action.action}
                                  >
                                    {action.label}
                                  </Button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs opacity-70">
                            {formatDistanceToNow(message.timestamp, { addSuffix: true })}
                          </span>
                          
                          {message.role === 'assistant' && (
                            <div className="flex items-center space-x-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0"
                                onClick={() => handleCopyMessage(message.content)}
                              >
                                <Copy className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0"
                                onClick={() => handleFeedback(message.id, true)}
                              >
                                <ThumbsUp className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0"
                                onClick={() => handleFeedback(message.id, false)}
                              >
                                <ThumbsDown className="h-3 w-3" />
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                
                {isLoading && (
                  <div className="flex justify-start">
                    <div className="flex items-center space-x-2">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="bg-blue-100 text-blue-600">
                          <Bot className="h-4 w-4" />
                        </AvatarFallback>
                      </Avatar>
                      <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-3">
                        <div className="flex space-x-1">
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                
                <div ref={messagesEndRef} />
              </div>
              
              {/* Input */}
              <div className="flex items-center space-x-2">
                <div className="flex-1 relative">
                  <Input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask me anything about your support operations..."
                    onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                    disabled={isLoading}
                  />
                </div>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleVoiceInput}
                  className={isListening ? 'bg-red-100 text-red-600' : ''}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </Button>
                
                <Button onClick={handleSendMessage} disabled={isLoading || !input.trim()}>
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* AI Capabilities */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Sparkles className="h-5 w-5 mr-2" />
                AI Capabilities
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {aiCapabilities.map((capability) => (
                  <div
                    key={capability.id}
                    className={`p-3 rounded-lg border ${
                      capability.available 
                        ? 'border-green-200 bg-green-50 dark:bg-green-950' 
                        : 'border-gray-200 bg-gray-50 dark:bg-gray-800'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center space-x-2">
                        {capability.icon}
                        <span className="text-sm font-medium">{capability.name}</span>
                      </div>
                      <Badge variant={capability.available ? 'default' : 'secondary'} className="text-xs">
                        {capability.available ? 'Active' : 'Coming Soon'}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400">
                      {capability.description}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Automation Suggestions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Zap className="h-5 w-5 mr-2" />
                Automation Suggestions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {automationSuggestions.map((suggestion) => (
                  <div key={suggestion.id} className="p-3 rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-950">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-sm font-medium">{suggestion.title}</h4>
                      <Badge variant="outline" className="text-xs">
                        {suggestion.confidence}% match
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                      {suggestion.description}
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-green-600 font-medium">
                        Saves {suggestion.estimatedSavings}
                      </span>
                      <Button
                        size="sm"
                        className="text-xs h-6"
                        onClick={() => implementAutomation(suggestion)}
                      >
                        Implement
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
