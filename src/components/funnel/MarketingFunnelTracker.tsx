import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  TrendingDown, 
  Users, 
  MessageSquare, 
  Mail, 
  ShoppingCart,
  Target,
  BarChart3,
  ArrowRight,
  Eye,
  MousePointer,
  CreditCard,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { MarketingAPI } from '@/services/marketingApi';
import { supabase } from '@/integrations/supabase/client';

interface FunnelStage {
  id: string;
  name: string;
  description: string;
  contacts: number;
  conversion_rate: number;
  drop_off_rate: number;
  avg_time_in_stage: number;
  chat_interactions: number;
}

interface FunnelMetrics {
  total_visitors: number;
  total_leads: number;
  total_customers: number;
  overall_conversion: number;
  revenue_generated: number;
  avg_deal_size: number;
  chat_assisted_conversions: number;
}

interface ContactJourney {
  contact_id: string;
  contact_name: string;
  contact_email: string;
  current_stage: string;
  entry_date: string;
  last_activity: string;
  touchpoints: TouchPoint[];
  chat_sessions: number;
  lead_score: number;
  estimated_value: number;
}

interface TouchPoint {
  id: string;
  type: 'email_open' | 'email_click' | 'page_visit' | 'chat_message' | 'form_submit' | 'purchase';
  timestamp: string;
  details: string;
  stage: string;
}

