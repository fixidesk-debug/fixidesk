import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  MessageSquare, 
  Phone, 
  Mail, 
  MessageCircle,
  Users,
  ArrowRight,
  Clock,
  CheckCircle,
  AlertTriangle,
  Activity,
  Shuffle,
  Eye
} from 'lucide-react';
import { aiOrchestratorApi } from '@/lib/api';

interface ChannelContext {
  contextId: string;
  customerId: string;
  primaryChannel: string;
  activeChannels: string[];
  createdAt: string;
  lastUpdated: string;
  conversationContext: {
    intent: string | null;
    topic: string | null;
    urgency: string;
    resolution_status: string;
    escalation_level: number;
  };
  customerProfile: {
    value_segment: string;
    sentiment: {
      current: string;
      trend: string;
    };
  };
  handoffData: {
    pending: boolean;
    source_channel: string | null;
    target_channel: string | null;
    reason: string | null;
    handoff_time: string | null;
  };
}

interface HandoffMetrics {
  totalHandoffs: number;
  successfulHandoffs: number;
  averageHandoffTime: number;
  activeContexts: number;
  channelDistribution: Record<string, number>;
  handoffReasons: Record<string, number>;
  recentContexts: ChannelContext[];
  pendingHandoffs: ChannelContext[];
}

const channelIcons: Record<string, React.ReactNode> = {
  chat: <MessageSquare className="h-4 w-4" />,
  phone: <Phone className="h-4 w-4" />,
  email: <Mail className="h-4 w-4" />,
  sms: <MessageCircle className="h-4 w-4" />,
  social: <Users className="h-4 w-4" />,
  web: <Activity className="h-4 w-4" />
};

