import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Target, 
  Users, 
  MessageSquare, 
  TrendingUp, 
  Mail, 
  Phone,
  Calendar,
  Filter,
  Search,
  Play,
  Pause,
  Settings,
  BarChart3,
  Zap,
  Eye,
  MousePointer,
  UserCheck,
  DollarSign
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { MarketingAPI } from '@/services/marketingApi';
import { supabase } from '@/integrations/supabase/client';

interface Campaign {
  id: string;
  name: string;
  type: 'email' | 'sms' | 'social' | 'web_popup' | 'chat_trigger';
  status: 'draft' | 'active' | 'paused' | 'completed';
  target_audience: string;
  start_date: string;
  end_date?: string;
  metrics: {
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    conversions: number;
    chat_initiated: number;
    leads_generated: number;
    revenue: number;
  };
  chat_integration: {
    enabled: boolean;
    trigger_conditions: string[];
    auto_response_template?: string;
    lead_scoring_rules: Record<string, number>;
  };
  created_at: string;
}

interface ChatTrigger {
  id: string;
  campaign_id: string;
  trigger_type: 'page_visit' | 'time_spent' | 'scroll_depth' | 'exit_intent' | 'form_abandonment';
  conditions: Record<string, any>;
  message_template: string;
  delay_seconds: number;
  active: boolean;
}

interface CampaignLead {
  id: string;
  campaign_id: string;
  contact_id: string;
  contact_name: string;
  contact_email: string;
  source: string;
  status: 'new' | 'contacted' | 'qualified' | 'converted';
  lead_score: number;
  first_interaction: string;
  last_interaction: string;
  conversation_id?: string;
  conversion_value?: number;
}

