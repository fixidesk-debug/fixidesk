import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Activity, 
  Brain, 
  Users, 
  MessageSquare, 
  Phone, 
  Mail, 
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Clock,
  Zap
} from 'lucide-react';

interface AIDecision {
  id: string;
  customerId: string;
  timestamp: Date;
  action: string;
  confidence: number;
  channel: string;
  resolved: boolean;
  reasoning: string[];
}

interface CustomerJourney {
  id: string;
  customerId: string;
  journeyType: string;
  currentStage: string;
  progress: number;
  startedAt: Date;
  aiDecisions: number;
}

interface WorkflowExecution {
  id: string;
  workflowId: string;
  status: 'running' | 'completed' | 'failed';
  progress: number;
  startedAt: Date;
  customerId: string;
}

interface UnifiedMetrics {
  totalInteractions: number;
  aiResolutionRate: number;
  averageResponseTime: number;
  customerSatisfaction: number;
  activeJourneys: number;
  completedWorkflows: number;
  escalationRate: number;
}

export const UnifiedAIOrchestrator: React.FC = () => {
  const [metrics, setMetrics] = useState<UnifiedMetrics>({
    totalInteractions: 0,
    aiResolutionRate: 0,
    averageResponseTime: 0,
    customerSatisfaction: 0,
    activeJourneys: 0,
    completedWorkflows: 0,
    escalationRate: 0
  });

  const [recentDecisions, setRecentDecisions] = useState<AIDecision[]>([]);
  const [activeJourneys, setActiveJourneys] = useState<CustomerJourney[]>([]);
  const [runningWorkflows, setRunningWorkflows] = useState<WorkflowExecution[]>([]);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    // WebSocket connection for real-time updates
    const ws = new WebSocket('ws://localhost:8085');
    
    ws.onopen = () => {
      setIsConnected(true);
      // Subscribe to all events
      ws.send(JSON.stringify({ type: 'subscribe', channel: '*' }));
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      handleRealtimeUpdate(data);
    };

    ws.onclose = () => {
      setIsConnected(false);
    };

    // Load initial data
    loadDashboardData();

    return () => {
      ws.close();
    };
  }, []);

  const handleRealtimeUpdate = (data: any) => {
    switch (data.type) {
      case 'ai_decision':
        setRecentDecisions(prev => [data.decision, ...prev.slice(0, 9)]);
        break;
      case 'journey_updated':
        setActiveJourneys(prev => 
          prev.map(j => j.id === data.journey.id ? data.journey : j)
        );
        break;
      case 'workflow_started':
        setRunningWorkflows(prev => [data.execution, ...prev]);
        break;
      case 'workflow_completed':
        setRunningWorkflows(prev => 
          prev.filter(w => w.id !== data.execution.id)
        );
        break;
      case 'metrics_updated':
        setMetrics(data.metrics);
        break;
    }
  };

  const loadDashboardData = async () => {
    try {
      // Load metrics
      const metricsResponse = await fetch('/api/unified/analytics/overview', {
        headers: { 'X-Tenant-ID': 'default' }
      });
      if (metricsResponse.ok) {
        const metricsData = await metricsResponse.json();
        setMetrics(metricsData.analytics);
      }

      // Load active workflows
      const workflowsResponse = await fetch('/api/unified/workflow/active');
      if (workflowsResponse.ok) {
        const workflowsData = await workflowsResponse.json();
        setRunningWorkflows(workflowsData.executions);
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    }
  };

  const triggerBulkSync = async () => {
    try {
      const response = await fetch('/api/unified/bulk/customer-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-ID': 'default'
        },
        body: JSON.stringify({
          customerIds: ['all'] // This would be replaced with actual customer IDs
        })
      });

      if (response.ok) {
        alert('Bulk sync initiated successfully');
      }
    } catch (error) {
      console.error('Error triggering bulk sync:', error);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800';
      case 'running': return 'bg-blue-100 text-blue-800';
      case 'failed': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getChannelIcon = (channel: string) => {
    switch (channel) {
      case 'chat': return <MessageSquare className="h-4 w-4" />;
      case 'voice': return <Phone className="h-4 w-4" />;
      case 'email': return <Mail className="h-4 w-4" />;
      default: return <Activity className="h-4 w-4" />;
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">AI Orchestrator</h1>
          <p className="text-gray-600">Unified autonomous customer support management</p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="text-sm text-gray-600">
              {isConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <Button onClick={triggerBulkSync} variant="outline">
            <Zap className="h-4 w-4 mr-2" />
            Sync All Customers
          </Button>
        </div>
      </div>

      {/* Metrics Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">AI Resolution Rate</p>
                <p className="text-2xl font-bold text-gray-900">
                  {(metrics.aiResolutionRate * 100).toFixed(1)}%
                </p>
              </div>
              <Brain className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Active Journeys</p>
                <p className="text-2xl font-bold text-gray-900">{metrics.activeJourneys}</p>
              </div>
              <Users className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Avg Response Time</p>
                <p className="text-2xl font-bold text-gray-900">
                  {metrics.averageResponseTime.toFixed(1)}s
                </p>
              </div>
              <Clock className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Customer Satisfaction</p>
                <p className="text-2xl font-bold text-gray-900">
                  {metrics.customerSatisfaction.toFixed(1)}/5
                </p>
              </div>
              <TrendingUp className="h-8 w-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Dashboard */}
      <Tabs defaultValue="decisions" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="decisions">AI Decisions</TabsTrigger>
          <TabsTrigger value="journeys">Customer Journeys</TabsTrigger>
          <TabsTrigger value="workflows">Active Workflows</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="decisions" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Brain className="h-5 w-5 mr-2" />
                Recent AI Decisions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentDecisions.map((decision) => (
                  <div key={decision.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center space-x-4">
                      {getChannelIcon(decision.channel)}
                      <div>
                        <p className="font-medium">Customer {decision.customerId}</p>
                        <p className="text-sm text-gray-600">{decision.action}</p>
                        <p className="text-xs text-gray-500">
                          {decision.reasoning.join(', ')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Badge variant={decision.resolved ? 'default' : 'secondary'}>
                        {decision.resolved ? 'Resolved' : 'In Progress'}
                      </Badge>
                      <span className="text-sm text-gray-600">
                        {(decision.confidence * 100).toFixed(0)}%
                      </span>
                      {decision.resolved ? (
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      ) : (
                        <Clock className="h-4 w-4 text-orange-600" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="journeys" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Users className="h-5 w-5 mr-2" />
                Active Customer Journeys
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {activeJourneys.map((journey) => (
                  <div key={journey.id} className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="font-medium">Customer {journey.customerId}</p>
                        <p className="text-sm text-gray-600">{journey.journeyType}</p>
                      </div>
                      <Badge variant="outline">{journey.currentStage}</Badge>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full" 
                        style={{ width: `${journey.progress}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                      <span>{journey.aiDecisions} AI decisions</span>
                      <span>{journey.progress}% complete</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="workflows" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Activity className="h-5 w-5 mr-2" />
                Running Workflows
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {runningWorkflows.map((workflow) => (
                  <div key={workflow.id} className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="font-medium">{workflow.workflowId}</p>
                        <p className="text-sm text-gray-600">Customer {workflow.customerId}</p>
                      </div>
                      <Badge className={getStatusColor(workflow.status)}>
                        {workflow.status}
                      </Badge>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-green-600 h-2 rounded-full" 
                        style={{ width: `${workflow.progress}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                      <span>Started {new Date(workflow.startedAt).toLocaleTimeString()}</span>
                      <span>{workflow.progress}% complete</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Performance Metrics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span>Total Interactions</span>
                    <span className="font-bold">{metrics.totalInteractions.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Completed Workflows</span>
                    <span className="font-bold">{metrics.completedWorkflows}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Escalation Rate</span>
                    <span className="font-bold">{(metrics.escalationRate * 100).toFixed(1)}%</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>System Health</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span>AI Orchestrator</span>
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Cross-Service Integration</span>
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Workflow Engine</span>
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Real-time Events</span>
                    {isConnected ? (
                      <CheckCircle className="h-5 w-5 text-green-600" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 text-red-600" />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};
