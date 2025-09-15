import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Area, AreaChart
} from 'recharts';
import { 
  Mail, Users, TrendingUp, DollarSign, Eye, MousePointer, 
  Target, Calendar, Activity, Zap, AlertCircle, CheckCircle,
  Send, UserPlus, ArrowUpRight, ArrowDownRight
} from 'lucide-react';
import { useWebSocket } from '@/services/websocket';

interface MarketingMetrics {
  totalCampaigns: number;
  activeCampaigns: number;
  totalContacts: number;
  emailsSent: number;
  openRate: number;
  clickRate: number;
  conversionRate: number;
  totalRevenue: number;
  lastUpdated: string;
}

interface Campaign {
  id: number;
  name: string;
  status: string;
  type: string;
  sent: number;
  opened: number;
  clicked: number;
  converted: number;
  revenue: number;
  createdAt: string;
  openRate: string;
}

interface EmailMetrics {
  totalSent: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  unsubscribed: number;
  deliveryRate: number;
  openRate: number;
  clickRate: number;
  bounceRate: number;
}

const MarketingDashboard: React.FC = () => {
  const [marketingData, setMarketingData] = useState<MarketingMetrics | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [emailMetrics, setEmailMetrics] = useState<EmailMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  const { isConnected } = useWebSocket({
    onDataUpdate: (data) => {
      console.log('Marketing update received:', data);
      if (data.type === 'marketing_sync') {
        fetchMarketingData();
      }
    }
  });

  useEffect(() => {
    fetchMarketingData();
    const interval = setInterval(fetchMarketingData, 2 * 60 * 1000); // Refresh every 2 minutes
    return () => clearInterval(interval);
  }, []);

  const fetchMarketingData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [overviewRes, campaignsRes, emailRes] = await Promise.allSettled([
        fetch('/api/marketing/overview', {
          headers: { 'x-tenant-id': 'default' }
        }),
        fetch('/api/marketing/campaigns', {
          headers: { 'x-tenant-id': 'default' }
        }),
        fetch('/api/marketing/email-performance', {
          headers: { 'x-tenant-id': 'default' }
        })
      ]);

      // Process overview data
      if (overviewRes.status === 'fulfilled' && overviewRes.value.ok) {
        const overviewData = await overviewRes.value.json();
        if (overviewData.success) {
          setMarketingData(overviewData.data);
        }
      }

      // Process campaigns data
      if (campaignsRes.status === 'fulfilled' && campaignsRes.value.ok) {
        const campaignsData = await campaignsRes.value.json();
        if (campaignsData.success) {
          setCampaigns(campaignsData.data.campaigns || []);
        }
      }

      // Process email metrics
      if (emailRes.status === 'fulfilled' && emailRes.value.ok) {
        const emailData = await emailRes.value.json();
        if (emailData.success) {
          setEmailMetrics(emailData.data.metrics);
        }
      }

      setLastUpdate(new Date());
    } catch (err) {
      console.error('Error fetching marketing data:', err);
      setError('Failed to load marketing data');
      
      // Use fallback data
      setMarketingData({
        totalCampaigns: 24,
        activeCampaigns: 8,
        totalContacts: 5560,
        emailsSent: 45230,
        openRate: 24.5,
        clickRate: 3.8,
        conversionRate: 2.1,
        totalRevenue: 89500,
        lastUpdated: new Date().toISOString()
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'active':
      case 'running':
        return 'bg-green-100 text-green-800';
      case 'completed':
        return 'bg-blue-100 text-blue-800';
      case 'paused':
        return 'bg-yellow-100 text-yellow-800';
      case 'draft':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('en-US').format(num);
  };

  const campaignPerformanceData = campaigns.slice(0, 6).map(campaign => ({
    name: campaign.name.length > 15 ? campaign.name.substring(0, 15) + '...' : campaign.name,
    sent: campaign.sent,
    opened: campaign.opened,
    clicked: campaign.clicked,
    converted: campaign.converted,
    openRate: parseFloat(campaign.openRate)
  }));

  const emailFunnelData = emailMetrics ? [
    { step: 'Sent', count: emailMetrics.totalSent, rate: 100 },
    { step: 'Delivered', count: emailMetrics.delivered, rate: emailMetrics.deliveryRate },
    { step: 'Opened', count: emailMetrics.opened, rate: emailMetrics.openRate },
    { step: 'Clicked', count: emailMetrics.clicked, rate: emailMetrics.clickRate }
  ] : [];

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

  if (loading && !marketingData) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2">Loading marketing data...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Marketing Dashboard</h1>
          <p className="text-gray-600 mt-1">
            Monitor campaigns, track performance, and analyze marketing ROI
          </p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
            <span className="text-sm text-gray-600">
              {isConnected ? 'Live' : 'Offline'}
            </span>
          </div>
          {lastUpdate && (
            <span className="text-sm text-gray-500">
              Updated: {lastUpdate.toLocaleTimeString()}
            </span>
          )}
          <Button onClick={fetchMarketingData} variant="outline" size="sm">
            <Activity className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-center">
            <AlertCircle className="w-5 h-5 text-yellow-600 mr-2" />
            <span className="text-yellow-800">{error} - Showing fallback data</span>
          </div>
        </div>
      )}

      {/* Key Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Campaigns</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{marketingData?.totalCampaigns || 0}</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600">{marketingData?.activeCampaigns || 0} active</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Contacts</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(marketingData?.totalContacts || 0)}</div>
            <p className="text-xs text-muted-foreground">
              <UserPlus className="w-3 h-3 inline mr-1" />
              Growing audience
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Emails Sent</CardTitle>
            <Send className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(marketingData?.emailsSent || 0)}</div>
            <p className="text-xs text-muted-foreground">
              This month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenue Generated</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(marketingData?.totalRevenue || 0)}</div>
            <p className="text-xs text-muted-foreground">
              <ArrowUpRight className="w-3 h-3 inline mr-1 text-green-600" />
              From campaigns
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Performance Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Eye className="w-5 h-5 mr-2" />
              Open Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">
              {marketingData?.openRate?.toFixed(1) || '0.0'}%
            </div>
            <Progress value={marketingData?.openRate || 0} className="mt-2" />
            <p className="text-sm text-gray-600 mt-2">Industry average: 21.3%</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <MousePointer className="w-5 h-5 mr-2" />
              Click Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">
              {marketingData?.clickRate?.toFixed(1) || '0.0'}%
            </div>
            <Progress value={marketingData?.clickRate || 0} className="mt-2" />
            <p className="text-sm text-gray-600 mt-2">Industry average: 2.6%</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <TrendingUp className="w-5 h-5 mr-2" />
              Conversion Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-purple-600">
              {marketingData?.conversionRate?.toFixed(1) || '0.0'}%
            </div>
            <Progress value={marketingData?.conversionRate || 0} className="mt-2" />
            <p className="text-sm text-gray-600 mt-2">Industry average: 1.8%</p>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Analytics */}
      <Tabs defaultValue="campaigns" className="space-y-4">
        <TabsList>
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="funnel">Email Funnel</TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Campaign Performance Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Campaign Performance</CardTitle>
                <CardDescription>Email metrics by campaign</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={campaignPerformanceData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="sent" fill="#8884d8" name="Sent" />
                    <Bar dataKey="opened" fill="#82ca9d" name="Opened" />
                    <Bar dataKey="clicked" fill="#ffc658" name="Clicked" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Recent Campaigns */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Campaigns</CardTitle>
                <CardDescription>Latest campaign activity</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {campaigns.slice(0, 5).map((campaign) => (
                    <div key={campaign.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <h4 className="font-medium">{campaign.name}</h4>
                          <Badge className={getStatusColor(campaign.status)}>
                            {campaign.status}
                          </Badge>
                        </div>
                        <div className="flex items-center space-x-4 mt-1 text-sm text-gray-600">
                          <span>{formatNumber(campaign.sent)} sent</span>
                          <span>{campaign.openRate}% opened</span>
                          <span>{formatCurrency(campaign.revenue)} revenue</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-medium">{campaign.type}</div>
                        <div className="text-xs text-gray-500">
                          {new Date(campaign.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="performance" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Email Metrics Overview */}
            <Card>
              <CardHeader>
                <CardTitle>Email Performance Metrics</CardTitle>
                <CardDescription>Detailed email statistics</CardDescription>
              </CardHeader>
              <CardContent>
                {emailMetrics && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600">Delivered</span>
                        <span className="font-medium">{formatNumber(emailMetrics.delivered)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600">Opened</span>
                        <span className="font-medium">{formatNumber(emailMetrics.opened)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600">Clicked</span>
                        <span className="font-medium">{formatNumber(emailMetrics.clicked)}</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600">Bounced</span>
                        <span className="font-medium text-red-600">{formatNumber(emailMetrics.bounced)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600">Unsubscribed</span>
                        <span className="font-medium text-orange-600">{formatNumber(emailMetrics.unsubscribed)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600">Delivery Rate</span>
                        <span className="font-medium text-green-600">{emailMetrics.deliveryRate}%</span>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Performance Trends */}
            <Card>
              <CardHeader>
                <CardTitle>Performance Trends</CardTitle>
                <CardDescription>Open and click rates over time</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={campaignPerformanceData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="openRate" stroke="#8884d8" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="funnel" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Email Marketing Funnel</CardTitle>
              <CardDescription>Conversion rates through the email journey</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {emailFunnelData.map((step, index) => (
                  <div key={step.step} className="flex items-center space-x-4">
                    <div className="w-20 text-sm font-medium">{step.step}</div>
                    <div className="flex-1">
                      <div className="flex justify-between mb-1">
                        <span className="text-sm">{formatNumber(step.count)}</span>
                        <span className="text-sm text-gray-600">{step.rate.toFixed(1)}%</span>
                      </div>
                      <Progress value={step.rate} className="h-2" />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default MarketingDashboard;
