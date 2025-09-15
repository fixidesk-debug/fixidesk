import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  MessageSquare, 
  Bot, 
  Users, 
  TrendingUp, 
  Clock, 
  Star,
  Settings,
  Activity,
  BarChart3
} from 'lucide-react';
import AIChatWidget from '@/components/ai-chat/AIChatWidget';
import { useChatWebSocket } from '@/services/websocket';

interface ChatMetrics {
  totalConversations: number;
  activeConversations: number;
  resolvedConversations: number;
  averageResponseTime: number;
  satisfactionScore: number;
  onlineAgents: number;
}

const AIChat: React.FC = () => {
  const [chatMetrics, setChatMetrics] = useState<ChatMetrics>({
    totalConversations: 0,
    activeConversations: 0,
    resolvedConversations: 0,
    averageResponseTime: 0,
    satisfactionScore: 0,
    onlineAgents: 0
  });
  
  const [isWidgetOpen, setIsWidgetOpen] = useState(false);
  const [isWidgetMinimized, setIsWidgetMinimized] = useState(false);

  // Real-time chat data updates
  const { chatData, isConnected } = useChatWebSocket((data) => {
    if (data?.data) {
      setChatMetrics(prev => ({
        ...prev,
        ...data.data
      }));
    }
  });

  useEffect(() => {
    // Fetch initial chat metrics
    fetchChatMetrics();
  }, []);

  const fetchChatMetrics = async () => {
    try {
      const response = await fetch('/api/chat/analytics', {
        headers: {
          'x-tenant-id': 'default'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setChatMetrics(data.data);
        }
      }
    } catch (error) {
      console.error('Failed to fetch chat metrics:', error);
    }
  };

  const formatTime = (seconds: number) => {
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
    return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">AI Chat</h2>
            <p className="text-muted-foreground">
              Intelligent chat assistance powered by AI
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <Badge variant={isConnected ? "default" : "secondary"}>
              {isConnected ? "Live" : "Offline"}
            </Badge>
            <Button 
              onClick={() => setIsWidgetOpen(true)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <MessageSquare className="mr-2 h-4 w-4" />
              Open Chat
            </Button>
          </div>
        </div>

      {/* Chat Metrics Overview */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Conversations</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{chatMetrics.totalConversations}</div>
            <p className="text-xs text-muted-foreground">
              +12% from last month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Chats</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{chatMetrics.activeConversations}</div>
            <p className="text-xs text-muted-foreground">
              Currently ongoing
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Response Time</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatTime(chatMetrics.averageResponseTime)}</div>
            <p className="text-xs text-muted-foreground">
              -15% improvement
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Satisfaction Score</CardTitle>
            <Star className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{chatMetrics.satisfactionScore}/5</div>
            <p className="text-xs text-muted-foreground">
              +0.3 from last week
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="conversations">Conversations</TabsTrigger>
          <TabsTrigger value="agents">AI Agents</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bot className="h-5 w-5" />
                  AI Performance
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Response Accuracy</span>
                  <Badge variant="default">94%</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Resolution Rate</span>
                  <Badge variant="default">87%</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Customer Satisfaction</span>
                  <Badge variant="default">4.6/5</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Escalation Rate</span>
                  <Badge variant="secondary">8%</Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Agent Status
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Online Agents</span>
                  <Badge variant="default">{chatMetrics.onlineAgents}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">AI Assistants</span>
                  <Badge variant="default">3</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Queue Length</span>
                  <Badge variant="secondary">2</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Avg Wait Time</span>
                  <Badge variant="secondary">45s</Badge>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center space-x-4">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">New conversation started</p>
                    <p className="text-xs text-muted-foreground">Customer inquiry about billing - 2 minutes ago</p>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">AI response generated</p>
                    <p className="text-xs text-muted-foreground">Product recommendation with 92% confidence - 5 minutes ago</p>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">Conversation resolved</p>
                    <p className="text-xs text-muted-foreground">Technical support issue resolved - 8 minutes ago</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="conversations" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Active Conversations</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <MessageSquare className="mx-auto h-12 w-12 text-muted-foreground" />
                <h3 className="mt-4 text-lg font-semibold">No active conversations</h3>
                <p className="text-muted-foreground">Start a new chat to see conversations here</p>
                <Button 
                  className="mt-4" 
                  onClick={() => setIsWidgetOpen(true)}
                >
                  Start Chat
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="agents" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>AI Agents Configuration</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h4 className="font-medium">General Support Agent</h4>
                    <p className="text-sm text-muted-foreground">Handles general inquiries and basic support</p>
                  </div>
                  <Badge variant="default">Active</Badge>
                </div>
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Technical Support Agent</h4>
                    <p className="text-sm text-muted-foreground">Specialized in technical troubleshooting</p>
                  </div>
                  <Badge variant="default">Active</Badge>
                </div>
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Sales Assistant</h4>
                    <p className="text-sm text-muted-foreground">Helps with product information and sales</p>
                  </div>
                  <Badge variant="secondary">Offline</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Chat Analytics
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">{chatMetrics.resolvedConversations}</div>
                  <p className="text-sm text-muted-foreground">Resolved Today</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">94%</div>
                  <p className="text-sm text-muted-foreground">AI Accuracy</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">2.3m</div>
                  <p className="text-sm text-muted-foreground">Avg Response Time</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* AI Chat Widget */}
      {isWidgetOpen && (
        <AIChatWidget
          tenantId="default"
          customerId="user-123"
          isMinimized={isWidgetMinimized}
          onToggleMinimize={() => setIsWidgetMinimized(!isWidgetMinimized)}
          onClose={() => setIsWidgetOpen(false)}
        />
      )}
      </div>
    </DashboardLayout>
  );
};

export default AIChat;