export const CrossChannelContextDashboard: React.FC = () => {
  const [metrics, setMetrics] = useState<HandoffMetrics | null>(null);
  const [selectedContext, setSelectedContext] = useState<ChannelContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchHandoffMetrics();
    const interval = setInterval(fetchHandoffMetrics, 20000); // Update every 20 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchHandoffMetrics = async () => {
    try {
      const response = await aiOrchestratorApi.get('/cross-channel-metrics');
      setMetrics(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch cross-channel metrics');
      console.error('Error fetching cross-channel metrics:', err);
    } finally {
      setLoading(false);
    }
  };

  const initiateHandoff = async (contextId: string, targetChannel: string, reason: string) => {
    try {
      await aiOrchestratorApi.post('/initiate-handoff', {
        contextId,
        targetChannel,
        reason,
        timestamp: new Date().toISOString()
      });
      fetchHandoffMetrics();
    } catch (err) {
      console.error('Error initiating handoff:', err);
    }
  };

  const completeHandoff = async (contextId: string, agentId: string) => {
    try {
      await aiOrchestratorApi.post('/complete-handoff', {
        contextId,
        agentId,
        timestamp: new Date().toISOString()
      });
      fetchHandoffMetrics();
    } catch (err) {
      console.error('Error completing handoff:', err);
    }
  };

  const getChannelColor = (channel: string) => {
    const colors: Record<string, string> = {
      chat: 'bg-blue-100 text-blue-800',
      phone: 'bg-green-100 text-green-800',
      email: 'bg-purple-100 text-purple-800',
      sms: 'bg-yellow-100 text-yellow-800',
      social: 'bg-pink-100 text-pink-800',
      web: 'bg-gray-100 text-gray-800'
    };
    return colors[channel] || 'bg-gray-100 text-gray-800';
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'high':
        return 'bg-red-100 text-red-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'positive':
        return 'text-green-600';
      case 'negative':
        return 'text-red-600';
      case 'neutral':
        return 'text-gray-600';
      default:
        return 'text-gray-600';
    }
  };

  const getValueSegmentColor = (segment: string) => {
    switch (segment) {
      case 'high':
        return 'bg-purple-100 text-purple-800';
      case 'medium':
        return 'bg-blue-100 text-blue-800';
      case 'low':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const calculateSessionDuration = (createdAt: string, lastUpdated: string) => {
    const start = new Date(createdAt);
    const end = new Date(lastUpdated);
    const diffMinutes = Math.round((end.getTime() - start.getTime()) / (1000 * 60));
    return diffMinutes;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2">Loading cross-channel metrics...</span>
      </div>
    );
  }

  if (error) {
    return (
      <Alert className="m-4">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Cross-Channel Context Manager</h1>
          <p className="text-gray-600">Seamless customer context preservation across all communication channels</p>
        </div>
        <Button onClick={fetchHandoffMetrics} variant="outline">
          <Shuffle className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Contexts</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.activeContexts || 0}</div>
            <p className="text-xs text-muted-foreground">Currently tracked sessions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Handoffs</CardTitle>
            <Shuffle className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{metrics?.totalHandoffs || 0}</div>
            <p className="text-xs text-muted-foreground">Channel transitions completed</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {metrics?.totalHandoffs ? Math.round((metrics.successfulHandoffs / metrics.totalHandoffs) * 100) : 0}%
            </div>
            <p className="text-xs text-muted-foreground">{metrics?.successfulHandoffs || 0} successful handoffs</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Handoff Time</CardTitle>
            <Clock className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">{Math.round(metrics?.averageHandoffTime || 0)}s</div>
            <p className="text-xs text-muted-foreground">Time to complete handoff</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Handoffs</CardTitle>
            <AlertTriangle className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{metrics?.pendingHandoffs?.length || 0}</div>
            <p className="text-xs text-muted-foreground">Awaiting completion</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="contexts" className="space-y-4">
        <TabsList>
          <TabsTrigger value="contexts">Active Contexts</TabsTrigger>
          <TabsTrigger value="handoffs">Pending Handoffs</TabsTrigger>
          <TabsTrigger value="analytics">Channel Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="contexts" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Active Customer Contexts</CardTitle>
              <CardDescription>
                Currently tracked customer sessions across all channels
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {metrics?.recentContexts?.map((context) => (
                  <div
                    key={context.contextId}
                    className="border rounded-lg p-4 hover:bg-gray-50 cursor-pointer"
                    onClick={() => setSelectedContext(context)}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline">Customer {context.customerId}</Badge>
                        <Badge className={getChannelColor(context.primaryChannel)}>
                          {channelIcons[context.primaryChannel]}
                          <span className="ml-1 capitalize">{context.primaryChannel}</span>
                        </Badge>
                        <Badge className={getValueSegmentColor(context.customerProfile.value_segment)}>
                          {context.customerProfile.value_segment} Value
                        </Badge>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-500">
                          {calculateSessionDuration(context.createdAt, context.lastUpdated)}m
                        </span>
                        <Badge className={getUrgencyColor(context.conversationContext.urgency)}>
                          {context.conversationContext.urgency}
                        </Badge>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-3">
                      <div>
                        <span className="text-sm text-gray-500">Active Channels:</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {context.activeChannels.map((channel) => (
                            <Badge key={channel} variant="secondary" className="text-xs">
                              {channelIcons[channel]}
                              <span className="ml-1">{channel}</span>
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div>
                        <span className="text-sm text-gray-500">Intent:</span>
                        <div className="font-medium">{context.conversationContext.intent || 'Unknown'}</div>
                      </div>
                      <div>
                        <span className="text-sm text-gray-500">Sentiment:</span>
                        <div className={`font-medium ${getSentimentColor(context.customerProfile.sentiment.current)}`}>
                          {context.customerProfile.sentiment.current}
                          {context.customerProfile.sentiment.trend !== 'stable' && (
                            <span className="text-xs ml-1">({context.customerProfile.sentiment.trend})</span>
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="text-sm text-gray-500">Status:</span>
                        <div className="font-medium">{context.conversationContext.resolution_status}</div>
                      </div>
                    </div>

                    {context.handoffData.pending && (
                      <div className="bg-yellow-50 border border-yellow-200 rounded p-3 mb-3">
                        <div className="flex items-center space-x-2 mb-2">
                          <AlertTriangle className="h-4 w-4 text-yellow-600" />
                          <span className="font-medium text-yellow-800">Handoff in Progress</span>
                        </div>
                        <div className="text-sm text-yellow-700">
                          {context.handoffData.source_channel} → {context.handoffData.target_channel}
                          <span className="ml-2">Reason: {context.handoffData.reason}</span>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <div className="text-sm text-gray-500">
                        Last updated: {new Date(context.lastUpdated).toLocaleTimeString()}
                      </div>
                      <div className="flex space-x-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedContext(context);
                          }}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          View Details
                        </Button>
                        {!context.handoffData.pending && (
                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              initiateHandoff(context.contextId, 'phone', 'manual_escalation');
                            }}
                          >
                            <ArrowRight className="h-4 w-4 mr-1" />
                            Handoff
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="handoffs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Pending Channel Handoffs</CardTitle>
              <CardDescription>
                Customer contexts awaiting channel transition completion
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {metrics?.pendingHandoffs?.map((context) => (
                  <div key={context.contextId} className="border rounded-lg p-4 bg-yellow-50">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline">Customer {context.customerId}</Badge>
                        <div className="flex items-center space-x-1">
                          <Badge className={getChannelColor(context.handoffData.source_channel || '')}>
                            {channelIcons[context.handoffData.source_channel || '']}
                            <span className="ml-1">{context.handoffData.source_channel}</span>
                          </Badge>
                          <ArrowRight className="h-4 w-4 text-gray-400" />
                          <Badge className={getChannelColor(context.handoffData.target_channel || '')}>
                            {channelIcons[context.handoffData.target_channel || '']}
                            <span className="ml-1">{context.handoffData.target_channel}</span>
                          </Badge>
                        </div>
                      </div>
                      <div className="text-sm text-gray-500">
                        {context.handoffData.handoff_time && 
                          `Started: ${new Date(context.handoffData.handoff_time).toLocaleTimeString()}`
                        }
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                      <div>
                        <span className="text-sm text-gray-500">Handoff Reason:</span>
                        <div className="font-medium">{context.handoffData.reason}</div>
                      </div>
                      <div>
                        <span className="text-sm text-gray-500">Customer Value:</span>
                        <Badge className={getValueSegmentColor(context.customerProfile.value_segment)}>
                          {context.customerProfile.value_segment}
                        </Badge>
                      </div>
                      <div>
                        <span className="text-sm text-gray-500">Urgency:</span>
                        <Badge className={getUrgencyColor(context.conversationContext.urgency)}>
                          {context.conversationContext.urgency}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="text-sm text-gray-600">
                        Context ID: {context.contextId}
                      </div>
                      <Button
                        onClick={() => completeHandoff(context.contextId, 'agent_auto')}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Complete Handoff
                      </Button>
                    </div>
                  </div>
                ))}

                {(!metrics?.pendingHandoffs || metrics.pendingHandoffs.length === 0) && (
                  <div className="text-center py-8 text-gray-500">
                    No pending handoffs at the moment
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Channel Distribution</CardTitle>
                <CardDescription>
                  Active contexts by communication channel
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {Object.entries(metrics?.channelDistribution || {}).map(([channel, count]) => (
                    <div key={channel} className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        {channelIcons[channel]}
                        <span className="capitalize">{channel}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <div className="w-32 bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-blue-600 h-2 rounded-full"
                            style={{
                              width: `${((count / (metrics?.activeContexts || 1)) * 100)}%`
                            }}
                          ></div>
                        </div>
                        <span className="text-sm font-medium w-8">{count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Handoff Reasons</CardTitle>
                <CardDescription>
                  Most common reasons for channel transitions
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {Object.entries(metrics?.handoffReasons || {}).map(([reason, count]) => (
                    <div key={reason} className="flex items-center justify-between">
                      <span className="capitalize">{reason.replace('_', ' ')}</span>
                      <div className="flex items-center space-x-2">
                        <div className="w-32 bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-purple-600 h-2 rounded-full"
                            style={{
                              width: `${((count / (metrics?.totalHandoffs || 1)) * 100)}%`
                            }}
                          ></div>
                        </div>
                        <span className="text-sm font-medium w-8">{count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {selectedContext && (
            <Card>
              <CardHeader>
                <CardTitle>Context Details - Customer {selectedContext.customerId}</CardTitle>
                <CardDescription>
                  Comprehensive view of customer context and conversation state
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <h3 className="font-semibold mb-3">Session Information</h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span>Context ID:</span>
                        <span className="font-mono text-xs">{selectedContext.contextId}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Duration:</span>
                        <span>{calculateSessionDuration(selectedContext.createdAt, selectedContext.lastUpdated)} minutes</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Primary Channel:</span>
                        <Badge className={getChannelColor(selectedContext.primaryChannel)}>
                          {selectedContext.primaryChannel}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span>Active Channels:</span>
                        <span>{selectedContext.activeChannels.length}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold mb-3">Conversation State</h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span>Intent:</span>
                        <span>{selectedContext.conversationContext.intent || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Topic:</span>
                        <span>{selectedContext.conversationContext.topic || 'None'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Urgency:</span>
                        <Badge className={getUrgencyColor(selectedContext.conversationContext.urgency)}>
                          {selectedContext.conversationContext.urgency}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span>Status:</span>
                        <span>{selectedContext.conversationContext.resolution_status}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Escalation Level:</span>
                        <span>{selectedContext.conversationContext.escalation_level}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold mb-3">Customer Profile</h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span>Value Segment:</span>
                        <Badge className={getValueSegmentColor(selectedContext.customerProfile.value_segment)}>
                          {selectedContext.customerProfile.value_segment}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span>Sentiment:</span>
                        <span className={getSentimentColor(selectedContext.customerProfile.sentiment.current)}>
                          {selectedContext.customerProfile.sentiment.current}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Sentiment Trend:</span>
                        <span>{selectedContext.customerProfile.sentiment.trend}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {selectedContext.handoffData.pending && (
                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Active Handoff</h3>
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <span className="text-sm text-gray-500">From:</span>
                          <div className="flex items-center space-x-1 mt-1">
                            {channelIcons[selectedContext.handoffData.source_channel || '']}
                            <span className="font-medium">{selectedContext.handoffData.source_channel}</span>
                          </div>
                        </div>
                        <div>
                          <span className="text-sm text-gray-500">To:</span>
                          <div className="flex items-center space-x-1 mt-1">
                            {channelIcons[selectedContext.handoffData.target_channel || '']}
                            <span className="font-medium">{selectedContext.handoffData.target_channel}</span>
                          </div>
                        </div>
                        <div>
                          <span className="text-sm text-gray-500">Reason:</span>
                          <div className="font-medium mt-1">{selectedContext.handoffData.reason}</div>
                        </div>
                      </div>
                      <div className="mt-4 flex justify-end">
                        <Button
                          onClick={() => completeHandoff(selectedContext.contextId, 'agent_manual')}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Complete Handoff
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};
