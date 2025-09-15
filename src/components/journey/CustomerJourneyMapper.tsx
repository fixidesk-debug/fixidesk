import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  MapPin, 
  Users, 
  MessageSquare, 
  Mail, 
  Phone,
  Calendar,
  Target,
  TrendingUp,
  Clock,
  ArrowRight,
  Filter,
  Search,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { MarketingAPI } from '@/services/marketingApi';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';

interface JourneyStage {
  id: string;
  name: string;
  description: string;
  order: number;
  avg_duration: number;
  conversion_rate: number;
  touchpoints: TouchPoint[];
}

interface TouchPoint {
  id: string;
  type: 'email' | 'chat' | 'phone' | 'web' | 'social' | 'form';
  channel: string;
  timestamp: string;
  content: string;
  outcome: 'positive' | 'neutral' | 'negative';
  engagement_score: number;
}

interface CustomerJourney {
  id: string;
  contact_id: string;
  contact_name: string;
  contact_email: string;
  start_date: string;
  current_stage: string;
  total_touchpoints: number;
  journey_score: number;
  estimated_value: number;
  next_best_action: string;
  touchpoints: TouchPoint[];
  milestones: JourneyMilestone[];
}

interface JourneyMilestone {
  id: string;
  name: string;
  achieved_date: string;
  impact_score: number;
}

interface JourneyAnalytics {
  total_journeys: number;
  avg_journey_length: number;
  top_converting_path: string;
  most_effective_touchpoint: string;
  drop_off_stage: string;
  chat_impact_score: number;
}

