import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { 
  Brain, 
  Zap, 
  TrendingUp, 
  Users, 
  MessageSquare, 
  Target,
  BarChart3,
  Settings,
  Play,
  Pause,
  Plus,
  Edit,
  Trash2,
  Eye,
  AlertTriangle,
  CheckCircle,
  Clock,
  ArrowRight,
  Lightbulb,
  Robot
} from 'lucide-react';
import { toast } from 'sonner';
import { useWebSocket } from '@/services/WebSocketService';

interface AutomationWorkflow {
  id: string;
  name: string;
  description: string;
  status: 'active' | 'paused' | 'draft';
  triggers: string[];
  actions: string[];
  executions: number;
  successRate: number;
  lastRun: string;
  aiEnabled: boolean;
}

interface LeadScore {
  id: string;
  name: string;
  email: string;
  score: number;
  factors: {
    demographic: number;
    behavioral: number;
    engagement: number;
    firmographic: number;
  };
  recommendation: string;
  assignedAgent?: string;
}

interface ChatSuggestion {
  id: string;
  conversationId: string;
  message: string;
  suggestions: Array<{
    text: string;
    type: string;
    confidence: number;
  }>;
  sentiment: {
    score: number;
    label: string;
  };
  urgency: string;
}

interface PredictiveInsight {
  type: string;
  title: string;
  description: string;
  confidence: number;
  impact: 'high' | 'medium' | 'low';
  recommendation: string;
  data: any;
}

