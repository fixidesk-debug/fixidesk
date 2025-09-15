import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import { 
  TrendingUp, 
  TrendingDown, 
  Users, 
  MessageSquare, 
  Phone, 
  Mail,
  Clock,
  CheckCircle,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Target,
  DollarSign,
  Zap,
  Calendar,
  Bell,
  Filter,
  RefreshCw,
  MoreHorizontal,
  Eye,
  Edit,
  Trash2
} from 'lucide-react';
import { analyticsApi, dashboardApi, ticketsApi } from '@/lib/api';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';

interface DashboardMetrics {
  tickets: {
    total: number;
    open: number;
    resolved: number;
    avgResolutionTime: number;
    change: number;
  };
  conversations: {
    total: number;
    active: number;
    avgResponseTime: number;
    satisfactionScore: number;
    change: number;
  };
  calls: {
    total: number;
    answered: number;
    avgDuration: number;
    successRate: number;
    change: number;
  };
  revenue: {
    total: number;
    monthly: number;
    growth: number;
    change: number;
  };
}

interface Activity {
  id: string;
  type: 'ticket' | 'chat' | 'call' | 'email';
  title: string;
  description: string;
  user: string;
  timestamp: string;
  status: 'completed' | 'pending' | 'failed';
  priority: 'low' | 'medium' | 'high';
}

interface QuickAction {
  id: string;
  label: string;
  icon: React.ReactNode;
  action: () => void;
  color: string;
}

