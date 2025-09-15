import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  MessageSquare, 
  Phone, 
  Users, 
  TrendingUp, 
  AlertCircle, 
  CheckCircle,
  Clock,
  Mail,
  BarChart3,
  Settings,
  Share2
} from 'lucide-react';
import { useSocketIO } from '@/hooks/useSocketIO';
import { 
  api, 
  crmService, 
  marketingService, 
  chatService, 
  aiOrchestratorService,
  automationService,
  dashboardApi,
  ticketsApi,
  analyticsApi
} from '@/lib/api';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import SocialMediaWidget from '@/components/social/SocialMediaWidget';

interface DashboardStats {
  tickets: {
    total: number;
    open: number;
    resolved: number;
    pending: number;
  };
  crm: {
    contacts: number;
    leads: number;
    opportunities: number;
    revenue: number;
  };
  marketing: {
    campaigns: number;
    contacts: number;
    emailsSent: number;
    openRate: number;
  };
  chat: {
    conversations: number;
    activeAgents: number;
    avgResponseTime: string;
    satisfaction: number;
  };
  social: {
    platforms: number;
    messages: number;
    complaints: number;
    responseRate: number;
  };
  ai: {
    interactions: number;
    automatedResponses: number;
    escalations: number;
    accuracy: number;
  };
}

