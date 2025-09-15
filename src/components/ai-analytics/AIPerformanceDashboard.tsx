import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { 
  Activity, 
  Brain, 
  TrendingUp, 
  TrendingDown,
  Users, 
  MessageSquare, 
  Phone, 
  Mail, 
  Clock,
  CheckCircle,
  AlertTriangle,
  BarChart3,
  PieChart,
  LineChart,
  Target,
  Zap,
  Settings,
  Download,
  RefreshCw
} from 'lucide-react';

interface AIMetrics {
  totalDecisions: number;
  accuracyRate: number;
  averageResponseTime: number;
  customerSatisfaction: number;
  automationRate: number;
  escalationRate: number;
  resolutionRate: number;
  confidenceScore: number;
}

interface DecisionBreakdown {
  category: string;
  count: number;
  successRate: number;
  avgConfidence: number;
  trend: 'up' | 'down' | 'stable';
}

interface ChannelPerformance {
  channel: string;
  decisions: number;
  successRate: number;
  avgResponseTime: number;
  satisfaction: number;
}

interface JourneyAnalytics {
  journeyType: string;
  activeJourneys: number;
  completionRate: number;
  avgDuration: number;
  successRate: number;
}

interface RealTimeEvent {
  id: string;
  timestamp: Date;
  type: string;
  customerId: string;
  decision: string;
  confidence: number;
  outcome: 'success' | 'pending' | 'failed';
}