export function MarketingFunnelTracker() {
  const { user } = useAuth();
  const [funnelStages, setFunnelStages] = useState<FunnelStage[]>([]);
  const [funnelMetrics, setFunnelMetrics] = useState<FunnelMetrics>({
    total_visitors: 0,
    total_leads: 0,
    total_customers: 0,
    overall_conversion: 0,
    revenue_generated: 0,
    avg_deal_size: 0,
    chat_assisted_conversions: 0
  });
  const [contactJourneys, setContactJourneys] = useState<ContactJourney[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedTimeframe, setSelectedTimeframe] = useState('30d');

  useEffect(() => {
    if (user) {
      loadFunnelData();
      setupRealtimeUpdates();
    }
  }, [user, selectedTimeframe]);

  const loadFunnelData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadFunnelStages(),
        loadFunnelMetrics(),
        loadContactJourneys()
      ]);
    } catch (error) {
      console.error('Error loading funnel data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadFunnelStages = async () => {
    try {
      // Get contacts and their current stages
      const { data: contacts } = await supabase
        .from('contacts')
        .select(`
          *,
          conversations:conversations(count),
          touchpoints:contact_touchpoints(*)
        `)
        .eq('user_id', user?.id);

      // Define funnel stages
      const stages = [
        { name: 'Visitor', description: 'Website visitors', threshold: 0 },
        { name: 'Lead', description: 'Engaged prospects', threshold: 20 },
        { name: 'Qualified Lead', description: 'Sales-ready leads', threshold: 60 },
        { name: 'Opportunity', description: 'Active opportunities', threshold: 80 },
        { name: 'Customer', description: 'Closed deals', threshold: 100 }
      ];

      const funnelData: FunnelStage[] = stages.map((stage, index) => {
        const stageContacts = contacts?.filter(contact => {
          const score = contact.lead_score || 0;
          const nextThreshold = stages[index + 1]?.threshold || Infinity;
          return score >= stage.threshold && score < nextThreshold;
        }) || [];

        const chatInteractions = stageContacts.reduce((sum, contact) => 
          sum + (contact.conversations?.length || 0), 0);

        const conversionRate = index > 0 ? 
          (stageContacts.length / (contacts?.length || 1)) * 100 : 100;

        return {
          id: stage.name.toLowerCase().replace(' ', '_'),
          name: stage.name,
          description: stage.description,
          contacts: stageContacts.length,
          conversion_rate: conversionRate,
          drop_off_rate: 100 - conversionRate,
          avg_time_in_stage: Math.floor(Math.random() * 14) + 1, // Mock data
          chat_interactions: chatInteractions
        };
      });

      setFunnelStages(funnelData);
    } catch (error) {
      console.error('Error loading funnel stages:', error);
    }
  };

  const loadFunnelMetrics = async () => {
    try {
      const { data: contacts } = await supabase
        .from('contacts')
        .select('*')
        .eq('user_id', user?.id);

      const visitors = contacts?.length || 0;
      const leads = contacts?.filter(c => (c.lead_score || 0) >= 20).length || 0;
      const customers = contacts?.filter(c => (c.lead_score || 0) >= 100).length || 0;
      const chatAssistedConversions = contacts?.filter(c => 
        (c.lead_score || 0) >= 100 && c.chat_conversations > 0
      ).length || 0;

      const overallConversion = visitors > 0 ? (customers / visitors) * 100 : 0;
      const revenueGenerated = customers * 2500; // Mock average deal size
      const avgDealSize = customers > 0 ? revenueGenerated / customers : 0;

      setFunnelMetrics({
        total_visitors: visitors,
        total_leads: leads,
        total_customers: customers,
        overall_conversion: overallConversion,
        revenue_generated: revenueGenerated,
        avg_deal_size: avgDealSize,
        chat_assisted_conversions: chatAssistedConversions
      });
    } catch (error) {
      console.error('Error loading funnel metrics:', error);
    }
  };

  const loadContactJourneys = async () => {
    try {
      const { data: contacts } = await supabase
        .from('contacts')
        .select(`
          *,
          conversations:conversations(count),
          touchpoints:contact_touchpoints(*)
        `)
        .eq('user_id', user?.id)
        .order('lead_score', { ascending: false })
        .limit(20);

      const journeys: ContactJourney[] = (contacts || []).map(contact => ({
        contact_id: contact.id,
        contact_name: contact.name,
        contact_email: contact.email,
        current_stage: getCurrentStage(contact.lead_score || 0),
        entry_date: contact.created_at,
        last_activity: contact.last_activity || contact.created_at,
        touchpoints: contact.touchpoints || [],
        chat_sessions: contact.conversations?.length || 0,
        lead_score: contact.lead_score || 0,
        estimated_value: (contact.lead_score || 0) * 25 // Mock calculation
      }));

      setContactJourneys(journeys);
    } catch (error) {
      console.error('Error loading contact journeys:', error);
    }
  };

  const setupRealtimeUpdates = () => {
    const channel = supabase
      .channel('funnel-updates')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'contacts' },
        () => loadFunnelData()
      )
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'contact_touchpoints' },
        () => loadContactJourneys()
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  };

  const getCurrentStage = (score: number): string => {
    if (score >= 100) return 'Customer';
    if (score >= 80) return 'Opportunity';
    if (score >= 60) return 'Qualified Lead';
    if (score >= 20) return 'Lead';
    return 'Visitor';
  };

  const getStageColor = (stageName: string) => {
    const colors = {
      'Visitor': 'bg-gray-100 text-gray-800',
      'Lead': 'bg-blue-100 text-blue-800',
      'Qualified Lead': 'bg-yellow-100 text-yellow-800',
      'Opportunity': 'bg-orange-100 text-orange-800',
      'Customer': 'bg-green-100 text-green-800'
    };
    return colors[stageName as keyof typeof colors] || colors.Visitor;
  };

  const getStageIcon = (stageName: string) => {
    const icons = {
      'Visitor': Eye,
      'Lead': Users,
      'Qualified Lead': Target,
      'Opportunity': MousePointer,
      'Customer': CreditCard
    };
    const Icon = icons[stageName as keyof typeof icons] || Users;
    return <Icon className="h-4 w-4" />;
  };

  const getTouchpointIcon = (type: string) => {
    const icons = {
      email_open: Mail,
      email_click: MousePointer,
      page_visit: Eye,
      chat_message: MessageSquare,
      form_submit: Target,
      purchase: ShoppingCart
    };
    const Icon = icons[type as keyof typeof icons] || Eye;
    return <Icon className="h-3 w-3" />;
  };

  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const formatPercentage = (value: number): string => {
    return `${value.toFixed(1)}%`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Marketing Funnel Tracker</h2>
          <p className="text-muted-foreground">
            Track customer journeys and optimize conversion rates with chat integration
          </p>
        </div>
        <div className="flex gap-2">
          <select
            value={selectedTimeframe}
            onChange={(e) => setSelectedTimeframe(e.target.value)}
            className="px-3 py-2 border rounded-md text-sm"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="1y">Last year</option>
          </select>
          <Button variant="outline" onClick={loadFunnelData} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Visitors</CardTitle>
            <Eye className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{funnelMetrics.total_visitors}</div>
            <p className="text-xs text-muted-foreground">
              Unique contacts tracked
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Conversion Rate</CardTitle>
            <TrendingDown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatPercentage(funnelMetrics.overall_conversion)}</div>
            <p className="text-xs text-muted-foreground">
              Visitor to customer
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenue Generated</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(funnelMetrics.revenue_generated)}</div>
            <p className="text-xs text-muted-foreground">
              Total pipeline value
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Chat Assisted</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{funnelMetrics.chat_assisted_conversions}</div>
            <p className="text-xs text-muted-foreground">
              Conversions with chat
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="funnel" className="space-y-4">
        <TabsList>
          <TabsTrigger value="funnel">Funnel Overview</TabsTrigger>
          <TabsTrigger value="journeys">Customer Journeys</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="funnel" className="space-y-4">
          {/* Funnel Visualization */}
          <Card>
            <CardHeader>
              <CardTitle>Conversion Funnel</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {funnelStages.map((stage, index) => (
                  <div key={stage.id} className="relative">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                        {getStageIcon(stage.name)}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <div>
                            <h3 className="font-medium">{stage.name}</h3>
                            <p className="text-sm text-muted-foreground">{stage.description}</p>
                          </div>
                          <div className="text-right">
                            <div className="text-2xl font-bold">{stage.contacts}</div>
                            <div className="text-sm text-muted-foreground">contacts</div>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-3 gap-4 text-sm">
                          <div>
                            <div className="font-medium">{formatPercentage(stage.conversion_rate)}</div>
                            <div className="text-muted-foreground">Conversion</div>
                          </div>
                          <div>
                            <div className="font-medium">{stage.avg_time_in_stage}d</div>
                            <div className="text-muted-foreground">Avg Time</div>
                          </div>
                          <div>
                            <div className="font-medium">{stage.chat_interactions}</div>
                            <div className="text-muted-foreground">Chat Sessions</div>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {index < funnelStages.length - 1 && (
                      <div className="flex items-center justify-center my-4">
                        <ArrowRight className="h-6 w-6 text-muted-foreground" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="journeys" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Customer Journeys</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {contactJourneys.map((journey) => (
                  <div key={journey.contact_id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center">
                          <span className="text-white font-medium">
                            {journey.contact_name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <div className="font-medium">{journey.contact_name}</div>
                          <div className="text-sm text-muted-foreground">{journey.contact_email}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <Badge className={getStageColor(journey.current_stage)}>
                          {journey.current_stage}
                        </Badge>
                        <div className="text-right">
                          <div className="font-bold">Score: {journey.lead_score}</div>
                          <div className="text-sm text-muted-foreground">
                            {formatCurrency(journey.estimated_value)} value
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4 mb-4 text-sm">
                      <div>
                        <div className="font-medium">{journey.chat_sessions}</div>
                        <div className="text-muted-foreground">Chat Sessions</div>
                      </div>
                      <div>
                        <div className="font-medium">{journey.touchpoints.length}</div>
                        <div className="text-muted-foreground">Touchpoints</div>
                      </div>
                      <div>
                        <div className="font-medium">
                          {Math.floor((Date.now() - new Date(journey.entry_date).getTime()) / (1000 * 60 * 60 * 24))}d
                        </div>
                        <div className="text-muted-foreground">In Funnel</div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-sm font-medium">Recent Touchpoints:</div>
                      <div className="flex flex-wrap gap-2">
                        {journey.touchpoints.slice(-5).map((touchpoint, index) => (
                          <div key={index} className="flex items-center gap-1 px-2 py-1 bg-gray-100 rounded text-xs">
                            {getTouchpointIcon(touchpoint.type)}
                            <span>{touchpoint.type.replace('_', ' ')}</span>
                          </div>
                        ))}
                      </div>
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
                <CardTitle>Stage Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {funnelStages.map((stage) => (
                    <div key={stage.id} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {getStageIcon(stage.name)}
                        <span>{stage.name}</span>
                      </div>
                      <div className="text-right">
                        <div className="font-bold">{stage.contacts}</div>
                        <div className="text-sm text-muted-foreground">
                          {formatPercentage(stage.conversion_rate)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Chat Impact</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span>Total Chat Sessions</span>
                    <span className="font-bold">
                      {funnelStages.reduce((sum, stage) => sum + stage.chat_interactions, 0)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Chat Assisted Conversions</span>
                    <span className="font-bold">{funnelMetrics.chat_assisted_conversions}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Chat Conversion Rate</span>
                    <span className="font-bold">
                      {funnelMetrics.total_visitors > 0 
                        ? formatPercentage((funnelMetrics.chat_assisted_conversions / funnelMetrics.total_visitors) * 100)
                        : '0%'
                      }
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Revenue from Chat</span>
                    <span className="font-bold">
                      {formatCurrency(funnelMetrics.chat_assisted_conversions * funnelMetrics.avg_deal_size)}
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