export function CustomerJourneyMapper() {
  const { user } = useAuth();
  const [journeyStages, setJourneyStages] = useState<JourneyStage[]>([]);
  const [customerJourneys, setCustomerJourneys] = useState<CustomerJourney[]>([]);
  const [journeyAnalytics, setJourneyAnalytics] = useState<JourneyAnalytics>({
    total_journeys: 0,
    avg_journey_length: 0,
    top_converting_path: '',
    most_effective_touchpoint: '',
    drop_off_stage: '',
    chat_impact_score: 0
  });
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStage, setFilterStage] = useState('all');
  const [selectedJourney, setSelectedJourney] = useState<CustomerJourney | null>(null);

  useEffect(() => {
    if (user) {
      loadJourneyData();
      setupRealtimeUpdates();
    }
  }, [user]);

  const loadJourneyData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadJourneyStages(),
        loadCustomerJourneys(),
        loadJourneyAnalytics()
      ]);
    } catch (error) {
      console.error('Error loading journey data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadJourneyStages = async () => {
    const defaultStages: JourneyStage[] = [
      {
        id: 'awareness',
        name: 'Awareness',
        description: 'Customer becomes aware of your brand',
        order: 1,
        avg_duration: 3,
        conversion_rate: 85,
        touchpoints: []
      },
      {
        id: 'interest',
        name: 'Interest',
        description: 'Customer shows interest in your products',
        order: 2,
        avg_duration: 7,
        conversion_rate: 65,
        touchpoints: []
      },
      {
        id: 'consideration',
        name: 'Consideration',
        description: 'Customer evaluates your solution',
        order: 3,
        avg_duration: 14,
        conversion_rate: 45,
        touchpoints: []
      },
      {
        id: 'intent',
        name: 'Intent',
        description: 'Customer shows purchase intent',
        order: 4,
        avg_duration: 5,
        conversion_rate: 75,
        touchpoints: []
      },
      {
        id: 'purchase',
        name: 'Purchase',
        description: 'Customer makes a purchase',
        order: 5,
        avg_duration: 1,
        conversion_rate: 90,
        touchpoints: []
      },
      {
        id: 'retention',
        name: 'Retention',
        description: 'Customer becomes a repeat buyer',
        order: 6,
        avg_duration: 30,
        conversion_rate: 40,
        touchpoints: []
      }
    ];

    setJourneyStages(defaultStages);
  };

  const loadCustomerJourneys = async () => {
    try {
      const { data: contacts } = await supabase
        .from('contacts')
        .select(`
          *,
          conversations:conversations(*),
          touchpoints:contact_touchpoints(*),
          milestones:journey_milestones(*)
        `)
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      const journeys: CustomerJourney[] = (contacts || []).map(contact => {
        const touchpoints = contact.touchpoints || [];
        const conversations = contact.conversations || [];
        
        // Create touchpoints from conversations
        const chatTouchpoints: TouchPoint[] = conversations.map((conv: any) => ({
          id: conv.id,
          type: 'chat',
          channel: 'Live Chat',
          timestamp: conv.created_at,
          content: `Chat conversation started`,
          outcome: conv.status === 'resolved' ? 'positive' : 'neutral',
          engagement_score: conv.messages_count * 2
        }));

        const allTouchpoints = [...touchpoints, ...chatTouchpoints];
        const journeyScore = calculateJourneyScore(allTouchpoints, contact.lead_score || 0);

        return {
          id: contact.id,
          contact_id: contact.id,
          contact_name: contact.name,
          contact_email: contact.email,
          start_date: contact.created_at,
          current_stage: getCurrentStage(contact.lead_score || 0),
          total_touchpoints: allTouchpoints.length,
          journey_score: journeyScore,
          estimated_value: (contact.lead_score || 0) * 30,
          next_best_action: getNextBestAction(contact.lead_score || 0, allTouchpoints),
          touchpoints: allTouchpoints.sort((a, b) => 
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
          ),
          milestones: contact.milestones || []
        };
      });

      setCustomerJourneys(journeys);
    } catch (error) {
      console.error('Error loading customer journeys:', error);
    }
  };

  const loadJourneyAnalytics = async () => {
    try {
      const { data: contacts } = await supabase
        .from('contacts')
        .select(`
          *,
          conversations:conversations(count),
          touchpoints:contact_touchpoints(count)
        `)
        .eq('user_id', user?.id);

      const totalJourneys = contacts?.length || 0;
      const avgTouchpoints = totalJourneys > 0 
        ? contacts.reduce((sum, c) => sum + (c.touchpoints?.length || 0) + (c.conversations?.length || 0), 0) / totalJourneys
        : 0;

      const chatContacts = contacts?.filter(c => (c.conversations?.length || 0) > 0).length || 0;
      const chatImpactScore = totalJourneys > 0 ? (chatContacts / totalJourneys) * 100 : 0;

      setJourneyAnalytics({
        total_journeys: totalJourneys,
        avg_journey_length: Math.round(avgTouchpoints),
        top_converting_path: 'Email → Chat → Phone → Purchase',
        most_effective_touchpoint: 'Live Chat',
        drop_off_stage: 'Consideration',
        chat_impact_score: chatImpactScore
      });
    } catch (error) {
      console.error('Error loading journey analytics:', error);
    }
  };

  const setupRealtimeUpdates = () => {
    const channel = supabase
      .channel('journey-updates')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'contacts' },
        () => loadCustomerJourneys()
      )
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'conversations' },
        () => loadCustomerJourneys()
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  };

  const calculateJourneyScore = (touchpoints: TouchPoint[], leadScore: number): number => {
    const touchpointScore = touchpoints.reduce((sum, tp) => sum + tp.engagement_score, 0);
    return Math.min(100, (leadScore + touchpointScore) / 2);
  };

  const getCurrentStage = (leadScore: number): string => {
    if (leadScore >= 90) return 'retention';
    if (leadScore >= 80) return 'purchase';
    if (leadScore >= 60) return 'intent';
    if (leadScore >= 40) return 'consideration';
    if (leadScore >= 20) return 'interest';
    return 'awareness';
  };

  const getNextBestAction = (leadScore: number, touchpoints: TouchPoint[]): string => {
    const hasRecentChat = touchpoints.some(tp => 
      tp.type === 'chat' && 
      new Date(tp.timestamp) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    );

    if (leadScore >= 80 && !hasRecentChat) return 'Schedule sales call';
    if (leadScore >= 60) return 'Send product demo';
    if (leadScore >= 40) return 'Initiate chat conversation';
    if (leadScore >= 20) return 'Send nurture email';
    return 'Engage with valuable content';
  };

  const getStageColor = (stage: string) => {
    const colors = {
      awareness: 'bg-blue-100 text-blue-800',
      interest: 'bg-green-100 text-green-800',
      consideration: 'bg-yellow-100 text-yellow-800',
      intent: 'bg-orange-100 text-orange-800',
      purchase: 'bg-purple-100 text-purple-800',
      retention: 'bg-pink-100 text-pink-800'
    };
    return colors[stage as keyof typeof colors] || colors.awareness;
  };

  const getTouchpointIcon = (type: string) => {
    const icons = {
      email: Mail,
      chat: MessageSquare,
      phone: Phone,
      web: MapPin,
      social: Users,
      form: Target
    };
    const Icon = icons[type as keyof typeof icons] || MapPin;
    return <Icon className="h-4 w-4" />;
  };

  const getOutcomeColor = (outcome: string) => {
    const colors = {
      positive: 'text-green-600',
      neutral: 'text-yellow-600',
      negative: 'text-red-600'
    };
    return colors[outcome as keyof typeof colors] || colors.neutral;
  };

  const filteredJourneys = customerJourneys.filter(journey => {
    const matchesSearch = journey.contact_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         journey.contact_email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStage = filterStage === 'all' || journey.current_stage === filterStage;
    return matchesSearch && matchesStage;
  });

  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Customer Journey Mapper</h2>
          <p className="text-muted-foreground">
            Visualize and optimize customer touchpoints across all channels
          </p>
        </div>
        <Button variant="outline" onClick={loadJourneyData} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Analytics Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Journeys</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{journeyAnalytics.total_journeys}</div>
            <p className="text-xs text-muted-foreground">Active customer paths</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Journey Length</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{journeyAnalytics.avg_journey_length}</div>
            <p className="text-xs text-muted-foreground">Touchpoints per journey</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Chat Impact</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{journeyAnalytics.chat_impact_score.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground">Journeys with chat</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Top Channel</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">Chat</div>
            <p className="text-xs text-muted-foreground">Most effective touchpoint</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="journeys" className="space-y-4">
        <TabsList>
          <TabsTrigger value="journeys">Customer Journeys</TabsTrigger>
          <TabsTrigger value="stages">Journey Stages</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="journeys" className="space-y-4">
          {/* Filters */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search customers..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8"
                  />
                </div>
                <select
                  value={filterStage}
                  onChange={(e) => setFilterStage(e.target.value)}
                  className="px-3 py-2 border rounded-md text-sm"
                >
                  <option value="all">All Stages</option>
                  <option value="awareness">Awareness</option>
                  <option value="interest">Interest</option>
                  <option value="consideration">Consideration</option>
                  <option value="intent">Intent</option>
                  <option value="purchase">Purchase</option>
                  <option value="retention">Retention</option>
                </select>
              </div>
            </CardContent>
          </Card>

          {/* Journey List */}
          <div className="grid gap-4">
            {filteredJourneys.map((journey) => (
              <Card key={journey.id} className="cursor-pointer hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center">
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
                        <div className="font-bold">Score: {journey.journey_score}</div>
                        <div className="text-sm text-muted-foreground">
                          {formatCurrency(journey.estimated_value)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-4 mb-4 text-sm">
                    <div>
                      <div className="font-medium">{journey.total_touchpoints}</div>
                      <div className="text-muted-foreground">Touchpoints</div>
                    </div>
                    <div>
                      <div className="font-medium">
                        {Math.floor((Date.now() - new Date(journey.start_date).getTime()) / (1000 * 60 * 60 * 24))}d
                      </div>
                      <div className="text-muted-foreground">Journey Age</div>
                    </div>
                    <div>
                      <div className="font-medium">{journey.milestones.length}</div>
                      <div className="text-muted-foreground">Milestones</div>
                    </div>
                    <div>
                      <div className="font-medium text-blue-600">
                        {journey.touchpoints.filter(tp => tp.type === 'chat').length}
                      </div>
                      <div className="text-muted-foreground">Chat Sessions</div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-sm font-medium">Next Best Action:</div>
                    <div className="flex items-center gap-2">
                      <Target className="h-4 w-4 text-blue-600" />
                      <span className="text-sm text-blue-600">{journey.next_best_action}</span>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="text-sm font-medium mb-2">Recent Touchpoints:</div>
                    <div className="flex flex-wrap gap-2">
                      {journey.touchpoints.slice(0, 5).map((touchpoint, index) => (
                        <div key={index} className="flex items-center gap-1 px-2 py-1 bg-gray-100 rounded text-xs">
                          {getTouchpointIcon(touchpoint.type)}
                          <span className="capitalize">{touchpoint.type}</span>
                          <span className={`ml-1 ${getOutcomeColor(touchpoint.outcome)}`}>
                            ●
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="stages" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Journey Stages</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {journeyStages.map((stage, index) => (
                  <div key={stage.id} className="relative">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                        <span className="text-white font-bold">{stage.order}</span>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <div>
                            <h3 className="font-medium">{stage.name}</h3>
                            <p className="text-sm text-muted-foreground">{stage.description}</p>
                          </div>
                          <div className="text-right">
                            <div className="text-lg font-bold">{stage.conversion_rate}%</div>
                            <div className="text-sm text-muted-foreground">Conversion</div>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-6 text-sm">
                          <div>
                            <span className="font-medium">{stage.avg_duration}d</span>
                            <span className="text-muted-foreground ml-1">avg duration</span>
                          </div>
                          <div>
                            <span className="font-medium">
                              {customerJourneys.filter(j => j.current_stage === stage.id).length}
                            </span>
                            <span className="text-muted-foreground ml-1">customers</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {index < journeyStages.length - 1 && (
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

        <TabsContent value="analytics" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Channel Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4" />
                      <span>Live Chat</span>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">92%</div>
                      <div className="text-sm text-muted-foreground">Effectiveness</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4" />
                      <span>Email</span>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">78%</div>
                      <div className="text-sm text-muted-foreground">Effectiveness</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4" />
                      <span>Phone</span>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">85%</div>
                      <div className="text-sm text-muted-foreground">Effectiveness</div>
                    </div>
                  </div>
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4" />
                      <span>Website</span>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">65%</div>
                      <div className="text-sm text-muted-foreground">Effectiveness</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Journey Insights</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <div className="text-sm text-muted-foreground">Most Common Path</div>
                    <div className="font-medium">{journeyAnalytics.top_converting_path}</div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Highest Drop-off Stage</div>
                    <div className="font-medium">{journeyAnalytics.drop_off_stage}</div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Average Journey Duration</div>
                    <div className="font-medium">
                      {journeyStages.reduce((sum, stage) => sum + stage.avg_duration, 0)} days
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Chat Conversion Impact</div>
                    <div className="font-medium text-green-600">+{journeyAnalytics.chat_impact_score.toFixed(0)}%</div>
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