export const AIPerformanceDashboard: React.FC = () => {
  const [metrics, setMetrics] = useState<AIMetrics>({
    totalDecisions: 0,
    accuracyRate: 0,
    averageResponseTime: 0,
    customerSatisfaction: 0,
    automationRate: 0,
    escalationRate: 0,
    resolutionRate: 0,
    confidenceScore: 0
  });

  const [decisionBreakdown, setDecisionBreakdown] = useState<DecisionBreakdown[]>([]);
  const [channelPerformance, setChannelPerformance] = useState<ChannelPerformance[]>([]);
  const [journeyAnalytics, setJourneyAnalytics] = useState<JourneyAnalytics[]>([]);
  const [realtimeEvents, setRealtimeEvents] = useState<RealTimeEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  useEffect(() => {
    loadAnalyticsData();
    
    // Set up real-time updates
    const ws = new WebSocket('ws://localhost:8085');
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      handleRealtimeUpdate(data);
    };

    // Refresh data every 30 seconds
    const interval = setInterval(loadAnalyticsData, 30000);
    
    return () => {
      ws.close();
      clearInterval(interval);
    };
  }, []);

  const loadAnalyticsData = async () => {
    setIsLoading(true);
    try {
      // Load AI performance metrics
      const metricsResponse = await fetch('/api/ai-orchestrator/analytics/performance');
      if (metricsResponse.ok) {
        const metricsData = await metricsResponse.json();
        setMetrics(metricsData.metrics);
      }

      // Load decision breakdown
      const decisionsResponse = await fetch('/api/ai-orchestrator/analytics/decisions');
      if (decisionsResponse.ok) {
        const decisionsData = await decisionsResponse.json();
        setDecisionBreakdown(decisionsData.breakdown);
      }

      // Load channel performance
      const channelsResponse = await fetch('/api/ai-orchestrator/analytics/channels');
      if (channelsResponse.ok) {
        const channelsData = await channelsResponse.json();
        setChannelPerformance(channelsData.channels);
      }

      // Load journey analytics
      const journeysResponse = await fetch('/api/ai-orchestrator/analytics/journeys');
      if (journeysResponse.ok) {
        const journeysData = await journeysResponse.json();
        setJourneyAnalytics(journeysData.journeys);
      }

      setLastUpdated(new Date());
    } catch (error) {
      console.error('Error loading analytics data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRealtimeUpdate = (data: any) => {
    switch (data.type) {
      case 'decision_made':
        setRealtimeEvents(prev => [
          {
            id: data.decision.id,
            timestamp: new Date(data.timestamp),
            type: data.event.type,
            customerId: data.event.customerId,
            decision: data.decision.actions[0]?.action || 'Unknown',
            confidence: data.decision.confidence,
            outcome: 'pending'
          },
          ...prev.slice(0, 19)
        ]);
        break;
      case 'decision_executed':
        setRealtimeEvents(prev => 
          prev.map(event => 
            event.id === data.decision.id 
              ? { ...event, outcome: data.results.some((r: any) => r.success) ? 'success' : 'failed' }
              : event
          )
        );
        break;
      case 'metrics_updated':
        setMetrics(data.metrics);
        break;
    }
  };

  const exportAnalytics = async () => {
    try {
      const response = await fetch('/api/ai-orchestrator/analytics/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateRange: 'last_30_days',
          includeDetails: true
        })
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ai-analytics-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
      }
    } catch (error) {
      console.error('Error exporting analytics:', error);
    }
  };

  const getPerformanceColor = (value: number, threshold: number = 0.8) => {
    if (value >= threshold) return 'text-green-600';
    if (value >= threshold * 0.7) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return <TrendingUp className="h-4 w-4 text-green-600" />;
      case 'down': return <TrendingDown className="h-4 w-4 text-red-600" />;
      default: return <Activity className="h-4 w-4 text-gray-600" />;
    }
  };

  const getChannelIcon = (channel: string) => {
    switch (channel) {
      case 'chat': return <MessageSquare className="h-4 w-4" />;
      case 'voice': return <Phone className="h-4 w-4" />;
      case 'email': return <Mail className="h-4 w-4" />;
      default: return <Activity className="h-4 w-4" />;
    }
  };

  const getOutcomeColor = (outcome: string) => {
    switch (outcome) {
      case 'success': return 'bg-green-100 text-green-800';
      case 'failed': return 'bg-red-100 text-red-800';
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">AI Performance Analytics</h1>
          <p className="text-gray-600">
            Real-time monitoring and insights for AI orchestrator performance
          </p>
          <p className="text-sm text-gray-500">
            Last updated: {lastUpdated.toLocaleTimeString()}
          </p>
        </div>
        <div className="flex items-center space-x-4">
          <Button 
            onClick={loadAnalyticsData} 
            variant="outline" 
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={exportAnalytics} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button variant="outline">
            <Settings className="h-4 w-4 mr-2" />
            Configure
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">AI Accuracy Rate</p>
                <p className={`text-2xl font-bold ${getPerformanceColor(metrics.accuracyRate)}`}>
                  {(metrics.accuracyRate * 100).toFixed(1)}%
                </p>
              </div>
              <Brain className="h-8 w-8 text-blue-600" />
            </div>
            <Progress value={metrics.accuracyRate * 100} className="mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Automation Rate</p>
                <p className={`text-2xl font-bold ${getPerformanceColor(metrics.automationRate)}`}>
                  {(metrics.automationRate * 100).toFixed(1)}%
                </p>
              </div>
              <Zap className="h-8 w-8 text-green-600" />
            </div>
            <Progress value={metrics.automationRate * 100} className="mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Avg Response Time</p>
                <p className="text-2xl font-bold text-gray-900">
                  {metrics.averageResponseTime.toFixed(1)}s
                </p>
              </div>
              <Clock className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Customer Satisfaction</p>
                <p className={`text-2xl font-bold ${getPerformanceColor(metrics.customerSatisfaction / 5)}`}>
                  {metrics.customerSatisfaction.toFixed(1)}/5
                </p>
              </div>
              <Target className="h-8 w-8 text-purple-600" />
            </div>
            <Progress value={(metrics.customerSatisfaction / 5) * 100} className="mt-2" />
          </CardContent>
        </Card>
      </div>

      {/* Main Analytics */}
      <Tabs defaultValue="decisions" className="space-y-6">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="decisions">Decision Analysis</TabsTrigger>
          <TabsTrigger value="channels">Channel Performance</TabsTrigger>
          <TabsTrigger value="journeys">Journey Analytics</TabsTrigger>
          <TabsTrigger value="realtime">Real-time Events</TabsTrigger>
          <TabsTrigger value="insights">AI Insights</TabsTrigger>
        </TabsList>

        <TabsContent value="decisions" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <BarChart3 className="h-5 w-5 mr-2" />
                  Decision Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {decisionBreakdown.map((category) => (
                    <div key={category.category} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium capitalize">
                            {category.category.replace('_', ' ')}
                          </span>
                          {getTrendIcon(category.trend)}
                        </div>
                        <Badge variant="outline">{category.count}</Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-gray-600">Success Rate:</span>
                          <span className={`ml-1 font-medium ${getPerformanceColor(category.successRate)}`}>
                            {(category.successRate * 100).toFixed(1)}%
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600">Avg Confidence:</span>
                          <span className="ml-1 font-medium">
                            {(category.avgConfidence * 100).toFixed(1)}%
                          </span>
                        </div>
                      </div>
                      <Progress value={category.successRate * 100} className="h-2" />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <PieChart className="h-5 w-5 mr-2" />
                  Performance Metrics
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Total Decisions</span>
                    <span className="text-2xl font-bold">{metrics.totalDecisions.toLocaleString()}</span>
                  </div>
                  
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span>Resolution Rate</span>
                      <span className={getPerformanceColor(metrics.resolutionRate)}>
                        {(metrics.resolutionRate * 100).toFixed(1)}%
                      </span>
                    </div>
                    <Progress value={metrics.resolutionRate * 100} />
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span>Escalation Rate</span>
                      <span className={metrics.escalationRate > 0.2 ? 'text-red-600' : 'text-green-600'}>
                        {(metrics.escalationRate * 100).toFixed(1)}%
                      </span>
                    </div>
                    <Progress value={metrics.escalationRate * 100} />
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span>Confidence Score</span>
                      <span className={getPerformanceColor(metrics.confidenceScore)}>
                        {(metrics.confidenceScore * 100).toFixed(1)}%
                      </span>
                    </div>
                    <Progress value={metrics.confidenceScore * 100} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="channels" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <LineChart className="h-5 w-5 mr-2" />
                Channel Performance Analysis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {channelPerformance.map((channel) => (
                  <div key={channel.channel} className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-2">
                        {getChannelIcon(channel.channel)}
                        <span className="font-medium capitalize">{channel.channel}</span>
                      </div>
                      <Badge variant="outline">{channel.decisions} decisions</Badge>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Success Rate</span>
                        <div className={`text-lg font-bold ${getPerformanceColor(channel.successRate)}`}>
                          {(channel.successRate * 100).toFixed(1)}%
                        </div>
                        <Progress value={channel.successRate * 100} className="h-2 mt-1" />
                      </div>
                      
                      <div>
                        <span className="text-gray-600">Avg Response Time</span>
                        <div className="text-lg font-bold">
                          {channel.avgResponseTime.toFixed(1)}s
                        </div>
                      </div>
                      
                      <div>
                        <span className="text-gray-600">Satisfaction</span>
                        <div className={`text-lg font-bold ${getPerformanceColor(channel.satisfaction / 5)}`}>
                          {channel.satisfaction.toFixed(1)}/5
                        </div>
                        <Progress value={(channel.satisfaction / 5) * 100} className="h-2 mt-1" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="journeys" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Users className="h-5 w-5 mr-2" />
                Customer Journey Analytics
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {journeyAnalytics.map((journey) => (
                  <div key={journey.journeyType} className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-medium capitalize">
                        {journey.journeyType.replace('_', ' ')} Journey
                      </span>
                      <Badge variant="outline">{journey.activeJourneys} active</Badge>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Completion Rate</span>
                        <div className={`text-lg font-bold ${getPerformanceColor(journey.completionRate)}`}>
                          {(journey.completionRate * 100).toFixed(1)}%
                        </div>
                        <Progress value={journey.completionRate * 100} className="h-2 mt-1" />
                      </div>
                      
                      <div>
                        <span className="text-gray-600">Avg Duration</span>
                        <div className="text-lg font-bold">
                          {journey.avgDuration.toFixed(0)} days
                        </div>
                      </div>
                      
                      <div>
                        <span className="text-gray-600">Success Rate</span>
                        <div className={`text-lg font-bold ${getPerformanceColor(journey.successRate)}`}>
                          {(journey.successRate * 100).toFixed(1)}%
                        </div>
                        <Progress value={journey.successRate * 100} className="h-2 mt-1" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="realtime" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Activity className="h-5 w-5 mr-2" />
                Real-time Decision Events
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {realtimeEvents.map((event) => (
                  <div key={event.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      <div className="text-xs text-gray-500">
                        {event.timestamp.toLocaleTimeString()}
                      </div>
                      <div>
                        <div className="font-medium">Customer {event.customerId}</div>
                        <div className="text-sm text-gray-600">
                          {event.type} → {event.decision}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Badge className={getOutcomeColor(event.outcome)}>
                        {event.outcome}
                      </Badge>
                      <span className="text-sm text-gray-600">
                        {(event.confidence * 100).toFixed(0)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="insights" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Performance Insights</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-start space-x-3">
                    <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                    <div>
                      <div className="font-medium">High Accuracy Maintained</div>
                      <div className="text-sm text-gray-600">
                        AI accuracy rate of {(metrics.accuracyRate * 100).toFixed(1)}% exceeds target threshold
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3">
                    <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5" />
                    <div>
                      <div className="font-medium">Response Time Optimization</div>
                      <div className="text-sm text-gray-600">
                        Average response time could be improved for better customer experience
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3">
                    <TrendingUp className="h-5 w-5 text-green-600 mt-0.5" />
                    <div>
                      <div className="font-medium">Automation Growth</div>
                      <div className="text-sm text-gray-600">
                        Automation rate has increased by 15% over the last month
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recommendations</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="p-3 bg-blue-50 rounded-lg">
                    <div className="font-medium text-blue-900">Optimize Chat Channel</div>
                    <div className="text-sm text-blue-700">
                      Chat channel shows lower satisfaction scores. Consider improving response templates.
                    </div>
                  </div>
                  
                  <div className="p-3 bg-green-50 rounded-lg">
                    <div className="font-medium text-green-900">Expand Successful Patterns</div>
                    <div className="text-sm text-green-700">
                      Retention journey shows high success rate. Apply similar patterns to other journeys.
                    </div>
                  </div>
                  
                  <div className="p-3 bg-yellow-50 rounded-lg">
                    <div className="font-medium text-yellow-900">Monitor Escalation Trends</div>
                    <div className="text-sm text-yellow-700">
                      Escalation rate trending upward. Review decision confidence thresholds.
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};