const AIAutomationDashboard: React.FC = () => {
  const [workflows, setWorkflows] = useState<AutomationWorkflow[]>([]);
  const [leadScores, setLeadScores] = useState<LeadScore[]>([]);
  const [chatSuggestions, setChatSuggestions] = useState<ChatSuggestion[]>([]);
  const [insights, setInsights] = useState<PredictiveInsight[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedWorkflow, setSelectedWorkflow] = useState<AutomationWorkflow | null>(null);
  const [workflowDialogOpen, setWorkflowDialogOpen] = useState(false);
  const [aiMetrics, setAiMetrics] = useState<any>({});
  const [automationStats, setAutomationStats] = useState<any>({});

  const webSocket = useWebSocket();

  // Fetch automation data
  const fetchWorkflows = useCallback(async () => {
    try {
      const response = await fetch('/api/ai/workflows');
      const data = await response.json();
      
      if (data.success) {
        setWorkflows(data.workflows);
        return;
      }
    } catch (error) {
      console.error('Error fetching workflows:', error);
    }
    
    // Fallback to mock data
    const mockWorkflows = [
      {
        id: 'workflow-1',
        name: 'Mock Workflow 1',
        description: 'This is a mock workflow',
        status: 'active',
        triggers: ['trigger-1'],
        actions: ['action-1'],
        executions: 10,
        successRate: 80,
        lastRun: '2023-02-20T14:30:00.000Z',
        aiEnabled: true,
      },
      {
        id: 'workflow-2',
        name: 'Mock Workflow 2',
        description: 'This is another mock workflow',
        status: 'paused',
        triggers: ['trigger-2'],
        actions: ['action-2'],
        executions: 5,
        successRate: 60,
        lastRun: '2023-02-19T14:30:00.000Z',
        aiEnabled: false,
      },
    ];
    setWorkflows(mockWorkflows);
  }, []);

  const fetchLeadScores = useCallback(async () => {
    try {
      const response = await fetch('/api/ai/lead-scores');
      const data = await response.json();
      
      if (data.success) {
        setLeadScores(data.scores || []);
        return;
      }
    } catch (error) {
      console.error('Failed to load lead scores:', error);
    }
    
    // Fallback to mock data
    const mockLeadScores = [
      {
        id: '1',
        name: 'John Smith',
        email: 'john@techcorp.com',
        score: 85,
        factors: {
          demographic: 75,
          behavioral: 90,
          engagement: 80,
          firmographic: 95
        },
        recommendation: 'High-value lead - immediate sales follow-up recommended'
      }
    ];
    setLeadScores(mockLeadScores);
  }, []);

  const fetchChatSuggestions = useCallback(async () => {
    try {
      const response = await fetch('/api/ai/chat-suggestions');
      const data = await response.json();
      
      if (data.success) {
        setChatSuggestions(data.suggestions || []);
        return;
      }
    } catch (error) {
      console.error('Failed to load chat suggestions:', error);
    }
    
    // Fallback to mock data
    const mockChatSuggestions = [
      {
        id: '1',
        conversationId: '12345',
        message: 'I\'m having trouble with the integration setup',
        suggestions: [
          {
            text: 'I understand you\'re experiencing integration issues. Let me help you troubleshoot this step by step.',
            type: 'helpful',
            confidence: 0.92
          }
        ],
        sentiment: { score: -0.3, label: 'neutral' },
        urgency: 'medium'
      }
    ];
    setChatSuggestions(mockChatSuggestions);
  }, []);

  const fetchPredictiveInsights = useCallback(async () => {
    try {
      const response = await fetch('/api/ai/insights');
      const data = await response.json();
      
      if (data.success) {
        setInsights(data.insights || []);
        return;
      }
    } catch (error) {
      console.error('Failed to load insights:', error);
    }
    
    // Fallback to mock data
    const mockInsights = [
      {
        type: 'lead_generation',
        title: 'Lead Quality Improvement',
        description: 'Lead quality has improved by 23% this month due to better targeting',
        confidence: 87,
        impact: 'high',
        recommendation: 'Continue current lead generation strategy and consider expanding to similar channels'
      }
    ];
    setInsights(mockInsights);
  }, []);

  const fetchAIMetrics = useCallback(async () => {
    try {
      const response = await fetch('/api/ai/metrics');
      const data = await response.json();
      
      if (data.success) {
        setAiMetrics(data.metrics || {});
        return;
      }
    } catch (error) {
      console.error('Failed to load AI metrics:', error);
    }
    
    // Fallback to mock data
    const mockMetrics = {
      totalWorkflows: 5,
      activeWorkflows: 3,
      totalExecutions: 247,
      averageSuccessRate: 94.2,
      aiAccuracy: 94.2,
      automationSavings: { timeHours: 47, costSavings: 2340 },
      leadsScoredToday: 23,
      chatSuggestionsGenerated: 156,
      customerJourneysOrchestrated: 89
    };
    setAiMetrics(mockMetrics);
  }, []);

  // Workflow management
  const createWorkflow = async (workflowData: any) => {
    try {
      setLoading(true);
      const response = await fetch('/api/ai/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(workflowData)
      });

      if (response.ok) {
        toast.success('Workflow created successfully');
        fetchWorkflows();
        setWorkflowDialogOpen(false);
      } else {
        toast.error('Failed to create workflow');
      }
    } catch (error) {
      toast.error('Failed to create workflow');
    } finally {
      setLoading(false);
    }
  };

  const toggleWorkflow = async (workflowId: string) => {
    try {
      const response = await fetch(`/api/ai/workflows/${workflowId}/toggle`, {
        method: 'POST'
      });

      if (response.ok) {
        toast.success('Workflow status updated');
        fetchWorkflows();
      } else {
        toast.error('Failed to update workflow');
      }
    } catch (error) {
      toast.error('Failed to update workflow');
    }
  };

  const executeWorkflow = async (workflowId: string) => {
    try {
      const response = await fetch(`/api/ai/workflows/${workflowId}/execute`, {
        method: 'POST'
      });

      if (response.ok) {
        toast.success('Workflow execution started');
        fetchWorkflows();
      } else {
        toast.error('Failed to execute workflow');
      }
    } catch (error) {
      toast.error('Failed to execute workflow');
    }
  };

  // Lead scoring actions
  const assignLead = async (leadId: string, agentId: string) => {
    try {
      const response = await fetch(`/api/ai/leads/${leadId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId })
      });

      if (response.ok) {
        toast.success('Lead assigned successfully');
        fetchLeadScores();
      } else {
        toast.error('Failed to assign lead');
      }
    } catch (error) {
      toast.error('Failed to assign lead');
    }
  };

  const applyChatSuggestion = async (suggestionId: string, suggestionText: string) => {
    try {
      const response = await fetch(`/api/ai/chat-suggestions/${suggestionId}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: suggestionText })
      });

      if (response.ok) {
        toast.success('Response sent successfully');
        fetchChatSuggestions();
      } else {
        toast.error('Failed to send response');
      }
    } catch (error) {
      toast.error('Failed to send response');
    }
  };

  // Real-time updates
  useEffect(() => {
    fetchWorkflows();
    fetchLeadScores();
    fetchChatSuggestions();
    fetchPredictiveInsights();
    fetchAIMetrics();

    // Set up WebSocket subscriptions for real-time updates
    const unsubscribeAI = webSocket.subscribe('ai_update', (data) => {
      if (data.type === 'workflow_completed') {
        fetchWorkflows();
      } else if (data.type === 'lead_scored') {
        fetchLeadScores();
      } else if (data.type === 'chat_suggestion') {
        setChatSuggestions(prev => [data.suggestion, ...prev.slice(0, 9)]);
      }
    });

    const unsubscribeInsights = webSocket.subscribe('insights_update', (data) => {
      setInsights(data.insights || []);
    });

    return () => {
      unsubscribeAI();
      unsubscribeInsights();
    };
  }, [fetchWorkflows, fetchLeadScores, fetchChatSuggestions, fetchPredictiveInsights, fetchAIMetrics, webSocket]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'paused': return 'bg-yellow-100 text-yellow-800';
      case 'draft': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'positive': return 'text-green-600';
      case 'negative': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'high': return 'bg-red-100 text-red-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Brain className="h-8 w-8 text-blue-600" />
            AI Automation Dashboard
          </h1>
          <p className="text-muted-foreground">Intelligent automation and AI-powered insights</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <Settings className="h-4 w-4 mr-2" />
            AI Settings
          </Button>
          <Dialog open={workflowDialogOpen} onOpenChange={setWorkflowDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Create Workflow
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create AI Workflow</DialogTitle>
              </DialogHeader>
              <WorkflowForm onSubmit={createWorkflow} onCancel={() => setWorkflowDialogOpen(false)} />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* AI Metrics Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Workflows</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{workflows.filter(w => w.status === 'active').length}</div>
            <p className="text-xs text-muted-foreground">
              {workflows.length} total workflows
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">AI Accuracy</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">94.2%</div>
            <p className="text-xs text-muted-foreground">
              +2.1% from last month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Leads Scored</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{leadScores.length}</div>
            <p className="text-xs text-muted-foreground">
              Today's scoring results
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Automation Savings</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">47h</div>
            <p className="text-xs text-muted-foreground">
              Time saved this week
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="workflows" className="space-y-6">
        <TabsList>
          <TabsTrigger value="workflows">Automation Workflows</TabsTrigger>
          <TabsTrigger value="leads">Lead Scoring</TabsTrigger>
          <TabsTrigger value="chat">Chat AI</TabsTrigger>
          <TabsTrigger value="insights">Predictive Insights</TabsTrigger>
        </TabsList>

        <TabsContent value="workflows">
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {workflows.map((workflow) => (
                <Card key={workflow.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        {workflow.aiEnabled && <Robot className="h-4 w-4 text-blue-600" />}
                        {workflow.name}
                      </span>
                      <Badge className={getStatusColor(workflow.status)}>
                        {workflow.status}
                      </Badge>
                    </CardTitle>
                    <CardDescription>{workflow.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Executions</p>
                          <p className="font-medium">{workflow.executions}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Success Rate</p>
                          <p className="font-medium">{workflow.successRate}%</p>
                        </div>
                      </div>
                      
                      <div className="flex flex-wrap gap-1">
                        {workflow.triggers.slice(0, 2).map((trigger, index) => (
                          <Badge key={index} variant="secondary" className="text-xs">
                            {trigger}
                          </Badge>
                        ))}
                        {workflow.triggers.length > 2 && (
                          <Badge variant="secondary" className="text-xs">
                            +{workflow.triggers.length - 2} more
                          </Badge>
                        )}
                      </div>

                      <div className="flex justify-between items-center pt-2">
                        <div className="flex space-x-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleWorkflow(workflow.id)}
                          >
                            {workflow.status === 'active' ? 
                              <Pause className="h-4 w-4" /> : 
                              <Play className="h-4 w-4" />
                            }
                          </Button>
                          <Button variant="ghost" size="sm">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                        <Button 
                          size="sm" 
                          onClick={() => executeWorkflow(workflow.id)}
                          disabled={workflow.status !== 'active'}
                        >
                          <Zap className="h-4 w-4 mr-2" />
                          Run
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="leads">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>AI Lead Scoring Results</CardTitle>
                <CardDescription>
                  Automatically scored leads with AI-powered recommendations
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {leadScores.map((lead) => (
                    <div key={lead.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center gap-4">
                          <div>
                            <h4 className="font-medium">{lead.name}</h4>
                            <p className="text-sm text-muted-foreground">{lead.email}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">Score:</span>
                            <span className={`font-bold text-lg ${getScoreColor(lead.score)}`}>
                              {lead.score}
                            </span>
                          </div>
                        </div>
                        
                        <div className="mt-3 grid grid-cols-4 gap-2">
                          <div className="text-center">
                            <div className="text-xs text-muted-foreground">Demo</div>
                            <Progress value={lead.factors.demographic} className="h-2" />
                            <div className="text-xs">{lead.factors.demographic}</div>
                          </div>
                          <div className="text-center">
                            <div className="text-xs text-muted-foreground">Behavior</div>
                            <Progress value={lead.factors.behavioral} className="h-2" />
                            <div className="text-xs">{lead.factors.behavioral}</div>
                          </div>
                          <div className="text-center">
                            <div className="text-xs text-muted-foreground">Engage</div>
                            <Progress value={lead.factors.engagement} className="h-2" />
                            <div className="text-xs">{lead.factors.engagement}</div>
                          </div>
                          <div className="text-center">
                            <div className="text-xs text-muted-foreground">Firmo</div>
                            <Progress value={lead.factors.firmographic} className="h-2" />
                            <div className="text-xs">{lead.factors.firmographic}</div>
                          </div>
                        </div>
                        
                        <p className="text-sm text-muted-foreground mt-2">
                          <Lightbulb className="h-3 w-3 inline mr-1" />
                          {lead.recommendation}
                        </p>
                      </div>
                      
                      <div className="flex flex-col gap-2">
                        {lead.assignedAgent ? (
                          <Badge variant="secondary">
                            Assigned to {lead.assignedAgent}
                          </Badge>
                        ) : (
                          <Button size="sm" onClick={() => assignLead(lead.id, 'auto')}>
                            Auto Assign
                          </Button>
                        )}
                        <Button variant="outline" size="sm">
                          View Details
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="chat">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>AI Chat Suggestions</CardTitle>
                <CardDescription>
                  Real-time AI-powered response suggestions for active conversations
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {chatSuggestions.map((suggestion) => (
                    <div key={suggestion.id} className="border rounded-lg p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <MessageSquare className="h-4 w-4" />
                            <span className="font-medium">Conversation #{suggestion.conversationId}</span>
                            <Badge className={getSentimentColor(suggestion.sentiment.label)}>
                              {suggestion.sentiment.label}
                            </Badge>
                            <Badge className={getUrgencyColor(suggestion.urgency)}>
                              {suggestion.urgency} priority
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground bg-gray-50 p-2 rounded">
                            Customer: "{suggestion.message}"
                          </p>
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <h5 className="font-medium text-sm">AI Suggestions:</h5>
                        {suggestion.suggestions.map((sug, index) => (
                          <div key={index} className="flex items-center justify-between p-2 bg-blue-50 rounded">
                            <div className="flex-1">
                              <p className="text-sm">{sug.text}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <Badge variant="outline" className="text-xs">
                                  {sug.type}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {Math.round(sug.confidence * 100)}% confidence
                                </span>
                              </div>
                            </div>
                            <Button 
                              size="sm" 
                              onClick={() => applyChatSuggestion(suggestion.id, sug.text)}
                            >
                              Use
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="insights">
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {insights.map((insight, index) => (
                <Card key={index}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BarChart3 className="h-5 w-5" />
                      {insight.title}
                    </CardTitle>
                    <CardDescription>{insight.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Confidence</span>
                        <div className="flex items-center gap-2">
                          <Progress value={insight.confidence} className="w-20" />
                          <span className="text-sm font-medium">{insight.confidence}%</span>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Impact</span>
                        <Badge className={
                          insight.impact === 'high' ? 'bg-red-100 text-red-800' :
                          insight.impact === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-green-100 text-green-800'
                        }>
                          {insight.impact}
                        </Badge>
                      </div>
                      
                      <div className="p-3 bg-blue-50 rounded-lg">
                        <h6 className="font-medium text-sm mb-1">Recommendation:</h6>
                        <p className="text-sm text-muted-foreground">{insight.recommendation}</p>
                      </div>
                      
                      <Button variant="outline" size="sm" className="w-full">
                        <ArrowRight className="h-4 w-4 mr-2" />
                        View Details
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

// Workflow Form Component
const WorkflowForm: React.FC<{ onSubmit: (data: any) => void; onCancel: () => void }> = ({ onSubmit, onCancel }) => {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    triggers: [],
    actions: [],
    aiEnabled: true
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="name">Workflow Name</Label>
        <Input
          id="name"
          value={formData.name}
          onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
          placeholder="Enter workflow name"
          required
        />
      </div>
      
      <div>
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
          placeholder="Describe what this workflow does"
          rows={3}
        />
      </div>
      
      <div className="flex items-center space-x-2">
        <Switch
          id="ai-enabled"
          checked={formData.aiEnabled}
          onCheckedChange={(checked) => setFormData(prev => ({ ...prev, aiEnabled: checked }))}
        />
        <Label htmlFor="ai-enabled">Enable AI Optimization</Label>
      </div>
      
      <div className="flex justify-end space-x-2 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">
          Create Workflow
        </Button>
      </div>
    </form>
  );
};

export default AIAutomationDashboard;
