import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  BarChart3, 
  Users, 
  MessageSquare, 
  Mail, 
  TrendingUp,
  Target,
  Zap,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Activity
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { MarketingAPI } from '@/services/marketingApi';
import { supabase } from '@/integrations/supabase/client';

interface DashboardMetrics {
  chat: {
    total_conversations: number;
    active_conversations: number;
    response_time_avg: number;
    satisfaction_score: number;
    trend: number;
  };
  crm: {
    total_contacts: number;
    qualified_leads: number;
    conversion_rate: number;
    pipeline_value: number;
    trend: number;
  };
  marketing: {
    total_campaigns: number;
    active_campaigns: number;
    email_open_rate: number;
    click_through_rate: number;
    trend: number;
  };
  automation: {
    active_rules: number;
    executions_today: number;
    success_rate: number;
    time_saved_hours: number;
    trend: number;
  };
}

interface RecentActivity {
  id: string;
  type: 'chat' | 'email' | 'automation' | 'lead';
  title: string;
  description: string;
  timestamp: string;
  status: 'success' | 'pending' | 'error';
  contact_name?: string;
}

interface TopPerformer {
  id: string;
  name: string;
  metric: string;
  value: number;
  change: number;
  type: 'campaign' | 'automation' | 'agent';
}

export function UnifiedDashboard() {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    chat: { total_conversations: 0, active_conversations: 0, response_time_avg: 0, satisfaction_score: 0, trend: 0 },
    crm: { total_contacts: 0, qualified_leads: 0, conversion_rate: 0, pipeline_value: 0, trend: 0 },
    marketing: { total_campaigns: 0, active_campaigns: 0, email_open_rate: 0, click_through_rate: 0, trend: 0 },
    automation: { active_rules: 0, executions_today: 0, success_rate: 0, time_saved_hours: 0, trend: 0 }
  });
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [topPerformers, setTopPerformers] = useState<TopPerformer[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      loadDashboardData();
      setupRealtimeUpdates();
    }
  }, [user]);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadChatMetrics(),
        loadCRMMetrics(),
        loadMarketingMetrics(),
        loadAutomationMetrics(),
        loadRecentActivity(),
        loadTopPerformers()
      ]);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadChatMetrics = async () => {
    try {
      const { data: conversations } = await supabase
        .from('conversations')
        .select('*')
        .eq('user_id', user?.id);

      const { data: messages } = await supabase
        .from('messages')
        .select('*')
        .in('conversation_id', conversations?.map(c => c.id) || []);

      const activeConversations = conversations?.filter(c => c.status === 'open').length || 0;
      const avgResponseTime = calculateAverageResponseTime(messages || []);
      const satisfactionScore = calculateSatisfactionScore(conversations || []);

      setMetrics(prev => ({
        ...prev,
        chat: {
          total_conversations: conversations?.length || 0,
          active_conversations: activeConversations,
          response_time_avg: avgResponseTime,
          satisfaction_score: satisfactionScore,
          trend: 12 // Mock trend data
        }
      }));
    } catch (error) {
      console.error('Error loading chat metrics:', error);
    }
  };

  const loadCRMMetrics = async () => {
    try {
      const { data: contacts } = await supabase
        .from('contacts')
        .select('*')
        .eq('user_id', user?.id);

      const qualifiedLeads = contacts?.filter(c => c.lead_score >= 70).length || 0;
      const conversionRate = contacts?.length ? (qualifiedLeads / contacts.length) * 100 : 0;

      // Get pipeline value from marketing API
      const marketingContacts = await MarketingAPI.getContacts();
      const pipelineValue = marketingContacts.reduce((sum, contact) => sum + (contact.estimated_value || 0), 0);

      setMetrics(prev => ({
        ...prev,
        crm: {
          total_contacts: contacts?.length || 0,
          qualified_leads: qualifiedLeads,
          conversion_rate: conversionRate,
          pipeline_value: pipelineValue,
          trend: 8
        }
      }));
    } catch (error) {
      console.error('Error loading CRM metrics:', error);
    }
  };

  const loadMarketingMetrics = async () => {
    try {
      const campaigns = await MarketingAPI.getCampaigns();
      const activeCampaigns = campaigns.filter(c => c.status === 'active').length;
      
      const totalOpens = campaigns.reduce((sum, c) => sum + (c.opens || 0), 0);
      const totalSent = campaigns.reduce((sum, c) => sum + (c.sent || 0), 0);
      const totalClicks = campaigns.reduce((sum, c) => sum + (c.clicks || 0), 0);

      const openRate = totalSent ? (totalOpens / totalSent) * 100 : 0;
      const clickRate = totalOpens ? (totalClicks / totalOpens) * 100 : 0;

      setMetrics(prev => ({
        ...prev,
        marketing: {
          total_campaigns: campaigns.length,
          active_campaigns: activeCampaigns,
          email_open_rate: openRate,
          click_through_rate: clickRate,
          trend: 15
        }
      }));
    } catch (error) {
      console.error('Error loading marketing metrics:', error);
    }
  };

  const loadAutomationMetrics = async () => {
    try {
      const { data: rules } = await supabase
        .from('automation_rules')
        .select('*')
        .eq('user_id', user?.id);

      const { data: executions } = await supabase
        .from('automation_executions')
        .select('*')
        .eq('user_id', user?.id)
        .gte('started_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

      const activeRules = rules?.filter(r => r.status === 'active').length || 0;
      const successfulExecutions = executions?.filter(e => e.status === 'completed').length || 0;
      const successRate = executions?.length ? (successfulExecutions / executions.length) * 100 : 0;

      setMetrics(prev => ({
        ...prev,
        automation: {
          active_rules: activeRules,
          executions_today: executions?.length || 0,
          success_rate: successRate,
          time_saved_hours: executions?.length * 0.5 || 0, // Estimate 30min saved per execution
          trend: 25
        }
      }));
    } catch (error) {
      console.error('Error loading automation metrics:', error);
    }
  };

  const loadRecentActivity = async () => {
    try {
      const activities: RecentActivity[] = [];

      // Recent conversations
      const { data: conversations } = await supabase
        .from('conversations')
        .select('*, contacts(*)')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false })
        .limit(5);

      conversations?.forEach(conv => {
        activities.push({
          id: conv.id,
          type: 'chat',
          title: 'New Chat Conversation',
          description: `Started conversation with ${conv.contacts?.name || 'Unknown'}`,
          timestamp: conv.created_at,
          status: conv.status === 'open' ? 'pending' : 'success',
          contact_name: conv.contacts?.name
        });
      });

      // Recent automation executions
      const { data: executions } = await supabase
        .from('automation_executions')
        .select('*, automation_rules(*)')
        .eq('user_id', user?.id)
        .order('started_at', { ascending: false })
        .limit(5);

      executions?.forEach(exec => {
        activities.push({
          id: exec.id,
          type: 'automation',
          title: 'Automation Executed',
          description: `Rule: ${exec.automation_rules?.name}`,
          timestamp: exec.started_at,
          status: exec.status === 'completed' ? 'success' : exec.status === 'failed' ? 'error' : 'pending'
        });
      });

      // Sort by timestamp and take top 10
      activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setRecentActivity(activities.slice(0, 10));

    } catch (error) {
      console.error('Error loading recent activity:', error);
    }
  };

  const loadTopPerformers = async () => {
    try {
      const performers: TopPerformer[] = [];

      // Top campaigns
      const campaigns = await MarketingAPI.getCampaigns();
      const topCampaign = campaigns.sort((a, b) => (b.opens || 0) - (a.opens || 0))[0];
      if (topCampaign) {
        performers.push({
          id: topCampaign.id,
          name: topCampaign.name,
          metric: 'Opens',
          value: topCampaign.opens || 0,
          change: 12,
          type: 'campaign'
        });
      }

      // Top automation rules
      const { data: rules } = await supabase
        .from('automation_rules')
        .select('*')
        .eq('user_id', user?.id)
        .order('execution_count', { ascending: false })
        .limit(1);

      if (rules?.[0]) {
        performers.push({
          id: rules[0].id,
          name: rules[0].name,
          metric: 'Executions',
          value: rules[0].execution_count,
          change: 8,
          type: 'automation'
        });
      }

      setTopPerformers(performers);
    } catch (error) {
      console.error('Error loading top performers:', error);
    }
  };

  const setupRealtimeUpdates = () => {
    const channel = supabase
      .channel('dashboard-updates')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'conversations' },
        () => loadChatMetrics()
      )
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'automation_executions' },
        () => loadAutomationMetrics()
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  };

  const calculateAverageResponseTime = (messages: any[]): number => {
    // Mock calculation - in real implementation, calculate based on message timestamps
    return Math.floor(Math.random() * 300) + 60; // 1-5 minutes
  };

  const calculateSatisfactionScore = (conversations: any[]): number => {
    // Mock calculation - in real implementation, use actual satisfaction ratings
    return Math.floor(Math.random() * 20) + 80; // 80-100%
  };

  const formatNumber = (num: number): string => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const getTrendIcon = (trend: number) => {
    return trend >= 0 ? (
      <ArrowUpRight className="h-4 w-4 text-green-600" />
    ) : (
      <ArrowDownRight className="h-4 w-4 text-red-600" />
    );
  };

  const getTrendColor = (trend: number) => {
    return trend >= 0 ? 'text-green-600' : 'text-red-600';
  };

  const getActivityIcon = (type: string) => {
    const icons = {
      chat: MessageSquare,
      email: Mail,
      automation: Zap,
      lead: Users
    };
    const Icon = icons[type as keyof typeof icons] || Activity;
    return <Icon className="h-4 w-4" />;
  };

  const getActivityStatusColor = (status: string) => {
    const colors = {
      success: 'bg-green-100 text-green-800',
      pending: 'bg-yellow-100 text-yellow-800',
      error: 'bg-red-100 text-red-800'
    };
    return colors[status as keyof typeof colors] || colors.pending;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Unified Dashboard</h1>
          <p className="text-muted-foreground">
            Complete overview of your chat, CRM, marketing, and automation performance
          </p>
        </div>
        <Button variant="outline" onClick={loadDashboardData} disabled={loading}>
          <BarChart3 className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </Button>
      </div>

      {/* Key Metrics Overview */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Conversations</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.chat.active_conversations}</div>
            <div className="flex items-center text-xs">
              {getTrendIcon(metrics.chat.trend)}
              <span className={getTrendColor(metrics.chat.trend)}>
                {Math.abs(metrics.chat.trend)}% from last week
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Qualified Leads</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.crm.qualified_leads}</div>
            <div className="flex items-center text-xs">
              {getTrendIcon(metrics.crm.trend)}
              <span className={getTrendColor(metrics.crm.trend)}>
                {Math.abs(metrics.crm.trend)}% from last week
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Email Open Rate</CardTitle>
            <Mail className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.marketing.email_open_rate.toFixed(1)}%</div>
            <div className="flex items-center text-xs">
              {getTrendIcon(metrics.marketing.trend)}
              <span className={getTrendColor(metrics.marketing.trend)}>
                {Math.abs(metrics.marketing.trend)}% from last week
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Automation Success</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.automation.success_rate.toFixed(1)}%</div>
            <div className="flex items-center text-xs">
              {getTrendIcon(metrics.automation.trend)}
              <span className={getTrendColor(metrics.automation.trend)}>
                {Math.abs(metrics.automation.trend)}% from last week
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Chat Performance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Chat Performance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Total Conversations</span>
              <span className="font-medium">{metrics.chat.total_conversations}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Avg Response Time</span>
              <span className="font-medium">{metrics.chat.response_time_avg}s</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Satisfaction Score</span>
              <span className="font-medium">{metrics.chat.satisfaction_score}%</span>
            </div>
          </CardContent>
        </Card>

        {/* CRM Performance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              CRM Performance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Total Contacts</span>
              <span className="font-medium">{metrics.crm.total_contacts}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Conversion Rate</span>
              <span className="font-medium">{metrics.crm.conversion_rate.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Pipeline Value</span>
              <span className="font-medium">{formatCurrency(metrics.crm.pipeline_value)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Marketing Performance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Marketing Performance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Active Campaigns</span>
              <span className="font-medium">{metrics.marketing.active_campaigns}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Click-Through Rate</span>
              <span className="font-medium">{metrics.marketing.click_through_rate.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Total Campaigns</span>
              <span className="font-medium">{metrics.marketing.total_campaigns}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentActivity.map((activity) => (
                <div key={activity.id} className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                    {getActivityIcon(activity.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium truncate">{activity.title}</p>
                      <Badge className={getActivityStatusColor(activity.status)}>
                        {activity.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground truncate">
                      {activity.description}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(activity.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Top Performers */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Top Performers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {topPerformers.map((performer) => (
                <div key={performer.id} className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">{performer.name}</div>
                    <div className="text-sm text-muted-foreground capitalize">
                      {performer.type} • {performer.metric}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">{formatNumber(performer.value)}</div>
                    <div className="flex items-center text-xs">
                      {getTrendIcon(performer.change)}
                      <span className={getTrendColor(performer.change)}>
                        {Math.abs(performer.change)}%
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Automation Insights */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5" />
            Automation Insights
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">{metrics.automation.active_rules}</div>
              <div className="text-sm text-muted-foreground">Active Rules</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{metrics.automation.executions_today}</div>
              <div className="text-sm text-muted-foreground">Executions Today</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{metrics.automation.success_rate.toFixed(1)}%</div>
              <div className="text-sm text-muted-foreground">Success Rate</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">{metrics.automation.time_saved_hours.toFixed(1)}h</div>
              <div className="text-sm text-muted-foreground">Time Saved</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

