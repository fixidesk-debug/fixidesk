import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { 
  Building2, 
  Users, 
  MessageCircle, 
  Mail, 
  Target, 
  TrendingUp,
  BarChart3,
  Settings,
  Activity,
  Calendar,
  DollarSign,
  CheckCircle
} from 'lucide-react';
import MauticDashboard from './MauticDashboard';
import EspoCRMDashboard from './EspoCRMDashboard';
import ChatwootDashboard from './ChatwootDashboard';

interface UnifiedMetrics {
  totalContacts: number;
  totalAccounts: number;
  openConversations: number;
  activeCampaigns: number;
  totalRevenue: number;
  conversionRate: number;
  avgResponseTime: string;
  customerSatisfaction: number;
}

interface RecentActivity {
  id: string;
  type: 'contact' | 'account' | 'conversation' | 'campaign' | 'opportunity';
  title: string;
  description: string;
  timestamp: string;
  source: 'mautic' | 'espocrm' | 'chatwoot';
}

const UnifiedCRMDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [metrics, setMetrics] = useState<UnifiedMetrics>({
    totalContacts: 0,
    totalAccounts: 0,
    openConversations: 0,
    activeCampaigns: 0,
    totalRevenue: 0,
    conversionRate: 0,
    avgResponseTime: '0m',
    customerSatisfaction: 0
  });
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchUnifiedMetrics();
    fetchRecentActivities();
  }, []);

  const fetchUnifiedMetrics = async () => {
    try {
      setLoading(true);
      
      // Fetch data from all three services
      const [mauticResponse, espocrmResponse, chatwootResponse] = await Promise.allSettled([
        fetch('/api/mautic/analytics'),
        fetch('/api/espocrm/dashboard'),
        fetch('/api/chatwoot/dashboard')
      ]);

      let mauticData = {};
      let espocrmData = {};
      let chatwootData = {};

      if (mauticResponse.status === 'fulfilled' && mauticResponse.value.ok) {
        mauticData = await mauticResponse.value.json();
      }
      if (espocrmResponse.status === 'fulfilled' && espocrmResponse.value.ok) {
        espocrmData = await espocrmResponse.value.json();
      }
      if (chatwootResponse.status === 'fulfilled' && chatwootResponse.value.ok) {
        chatwootData = await chatwootResponse.value.json();
      }

      // Combine metrics from all sources
      const unifiedMetrics: UnifiedMetrics = {
        totalContacts: (mauticData.totalContacts || 0) + (espocrmData.summary?.totalContacts || 0) + (chatwootData.summary?.totalContacts || 0),
        totalAccounts: espocrmData.summary?.totalAccounts || 0,
        openConversations: chatwootData.summary?.openConversations || 0,
        activeCampaigns: (mauticData.activeCampaigns || 0) + (espocrmData.summary?.totalCampaigns || 0),
        totalRevenue: espocrmData.summary?.totalRevenue || 0,
        conversionRate: mauticData.conversionRate || 0,
        avgResponseTime: chatwootData.summary?.avgResponseTime || '0m',
        customerSatisfaction: chatwootData.summary?.customerSatisfaction || 0
      };

      setMetrics(unifiedMetrics);
    } catch (error) {
      console.error('Failed to fetch unified metrics:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRecentActivities = async () => {
    try {
      // Fetch recent activities from all services
      const activities: RecentActivity[] = [];

      // Mock recent activities - in production, these would come from the actual APIs
      const mockActivities: RecentActivity[] = [
        {
          id: '1',
          type: 'contact',
          title: 'New Contact Added',
          description: 'John Doe was added to Mautic',
          timestamp: new Date().toISOString(),
          source: 'mautic'
        },
        {
          id: '2',
          type: 'conversation',
          title: 'Conversation Resolved',
          description: 'Support ticket #1234 was resolved',
          timestamp: new Date(Date.now() - 300000).toISOString(),
          source: 'chatwoot'
        },
        {
          id: '3',
          type: 'opportunity',
          title: 'New Opportunity',
          description: '$50,000 deal created in EspoCRM',
          timestamp: new Date(Date.now() - 600000).toISOString(),
          source: 'espocrm'
        },
        {
          id: '4',
          type: 'campaign',
          title: 'Campaign Sent',
          description: 'Newsletter campaign sent to 1,500 contacts',
          timestamp: new Date(Date.now() - 900000).toISOString(),
          source: 'mautic'
        },
        {
          id: '5',
          type: 'account',
          title: 'Account Updated',
          description: 'Acme Corp account information updated',
          timestamp: new Date(Date.now() - 1200000).toISOString(),
          source: 'espocrm'
        }
      ];

      setRecentActivities(mockActivities);
    } catch (error) {
      console.error('Failed to fetch recent activities:', error);
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'contact':
        return <Users className="h-4 w-4" />;
      case 'account':
        return <Building2 className="h-4 w-4" />;
      case 'conversation':
        return <MessageCircle className="h-4 w-4" />;
      case 'campaign':
        return <Mail className="h-4 w-4" />;
      case 'opportunity':
        return <DollarSign className="h-4 w-4" />;
      default:
        return <Activity className="h-4 w-4" />;
    }
  };

  const getSourceBadgeColor = (source: string) => {
    switch (source) {
      case 'mautic':
        return 'bg-blue-100 text-blue-800';
      case 'espocrm':
        return 'bg-green-100 text-green-800';
      case 'chatwoot':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const OverviewTab = () => (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Contacts</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.totalContacts.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              Across all platforms
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Conversations</CardTitle>
            <MessageCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.openConversations}</div>
            <p className="text-xs text-muted-foreground">
              Avg response: {metrics.avgResponseTime}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Campaigns</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.activeCampaigns}</div>
            <p className="text-xs text-muted-foreground">
              {metrics.conversionRate}% conversion rate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${metrics.totalRevenue.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              {metrics.totalAccounts} accounts
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Platform Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
              <span>Mautic Marketing</span>
            </CardTitle>
            <CardDescription>Marketing automation platform</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                <Badge variant="default">Active</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Contacts</span>
                <span className="text-sm font-medium">{(metrics.totalContacts * 0.4).toFixed(0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Campaigns</span>
                <span className="text-sm font-medium">{Math.floor(metrics.activeCampaigns * 0.6)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <span>EspoCRM</span>
            </CardTitle>
            <CardDescription>Customer relationship management</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                <Badge variant="default">Active</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Accounts</span>
                <span className="text-sm font-medium">{metrics.totalAccounts}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Revenue</span>
                <span className="text-sm font-medium">${metrics.totalRevenue.toLocaleString()}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
              <span>Chatwoot</span>
            </CardTitle>
            <CardDescription>Customer support platform</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                <Badge variant="default">Active</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Conversations</span>
                <span className="text-sm font-medium">{metrics.openConversations}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">CSAT Score</span>
                <span className="text-sm font-medium">{metrics.customerSatisfaction}%</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activities */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Activities</CardTitle>
          <CardDescription>Latest updates across all CRM platforms</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {recentActivities.map((activity) => (
              <div key={activity.id} className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  {getActivityIcon(activity.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-900">{activity.title}</p>
                    <Badge className={getSourceBadgeColor(activity.source)}>
                      {activity.source}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-500">{activity.description}</p>
                  <p className="text-xs text-gray-400">
                    {new Date(activity.timestamp).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Unified CRM Dashboard</h1>
          <p className="text-muted-foreground">
            Comprehensive view of your marketing, sales, and support operations
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" onClick={fetchUnifiedMetrics} disabled={loading}>
            <Activity className="h-4 w-4 mr-2" />
            {loading ? 'Refreshing...' : 'Refresh'}
          </Button>
          <Button variant="outline">
            <Settings className="h-4 w-4 mr-2" />
            Settings
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="mautic">Mautic</TabsTrigger>
          <TabsTrigger value="espocrm">EspoCRM</TabsTrigger>
          <TabsTrigger value="chatwoot">Chatwoot</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <OverviewTab />
        </TabsContent>

        <TabsContent value="mautic" className="mt-6">
          <MauticDashboard />
        </TabsContent>

        <TabsContent value="espocrm" className="mt-6">
          <EspoCRMDashboard />
        </TabsContent>

        <TabsContent value="chatwoot" className="mt-6">
          <ChatwootDashboard />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default UnifiedCRMDashboard;
