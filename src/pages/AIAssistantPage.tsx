import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import AIChatWidget from '@/components/ai-chat/AIChatWidget';
import { 
  MessageSquare, 
  CheckCircle, 
  Clock, 
  TrendingUp, 
  Users, 
  Bot,
  Minimize2,
  Maximize2,
  AlertTriangle,
  Settings
} from 'lucide-react';
import './AIAssistantPage.css';

const AIAssistantPage = () => {
  const [isWidgetMinimized, setIsWidgetMinimized] = useState(false);
  const [showWidget, setShowWidget] = useState(true);

  // AI assistant metrics state
  const [metrics, setMetrics] = useState({
    totalConversations: 0,
    resolvedToday: 0,
    averageResponseTime: '0s',
    satisfactionRate: 0,
    activeChats: 0
  });
  const [metricsLoading, setMetricsLoading] = useState(true);

  const [recentActivity, setRecentActivity] = useState([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [topCategories, setTopCategories] = useState([]);
  const [confidenceLevels, setConfidenceLevels] = useState([]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'resolved': return 'bg-green-100 text-green-800';
      case 'escalated': return 'bg-red-100 text-red-800';
      case 'in_progress': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'resolved': return <CheckCircle className="w-4 h-4" />;
      case 'escalated': return <AlertTriangle className="w-4 h-4" />;
      case 'in_progress': return <Clock className="w-4 h-4" />;
      default: return <MessageSquare className="w-4 h-4" />;
    }
  };

  // Load AI assistant data from backend
  useEffect(() => {
    const loadAIAssistantData = async () => {
      try {
        // Load metrics
        const metricsResponse = await fetch('/api/ai/metrics', {
          headers: {
            'X-Tenant-ID': 'default-tenant'
          }
        });
        
        if (metricsResponse.ok) {
          const metricsData = await metricsResponse.json();
          if (metricsData.success) {
            setMetrics(metricsData.data);
          }
        }
        
        // Load recent activity
        const activityResponse = await fetch('/api/ai/activity', {
          headers: {
            'X-Tenant-ID': 'default-tenant'
          }
        });
        
        if (activityResponse.ok) {
          const activityData = await activityResponse.json();
          if (activityData.success) {
            setRecentActivity(activityData.data);
          }
        }
        
        // Load analytics data
        const analyticsResponse = await fetch('/api/ai/analytics', {
          headers: {
            'X-Tenant-ID': 'default-tenant'
          }
        });
        
        if (analyticsResponse.ok) {
          const analyticsData = await analyticsResponse.json();
          if (analyticsData.success) {
            setTopCategories(analyticsData.data.topCategories || []);
            setConfidenceLevels(analyticsData.data.confidenceLevels || []);
          }
        }
      } catch (error) {
        console.error('Error loading AI assistant data:', error);
        // Set fallback data on error
        setMetrics({
          totalConversations: 0,
          resolvedToday: 0,
          averageResponseTime: 'N/A',
          satisfactionRate: 0,
          activeChats: 0
        });
      } finally {
        setMetricsLoading(false);
        setActivityLoading(false);
      }
    };

    loadAIAssistantData();
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">AI Assistant</h1>
            <p className="text-gray-600">Monitor and manage AI-powered customer interactions</p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={() => setShowWidget(!showWidget)}
            >
              <Bot className="w-4 h-4 mr-2" />
              {showWidget ? 'Hide' : 'Show'} AI Chat
            </Button>
            <Button variant="outline">
              <Settings className="w-4 h-4 mr-2" />
              Settings
            </Button>
          </div>
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Conversations</CardTitle>
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {metricsLoading ? 'Loading...' : metrics.totalConversations.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">
                {metricsLoading ? 'Loading data...' : 'Total AI conversations'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Resolved Today</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {metricsLoading ? 'Loading...' : metrics.resolvedToday}
              </div>
              <p className="text-xs text-muted-foreground">
                {metricsLoading ? 'Loading data...' : 'Resolved by AI today'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Response Time</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {metricsLoading ? 'Loading...' : metrics.averageResponseTime}
              </div>
              <p className="text-xs text-muted-foreground">
                {metricsLoading ? 'Loading data...' : 'Average AI response time'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Satisfaction Rate</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {metricsLoading ? 'Loading...' : `${metrics.satisfactionRate}%`}
              </div>
              <p className="text-xs text-muted-foreground">
                {metricsLoading ? 'Loading data...' : 'AI satisfaction rate'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Chats</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {metricsLoading ? 'Loading...' : metrics.activeChats}
              </div>
              <p className="text-xs text-muted-foreground">
                {metricsLoading ? 'Loading data...' : 'Active AI chats'}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="w-5 h-5" />
              Recent AI Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {activityLoading ? (
                <div className="text-center py-8 text-gray-500">Loading recent activity...</div>
              ) : recentActivity.length > 0 ? (
                recentActivity.map((activity) => (
                  <div key={activity.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        {getStatusIcon(activity.status)}
                        <div>
                          <p className="font-medium">{activity.customer}</p>
                          <p className="text-sm text-gray-600">{activity.topic}</p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3">
                      <Badge className={getStatusColor(activity.status)}>
                        {activity.status.replace('_', ' ')}
                      </Badge>
                      <Badge variant="outline">
                        {Math.round(activity.confidence * 100)}% confident
                      </Badge>
                      <span className="text-sm text-gray-500">{activity.timestamp}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-gray-500">No recent AI activity</div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* AI Performance Insights */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Top Resolution Categories</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {topCategories.length > 0 ? (
                  topCategories.map((item, index) => (
                    <div key={index} className="flex items-center justify-between">
                      <span className="text-sm font-medium">{item.category}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-20 bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-blue-600 h-2 rounded-full progress-bar" 
                            data-percentage={item.percentage}
                          ></div>
                        </div>
                        <span className="text-sm text-gray-600">{item.count}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-4 text-gray-500">No category data available</div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>AI Confidence Levels</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {confidenceLevels.length > 0 ? (
                  confidenceLevels.map((item, index) => (
                    <div key={index} className="flex items-center justify-between">
                      <span className="text-sm font-medium">{item.range}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-20 bg-gray-200 rounded-full h-2">
                          <div 
                            className={`${item.color} h-2 rounded-full confidence-bar`} 
                            data-width={item.count}
                          ></div>
                        </div>
                        <span className="text-sm text-gray-600">{item.count}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-4 text-gray-500">No confidence data available</div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* AI Chat Widget */}
      {showWidget && (
        <AIChatWidget
          tenantId="default-tenant"
          customerId="demo-customer"
          isMinimized={isWidgetMinimized}
          onToggleMinimize={() => setIsWidgetMinimized(!isWidgetMinimized)}
          onClose={() => setShowWidget(false)}
        />
      )}
    </DashboardLayout>
  );
};

export default AIAssistantPage;
