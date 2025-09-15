import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Bot, 
  Phone, 
  Mail, 
  Users, 
  TrendingUp, 
  AlertTriangle,
  CheckCircle,
  Clock,
  Zap
} from 'lucide-react';

interface AutomationMetrics {
  totalFlows: number;
  activeFlows: number;
  todayExecutions: number;
  successRate: number;
  avgResponseTime: number;
  escalations: number;
}

interface FlowStatus {
  id: string;
  name: string;
  status: 'active' | 'paused' | 'error';
  executions: number;
  successRate: number;
  lastRun: string;
}

export function AutomationDashboard() {
  const [metrics, setMetrics] = useState<AutomationMetrics>({
    totalFlows: 12,
    activeFlows: 11,
    todayExecutions: 847,
    successRate: 94.2,
    avgResponseTime: 1.8,
    escalations: 23
  });

  const [flows, setFlows] = useState<FlowStatus[]>([
    { id: '1', name: 'Ticket Triage', status: 'active', executions: 234, successRate: 96.8, lastRun: '2 min ago' },
    { id: '2', name: 'AI Suggestions', status: 'active', executions: 189, successRate: 92.1, lastRun: '1 min ago' },
    { id: '3', name: 'Lead Enrichment', status: 'active', executions: 67, successRate: 98.5, lastRun: '5 min ago' },
    { id: '4', name: 'Call Recording', status: 'active', executions: 45, successRate: 89.3, lastRun: '3 min ago' },
    { id: '5', name: 'Missed Call Follow-up', status: 'active', executions: 78, successRate: 95.2, lastRun: '4 min ago' },
    { id: '6', name: 'Escalation Handler', status: 'active', executions: 23, successRate: 100, lastRun: '8 min ago' },
    { id: '7', name: 'Document Ingestion', status: 'paused', executions: 12, successRate: 91.7, lastRun: '2 hours ago' },
    { id: '8', name: 'Campaign Sync', status: 'active', executions: 156, successRate: 97.4, lastRun: '6 min ago' },
    { id: '9', name: 'Quota Monitoring', status: 'active', executions: 24, successRate: 100, lastRun: '1 hour ago' },
    { id: '10', name: 'Agent Approval', status: 'active', executions: 89, successRate: 93.8, lastRun: '2 min ago' },
    { id: '11', name: 'Organization Onboarding', status: 'active', executions: 3, successRate: 100, lastRun: '3 hours ago' }
  ]);

  const triggerAutomation = async (flowName: string, data: any) => {
    try {
      const endpoints: { [key: string]: string } = {
        'onboard': '/api/automation/onboard',
        'escalate': '/api/automation/escalate',
        'approve_ai': '/api/automation/ai/approve',
        'enrich_lead': '/api/automation/leads/enrich'
      };

      const endpoint = endpoints[flowName];
      if (!endpoint) return;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
        },
        body: JSON.stringify(data)
      });

      if (response.ok) {
        console.log(`${flowName} automation triggered successfully`);
        // Refresh metrics
        loadMetrics();
      }
    } catch (error) {
      console.error(`Failed to trigger ${flowName} automation:`, error);
    }
  };

  const loadMetrics = async () => {
    try {
      // In a real implementation, this would fetch from the automation service
      // For now, we'll simulate real-time updates
      setMetrics(prev => ({
        ...prev,
        todayExecutions: prev.todayExecutions + Math.floor(Math.random() * 5),
        successRate: 94.2 + (Math.random() - 0.5) * 2
      }));
    } catch (error) {
      console.error('Failed to load automation metrics:', error);
    }
  };

  useEffect(() => {
    const interval = setInterval(loadMetrics, 30000); // Update every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500';
      case 'paused': return 'bg-yellow-500';
      case 'error': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active': return <CheckCircle className="h-4 w-4" />;
      case 'paused': return <Clock className="h-4 w-4" />;
      case 'error': return <AlertTriangle className="h-4 w-4" />;
      default: return <Bot className="h-4 w-4" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Automation Dashboard</h1>
          <p className="text-muted-foreground">Monitor and manage your automated workflows</p>
        </div>
        <div className="flex gap-2">
          <Button 
            onClick={() => triggerAutomation('onboard', { org_name: 'Test Org', country: 'US' })}
            variant="outline"
          >
            <Zap className="h-4 w-4 mr-2" />
            Test Onboarding
          </Button>
          <Button 
            onClick={() => triggerAutomation('enrich_lead', { lead_id: 'test-123', email: 'test@example.com' })}
            variant="outline"
          >
            <Users className="h-4 w-4 mr-2" />
            Test Lead Enrichment
          </Button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Flows</CardTitle>
            <Bot className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.activeFlows}/{metrics.totalFlows}</div>
            <p className="text-xs text-muted-foreground">
              {Math.round((metrics.activeFlows / metrics.totalFlows) * 100)}% operational
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Executions</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.todayExecutions.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              +12% from yesterday
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.successRate.toFixed(1)}%</div>
            <Progress value={metrics.successRate} className="mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Response Time</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.avgResponseTime}s</div>
            <p className="text-xs text-muted-foreground">
              -0.3s from last hour
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Automation Flows */}
      <Card>
        <CardHeader>
          <CardTitle>Automation Flows</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {flows.map((flow) => (
              <div key={flow.id} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center space-x-4">
                  <div className={`w-3 h-3 rounded-full ${getStatusColor(flow.status)}`} />
                  <div>
                    <div className="font-medium">{flow.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {flow.executions} executions • {flow.successRate}% success rate
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <Badge variant={flow.status === 'active' ? 'default' : flow.status === 'paused' ? 'secondary' : 'destructive'}>
                    {getStatusIcon(flow.status)}
                    <span className="ml-1 capitalize">{flow.status}</span>
                  </Badge>
                  <div className="text-sm text-muted-foreground">
                    Last run: {flow.lastRun}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Automation Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center space-x-3">
              <Bot className="h-4 w-4 text-blue-500" />
              <span className="text-sm">AI Suggestion generated for ticket #1234</span>
              <span className="text-xs text-muted-foreground ml-auto">2 min ago</span>
            </div>
            <div className="flex items-center space-x-3">
              <Phone className="h-4 w-4 text-green-500" />
              <span className="text-sm">Missed call follow-up SMS sent to +1234567890</span>
              <span className="text-xs text-muted-foreground ml-auto">5 min ago</span>
            </div>
            <div className="flex items-center space-x-3">
              <Users className="h-4 w-4 text-purple-500" />
              <span className="text-sm">Lead enrichment completed for john@example.com</span>
              <span className="text-xs text-muted-foreground ml-auto">8 min ago</span>
            </div>
            <div className="flex items-center space-x-3">
              <Mail className="h-4 w-4 text-orange-500" />
              <span className="text-sm">Campaign event synced to CRM</span>
              <span className="text-xs text-muted-foreground ml-auto">12 min ago</span>
            </div>
            <div className="flex items-center space-x-3">
              <AlertTriangle className="h-4 w-4 text-red-500" />
              <span className="text-sm">Escalation triggered for high-priority ticket #5678</span>
              <span className="text-xs text-muted-foreground ml-auto">15 min ago</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