export function CampaignChatIntegration() {
  const { user } = useAuth();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [chatTriggers, setChatTriggers] = useState<ChatTrigger[]>([]);
  const [campaignLeads, setCampaignLeads] = useState<CampaignLead[]>([]);
  const [selectedCampaign, setSelectedCampaign] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      loadCampaigns();
      loadChatTriggers();
      loadCampaignLeads();
    }
  }, [user]);

  const loadCampaigns = async () => {
    try {
      setLoading(true);
      
      // Load campaigns from marketing system
      const marketingCampaigns = await MarketingAPI.getCampaigns();
      
      // Load chat integration data from Supabase
      const { data: chatIntegrations, error } = await supabase
        .from('campaign_chat_integrations')
        .select('*')
        .eq('user_id', user?.id);

      if (error) console.error('Error loading chat integrations:', error);

      // Merge campaign data with chat integration settings
      const enrichedCampaigns: Campaign[] = marketingCampaigns.map(campaign => {
        const chatIntegration = chatIntegrations?.find(ci => ci.campaign_id === campaign.id.toString()) || {
          enabled: false,
          trigger_conditions: [],
          lead_scoring_rules: {}
        };

        return {
          id: campaign.id.toString(),
          name: campaign.name,
          type: campaign.type || 'email',
          status: campaign.status || 'draft',
          target_audience: campaign.listname || 'All Contacts',
          start_date: campaign.senddate || new Date().toISOString(),
          end_date: campaign.end_date,
          metrics: {
            sent: campaign.sent || 0,
            delivered: campaign.delivered || 0,
            opened: campaign.opened || 0,
            clicked: campaign.clicked || 0,
            conversions: campaign.conversions || 0,
            chat_initiated: campaign.chat_initiated || 0,
            leads_generated: campaign.leads_generated || 0,
            revenue: campaign.revenue || 0
          },
          chat_integration: {
            enabled: chatIntegration.enabled,
            trigger_conditions: chatIntegration.trigger_conditions || [],
            auto_response_template: chatIntegration.auto_response_template,
            lead_scoring_rules: chatIntegration.lead_scoring_rules || {}
          },
          created_at: campaign.created || new Date().toISOString()
        };
      });

      setCampaigns(enrichedCampaigns);
    } catch (error) {
      console.error('Error loading campaigns:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadChatTriggers = async () => {
    try {
      const { data, error } = await supabase
        .from('chat_triggers')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const triggers: ChatTrigger[] = data?.map(trigger => ({
        id: trigger.id,
        campaign_id: trigger.campaign_id,
        trigger_type: trigger.trigger_type,
        conditions: trigger.conditions || {},
        message_template: trigger.message_template,
        delay_seconds: trigger.delay_seconds || 0,
        active: trigger.active
      })) || [];

      setChatTriggers(triggers);
    } catch (error) {
      console.error('Error loading chat triggers:', error);
    }
  };

  const loadCampaignLeads = async () => {
    try {
      const { data, error } = await supabase
        .from('campaign_leads')
        .select(`
          *,
          contacts (
            name,
            email
          ),
          conversations (
            id,
            status
          )
        `)
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const leads: CampaignLead[] = data?.map(lead => ({
        id: lead.id,
        campaign_id: lead.campaign_id,
        contact_id: lead.contact_id,
        contact_name: lead.contacts?.name || 'Unknown',
        contact_email: lead.contacts?.email || '',
        source: lead.source,
        status: lead.status,
        lead_score: lead.lead_score || 0,
        first_interaction: lead.first_interaction,
        last_interaction: lead.last_interaction,
        conversation_id: lead.conversations?.id,
        conversion_value: lead.conversion_value
      })) || [];

      setCampaignLeads(leads);
    } catch (error) {
      console.error('Error loading campaign leads:', error);
    }
  };

  const toggleChatIntegration = async (campaignId: string, enabled: boolean) => {
    try {
      const { error } = await supabase
        .from('campaign_chat_integrations')
        .upsert({
          campaign_id: campaignId,
          user_id: user?.id,
          enabled,
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      // Update local state
      setCampaigns(prev => prev.map(campaign =>
        campaign.id === campaignId
          ? { ...campaign, chat_integration: { ...campaign.chat_integration, enabled } }
          : campaign
      ));

      // If enabling, create default chat triggers
      if (enabled) {
        await createDefaultChatTriggers(campaignId);
      }
    } catch (error) {
      console.error('Error toggling chat integration:', error);
    }
  };

  const createDefaultChatTriggers = async (campaignId: string) => {
    const defaultTriggers = [
      {
        campaign_id: campaignId,
        user_id: user?.id,
        trigger_type: 'time_spent',
        conditions: { seconds: 30 },
        message_template: "Hi! I noticed you've been browsing for a while. Can I help you find what you're looking for?",
        delay_seconds: 30,
        active: true
      },
      {
        campaign_id: campaignId,
        user_id: user?.id,
        trigger_type: 'exit_intent',
        conditions: {},
        message_template: "Wait! Before you go, is there anything I can help you with?",
        delay_seconds: 0,
        active: true
      }
    ];

    try {
      const { error } = await supabase
        .from('chat_triggers')
        .insert(defaultTriggers);

      if (error) throw error;
      await loadChatTriggers();
    } catch (error) {
      console.error('Error creating default triggers:', error);
    }
  };

  const createChatTrigger = async (trigger: Omit<ChatTrigger, 'id'>) => {
    try {
      const { data, error } = await supabase
        .from('chat_triggers')
        .insert([{
          ...trigger,
          user_id: user?.id
        }])
        .select()
        .single();

      if (error) throw error;
      await loadChatTriggers();
    } catch (error) {
      console.error('Error creating chat trigger:', error);
    }
  };

  const trackChatInteraction = async (campaignId: string, contactId: string, interactionType: string) => {
    try {
      // Update campaign metrics
      await supabase
        .from('campaign_interactions')
        .insert([{
          campaign_id: campaignId,
          contact_id: contactId,
          interaction_type: interactionType,
          user_id: user?.id,
          timestamp: new Date().toISOString()
        }]);

      // Update lead scoring
      const scoreIncrease = {
        'chat_initiated': 10,
        'message_sent': 5,
        'file_downloaded': 15,
        'form_submitted': 20,
        'purchase_made': 50
      }[interactionType] || 1;

      await MarketingAPI.updateContactScore(contactId, scoreIncrease);

      // Refresh data
      loadCampaigns();
      loadCampaignLeads();
    } catch (error) {
      console.error('Error tracking chat interaction:', error);
    }
  };

  const getStatusColor = (status: string) => {
    const colors = {
      draft: 'bg-gray-100 text-gray-800',
      active: 'bg-green-100 text-green-800',
      paused: 'bg-yellow-100 text-yellow-800',
      completed: 'bg-blue-100 text-blue-800'
    };
    return colors[status as keyof typeof colors] || colors.draft;
  };

  const getLeadStatusColor = (status: string) => {
    const colors = {
      new: 'bg-blue-100 text-blue-800',
      contacted: 'bg-yellow-100 text-yellow-800',
      qualified: 'bg-purple-100 text-purple-800',
      converted: 'bg-green-100 text-green-800'
    };
    return colors[status as keyof typeof colors] || colors.new;
  };

  const calculateConversionRate = (campaign: Campaign) => {
    const { sent, conversions } = campaign.metrics;
    return sent > 0 ? ((conversions / sent) * 100).toFixed(1) : '0.0';
  };

  const calculateChatEngagementRate = (campaign: Campaign) => {
    const { sent, chat_initiated } = campaign.metrics;
    return sent > 0 ? ((chat_initiated / sent) * 100).toFixed(1) : '0.0';
  };

  const filteredCampaigns = campaigns.filter(campaign => {
    const matchesSearch = campaign.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         campaign.target_audience.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || campaign.status === filterStatus;
    
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Campaign Chat Integration</h2>
          <p className="text-muted-foreground">
            Connect your marketing campaigns with live chat for better engagement
          </p>
        </div>
        <Button>
          <Target className="h-4 w-4 mr-2" />
          Create Campaign
        </Button>
      </div>

      {/* Overview Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Campaigns</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {campaigns.filter(c => c.status === 'active').length}
            </div>
            <p className="text-xs text-muted-foreground">
              {campaigns.filter(c => c.chat_integration.enabled).length} with chat enabled
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Chat Conversations</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {campaigns.reduce((sum, c) => sum + c.metrics.chat_initiated, 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              From campaign triggers
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Leads Generated</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {campaigns.reduce((sum, c) => sum + c.metrics.leads_generated, 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              Via chat integration
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenue Impact</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${campaigns.reduce((sum, c) => sum + c.metrics.revenue, 0).toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground">
              From chat conversions
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="campaigns" className="space-y-4">
        <TabsList>
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="triggers">Chat Triggers</TabsTrigger>
          <TabsTrigger value="leads">Campaign Leads</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns" className="space-y-4">
          {/* Search and Filters */}
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search campaigns..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 text-sm border border-input bg-background rounded-md"
            >
              <option value="all">All Status</option>
              <option value="draft">Draft</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          {/* Campaigns List */}
          <div className="grid gap-4">
            {filteredCampaigns.map((campaign) => (
              <Card key={campaign.id} className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-600 rounded-lg flex items-center justify-center text-white font-semibold">
                      {campaign.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">{campaign.name}</h3>
                      <p className="text-sm text-muted-foreground">{campaign.target_audience}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={getStatusColor(campaign.status)}>
                      {campaign.status}
                    </Badge>
                    <Badge variant="outline">
                      {campaign.type}
                    </Badge>
                  </div>
                </div>

                {/* Campaign Metrics */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600">{campaign.metrics.sent}</div>
                    <div className="text-xs text-muted-foreground">Sent</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">{campaign.metrics.opened}</div>
                    <div className="text-xs text-muted-foreground">Opened</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-purple-600">{campaign.metrics.chat_initiated}</div>
                    <div className="text-xs text-muted-foreground">Chats Started</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-orange-600">{campaign.metrics.conversions}</div>
                    <div className="text-xs text-muted-foreground">Conversions</div>
                  </div>
                </div>

                {/* Chat Integration Toggle */}
                <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
                  <div className="flex items-center gap-3">
                    <MessageSquare className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <div className="font-medium">Chat Integration</div>
                      <div className="text-sm text-muted-foreground">
                        {campaign.chat_integration.enabled 
                          ? `${calculateChatEngagementRate(campaign)}% engagement rate`
                          : 'Enable to start chat conversations from this campaign'
                        }
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant={campaign.chat_integration.enabled ? "default" : "outline"}
                      size="sm"
                      onClick={() => toggleChatIntegration(campaign.id, !campaign.chat_integration.enabled)}
                    >
                      {campaign.chat_integration.enabled ? (
                        <>
                          <Pause className="h-4 w-4 mr-2" />
                          Disable
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 mr-2" />
                          Enable
                        </>
                      )}
                    </Button>
                    <Button variant="ghost" size="sm">
                      <Settings className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="triggers" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Chat Triggers</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Automated chat prompts based on user behavior
                  </p>
                </div>
                <Button>
                  <Zap className="h-4 w-4 mr-2" />
                  Create Trigger
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {chatTriggers.map((trigger) => (
                  <div key={trigger.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-full flex items-center justify-center">
                        <Zap className="h-4 w-4 text-white" />
                      </div>
                      <div>
                        <div className="font-medium capitalize">{trigger.trigger_type.replace('_', ' ')}</div>
                        <div className="text-sm text-muted-foreground">
                          {trigger.message_template.substring(0, 60)}...
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={trigger.active ? "default" : "secondary"}>
                        {trigger.active ? 'Active' : 'Inactive'}
                      </Badge>
                      <Button variant="ghost" size="sm">
                        <Settings className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="leads" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Campaign Leads</CardTitle>
              <p className="text-sm text-muted-foreground">
                Leads generated through campaign chat interactions
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {campaignLeads.map((lead) => (
                  <div key={lead.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-gradient-to-br from-green-500 to-teal-600 rounded-full flex items-center justify-center text-white text-sm font-semibold">
                        {lead.contact_name.charAt(0)}
                      </div>
                      <div>
                        <div className="font-medium">{lead.contact_name}</div>
                        <div className="text-sm text-muted-foreground">{lead.contact_email}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="font-medium">{lead.lead_score} pts</div>
                        <div className="text-sm text-muted-foreground">Lead Score</div>
                      </div>
                      <Badge className={getLeadStatusColor(lead.status)}>
                        {lead.status}
                      </Badge>
                      {lead.conversation_id && (
                        <Button variant="ghost" size="sm">
                          <MessageSquare className="h-4 w-4" />
                        </Button>
                      )}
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
                <CardTitle>Chat Engagement Metrics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {campaigns.filter(c => c.chat_integration.enabled).map((campaign) => (
                    <div key={campaign.id} className="flex items-center justify-between">
                      <div>
                        <div className="font-medium">{campaign.name}</div>
                        <div className="text-sm text-muted-foreground">
                          {campaign.metrics.chat_initiated} chats from {campaign.metrics.sent} sends
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-lg">{calculateChatEngagementRate(campaign)}%</div>
                        <div className="text-sm text-muted-foreground">Engagement</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Conversion Funnel</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span>Campaign Sends</span>
                    <span className="font-bold">{campaigns.reduce((sum, c) => sum + c.metrics.sent, 0)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Chats Initiated</span>
                    <span className="font-bold">{campaigns.reduce((sum, c) => sum + c.metrics.chat_initiated, 0)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Leads Generated</span>
                    <span className="font-bold">{campaigns.reduce((sum, c) => sum + c.metrics.leads_generated, 0)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Conversions</span>
                    <span className="font-bold">{campaigns.reduce((sum, c) => sum + c.metrics.conversions, 0)}</span>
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