const IntegratedDashboard: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats>({
    tickets: { total: 0, open: 0, resolved: 0, pending: 0 },
    crm: { contacts: 0, leads: 0, opportunities: 0, revenue: 0 },
    marketing: { campaigns: 0, contacts: 0, emailsSent: 0, openRate: 0 },
    chat: { conversations: 0, activeAgents: 0, avgResponseTime: '0m', satisfaction: 0 },
    social: { platforms: 4, messages: 0, complaints: 0, responseRate: 0 },
    ai: { interactions: 0, automatedResponses: 0, escalations: 0, accuracy: 0 }
  });
  
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // WebSocket for real-time updates
  const { connected } = useSocketIO({
    onEvent: (event, payload) => {
      if (event === 'analytics_update') {
        // Minimal mapping into dashboard stats
        setStats(prev => ({
          ...prev,
          tickets: { ...prev.tickets, total: payload?.data?.totalTickets || prev.tickets.total },
          chat: { ...prev.chat, conversations: payload?.data?.activeUsers || prev.chat.conversations },
        }));
      }
      if (event === 'ai_response') {
        setRecentActivity(prev => [
          { type: 'ticket', title: 'AI response sent', description: payload.message, priority: 'medium' },
          ...prev.slice(0, 9)
        ]);
      }
      if (event === 'alert') {
        setRecentActivity(prev => [
          { type: 'alert', title: payload.title, description: payload.message, priority: payload.type },
          ...prev.slice(0, 9)
        ]);
      }
    }
  });

  // Load dashboard data with progressive loading
  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        setLoading(true);
        
        // Load critical data first (tickets and analytics)
        const [ticketsResponse, analyticsResponse] = await Promise.allSettled([
          ticketsApi.list(),
          analyticsApi.overview()
        ]);

        // Process critical data immediately
        if (ticketsResponse.status === 'fulfilled') {
          const tickets = ticketsResponse.value.data.tickets || [];
          const ticketStats = {
            total: tickets.length,
            open: tickets.filter((t: any) => t.status === 'open').length,
            resolved: tickets.filter((t: any) => t.status === 'resolved').length,
            pending: tickets.filter((t: any) => t.status === 'pending').length
          };
          setStats(prev => ({ ...prev, tickets: ticketStats }));
        }

        if (analyticsResponse.status === 'fulfilled') {
          const analytics = analyticsResponse.value.data as any;
          setStats(prev => ({
            ...prev,
            tickets: { ...prev.tickets, total: analytics.tickets_total || 0 },
            ai: { ...prev.ai, interactions: analytics.ai_usage_today || 0 },
            crm: { ...prev.crm, leads: analytics.crm_leads_total || prev.crm.leads },
          }));
        }

        // Show dashboard with critical data first
        setLoading(false);

        // Load secondary data in background
        const [
          activityResponse,
          teamResponse,
          crmContacts,
          crmLeads,
          marketingCampaigns,
          chatConversations
        ] = await Promise.allSettled([
          dashboardApi.recentActivity(),
          dashboardApi.teamMembers(),
          crmService.contacts.list().catch(() => ({ data: [] })),
          crmService.leads.list().catch(() => ({ data: [] })),
          marketingService.campaigns.list().catch(() => ({ data: [] })),
          chatService.conversations.list().catch(() => ({ data: [] }))
        ]);

        // Process secondary data
        if (activityResponse.status === 'fulfilled') {
          setRecentActivity(activityResponse.value.data.activities || []);
        }

        if (teamResponse.status === 'fulfilled') {
          setTeamMembers(teamResponse.value.data.members || []);
        }

        // Process CRM data
        if (crmContacts.status === 'fulfilled') {
          const contacts = crmContacts.value.data || [];
          setStats(prev => ({
            ...prev,
            crm: { ...prev.crm, contacts: contacts.length }
          }));
        }

        if (crmLeads.status === 'fulfilled') {
          const leads = crmLeads.value.data || [];
          setStats(prev => ({
            ...prev,
            crm: { ...prev.crm, leads: leads.length }
          }));
        }

        // Process Marketing data
        if (marketingCampaigns.status === 'fulfilled') {
          const campaigns = marketingCampaigns.value.data || [];
          setStats(prev => ({
            ...prev,
            marketing: { ...prev.marketing, campaigns: campaigns.length }
          }));
        }

        // Process Chat data
        if (chatConversations.status === 'fulfilled') {
          const conversations = chatConversations.value.data || [];
          setStats(prev => ({
            ...prev,
            chat: { 
              ...prev.chat, 
              conversations: conversations.length,
              activeAgents: teamMembers.filter(m => m.is_active).length
            }
          }));
        }

      } catch (error) {
        console.error('Error loading dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, []);

  const StatCard = ({ title, value, icon: Icon, change, color = "blue" }: any) => (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className={`h-4 w-4 text-${color}-600`} />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {change && (
          <p className={`text-xs ${change > 0 ? 'text-green-600' : 'text-red-600'}`}>
            {change > 0 ? '+' : ''}{change}% from last month
          </p>
        )}
      </CardContent>
    </Card>
  );

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Integrated Dashboard</h1>
            <p className="text-gray-600">
              Unified view of all your customer service operations
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <Badge variant={connected ? "default" : "destructive"}>
              {connected ? "Live" : "Offline"}
            </Badge>
            <Button variant="outline" size="sm">
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </Button>
          </div>
        </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Tickets"
          value={stats.tickets.total}
          icon={MessageSquare}
          change={12}
          color="blue"
        />
        <StatCard
          title="Social Messages"
          value={stats.social.messages}
          icon={Share2}
          change={12}
          color="blue"
        />
        <StatCard
          title="Active Agents"
          value={stats.chat.activeAgents}
          icon={Users}
          change={-2}
          color="green"
        />
        <StatCard
          title="AI Interactions"
          value={stats.ai.interactions}
          icon={BarChart3}
          change={25}
          color="orange"
        />
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="tickets">Tickets</TabsTrigger>
          <TabsTrigger value="crm">CRM</TabsTrigger>
          <TabsTrigger value="social">Social Media</TabsTrigger>
          <TabsTrigger value="marketing">Marketing</TabsTrigger>
          <TabsTrigger value="chat">Chat</TabsTrigger>
          <TabsTrigger value="ai">AI Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent Activity */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>Latest updates across all channels</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {recentActivity.length > 0 ? (
                    recentActivity.slice(0, 5).map((activity, index) => (
                      <div key={index} className="flex items-center space-x-3">
                        <div className={`p-2 rounded-full ${
                          activity.type === 'ticket' ? 'bg-blue-100' :
                          activity.type === 'call' ? 'bg-green-100' :
                          'bg-purple-100'
                        }`}>
                          {activity.type === 'ticket' ? <MessageSquare className="h-4 w-4" /> :
                           activity.type === 'call' ? <Phone className="h-4 w-4" /> :
                           <Mail className="h-4 w-4" />}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium">{activity.title}</p>
                          <p className="text-xs text-gray-500">{activity.description}</p>
                        </div>
                        <Badge variant={
                          activity.priority === 'high' ? 'destructive' :
                          activity.priority === 'medium' ? 'default' : 'secondary'
                        }>
                          {activity.priority}
                        </Badge>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-500 text-center py-4">No recent activity</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Social Media Widget */}
            <div className="lg:col-span-1">
              <SocialMediaWidget />
            </div>

            {/* Team Status */}
            <Card>
              <CardHeader>
                <CardTitle>Team Status</CardTitle>
                <CardDescription>Current team availability</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {teamMembers.length > 0 ? (
                    teamMembers.slice(0, 5).map((member, index) => (
                      <div key={index} className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center">
                            {member.first_name?.[0]}{member.last_name?.[0]}
                          </div>
                          <div>
                            <p className="text-sm font-medium">
                              {member.first_name} {member.last_name}
                            </p>
                            <p className="text-xs text-gray-500">
                              Last active: {member.last_login ? new Date(member.last_login).toLocaleDateString() : 'Never'}
                            </p>
                          </div>
                        </div>
                        <Badge variant={member.is_active ? "default" : "secondary"}>
                          {member.is_active ? "Online" : "Offline"}
                        </Badge>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-500 text-center py-4">No team members found</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="tickets">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard
              title="Open Tickets"
              value={stats.tickets.open}
              icon={AlertCircle}
              color="red"
            />
            <StatCard
              title="Pending Tickets"
              value={stats.tickets.pending}
              icon={Clock}
              color="yellow"
            />
            <StatCard
              title="Resolved Tickets"
              value={stats.tickets.resolved}
              icon={CheckCircle}
              color="green"
            />
          </div>
        </TabsContent>

        <TabsContent value="crm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard
              title="Total Contacts"
              value={stats.crm.contacts}
              icon={Users}
              color="blue"
            />
            <StatCard
              title="Active Leads"
              value={stats.crm.leads}
              icon={TrendingUp}
              color="green"
            />
            <StatCard
              title="Opportunities"
              value={stats.crm.opportunities}
              icon={BarChart3}
              color="purple"
            />
          </div>
        </TabsContent>

        <TabsContent value="social">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <StatCard
              title="Connected Platforms"
              value={stats.social.platforms}
              icon={Share2}
              color="blue"
            />
            <StatCard
              title="Messages Today"
              value={stats.social.messages}
              icon={MessageSquare}
              color="green"
            />
            <StatCard
              title="Complaints Detected"
              value={stats.social.complaints}
              icon={AlertCircle}
              color="red"
            />
            <StatCard
              title="Response Rate"
              value={`${stats.social.responseRate}%`}
              icon={CheckCircle}
              color="purple"
            />
          </div>
        </TabsContent>

        <TabsContent value="marketing">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard
              title="Active Campaigns"
              value={stats.marketing.campaigns}
              icon={Mail}
              color="purple"
            />
            <StatCard
              title="Marketing Contacts"
              value={stats.marketing.contacts}
              icon={Users}
              color="blue"
            />
            <StatCard
              title="Emails Sent"
              value={stats.marketing.emailsSent}
              icon={MessageSquare}
              color="green"
            />
          </div>
        </TabsContent>

        <TabsContent value="chat">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard
              title="Active Conversations"
              value={stats.chat.conversations}
              icon={MessageSquare}
              color="blue"
            />
            <StatCard
              title="Online Agents"
              value={stats.chat.activeAgents}
              icon={Users}
              color="green"
            />
            <StatCard
              title="Avg Response Time"
              value={stats.chat.avgResponseTime}
              icon={Clock}
              color="orange"
            />
          </div>
        </TabsContent>

        <TabsContent value="ai">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard
              title="AI Interactions"
              value={stats.ai.interactions}
              icon={BarChart3}
              color="purple"
            />
            <StatCard
              title="Automated Responses"
              value={stats.ai.automatedResponses}
              icon={CheckCircle}
              color="green"
            />
            <StatCard
              title="Escalations"
              value={stats.ai.escalations}
              icon={AlertCircle}
              color="red"
            />
          </div>
        </TabsContent>
      </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default IntegratedDashboard;
