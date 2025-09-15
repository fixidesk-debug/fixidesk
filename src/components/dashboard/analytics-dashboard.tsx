import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useWebSocket, AnalyticsUpdate } from '@/services/websocket';
import { 
  BarChart3, 
  Users, 
  MessageSquare, 
  Clock, 
  TrendingUp, 
  TrendingDown,
  Activity,
  AlertTriangle, 
  CheckCircle,
  DollarSign, 
  Target, 
  Award, 
  Wifi, 
  WifiOff,
  Phone,
  Mail,
  RefreshCw
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { 
  LineChart, 
  Line, 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  ComposedChart
} from 'recharts';
import { useProfile } from '@/hooks/useProfile';
import { useAIOrchestrator } from '@/hooks/useAIOrchestrator';
import { analyticsService, LiveAnalyticsData } from '@/services/analyticsService';
import { toast } from 'sonner';

// Types
interface AnalyticsData {
  totalUsers: number;
  activeUsers: number;
  newUsersToday: number;
  totalTickets: number;
  openTickets: number;
  resolvedTickets: number;
  avgResolutionTime: string;
}

interface CRMAnalyticsData {
  totalCustomers: number;
  activeLeads: number;
  monthlyRevenue: number;
  conversionRate: string;
}

export function AnalyticsDashboard() {
  const aiStats = useAIOrchestrator();
  const [liveData, setLiveData] = useState<LiveAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { profile } = useProfile();

  // WebSocket callbacks for real-time updates
  const handleAnalyticsUpdate = useCallback((update: AnalyticsUpdate) => {
    setLastUpdate(new Date());
    
    // Update live data based on WebSocket updates
    if (liveData) {
      const updatedData = { ...liveData };
      
      switch (update.type) {
        case 'crm':
          // Update CRM-related metrics
          if (update.data.customers) updatedData.customers = { ...updatedData.customers, ...update.data.customers };
          if (update.data.revenue) updatedData.revenue = { ...updatedData.revenue, ...update.data.revenue };
          if (update.data.leads) updatedData.leads = { ...updatedData.leads, ...update.data.leads };
          break;
        case 'performance':
          updatedData.performance = { ...updatedData.performance, ...update.data };
          break;
        case 'metrics':
          updatedData.systemHealth = { ...updatedData.systemHealth, ...update.data };
          break;
      }
      
      setLiveData(updatedData);
    }
  }, [liveData]);

  const handleConnect = useCallback(() => {
    setIsConnected(true);
  }, []);

  const handleDisconnect = useCallback(() => {
    setIsConnected(false);
  }, []);

  // Initialize WebSocket connection
  const { connect, disconnect } = useWebSocket({
    onAnalyticsUpdate: handleAnalyticsUpdate,
    onConnect: handleConnect,
    onDisconnect: handleDisconnect,
    onError: (error) => console.error('WebSocket error:', error)
  });

  // Load live analytics data
  const loadAnalyticsData = useCallback(async (showRefreshing = false) => {
    if (showRefreshing) setRefreshing(true);
    else setLoading(true);
    
    setError(null);
    
    try {
      const tenantId = (profile as any)?.tenant_id || 'default';
      const timeRange = '30d';
      
      const data = await analyticsService.getLiveAnalyticsData(tenantId, timeRange);
      setLiveData(data);
      setLastUpdate(new Date());
      
      toast.success('Analytics data updated successfully');
    } catch (err) {
      console.error('Error loading analytics data:', err);
      setError('Failed to load analytics data');
      toast.error('Failed to load analytics data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [profile]);
  
  // Manual refresh function
  const handleRefresh = useCallback(() => {
    loadAnalyticsData(true);
  }, [loadAnalyticsData]);

  // Initialize WebSocket connection on mount
  useEffect(() => {
    connect();
    return () => disconnect();
  }, [connect, disconnect]);

  // Load analytics data on mount
  useEffect(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData]);
  
  // Auto-refresh every 5 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      if (!loading && !refreshing) {
        loadAnalyticsData(true);
      }
    }, 5 * 60 * 1000); // 5 minutes
    
    return () => clearInterval(interval);
  }, [loadAnalyticsData, loading, refreshing]);

  // Get revenue trends data from live data or fallback
  const revenueTrendsData = liveData?.pipeline?.stages?.map((stage, index) => ({
    name: stage.name,
    revenue: stage.value,
    deals: stage.count
  })) || [
    { name: 'Jan', revenue: 65000, deals: 12 },
    { name: 'Feb', revenue: 72000, deals: 15 },
    { name: 'Mar', revenue: 68000, deals: 13 },
    { name: 'Apr', revenue: 89500, deals: 18 }
  ];

  if (loading && !liveData) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        <span className="ml-3 text-muted-foreground">Loading analytics data...</span>
      </div>
    );
  }
  
  if (error && !liveData) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <AlertTriangle className="h-12 w-12 text-red-500" />
        <div className="text-center">
          <p className="text-lg font-semibold text-red-600">Failed to Load Analytics</p>
          <p className="text-muted-foreground">{error}</p>
          <Button onClick={handleRefresh} className="mt-4">
            <RefreshCw className="h-4 w-4 mr-2" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics Dashboard</h1>
          <p className="text-muted-foreground">
            Monitor your support performance and customer insights
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* WebSocket Connection Status */}
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-gray-100 dark:bg-gray-800">
            {isConnected ? (
              <>
                <Wifi className="h-4 w-4 text-green-600" />
                <span className="text-sm text-green-600">Live</span>
              </>
            ) : (
              <>
                <WifiOff className="h-4 w-4 text-red-600" />
                <span className="text-sm text-red-600">Offline</span>
              </>
            )}
          </div>
          {lastUpdate && (
            <span className="text-xs text-muted-foreground">
              Updated {lastUpdate.toLocaleTimeString()}
            </span>
          )}
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
          <Button variant="outline" size="sm">
            <BarChart3 className="h-4 w-4 mr-2" />
            Export Report
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Customers</p>
                <p className="text-2xl font-bold">{liveData?.customers?.current?.toLocaleString() || '2,847'}</p>
                <p className="text-xs text-green-600">
                  {liveData?.customers?.change ? `${liveData.customers.change > 0 ? '+' : ''}${liveData.customers.change}%` : '+12%'} from last month
                </p>
              </div>
              <Users className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Leads</p>
                <p className="text-2xl font-bold">{liveData?.leads?.current || 156}</p>
                <p className="text-xs text-blue-600">
                  {liveData?.leads?.change ? `${liveData.leads.change > 0 ? '+' : ''}${liveData.leads.change}%` : '+8%'} from last week
                </p>
              </div>
              <Target className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Monthly Revenue</p>
                <p className="text-2xl font-bold">${liveData?.revenue?.current?.toLocaleString() || '89,500'}</p>
                <p className="text-xs text-green-600">
                  {liveData?.revenue?.change ? `${liveData.revenue.change > 0 ? '+' : ''}${liveData.revenue.change}%` : '+15%'} from last month
                </p>
              </div>
              <DollarSign className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Conversion Rate</p>
                <p className="text-2xl font-bold">{liveData?.conversion?.leadToCustomer || '12.4'}%</p>
                <p className="text-xs text-green-600">
                  {liveData?.conversion?.change ? `${liveData.conversion.change > 0 ? '+' : ''}${liveData.conversion.change}%` : '+2.1%'} from last month
                </p>
              </div>
              <TrendingUp className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Real-time Performance Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Users</p>
                <p className="text-2xl font-bold">{liveData?.systemHealth?.activeConversations || 127}</p>
                <p className="text-xs text-green-600">Real-time</p>
              </div>
              <Users className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Ongoing Chats</p>
                <p className="text-2xl font-bold">{liveData?.systemHealth?.activeConversations || 23}</p>
                <p className="text-xs text-blue-600">Live conversations</p>
              </div>
              <MessageSquare className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Pending Tickets</p>
                <p className="text-2xl font-bold">{liveData?.systemHealth?.totalProcessed || 8}</p>
                <p className="text-xs text-orange-600">Awaiting response</p>
              </div>
              <Clock className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">System Uptime</p>
                <p className="text-2xl font-bold">{liveData?.systemHealth?.uptime || 99.8}%</p>
                <p className="text-xs text-green-600">Operational</p>
              </div>
              <Activity className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Trends */}
        <Card>
          <CardHeader>
            <CardTitle>Revenue Trends</CardTitle>
            <CardDescription>Monthly revenue and deal progression</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <ComposedChart data={revenueTrendsData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis yAxisId="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip />
                <Area 
                  yAxisId="left"
                  type="monotone" 
                  dataKey="revenue" 
                  stroke="#10B981" 
                  fill="#10B981" 
                  fillOpacity={0.3}
                  name="Revenue ($)"
                />
                <Line 
                  yAxisId="right"
                  type="monotone" 
                  dataKey="deals" 
                  stroke="#3B82F6" 
                  strokeWidth={3}
                  name="Deals Count"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Lead Pipeline */}
        {profile?.role === 'admin' && (
          <Card>
            <CardHeader>
              <CardTitle>Sales Pipeline</CardTitle>
              <CardDescription>Lead progression through sales stages</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={liveData?.pipeline?.stages || [
                  { name: 'Prospect', count: 45, value: 125000 },
                  { name: 'Qualified', count: 28, value: 98000 },
                  { name: 'Proposal', count: 15, value: 67000 },
                  { name: 'Negotiation', count: 8, value: 34000 },
                  { name: 'Closed Won', count: 5, value: 23000 }
                ]} layout="horizontal">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="name" type="category" width={100} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#3B82F6" name="Leads" />
                  <Bar dataKey="value" fill="#10B981" name="Value ($)" />
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-4 grid grid-cols-2 gap-4">
                <div className="text-center p-3 bg-blue-50 rounded">
                  <div className="text-2xl font-bold text-blue-600">
                    ${(liveData?.pipeline?.total || 347000).toLocaleString()}
                  </div>
                  <div className="text-sm text-muted-foreground">Total Pipeline Value</div>
                </div>
                <div className="text-center p-3 bg-green-50 rounded">
                  <div className="text-2xl font-bold text-green-600">
                    {liveData?.pipeline?.stages?.reduce((sum: number, stage: any) => sum + stage.count, 0) || 101}
                  </div>
                  <div className="text-sm text-muted-foreground">Total Leads</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
