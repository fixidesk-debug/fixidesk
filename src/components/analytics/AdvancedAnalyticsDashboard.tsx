import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  AreaChart, Area, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  ScatterChart, Scatter, FunnelChart, Funnel, LabelList
} from 'recharts';
import { 
  TrendingUp, 
  TrendingDown, 
  Users, 
  MessageSquare, 
  Phone, 
  Mail,
  Clock,
  Target,
  Zap,
  Brain,
  AlertTriangle,
  CheckCircle,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Filter,
  Download,
  Share,
  RefreshCw,
  Eye,
  BarChart3,
  PieChart as PieChartIcon,
  Activity,
  DollarSign
} from 'lucide-react';
import { analyticsApi, aiOrchestratorService } from '@/lib/api';
import { toast } from 'sonner';
import { format, subDays, startOfWeek, endOfWeek } from 'date-fns';

interface AnalyticsData {
  overview: {
    totalTickets: number;
    resolvedTickets: number;
    avgResolutionTime: number;
    customerSatisfaction: number;
    agentProductivity: number;
    costPerTicket: number;
  };
  trends: {
    ticketVolume: Array<{ date: string; count: number; predicted?: number }>;
    resolutionTimes: Array<{ date: string; time: number; target: number }>;
    satisfaction: Array<{ date: string; score: number; benchmark: number }>;
  };
  predictions: {
    nextWeekVolume: number;
    peakHours: Array<{ hour: number; volume: number }>;
    riskCustomers: Array<{ id: string; name: string; risk: number; reason: string }>;
    churnProbability: number;
  };
  performance: {
    agents: Array<{ name: string; tickets: number; satisfaction: number; efficiency: number }>;
    channels: Array<{ name: string; volume: number; satisfaction: number; cost: number }>;
    categories: Array<{ name: string; count: number; avgTime: number; trend: number }>;
  };
}

interface AIInsight {
  id: string;
  type: 'opportunity' | 'risk' | 'trend' | 'recommendation';
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  confidence: number;
  actionable: boolean;
  suggestedAction?: string;
  metrics?: { [key: string]: number };
}

