import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Zap, 
  Users, 
  MessageSquare, 
  Mail, 
  Phone,
  Target,
  Settings,
  Play,
  Pause,
  Plus,
  BarChart3,
  Clock,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { MarketingAPI } from '@/services/marketingApi';
import { supabase } from '@/integrations/supabase/client';

interface AutomationRule {
  id: string;
  name: string;
  description: string;
  trigger: {
    type: 'chat_message' | 'email_open' | 'page_visit' | 'form_submit' | 'lead_score' | 'time_delay';
    conditions: Record<string, any>;
  };
  actions: AutomationAction[];
  status: 'active' | 'paused' | 'draft';
  execution_count: number;
  success_rate: number;
  created_at: string;
}

interface AutomationAction {
  id: string;
  type: 'send_email' | 'send_sms' | 'create_ticket' | 'assign_agent' | 'update_lead_score' | 'add_tag' | 'start_chat';
  config: Record<string, any>;
  order: number;
}

interface AutomationExecution {
  id: string;
  rule_id: string;
  contact_id: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  started_at: string;
  completed_at?: string;
  error_message?: string;
  actions_completed: number;
  total_actions: number;
}

export function UnifiedAutomationEngine() {
  const { user } = useAuth();
  const [automationRules, setAutomationRules] = useState<AutomationRule[]>([]);
  const [executions, setExecutions] = useState<AutomationExecution[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      loadAutomationRules();
      loadExecutions();
      setupRealtimeSubscription();
    }
  }, [user]);

  const loadAutomationRules = async () => {
    try {
      const { data, error } = await supabase
        .from('automation_rules')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAutomationRules(data || []);
    } catch (error) {
      console.error('Error loading automation rules:', error);
    }
  };

  const loadExecutions = async () => {
    try {
      const { data, error } = await supabase
        .from('automation_executions')
        .select('*')
        .eq('user_id', user?.id)
        .order('started_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setExecutions(data || []);
    } catch (error) {
      console.error('Error loading executions:', error);
    }
  };

  const setupRealtimeSubscription = () => {
    const channel = supabase
      .channel('automation-updates')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'automation_executions' },
        () => loadExecutions()
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  };

  const createDefaultRules = async () => {
    const defaultRules = [
      {
        name: 'Welcome New Chat Visitors',
        description: 'Send welcome message when someone starts a chat',
        trigger: {
          type: 'chat_message',
          conditions: { is_first_message: true }
        },
        actions: [
          {
            type: 'send_email',
            config: { template: 'welcome_chat', delay: 300 },
            order: 1
          },
          {
            type: 'update_lead_score',
            config: { points: 10 },
            order: 2
          }
        ],
        status: 'active'
      },
      {
        name: 'High-Value Lead Detection',
        description: 'Assign agent when lead score exceeds threshold',
        trigger: {
          type: 'lead_score',
          conditions: { threshold: 80, operator: 'greater_than' }
        },
        actions: [
          {
            type: 'assign_agent',
            config: { priority: 'high' },
            order: 1
          },
          {
            type: 'start_chat',
            config: { message: 'Hi! I see you\'re interested in our services. How can I help?' },
            order: 2
          }
        ],
        status: 'active'
      }
    ];

    try {
      const { error } = await supabase
        .from('automation_rules')
        .insert(defaultRules.map(rule => ({ ...rule, user_id: user?.id })));

      if (error) throw error;
      loadAutomationRules();
    } catch (error) {
      console.error('Error creating default rules:', error);
    }
  };

  const toggleRuleStatus = async (ruleId: string, status: 'active' | 'paused') => {
    try {
      const { error } = await supabase
        .from('automation_rules')
        .update({ status })
        .eq('id', ruleId);

      if (error) throw error;
      loadAutomationRules();
    } catch (error) {
      console.error('Error updating rule status:', error);
    }
  };

  const executeRule = async (rule: AutomationRule, contactId: string, triggerData: any) => {
    try {
      // Create execution record
      const { data: execution, error } = await supabase
        .from('automation_executions')
        .insert([{
          rule_id: rule.id,
          contact_id: contactId,
          user_id: user?.id,
          status: 'running',
          started_at: new Date().toISOString(),
          total_actions: rule.actions.length,
          actions_completed: 0
        }])
        .select()
        .single();

      if (error) throw error;

      // Execute actions in order
      for (const action of rule.actions.sort((a, b) => a.order - b.order)) {
        await executeAction(execution.id, action, contactId, triggerData);
      }

      // Mark execution as completed
      await supabase
        .from('automation_executions')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          actions_completed: rule.actions.length
        })
        .eq('id', execution.id);

    } catch (error) {
      console.error('Error executing rule:', error);
    }
  };

  const executeAction = async (executionId: string, action: AutomationAction, contactId: string, triggerData: any) => {
    try {
      switch (action.type) {
        case 'send_email':
          await MarketingAPI.sendEmail(contactId, action.config.template, triggerData);
          break;
        
        case 'send_sms':
          await MarketingAPI.sendSMS(contactId, action.config.message);
          break;
        
        case 'create_ticket':
          await supabase.from('tickets').insert([{
            contact_id: contactId,
            title: action.config.title,
            description: action.config.description,
            priority: action.config.priority,
            user_id: user?.id
          }]);
          break;
        
        case 'assign_agent':
          await supabase.from('conversations').update({
            assigned_to: user?.id,
            priority: action.config.priority
          }).eq('contact_id', contactId);
          break;
        
        case 'update_lead_score':
          await MarketingAPI.updateContactScore(contactId, action.config.points);
          break;
        
        case 'add_tag':
          await MarketingAPI.addContactTag(contactId, action.config.tag);
          break;
        
        case 'start_chat':
          await supabase.from('messages').insert([{
            conversation_id: triggerData.conversation_id,
            sender_type: 'system',
            content: action.config.message,
            type: 'text'
          }]);
          break;
      }

      // Update execution progress
      await supabase
        .from('automation_executions')
        .update({
          actions_completed: supabase.sql`actions_completed + 1`
        })
        .eq('id', executionId);

    } catch (error) {
      console.error('Error executing action:', error);
      throw error;
    }
  };

  const getStatusColor = (status: string) => {
    const colors = {
      active: 'bg-green-100 text-green-800',
      paused: 'bg-yellow-100 text-yellow-800',
      draft: 'bg-gray-100 text-gray-800'
    };
    return colors[status as keyof typeof colors] || colors.draft;
  };

  const getExecutionStatusColor = (status: string) => {
    const colors = {
      pending: 'bg-blue-100 text-blue-800',
      running: 'bg-yellow-100 text-yellow-800',
      completed: 'bg-green-100 text-green-800',
      failed: 'bg-red-100 text-red-800'
    };
    return colors[status as keyof typeof colors] || colors.pending;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Unified Automation Engine</h2>
          <p className="text-muted-foreground">
            Connect chat, CRM, and marketing with intelligent automation
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={createDefaultRules}>
            <Zap className="h-4 w-4 mr-2" />
            Add Default Rules
          </Button>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Create Rule
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Rules</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {automationRules.filter(r => r.status === 'active').length}
            </div>
            <p className="text-xs text-muted-foreground">
              {automationRules.length} total rules
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Executions Today</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {executions.filter(e => 
                new Date(e.started_at).toDateString() === new Date().toDateString()
              ).length}
            </div>
            <p className="text-xs text-muted-foreground">
              Automated actions
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {executions.length > 0 
                ? Math.round((executions.filter(e => e.status === 'completed').length / executions.length) * 100)
                : 0
              }%
            </div>
            <p className="text-xs text-muted-foreground">
              Successful executions
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Running Now</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {executions.filter(e => e.status === 'running').length}
            </div>
            <p className="text-xs text-muted-foreground">
              Active executions
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="rules" className="space-y-4">
        <TabsList>
          <TabsTrigger value="rules">Automation Rules</TabsTrigger>
          <TabsTrigger value="executions">Recent Executions</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="rules" className="space-y-4">
          <div className="grid gap-4">
            {automationRules.map((rule) => (
              <Card key={rule.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg">{rule.name}</CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        {rule.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={getStatusColor(rule.status)}>
                        {rule.status}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleRuleStatus(
                          rule.id, 
                          rule.status === 'active' ? 'paused' : 'active'
                        )}
                      >
                        {rule.status === 'active' ? (
                          <Pause className="h-4 w-4" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )}
                      </Button>
                      <Button variant="ghost" size="sm">
                        <Settings className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <Zap className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">
                          Trigger: {rule.trigger.type.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Target className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">
                          {rule.actions.length} action{rule.actions.length !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-4 text-center">
                      <div>
                        <div className="text-lg font-bold">{rule.execution_count}</div>
                        <div className="text-xs text-muted-foreground">Executions</div>
                      </div>
                      <div>
                        <div className="text-lg font-bold">{rule.success_rate}%</div>
                        <div className="text-xs text-muted-foreground">Success Rate</div>
                      </div>
                      <div>
                        <div className="text-lg font-bold">
                          {new Date(rule.created_at).toLocaleDateString()}
                        </div>
                        <div className="text-xs text-muted-foreground">Created</div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="executions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Executions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {executions.map((execution) => (
                  <div key={execution.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full flex items-center justify-center">
                        <Zap className="h-4 w-4 text-white" />
                      </div>
                      <div>
                        <div className="font-medium">
                          Rule: {automationRules.find(r => r.id === execution.rule_id)?.name}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {execution.actions_completed}/{execution.total_actions} actions completed
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-sm">
                          {new Date(execution.started_at).toLocaleString()}
                        </div>
                        {execution.completed_at && (
                          <div className="text-xs text-muted-foreground">
                            Completed: {new Date(execution.completed_at).toLocaleString()}
                          </div>
                        )}
                      </div>
                      <Badge className={getExecutionStatusColor(execution.status)}>
                        {execution.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Rule Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {automationRules.map((rule) => (
                    <div key={rule.id} className="flex items-center justify-between">
                      <div>
                        <div className="font-medium">{rule.name}</div>
                        <div className="text-sm text-muted-foreground">
                          {rule.execution_count} executions
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold">{rule.success_rate}%</div>
                        <div className="text-sm text-muted-foreground">Success</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Execution Trends</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span>Total Executions</span>
                    <span className="font-bold">{executions.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Successful</span>
                    <span className="font-bold text-green-600">
                      {executions.filter(e => e.status === 'completed').length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Failed</span>
                    <span className="font-bold text-red-600">
                      {executions.filter(e => e.status === 'failed').length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Running</span>
                    <span className="font-bold text-yellow-600">
                      {executions.filter(e => e.status === 'running').length}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

