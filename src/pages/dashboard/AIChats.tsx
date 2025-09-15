import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AnalyticsDashboard } from '@/components/analytics/AnalyticsDashboard';
import { RealTimeChart } from '@/components/analytics/RealTimeChart';
import { SecurityScanner } from '@/components/analytics/SecurityScanner';
import { 
  MessageSquare, Users, TrendingUp, AlertTriangle, 
  Send, Bot, Phone, Mail, MessageCircle, Share2,
  BarChart3, Shield, Activity, Zap, Brain
} from 'lucide-react';
import { toast } from 'sonner';

interface SocialPlatform {
  connected: boolean;
  configured: boolean;
  lastSync?: string;
}

interface SocialPlatforms {
  facebook: SocialPlatform;
  instagram: SocialPlatform;
  twitter: SocialPlatform;
  whatsapp: SocialPlatform;
  ai: SocialPlatform;
}

const AIChats: React.FC = () => {
  // Mock user data for now
  const tenantId = 'default';

  // State management
  const [chatAnalytics, setChatAnalytics] = useState({
    avgFirstResponse: '2m 30s',
    avgResolutionTime: '15m 45s',
    customerSatisfaction: '4.8/5',
    todayConversations: 24,
    weekConversations: 156,
    monthConversations: 642,
    agents: [] as any[]
  });
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [isConnected, setIsConnected] = useState(true);

  // Social Media State
  const [socialPlatforms, setSocialPlatforms] = useState<SocialPlatforms>({
    facebook: { connected: true, configured: true, lastSync: '2 mins ago' },
    instagram: { connected: true, configured: true, lastSync: '5 mins ago' },
    twitter: { connected: false, configured: false },
    whatsapp: { connected: true, configured: true, lastSync: '1 min ago' },
    ai: { connected: true, configured: true, lastSync: 'Real-time' }
  });
  
  const [socialConversations, setSocialConversations] = useState<any[]>([]);
  const [socialComplaints, setSocialComplaints] = useState<any[]>([]);
  const [chatMessage, setChatMessage] = useState('');
  const [chatResponse, setChatResponse] = useState('');
  const [socialLoading, setSocialLoading] = useState(false);

  // Mock chat conversations
  const conversations = [];
  const totalCount = 0;
  const isLoading = false;
  const error = null;

  // Load social media data
  const loadSocialMediaData = useCallback(async () => {
    try {
      const response = await fetch('/api/social/status', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setSocialPlatforms(data.platforms || socialPlatforms);
      }
    } catch (error) {
      console.error('Failed to fetch social media data:', error);
    }
  }, [socialPlatforms]);

  // Load analytics and social data
  useEffect(() => {
    const loadAnalytics = async () => {
      setAnalyticsLoading(true);
      try {
        // Mock analytics data for now
        setChatAnalytics(prev => ({
          ...prev,
          agents: [
            { name: 'AI Agent Alpha', status: 'online', conversations: 45, rating: 4.9 },
            { name: 'AI Agent Beta', status: 'online', conversations: 38, rating: 4.8 }
          ]
        }));
      } catch (error) {
        console.error('Error loading analytics:', error);
        toast.error('Failed to load analytics');
      } finally {
        setAnalyticsLoading(false);
      }
    };

    loadAnalytics();
    loadSocialMediaData();
  }, [loadSocialMediaData]);

  // Test AI chat
  const testAIChat = async () => {
    if (!chatMessage.trim()) return;
    
    setSocialLoading(true);
    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        },
        body: JSON.stringify({
          message: chatMessage,
          tenantId,
          platform: 'unified'
        })
      });

      if (response.ok) {
        const data = await response.json();
        setChatResponse(data.response);
        
        if (data.isComplaint) {
          setSocialComplaints(prev => [...prev, {
            id: Date.now(),
            platform: 'ai-test',
            senderId: 'Test User',
            originalMessage: chatMessage,
            aiResponse: data.response,
            confidence: data.confidence || 0.85,
            status: 'open',
            timestamp: new Date().toISOString()
          }]);
        }
      }
    } catch (error) {
      console.error('Failed to test AI chat:', error);
      toast.error('Failed to test AI chat');
    } finally {
      setSocialLoading(false);
    }
  };

  // Helper functions
  const getPlatformIcon = (platform: string) => {
    const icons: { [key: string]: string } = {
      facebook: '📘',
      instagram: '📷',
      twitter: '🐦',
      whatsapp: '💬',
      ai: '🤖'
    };
    return icons[platform] || '💬';
  };

  const getStatusBadge = (status: SocialPlatform) => {
    if (status.connected && status.configured) {
      return <Badge variant="default" className="bg-green-100 text-green-800">Connected</Badge>;
    } else if (status.connected) {
      return <Badge variant="secondary">Needs Config</Badge>;
    } else {
      return <Badge variant="destructive">Disconnected</Badge>;
    }
  };

  // Combine all conversations
  const allConversations = [
    ...conversations.map(conv => ({
      ...conv,
      type: 'chat',
      platform: 'chatwoot',
      displayName: (conv as any).contact_name || 'Unknown',
      lastMessage: typeof conv.last_message === 'string' ? conv.last_message : 'No messages',
      timestamp: conv.created_at
    })),
    ...socialConversations.map(conv => ({
      ...conv,
      type: 'social',
      displayName: conv.senderId,
      timestamp: conv.timestamp
    }))
  ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <Bot className="w-8 h-8 text-purple-600" />
            AI Chats
          </h1>
          <p className="text-gray-600">Unified chat and social media conversations powered by AI</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="flex items-center gap-1">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            AI Active
          </Badge>
          <Badge variant="outline">{totalCount} Total Conversations</Badge>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-red-800">
              <AlertTriangle className="w-5 h-5" />
              <p>Failed to load conversations: {error.message}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Sidebar - AI Controls & Status */}
        <div className="lg:col-span-1 space-y-4">
          {/* AI Test Interface */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Brain className="w-4 h-4 text-purple-600" />
                AI Chat Test
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                placeholder="Test AI response..."
                value={chatMessage}
                onChange={(e) => setChatMessage(e.target.value)}
                rows={3}
                className="text-sm"
              />
              <Button 
                onClick={testAIChat} 
                disabled={socialLoading || !chatMessage.trim()}
                size="sm"
                className="w-full"
              >
                <Send className="w-3 h-3 mr-2" />
                {socialLoading ? 'Testing...' : 'Test AI'}
              </Button>
              {chatResponse && (
                <div className="p-3 bg-purple-50 rounded-lg border border-purple-200">
                  <p className="text-xs font-medium text-purple-800 mb-1">AI Response:</p>
                  <p className="text-xs text-purple-700">{chatResponse}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Social Media Stats */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Share2 className="w-4 h-4" />
                Social Media
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="text-center p-2 bg-blue-50 rounded">
                  <div className="font-semibold text-blue-600">4</div>
                  <div className="text-gray-600">Platforms</div>
                </div>
                <div className="text-center p-2 bg-green-50 rounded">
                  <div className="font-semibold text-green-600">12</div>
                  <div className="text-gray-600">Messages</div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Platform Status */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Platform Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.entries(socialPlatforms).map(([platform, status]) => (
                <div key={platform} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{getPlatformIcon(platform)}</span>
                    <span className="text-sm capitalize">{platform}</span>
                  </div>
                  {getStatusBadge(status)}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Social Media Stats */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Share2 className="w-4 h-4" />
              Social Media
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="text-center p-2 bg-blue-50 rounded">
                <div className="font-semibold text-blue-600">4</div>
                <div className="text-gray-600">Platforms</div>
              </div>
              <div className="text-center p-2 bg-green-50 rounded">
                <div className="font-semibold text-green-600">12</div>
                <div className="text-gray-600">Messages</div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        {/* Platform Status */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Platform Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {Object.entries(socialPlatforms).map(([platform, status]) => (
              <div key={platform} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{getPlatformIcon(platform)}</span>
                  <span className="text-sm capitalize">{platform}</span>
                </div>
                {getStatusBadge(status)}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Main Chat Area */}
      <div className="lg:col-span-3">
        <Tabs defaultValue="unified" className="space-y-4">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="unified">Unified View</TabsTrigger>
            <TabsTrigger value="chat">Chat Only</TabsTrigger>
            <TabsTrigger value="social">Social Only</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="realtime">Real-time</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
          </TabsList>

          {/* Unified View */}
          <TabsContent value="unified" className="space-y-4">
            <Card className="h-[700px]">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Bot className="w-5 h-5 text-purple-600" />
                    AI-Powered Conversations
                  </span>
                  <div className="flex items-center gap-3 text-sm text-gray-600">
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      <span>Chat ({conversations.length})</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <span>Social ({socialConversations.length})</span>
                    </div>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 h-full">
                <div className="grid grid-cols-1 md:grid-cols-2 h-full">
                  {/* Conversation List */}
                  <div className="border-r p-4 overflow-y-auto">
                    <div className="space-y-3">
                      {allConversations.length === 0 ? (
                        <div className="text-center py-12 text-gray-500">
                          <Bot className="w-16 h-16 mx-auto mb-4 opacity-50" />
                          <p className="font-medium">No conversations yet</p>
                          <p className="text-sm">AI-powered conversations will appear here</p>
                        </div>
                      ) : (
                        allConversations.map((conv) => (
                          <div key={`${conv.type}-${conv.id}`} className="flex items-center gap-3 p-3 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors">
                            <div className={`w-3 h-3 rounded-full flex-shrink-0 ${
                              conv.type === 'chat' ? 'bg-blue-500' : 'bg-green-500'
                            }`}></div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-1">
                                <div className="flex items-center gap-2">
                                  {conv.type === 'social' && (
                                    <span className="text-lg">{getPlatformIcon(conv.platform)}</span>
                                  )}
                                  <p className="font-medium text-sm truncate">
                                    {conv.type === 'chat' ? `Chat - ${conv.displayName}` : conv.displayName}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1">
                                  {conv.isComplaint && (
                                    <Badge variant="destructive" className="text-xs">Complaint</Badge>
                                  )}
                                  <Badge variant={conv.status === 'open' ? 'default' : 'secondary'} className="text-xs">
                                    {conv.status}
                                  </Badge>
                                </div>
                              </div>
                              <p className="text-xs text-gray-600 truncate mb-1">{conv.lastMessage}</p>
                              <p className="text-xs text-gray-400">{new Date(conv.timestamp).toLocaleTimeString()}</p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Chat Interface */}
                  <div className="p-4">
                    <div className="h-full flex items-center justify-center text-gray-500">
                      <div className="text-center">
                        <Bot className="w-16 h-16 mx-auto mb-4 opacity-50" />
                        <p className="font-medium">AI Chat Interface</p>
                        <p className="text-sm">Select a conversation to start chatting</p>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Chat Only View */}
          <TabsContent value="chat" className="space-y-4">
            <Card className="h-[700px]">
              <CardContent className="p-4 h-full">
                <div className="h-full flex items-center justify-center text-gray-500">
                  <div className="text-center">
                    <MessageSquare className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p className="font-medium">Chat Interface</p>
                    <p className="text-sm">Chat functionality will be available here</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Social Only View */}
          <TabsContent value="social" className="space-y-4">
            <Card className="h-[700px]">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageCircle className="w-5 h-5 text-green-600" />
                  Social Media Conversations
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 h-full">
                <div className="h-full flex items-center justify-center text-gray-500">
                  <div className="text-center">
                    <MessageCircle className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p className="font-medium">Social Media Interface</p>
                    <p className="text-sm">Social media conversations will appear here</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Chat Only View */}
          <TabsContent value="chat" className="space-y-4">
            <Card className="h-[700px]">
              <CardContent className="p-4 h-full">
                <div className="h-full flex items-center justify-center text-gray-500">
                  <div className="text-center">
                    <MessageSquare className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p className="font-medium">Chat Interface</p>
                      <p className="text-sm">Chat functionality will be available here</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-4">
            <AnalyticsDashboard />
          </TabsContent>

          {/* Real-time Tab */}
          <TabsContent value="realtime" className="space-y-4">
            <RealTimeChart />
          </TabsContent>

          {/* Security Tab */}
          <TabsContent value="security" className="space-y-4">
            <SecurityScanner />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AIChats;
