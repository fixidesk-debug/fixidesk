import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Workflow, 
  Play, 
  Pause, 
  Settings, 
  Plus,
  ArrowRight,
  Clock,
  CheckCircle,
  AlertCircle,
  Users,
  Phone,
  Mail,
  MessageSquare,
  Target,
  BarChart3
} from 'lucide-react';

interface WorkflowStep {
  id: string;
  type: 'trigger' | 'action' | 'condition' | 'delay';
  name: string;
  description: string;
  config: any;
  position: { x: number; y: number };
  connections: string[];
}

interface Workflow {
  id: string;
  name: string;
  description: string;
  status: 'active' | 'paused' | 'draft';
  trigger: string;
  steps: WorkflowStep[];
  stats: {
    triggered: number;
    completed: number;
    failed: number;
  };
  createdAt: string;
  lastRun?: string;
}

interface IntegratedWorkflowProps {
  tenantId: string;
}

const IntegratedWorkflow: React.FC<IntegratedWorkflowProps> = ({ tenantId }) => {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    loadWorkflows();
  }, [tenantId]);

  const loadWorkflows = async () => {
    // Mock workflows - in production, fetch from API
    const mockWorkflows: Workflow[] = [
      {
        id: '1',
        name: 'Lead Nurture Sequence',
        description: 'Automated follow-up sequence for new leads',
        status: 'active',
        trigger: 'New lead created',
        steps: [
          {
            id: 'trigger-1',
            type: 'trigger',
            name: 'New Lead',
            description: 'When a new lead is created in CRM',
            config: { source: 'crm', event: 'lead_created' },
            position: { x: 100, y: 100 },
            connections: ['delay-1']
          },
          {
            id: 'delay-1',
            type: 'delay',
            name: 'Wait 1 Hour',
            description: 'Wait 1 hour before sending welcome email',
            config: { duration: 3600 },
            position: { x: 300, y: 100 },
            connections: ['action-1']
          },
          {
            id: 'action-1',
            type: 'action',
            name: 'Send Welcome Email',
            description: 'Send personalized welcome email',
            config: { template: 'welcome_email', personalized: true },
            position: { x: 500, y: 100 },
            connections: ['delay-2']
          },
          {
            id: 'delay-2',
            type: 'delay',
            name: 'Wait 2 Days',
            description: 'Wait 2 days for engagement',
            config: { duration: 172800 },
            position: { x: 700, y: 100 },
            connections: ['condition-1']
          },
          {
            id: 'condition-1',
            type: 'condition',
            name: 'Email Opened?',
            description: 'Check if welcome email was opened',
            config: { field: 'email_opened', operator: 'equals', value: true },
            position: { x: 900, y: 100 },
            connections: ['action-2', 'action-3']
          },
          {
            id: 'action-2',
            type: 'action',
            name: 'Schedule Call',
            description: 'Schedule follow-up call (if email opened)',
            config: { action: 'schedule_call', priority: 'high' },
            position: { x: 1100, y: 50 },
            connections: []
          },
          {
            id: 'action-3',
            type: 'action',
            name: 'Send SMS',
            description: 'Send SMS follow-up (if email not opened)',
            config: { template: 'followup_sms' },
            position: { x: 1100, y: 150 },
            connections: []
          }
        ],
        stats: { triggered: 124, completed: 98, failed: 3 },
        createdAt: '2024-01-01T00:00:00Z',
        lastRun: '2024-01-10T14:30:00Z'
      },
      {
        id: '2',
        name: 'Customer Onboarding',
        description: 'Complete onboarding process for new customers',
        status: 'active',
        trigger: 'Deal closed won',
        steps: [
          {
            id: 'trigger-2',
            type: 'trigger',
            name: 'Deal Won',
            description: 'When a deal is marked as closed won',
            config: { source: 'crm', event: 'deal_won' },
            position: { x: 100, y: 100 },
            connections: ['action-4']
          },
          {
            id: 'action-4',
            type: 'action',
            name: 'Create Onboarding Tasks',
            description: 'Create tasks for customer success team',
            config: { template: 'onboarding_tasks' },
            position: { x: 300, y: 100 },
            connections: ['action-5']
          },
          {
            id: 'action-5',
            type: 'action',
            name: 'Send Welcome Package',
            description: 'Send welcome email with resources',
            config: { template: 'customer_welcome' },
            position: { x: 500, y: 100 },
            connections: ['action-6']
          },
          {
            id: 'action-6',
            type: 'action',
            name: 'Schedule Kickoff Call',
            description: 'Schedule onboarding kickoff call',
            config: { action: 'schedule_call', type: 'onboarding' },
            position: { x: 700, y: 100 },
            connections: []
          }
        ],
        stats: { triggered: 45, completed: 42, failed: 1 },
        createdAt: '2024-01-05T00:00:00Z',
        lastRun: '2024-01-10T11:15:00Z'
      },
      {
        id: '3',
        name: 'Re-engagement Campaign',
        description: 'Re-engage inactive customers with personalized outreach',
        status: 'paused',
        trigger: 'Customer inactive 30 days',
        steps: [
          {
            id: 'trigger-3',
            type: 'trigger',
            name: 'Inactive Customer',
            description: 'Customer has been inactive for 30 days',
            config: { source: 'usage', condition: 'inactive_days >= 30' },
            position: { x: 100, y: 100 },
            connections: ['action-7']
          },
          {
            id: 'action-7',
            type: 'action',
            name: 'Send Check-in Email',
            description: 'Send personalized check-in email',
            config: { template: 'checkin_email' },
            position: { x: 300, y: 100 },
            connections: ['delay-3']
          },
          {
            id: 'delay-3',
            type: 'delay',
            name: 'Wait 1 Week',
            description: 'Wait for response',
            config: { duration: 604800 },
            position: { x: 500, y: 100 },
            connections: ['condition-2']
          },
          {
            id: 'condition-2',
            type: 'condition',
            name: 'Response Received?',
            description: 'Check if customer responded',
            config: { field: 'email_replied', operator: 'equals', value: false },
            position: { x: 700, y: 100 },
            connections: ['action-8']
          },
          {
            id: 'action-8',
            type: 'action',
            name: 'Make Phone Call',
            description: 'Schedule personal phone call',
            config: { action: 'schedule_call', priority: 'medium' },
            position: { x: 900, y: 100 },
            connections: []
          }
        ],
        stats: { triggered: 23, completed: 18, failed: 2 },
        createdAt: '2024-01-03T00:00:00Z',
        lastRun: '2024-01-09T16:20:00Z'
      }
    ];

    setWorkflows(mockWorkflows);
  };

  const toggleWorkflowStatus = async (workflowId: string) => {
    setWorkflows(prev => prev.map(w => 
      w.id === workflowId 
        ? { ...w, status: w.status === 'active' ? 'paused' : 'active' }
        : w
    ));
  };

  const getStepIcon = (type: string) => {
    switch (type) {
      case 'trigger': return <Play className="h-4 w-4" />;
      case 'action': return <CheckCircle className="h-4 w-4" />;
      case 'condition': return <AlertCircle className="h-4 w-4" />;
      case 'delay': return <Clock className="h-4 w-4" />;
      default: return <Settings className="h-4 w-4" />;
    }
  };

  const getActionIcon = (config: any) => {
    if (config.template?.includes('email') || config.action === 'send_email') {
      return <Mail className="h-4 w-4" />;
    }
    if (config.action === 'schedule_call' || config.template?.includes('call')) {
      return <Phone className="h-4 w-4" />;
    }
    if (config.template?.includes('sms')) {
      return <MessageSquare className="h-4 w-4" />;
    }
    return <Target className="h-4 w-4" />;
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Workflow className="h-5 w-5" />
                Integrated Workflows
              </CardTitle>
              <p className="text-sm text-gray-600 mt-1">
                Automate marketing, sales, and customer success processes
              </p>
            </div>
            <Button onClick={() => setIsCreating(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Workflow
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="active" className="space-y-4">
            <TabsList>
              <TabsTrigger value="active">Active Workflows</TabsTrigger>
              <TabsTrigger value="templates">Templates</TabsTrigger>
              <TabsTrigger value="analytics">Analytics</TabsTrigger>
            </TabsList>

            <TabsContent value="active">
              <div className="space-y-4">
                {workflows.map((workflow) => (
                  <Card key={workflow.id} className="border">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold">{workflow.name}</h3>
                            <Badge 
                              variant={workflow.status === 'active' ? 'default' : 'secondary'}
                            >
                              {workflow.status}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600 mb-3">{workflow.description}</p>
                          <div className="flex items-center gap-4 text-sm text-gray-500">
                            <span>Trigger: {workflow.trigger}</span>
                            {workflow.lastRun && (
                              <span>Last run: {new Date(workflow.lastRun).toLocaleString()}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => toggleWorkflowStatus(workflow.id)}
                          >
                            {workflow.status === 'active' ? (
                              <Pause className="h-4 w-4" />
                            ) : (
                              <Play className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedWorkflow(workflow)}
                          >
                            <Settings className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      {/* Workflow Stats */}
                      <div className="grid grid-cols-3 gap-4 mb-4">
                        <div className="text-center">
                          <div className="text-lg font-semibold text-blue-600">
                            {workflow.stats.triggered}
                          </div>
                          <div className="text-xs text-gray-500">Triggered</div>
                        </div>
                        <div className="text-center">
                          <div className="text-lg font-semibold text-green-600">
                            {workflow.stats.completed}
                          </div>
                          <div className="text-xs text-gray-500">Completed</div>
                        </div>
                        <div className="text-center">
                          <div className="text-lg font-semibold text-red-600">
                            {workflow.stats.failed}
                          </div>
                          <div className="text-xs text-gray-500">Failed</div>
                        </div>
                      </div>

                      {/* Workflow Steps Preview */}
                      <div className="border-t pt-4">
                        <div className="flex items-center gap-2 overflow-x-auto pb-2">
                          {workflow.steps.map((step, index) => (
                            <div key={step.id} className="flex items-center gap-2 flex-shrink-0">
                              <div className="flex items-center gap-2 bg-gray-100 rounded px-3 py-1">
                                {step.type === 'action' ? getActionIcon(step.config) : getStepIcon(step.type)}
                                <span className="text-xs font-medium">{step.name}</span>
                              </div>
                              {index < workflow.steps.length - 1 && (
                                <ArrowRight className="h-3 w-3 text-gray-400" />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="templates">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  {
                    name: 'Lead Qualification',
                    description: 'Automatically qualify and score new leads',
                    icon: <Users className="h-8 w-8 text-blue-500" />,
                    category: 'Sales'
                  },
                  {
                    name: 'Email Drip Campaign',
                    description: 'Multi-step email nurture sequence',
                    icon: <Mail className="h-8 w-8 text-green-500" />,
                    category: 'Marketing'
                  },
                  {
                    name: 'Customer Support Escalation',
                    description: 'Escalate urgent support tickets automatically',
                    icon: <AlertCircle className="h-8 w-8 text-red-500" />,
                    category: 'Support'
                  },
                  {
                    name: 'Appointment Booking',
                    description: 'Automated appointment scheduling and reminders',
                    icon: <Phone className="h-8 w-8 text-purple-500" />,
                    category: 'Sales'
                  },
                  {
                    name: 'Customer Feedback Loop',
                    description: 'Collect and act on customer feedback',
                    icon: <MessageSquare className="h-8 w-8 text-orange-500" />,
                    category: 'Success'
                  },
                  {
                    name: 'Churn Prevention',
                    description: 'Identify and prevent customer churn',
                    icon: <Target className="h-8 w-8 text-pink-500" />,
                    category: 'Success'
                  }
                ].map((template, index) => (
                  <Card key={index} className="cursor-pointer hover:shadow-md transition-shadow">
                    <CardContent className="p-6 text-center">
                      <div className="mb-4">{template.icon}</div>
                      <h3 className="font-semibold mb-2">{template.name}</h3>
                      <p className="text-sm text-gray-600 mb-3">{template.description}</p>
                      <Badge variant="outline">{template.category}</Badge>
                      <Button className="w-full mt-4" variant="outline" size="sm">
                        Use Template
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="analytics">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Workflow Performance</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex justify-between">
                        <span>Total Executions</span>
                        <span className="font-semibold">1,247</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Success Rate</span>
                        <span className="font-semibold text-green-600">94.2%</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Avg Completion Time</span>
                        <span className="font-semibold">2.3 days</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Active Workflows</span>
                        <span className="font-semibold">8</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Impact Metrics</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex justify-between">
                        <span>Leads Generated</span>
                        <span className="font-semibold">342</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Calls Scheduled</span>
                        <span className="font-semibold">89</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Emails Sent</span>
                        <span className="font-semibold">2,156</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Revenue Generated</span>
                        <span className="font-semibold text-green-600">$45,230</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Workflow Detail Modal */}
      {selectedWorkflow && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold">{selectedWorkflow.name}</h2>
              <Button
                variant="outline"
                onClick={() => setSelectedWorkflow(null)}
              >
                Close
              </Button>
            </div>

            {/* Workflow Canvas */}
            <div className="border rounded-lg p-4 bg-gray-50 min-h-96 relative overflow-auto">
              <div className="relative" style={{ width: '1200px', height: '400px' }}>
                {selectedWorkflow.steps.map((step) => (
                  <div
                    key={step.id}
                    className="absolute bg-white border rounded-lg p-3 shadow-sm"
                    style={{
                      left: step.position.x,
                      top: step.position.y,
                      width: '150px'
                    }}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      {step.type === 'action' ? getActionIcon(step.config) : getStepIcon(step.type)}
                      <span className="text-xs font-medium">{step.name}</span>
                    </div>
                    <p className="text-xs text-gray-600">{step.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default IntegratedWorkflow;
