import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Mail, 
  Users, 
  TrendingUp, 
  Calendar,
  Target,
  BarChart3,
  Plus,
  Play,
  Pause,
  Settings,
  Loader2
} from 'lucide-react';
import { marketingService } from '@/lib/api';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import { useToast } from '@/hooks/use-toast';

interface Campaign {
  id: string;
  name: string;
  description?: string;
  status: 'active' | 'paused' | 'completed' | 'draft';
  type: string;
  sent_count?: number;
  open_count?: number;
  click_count?: number;
  created_at: string;
  updated_at: string;
}

interface MarketingStats {
  totalCampaigns: number;
  activeCampaigns: number;
  totalSent: number;
  totalOpens: number;
  totalClicks: number;
  avgOpenRate: number;
  avgClickRate: number;
}

const Marketing: React.FC = () => {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [stats, setStats] = useState<MarketingStats>({
    totalCampaigns: 0,
    activeCampaigns: 0,
    totalSent: 0,
    totalOpens: 0,
    totalClicks: 0,
    avgOpenRate: 0,
    avgClickRate: 0
  });
  const [loading, setLoading] = useState(true);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadMarketingData();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMarketingData = async () => {
    try {
      setLoading(true);
      
      // Load campaigns and contacts in parallel
      const [campaignsResponse, contactsResponse] = await Promise.allSettled([
        marketingService.campaigns.list(),
        marketingService.contacts.list()
      ]);

      let campaignData: Campaign[] = [];
      let contactData: any[] = [];

      if (campaignsResponse.status === 'fulfilled') {
        campaignData = campaignsResponse.value.data || [];
        setCampaigns(campaignData);
        if (campaignData.length > 0) {
          setSelectedCampaign(campaignData[0]);
        }
      } else {
        console.error('Failed to load campaigns:', campaignsResponse.reason);
        toast({
          title: 'Error loading campaigns',
          description: 'Failed to load marketing campaigns. Using fallback data.',
          variant: 'destructive'
        });
      }

      if (contactsResponse.status === 'fulfilled') {
        contactData = contactsResponse.value.data || [];
        setContacts(contactData);
      } else {
        console.error('Failed to load contacts:', contactsResponse.reason);
      }

      // Calculate stats from real data
      const totalSent = campaignData.reduce((sum, c) => sum + (c.sent_count || 0), 0);
      const totalOpens = campaignData.reduce((sum, c) => sum + (c.open_count || 0), 0);
      const totalClicks = campaignData.reduce((sum, c) => sum + (c.click_count || 0), 0);
      
      setStats({
        totalCampaigns: campaignData.length,
        activeCampaigns: campaignData.filter(c => c.status === 'active').length,
        totalSent,
        totalOpens,
        totalClicks,
        avgOpenRate: totalSent > 0 ? (totalOpens / totalSent) * 100 : 0,
        avgClickRate: totalSent > 0 ? (totalClicks / totalSent) * 100 : 0
      });
    } catch (error) {
      console.error('Error loading marketing data:', error);
      toast({
        title: 'Error',
        description: 'Failed to load marketing data. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCampaignAction = async (campaignId: string, action: 'play' | 'pause') => {
    try {
      const newStatus = action === 'play' ? 'active' : 'paused';
      await marketingService.campaigns.update(campaignId, { status: newStatus });
      
      // Update local state
      setCampaigns(prev => prev.map(c => 
        c.id === campaignId ? { ...c, status: newStatus } : c
      ));
      
      toast({
        title: 'Success',
        description: `Campaign ${action === 'play' ? 'started' : 'paused'} successfully.`
      });
    } catch (error) {
      console.error('Error updating campaign:', error);
      toast({
        title: 'Error',
        description: 'Failed to update campaign status.',
        variant: 'destructive'
      });
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'default';
      case 'paused': return 'secondary';
      case 'completed': return 'outline';
      case 'draft': return 'destructive';
      default: return 'secondary';
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="flex items-center space-x-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span>Loading marketing data...</span>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Marketing Campaigns</h1>
            <p className="text-gray-600 mt-1">
              Manage and monitor your marketing campaigns and reach initiatives
            </p>
          </div>
          <Button className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Create Campaign
          </Button>
        </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Campaigns</p>
                <p className="text-2xl font-bold">{stats.totalCampaigns}</p>
              </div>
              <Mail className="h-8 w-8 text-blue-600" />
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {stats.activeCampaigns} active campaigns
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Contacts</p>
                <p className="text-2xl font-bold">{contacts.length.toLocaleString()}</p>
              </div>
              <Users className="h-8 w-8 text-green-600" />
            </div>
            <p className="text-xs text-gray-500 mt-2">Marketing contacts</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Avg Open Rate</p>
                <p className="text-2xl font-bold">{stats.avgOpenRate.toFixed(1)}%</p>
              </div>
              <TrendingUp className="h-8 w-8 text-orange-600" />
            </div>
            <p className="text-xs text-gray-500 mt-2">{stats.totalOpens} total opens</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Click Rate</p>
                <p className="text-2xl font-bold">{stats.avgClickRate.toFixed(1)}%</p>
              </div>
              <Target className="h-8 w-8 text-purple-600" />
            </div>
            <p className="text-xs text-gray-500 mt-2">{stats.totalClicks} total clicks</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="campaigns" className="space-y-6">
        <TabsList>
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Campaign Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {campaigns.length > 0 ? campaigns.map((campaign) => (
                  <div
                    key={campaign.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 cursor-pointer"
                    onClick={() => setSelectedCampaign(campaign)}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                        <Mail className="h-6 w-6 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold">{campaign.name}</h3>
                        <p className="text-sm text-gray-600">{campaign.description || 'No description'}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant={getStatusColor(campaign.status)}>
                            {campaign.status}
                          </Badge>
                          <span className="text-xs text-gray-500">
                            {campaign.sent_count || 0} sent
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-2 mb-2">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCampaignAction(campaign.id, campaign.status === 'active' ? 'pause' : 'play');
                          }}
                        >
                          {campaign.status === 'active' ? (
                            <Pause className="h-4 w-4" />
                          ) : (
                            <Play className="h-4 w-4" />
                          )}
                        </Button>
                        <Button variant="outline" size="sm">
                          <Settings className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="text-sm">
                        <span className="text-green-600">
                          {campaign.sent_count && campaign.open_count ? 
                            ((campaign.open_count / campaign.sent_count) * 100).toFixed(1) : '0'}% open
                        </span>
                        <span className="text-gray-500 mx-2">•</span>
                        <span className="text-blue-600">
                          {campaign.sent_count && campaign.click_count ? 
                            ((campaign.click_count / campaign.sent_count) * 100).toFixed(1) : '0'}% click
                        </span>
                      </div>
                    </div>
                  </div>
                )) : (
                  <div className="text-center py-8 text-gray-500">
                    <Mail className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <h3 className="text-lg font-medium mb-2">No campaigns found</h3>
                    <p className="text-sm mb-4">Create your first marketing campaign to get started</p>
                    <Button>
                      <Plus className="h-4 w-4 mr-2" />
                      Create Campaign
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Campaign Analytics
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div>
                  <h3 className="font-semibold mb-4">Performance Overview</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 border rounded-lg">
                      <p className="text-sm text-gray-600">Total Sent</p>
                      <p className="text-2xl font-bold">{stats.totalSent.toLocaleString()}</p>
                      <p className="text-xs text-gray-600">Across all campaigns</p>
                    </div>
                    <div className="p-4 border rounded-lg">
                      <p className="text-sm text-gray-600">Total Opens</p>
                      <p className="text-2xl font-bold">{stats.totalOpens.toLocaleString()}</p>
                      <p className="text-xs text-gray-600">{stats.avgOpenRate.toFixed(1)}% open rate</p>
                    </div>
                    <div className="p-4 border rounded-lg">
                      <p className="text-sm text-gray-600">Total Clicks</p>
                      <p className="text-2xl font-bold">{stats.totalClicks.toLocaleString()}</p>
                      <p className="text-xs text-gray-600">{stats.avgClickRate.toFixed(1)}% click rate</p>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-4">Top Performing Campaigns</h3>
                  <div className="space-y-2">
                    {campaigns.length > 0 ? campaigns
                      .sort((a, b) => (b.open_count || 0) - (a.open_count || 0))
                      .slice(0, 5)
                      .map((campaign, index) => (
                        <div key={campaign.id} className="flex items-center justify-between p-3 border rounded">
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-sm font-medium">
                              {index + 1}
                            </span>
                            <span className="font-medium">{campaign.name}</span>
                          </div>
                          <div className="flex items-center gap-4 text-sm">
                            <span className="text-green-600">
                              {campaign.sent_count && campaign.open_count ? 
                                ((campaign.open_count / campaign.sent_count) * 100).toFixed(1) : '0'}% open
                            </span>
                            <span className="text-blue-600">
                              {campaign.sent_count && campaign.click_count ? 
                                ((campaign.click_count / campaign.sent_count) * 100).toFixed(1) : '0'}% click
                            </span>
                            <span className="text-gray-600">{(campaign.sent_count || 0).toLocaleString()} sent</span>
                          </div>
                        </div>
                      )) : (
                        <div className="text-center py-4 text-gray-500">
                          No campaign data available
                        </div>
                      )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates">
          <Card>
            <CardHeader>
              <CardTitle>Email Templates</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <Mail className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Templates Yet</h3>
                <p className="text-gray-600 mb-4">Create your first email template to get started</p>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Template
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>Marketing Settings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div>
                  <h3 className="font-semibold mb-4">Email Configuration</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">From Name</label>
                      <input
                        type="text"
                        className="w-full p-2 border rounded-md"
                        placeholder="Your Company Name"
                        defaultValue="FixiDesk"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">From Email</label>
                      <input
                        type="email"
                        className="w-full p-2 border rounded-md"
                        placeholder="noreply@yourcompany.com"
                        defaultValue="noreply@fixidesk.com"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-4">Campaign Defaults</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Default Send Time</label>
                      <select className="w-full p-2 border rounded-md">
                        <option>9:00 AM</option>
                        <option>10:00 AM</option>
                        <option>11:00 AM</option>
                        <option>2:00 PM</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">Time Zone</label>
                      <select className="w-full p-2 border rounded-md">
                        <option>UTC-8 (Pacific Time)</option>
                        <option>UTC-5 (Eastern Time)</option>
                        <option>UTC+0 (GMT)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="pt-4">
                  <Button>Save Settings</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default Marketing;