export default function EnhancedDashboard() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timeRange, setTimeRange] = useState('7d');
  const [selectedMetric, setSelectedMetric] = useState('tickets');

  useEffect(() => {
    loadDashboardData();
    const interval = setInterval(loadDashboardData, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, [timeRange]);

  const loadDashboardData = async () => {
    if (!loading) setRefreshing(true);
    
    try {
      const [metricsRes, activitiesRes] = await Promise.allSettled([
        analyticsApi.overview(),
        dashboardApi.recentActivity()
      ]);

      // Process metrics
      if (metricsRes.status === 'fulfilled') {
        const data = metricsRes.value.data;
        setMetrics({
          tickets: {
            total: data.tickets_total || 0,
            open: Math.floor((data.tickets_total || 0) * 0.3),
            resolved: Math.floor((data.tickets_total || 0) * 0.7),
            avgResolutionTime: 4.2,
            change: 12.5
          },
          conversations: {
            total: data.calls_total || 0,
            active: Math.floor((data.calls_total || 0) * 0.4),
            avgResponseTime: 2.1,
            satisfactionScore: 4.6,
            change: 8.3
          },
          calls: {
            total: data.calls_total || 0,
            answered: Math.floor((data.calls_total || 0) * 0.85),
            avgDuration: 12.4,
            successRate: 94.2,
            change: -2.1
          },
          revenue: {
            total: 125000,
            monthly: 45000,
            growth: 18.5,
            change: 15.7
          }
        });
      }

      // Process activities
      if (activitiesRes.status === 'fulfilled') {
        const activitiesData = activitiesRes.value.data.activities || [];
        setActivities(activitiesData.map((activity: any) => ({
          ...activity,
          user: 'Support Agent',
          status: 'completed',
          timestamp: activity.created_at
        })));
      } else {
        // Mock activities for demo
        setActivities([
          {
            id: '1',
            type: 'ticket',
            title: 'Email Integration Issue Resolved',
            description: 'Helped customer set up Gmail integration with app passwords',
            user: 'Sarah Johnson',
            timestamp: new Date(Date.now() - 300000).toISOString(),
            status: 'completed',
            priority: 'high'
          },
          {
            id: '2',
            type: 'chat',
            title: 'Live Chat Session',
            description: 'Assisted with billing inquiry and plan upgrade',
            user: 'Mike Chen',
            timestamp: new Date(Date.now() - 600000).toISOString(),
            status: 'completed',
            priority: 'medium'
          },
          {
            id: '3',
            type: 'call',
            title: 'Phone Support Call',
            description: 'Technical support for API integration',
            user: 'Alex Rivera',
            timestamp: new Date(Date.now() - 900000).toISOString(),
            status: 'completed',
            priority: 'high'
          }
        ]);
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const quickActions: QuickAction[] = [
    {
      id: 'new-ticket',
      label: 'New Ticket',
      icon: <MessageSquare className="h-4 w-4" />,
      action: () => console.log('Create new ticket'),
      color: 'bg-blue-500 hover:bg-blue-600'
    },
    {
      id: 'start-call',
      label: 'Start Call',
      icon: <Phone className="h-4 w-4" />,
      action: () => console.log('Start call'),
      color: 'bg-green-500 hover:bg-green-600'
    },
    {
      id: 'send-email',
      label: 'Send Email',
      icon: <Mail className="h-4 w-4" />,
      action: () => console.log('Send email'),
      color: 'bg-purple-500 hover:bg-purple-600'
    },
    {
      id: 'view-analytics',
      label: 'Analytics',
      icon: <BarChart className="h-4 w-4" />,
      action: () => console.log('View analytics'),
      color: 'bg-orange-500 hover:bg-orange-600'
    }
  ];

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'ticket': return <MessageSquare className="h-4 w-4" />;
      case 'chat': return <MessageSquare className="h-4 w-4" />;
      case 'call': return <Phone className="h-4 w-4" />;
      case 'email': return <Mail className="h-4 w-4" />;
      default: return <Activity className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-600 bg-green-100';
      case 'pending': return 'text-yellow-600 bg-yellow-100';
      case 'failed': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'border-l-red-500';
      case 'medium': return 'border-l-yellow-500';
      case 'low': return 'border-l-green-500';
      default: return 'border-l-gray-500';
    }
  };

  const chartData = [
    { name: 'Mon', tickets: 24, calls: 18, emails: 32 },
    { name: 'Tue', tickets: 28, calls: 22, emails: 28 },
    { name: 'Wed', tickets: 32, calls: 25, emails: 35 },
    { name: 'Thu', tickets: 18, calls: 19, emails: 24 },
    { name: 'Fri', tickets: 22, calls: 28, emails: 30 },
    { name: 'Sat', tickets: 15, calls: 12, emails: 18 },
    { name: 'Sun', tickets: 12, calls: 8, emails: 15 }
  ];

  const performanceData = [
    { name: 'Response Time', value: 85, target: 90 },
    { name: 'Resolution Rate', value: 92, target: 95 },
    { name: 'Customer Satisfaction', value: 88, target: 90 },
    { name: 'First Contact Resolution', value: 78, target: 85 }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2">Loading dashboard...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Welcome back! Here's what's happening with your support operations.
          </p>
        </div>
        
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <Button
              variant={timeRange === '24h' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTimeRange('24h')}
            >
              24h
            </Button>
            <Button
              variant={timeRange === '7d' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTimeRange('7d')}
            >
              7d
            </Button>
            <Button
              variant={timeRange === '30d' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTimeRange('30d')}
            >
              30d
            </Button>
          </div>
          
          <Button
            variant="outline"
            size="sm"
            onClick={loadDashboardData}
            disabled={refreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {quickActions.map((action) => (
          <Button
            key={action.id}
            onClick={action.action}
            className={`${action.color} text-white h-auto p-4 flex flex-col items-center space-y-2`}
          >
            {action.icon}
            <span className="text-sm font-medium">{action.label}</span>
          </Button>
        ))}
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Tickets Metric */}
        <Card className="relative overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Support Tickets</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.tickets.total || 0}</div>
            <div className="flex items-center space-x-2 text-xs text-muted-foreground">
              <span>{metrics?.tickets.open || 0} open</span>
              <span>•</span>
              <span>{metrics?.tickets.resolved || 0} resolved</span>
            </div>
            <div className="flex items-center mt-2">
              {(metrics?.tickets.change || 0) > 0 ? (
                <ArrowUpRight className="h-4 w-4 text-green-600" />
              ) : (
                <ArrowDownRight className="h-4 w-4 text-red-600" />
              )}
              <span className={`text-xs ml-1 ${(metrics?.tickets.change || 0) > 0 ? 'text-green-600' : 'text-red-600'}`}>
                {Math.abs(metrics?.tickets.change || 0)}% from last week
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Conversations Metric */}
        <Card className="relative overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Conversations</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.conversations.total || 0}</div>
            <div className="flex items-center space-x-2 text-xs text-muted-foreground">
              <span>{metrics?.conversations.active || 0} active</span>
              <span>•</span>
              <span>{metrics?.conversations.avgResponseTime || 0}min avg response</span>
            </div>
            <div className="flex items-center mt-2">
              <ArrowUpRight className="h-4 w-4 text-green-600" />
              <span className="text-xs ml-1 text-green-600">
                {metrics?.conversations.change || 0}% from last week
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Calls Metric */}
        <Card className="relative overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Phone Calls</CardTitle>
            <Phone className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.calls.total || 0}</div>
            <div className="flex items-center space-x-2 text-xs text-muted-foreground">
              <span>{metrics?.calls.successRate || 0}% success rate</span>
              <span>•</span>
              <span>{metrics?.calls.avgDuration || 0}min avg</span>
            </div>
            <div className="flex items-center mt-2">
              <ArrowDownRight className="h-4 w-4 text-red-600" />
              <span className="text-xs ml-1 text-red-600">
                {Math.abs(metrics?.calls.change || 0)}% from last week
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Revenue Metric */}
        <Card className="relative overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenue Impact</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${(metrics?.revenue.monthly || 0).toLocaleString()}</div>
            <div className="flex items-center space-x-2 text-xs text-muted-foreground">
              <span>Monthly</span>
              <span>•</span>
              <span>{metrics?.revenue.growth || 0}% growth</span>
            </div>
            <div className="flex items-center mt-2">
              <ArrowUpRight className="h-4 w-4 text-green-600" />
              <span className="text-xs ml-1 text-green-600">
                {metrics?.revenue.change || 0}% from last month
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts and Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Activity Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Weekly Activity</CardTitle>
            <CardDescription>Support activity across different channels</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="tickets" stackId="1" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.6} />
                <Area type="monotone" dataKey="calls" stackId="1" stroke="#10B981" fill="#10B981" fillOpacity={0.6} />
                <Area type="monotone" dataKey="emails" stackId="1" stroke="#8B5CF6" fill="#8B5CF6" fillOpacity={0.6} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Performance Metrics */}
        <Card>
          <CardHeader>
            <CardTitle>Performance Metrics</CardTitle>
            <CardDescription>Current performance vs targets</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {performanceData.map((metric) => (
                <div key={metric.name} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>{metric.name}</span>
                    <span className="font-medium">{metric.value}%</span>
                  </div>
                  <div className="relative">
                    <Progress value={metric.value} className="h-2" />
                    <div 
                      className="absolute top-0 w-0.5 h-2 bg-red-500"
                      style={{ left: `${metric.target}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Current: {metric.value}%</span>
                    <span>Target: {metric.target}%</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity and Team Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Activity */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>Latest support interactions and updates</CardDescription>
              </div>
              <Button variant="outline" size="sm">
                <Eye className="h-4 w-4 mr-2" />
                View All
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {activities.slice(0, 5).map((activity) => (
                <div key={activity.id} className={`flex items-start space-x-3 p-3 rounded-lg border-l-4 ${getPriorityColor(activity.priority)} bg-gray-50 dark:bg-gray-800`}>
                  <div className={`p-2 rounded-full ${getStatusColor(activity.status)}`}>
                    {getActivityIcon(activity.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                        {activity.title}
                      </p>
                      <span className="text-xs text-gray-500">
                        {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                      {activity.description}
                    </p>
                    <div className="flex items-center space-x-2 mt-2">
                      <Badge variant="outline" className="text-xs">
                        {activity.user}
                      </Badge>
                      <Badge className={`text-xs ${getStatusColor(activity.status)}`}>
                        {activity.status}
                      </Badge>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Team Performance */}
        <Card>
          <CardHeader>
            <CardTitle>Team Performance</CardTitle>
            <CardDescription>Top performers this week</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[
                { name: 'Sarah Johnson', tickets: 24, rating: 4.9, avatar: 'SJ' },
                { name: 'Mike Chen', tickets: 19, rating: 4.8, avatar: 'MC' },
                { name: 'Alex Rivera', tickets: 17, rating: 4.7, avatar: 'AR' },
                { name: 'Emma Davis', tickets: 15, rating: 4.6, avatar: 'ED' }
              ].map((agent, index) => (
                <div key={agent.name} className="flex items-center space-x-3">
                  <div className="flex items-center space-x-2">
                    <span className="text-sm font-medium text-gray-500 w-4">#{index + 1}</span>
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="text-xs">{agent.avatar}</AvatarFallback>
                    </Avatar>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">{agent.name}</p>
                    <div className="flex items-center space-x-2 text-xs text-gray-500">
                      <span>{agent.tickets} tickets</span>
                      <span>•</span>
                      <span>⭐ {agent.rating}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