export default function AdvancedAnalyticsDashboard() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [insights, setInsights] = useState<AIInsight[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('30d');
  const [selectedMetric, setSelectedMetric] = useState('tickets');
  const [chartType, setChartType] = useState('area');

  useEffect(() => {
    loadAnalyticsData();
    loadAIInsights();
  }, [timeRange]);

  const loadAnalyticsData = async () => {
    setLoading(true);
    try {
      const response = await analyticsApi.advanced({ timeRange });
      
      // Mock comprehensive analytics data
      const mockData: AnalyticsData = {
        overview: {
          totalTickets: 1247,
          resolvedTickets: 1089,
          avgResolutionTime: 4.2,
          customerSatisfaction: 4.6,
          agentProductivity: 87.3,
          costPerTicket: 12.50
        },
        trends: {
          ticketVolume: Array.from({ length: 30 }, (_, i) => ({
            date: format(subDays(new Date(), 29 - i), 'MMM dd'),
            count: Math.floor(Math.random() * 50) + 20,
            predicted: i > 25 ? Math.floor(Math.random() * 50) + 25 : undefined
          })),
          resolutionTimes: Array.from({ length: 30 }, (_, i) => ({
            date: format(subDays(new Date(), 29 - i), 'MMM dd'),
            time: Math.random() * 3 + 2,
            target: 4
          })),
          satisfaction: Array.from({ length: 30 }, (_, i) => ({
            date: format(subDays(new Date(), 29 - i), 'MMM dd'),
            score: Math.random() * 1 + 4,
            benchmark: 4.5
          }))
        },
        predictions: {
          nextWeekVolume: 285,
          peakHours: Array.from({ length: 24 }, (_, i) => ({
            hour: i,
            volume: Math.floor(Math.random() * 30) + (i >= 9 && i <= 17 ? 20 : 5)
          })),
          riskCustomers: [
            { id: '1', name: 'TechCorp Inc.', risk: 85, reason: 'Multiple unresolved issues' },
            { id: '2', name: 'StartupXYZ', risk: 72, reason: 'Low satisfaction scores' },
            { id: '3', name: 'Enterprise Ltd.', risk: 68, reason: 'Delayed responses' }
          ],
          churnProbability: 12.3
        },
        performance: {
          agents: [
            { name: 'Sarah Johnson', tickets: 89, satisfaction: 4.8, efficiency: 92 },
            { name: 'Mike Chen', tickets: 76, satisfaction: 4.6, efficiency: 88 },
            { name: 'Alex Rivera', tickets: 82, satisfaction: 4.7, efficiency: 90 },
            { name: 'Emma Davis', tickets: 71, satisfaction: 4.5, efficiency: 85 }
          ],
          channels: [
            { name: 'Email', volume: 45, satisfaction: 4.3, cost: 8.50 },
            { name: 'Chat', volume: 32, satisfaction: 4.7, cost: 6.20 },
            { name: 'Phone', volume: 18, satisfaction: 4.8, cost: 15.30 },
            { name: 'Social', volume: 5, satisfaction: 4.2, cost: 12.80 }
          ],
          categories: [
            { name: 'Technical Issues', count: 342, avgTime: 5.2, trend: 12 },
            { name: 'Billing Inquiries', count: 198, avgTime: 2.8, trend: -8 },
            { name: 'Account Management', count: 156, avgTime: 3.4, trend: 5 },
            { name: 'Product Questions', count: 234, avgTime: 2.1, trend: -15 }
          ]
        }
      };

      setData(mockData);
    } catch (error) {
      console.error('Error loading analytics:', error);
      toast.error('Failed to load analytics data');
    } finally {
      setLoading(false);
    }
  };

  const loadAIInsights = async () => {
    try {
      // Mock AI insights - in production, this would call the AI orchestrator
      const mockInsights: AIInsight[] = [
        {
          id: '1',
          type: 'opportunity',
          title: 'Peak Hour Optimization',
          description: 'Analysis shows 23% of tickets arrive between 2-4 PM. Adding 2 agents during this window could reduce response time by 40%.',
          impact: 'high',
          confidence: 89,
          actionable: true,
          suggestedAction: 'Schedule additional agents for 2-4 PM shift',
          metrics: { potentialSavings: 2400, responseTimeReduction: 40 }
        },
        {
          id: '2',
          type: 'risk',
          title: 'Customer Churn Risk',
          description: 'TechCorp Inc. shows 85% churn probability based on recent interaction patterns and satisfaction scores.',
          impact: 'high',
          confidence: 92,
          actionable: true,
          suggestedAction: 'Immediate account manager intervention required',
          metrics: { accountValue: 45000, churnProbability: 85 }
        },
        {
          id: '3',
          type: 'trend',
          title: 'Resolution Time Improvement',
          description: 'Average resolution time has decreased by 18% over the past month, primarily due to better knowledge base utilization.',
          impact: 'medium',
          confidence: 95,
          actionable: false,
          metrics: { improvement: 18, timesSaved: 156 }
        },
        {
          id: '4',
          type: 'recommendation',
          title: 'Automation Opportunity',
          description: '34% of billing inquiries follow similar patterns and could be automated, potentially saving 12 hours per week.',
          impact: 'medium',
          confidence: 78,
          actionable: true,
          suggestedAction: 'Implement automated billing inquiry workflow',
          metrics: { automationPotential: 34, timeSavings: 12 }
        }
      ];

      setInsights(mockInsights);
    } catch (error) {
      console.error('Error loading AI insights:', error);
    }
  };

  const getInsightIcon = (type: string) => {
    switch (type) {
      case 'opportunity': return <TrendingUp className="h-4 w-4 text-green-600" />;
      case 'risk': return <AlertTriangle className="h-4 w-4 text-red-600" />;
      case 'trend': return <BarChart3 className="h-4 w-4 text-blue-600" />;
      case 'recommendation': return <Brain className="h-4 w-4 text-purple-600" />;
      default: return <Activity className="h-4 w-4" />;
    }
  };

  const getInsightColor = (type: string, impact: string) => {
    if (impact === 'high') return 'border-l-red-500 bg-red-50 dark:bg-red-950';
    if (impact === 'medium') return 'border-l-yellow-500 bg-yellow-50 dark:bg-yellow-950';
    return 'border-l-green-500 bg-green-50 dark:bg-green-950';
  };

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4'];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2">Loading advanced analytics...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Advanced Analytics</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            AI-powered insights and predictive analytics for your support operations
          </p>
        </div>
        
        <div className="flex items-center space-x-3">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
              <SelectItem value="1y">Last year</SelectItem>
            </SelectContent>
          </Select>
          
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          
          <Button variant="outline" size="sm">
            <Share className="h-4 w-4 mr-2" />
            Share
          </Button>
        </div>
      </div>

      {/* AI Insights */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center">
                <Brain className="h-5 w-5 mr-2 text-purple-600" />
                AI Insights
              </CardTitle>
              <CardDescription>Automated analysis and recommendations</CardDescription>
            </div>
            <Badge variant="outline" className="bg-purple-50 text-purple-700">
              {insights.length} insights
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {insights.map((insight) => (
              <div
                key={insight.id}
                className={`p-4 rounded-lg border-l-4 ${getInsightColor(insight.type, insight.impact)}`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    {getInsightIcon(insight.type)}
                    <h4 className="font-medium text-sm">{insight.title}</h4>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge variant="outline" className="text-xs">
                      {insight.confidence}% confident
                    </Badge>
                    <Badge variant={insight.impact === 'high' ? 'destructive' : insight.impact === 'medium' ? 'default' : 'secondary'} className="text-xs">
                      {insight.impact}
                    </Badge>
                  </div>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                  {insight.description}
                </p>
                {insight.actionable && insight.suggestedAction && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">
                      Suggested: {insight.suggestedAction}
                    </span>
                    <Button size="sm" variant="outline">
                      Take Action
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Total Tickets</p>
                <p className="text-2xl font-bold">{data?.overview.totalTickets.toLocaleString()}</p>
              </div>
              <MessageSquare className="h-8 w-8 text-blue-600" />
            </div>
            <div className="mt-2">
              <Progress value={87} className="h-2" />
              <p className="text-xs text-gray-500 mt-1">87% resolved</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Avg Resolution</p>
                <p className="text-2xl font-bold">{data?.overview.avgResolutionTime}h</p>
              </div>
              <Clock className="h-8 w-8 text-green-600" />
            </div>
            <div className="flex items-center mt-2">
              <ArrowDownRight className="h-4 w-4 text-green-600" />
              <span className="text-xs text-green-600 ml-1">18% faster</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Satisfaction</p>
                <p className="text-2xl font-bold">{data?.overview.customerSatisfaction}/5</p>
              </div>
              <CheckCircle className="h-8 w-8 text-yellow-600" />
            </div>
            <div className="flex items-center mt-2">
              <ArrowUpRight className="h-4 w-4 text-green-600" />
              <span className="text-xs text-green-600 ml-1">Above target</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Productivity</p>
                <p className="text-2xl font-bold">{data?.overview.agentProductivity}%</p>
              </div>
              <Target className="h-8 w-8 text-purple-600" />
            </div>
            <div className="flex items-center mt-2">
              <ArrowUpRight className="h-4 w-4 text-green-600" />
              <span className="text-xs text-green-600 ml-1">5% increase</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Cost/Ticket</p>
                <p className="text-2xl font-bold">${data?.overview.costPerTicket}</p>
              </div>
              <DollarSign className="h-8 w-8 text-red-600" />
            </div>
            <div className="flex items-center mt-2">
              <ArrowDownRight className="h-4 w-4 text-green-600" />
              <span className="text-xs text-green-600 ml-1">$2.30 saved</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Churn Risk</p>
                <p className="text-2xl font-bold">{data?.predictions.churnProbability}%</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-orange-600" />
            </div>
            <div className="flex items-center mt-2">
              <span className="text-xs text-orange-600">3 at-risk accounts</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <Tabs defaultValue="trends" className="space-y-4">
        <TabsList>
          <TabsTrigger value="trends">Trends</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="predictions">Predictions</TabsTrigger>
          <TabsTrigger value="channels">Channels</TabsTrigger>
        </TabsList>

        <TabsContent value="trends" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Ticket Volume Trend</CardTitle>
                <CardDescription>Daily ticket volume with AI predictions</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={data?.trends.ticketVolume}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Area type="monotone" dataKey="count" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.6} />
                    <Area type="monotone" dataKey="predicted" stroke="#10B981" fill="#10B981" fillOpacity={0.3} strokeDasharray="5 5" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Resolution Time Trend</CardTitle>
                <CardDescription>Average resolution time vs target</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={data?.trends.resolutionTimes}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="time" stroke="#3B82F6" strokeWidth={2} />
                    <Line type="monotone" dataKey="target" stroke="#EF4444" strokeDasharray="5 5" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="performance" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Agent Performance</CardTitle>
                <CardDescription>Tickets resolved vs satisfaction scores</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <ScatterChart data={data?.performance.agents}>
                    <CartesianGrid />
                    <XAxis dataKey="tickets" name="Tickets" />
                    <YAxis dataKey="satisfaction" name="Satisfaction" />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter dataKey="efficiency" fill="#3B82F6" />
                  </ScatterChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Category Performance</CardTitle>
                <CardDescription>Ticket categories by volume and trend</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={data?.performance.categories}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="#3B82F6" />
                    <Bar dataKey="trend" fill="#10B981" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="predictions" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Peak Hours Prediction</CardTitle>
                <CardDescription>Expected ticket volume by hour</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={data?.predictions.peakHours}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="hour" />
                    <YAxis />
                    <Tooltip />
                    <Area type="monotone" dataKey="volume" stroke="#8B5CF6" fill="#8B5CF6" fillOpacity={0.6} />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>At-Risk Customers</CardTitle>
                <CardDescription>Customers with high churn probability</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {data?.predictions.riskCustomers.map((customer, index) => (
                    <div key={customer.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">{customer.name}</p>
                        <p className="text-sm text-gray-600">{customer.reason}</p>
                      </div>
                      <div className="text-right">
                        <Badge variant={customer.risk > 80 ? 'destructive' : customer.risk > 60 ? 'default' : 'secondary'}>
                          {customer.risk}% risk
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="channels" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Channel Distribution</CardTitle>
                <CardDescription>Support requests by channel</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={data?.performance.channels}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="volume"
                    >
                      {data?.performance.channels.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Channel Efficiency</CardTitle>
                <CardDescription>Cost vs satisfaction by channel</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <ScatterChart data={data?.performance.channels}>
                    <CartesianGrid />
                    <XAxis dataKey="cost" name="Cost" />
                    <YAxis dataKey="satisfaction" name="Satisfaction" />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter dataKey="volume" fill="#3B82F6" />
                  </ScatterChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
