import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import ChatwootIntegration from '@/components/chat/ChatwootIntegration';
import ChatInterface from '@/components/chat/ChatInterface';
import SocialMediaWidget from '@/components/social/SocialMediaWidget';
import { useChatwootConversations, useChatwootRealtime } from '@/hooks/useChatwootConversations';
import geminiChatService from '@/services/geminiChatService';
import { Brain, Zap, TrendingUp, Share2, MessageSquare, AlertTriangle, Bot, Send, Settings } from 'lucide-react';
import { chatService } from '@/lib/api';
import { toast } from 'sonner';

const Chat: React.FC = () => {
  const [tenantId] = useState('fixidesk-tenant-1'); // This would come from auth context
  const { isConnected } = useChatwootRealtime(tenantId);
  const [chatAnalytics, setChatAnalytics] = useState({
    avgFirstResponse: '2.5 minutes',
    avgResolutionTime: '15.3 minutes',
    customerSatisfaction: '4.8/5',
    todayConversations: 24,
    weekConversations: 156,
    monthConversations: 672,
    agents: []
  });
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  
  // Social media state
  const [socialPlatforms, setSocialPlatforms] = useState({
    facebook: { connected: false, configured: false },
    instagram: { connected: false, configured: false },
    twitter: { connected: false, configured: false },
    whatsapp: { connected: false, configured: false },
    ai: { connected: false, configured: false }
  });
  const [socialConversations, setSocialConversations] = useState([]);
  const [socialComplaints, setSocialComplaints] = useState([]);
  const [chatMessage, setChatMessage] = useState('');
  const [chatResponse, setChatResponse] = useState('');
  const [socialLoading, setSocialLoading] = useState(false);
  
  const { 
    conversations, 
    totalCount, 
    isLoading,
    error 
  } = useChatwootConversations({ 
    tenantId,
    filters: {}
  });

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

  // Load chat analytics data
  useEffect(() => {
    const loadChatAnalytics = async () => {
      setAnalyticsLoading(true);
      try {
        const [statsResponse, agentsResponse] = await Promise.allSettled([
          chatService.getStats(),
          chatService.getAgents()
        ]);

        if (statsResponse.status === 'fulfilled' && statsResponse.value.data) {
          const stats = statsResponse.value.data;
          setChatAnalytics(prev => ({
            ...prev,
            avgFirstResponse: stats.avg_first_response || prev.avgFirstResponse,
            avgResolutionTime: stats.avg_resolution_time || prev.avgResolutionTime,
            customerSatisfaction: stats.customer_satisfaction || prev.customerSatisfaction,
            todayConversations: stats.today_conversations || prev.todayConversations,
            weekConversations: stats.week_conversations || prev.weekConversations,
            monthConversations: stats.month_conversations || prev.monthConversations
          }));
        }

        if (agentsResponse.status === 'fulfilled' && agentsResponse.value.data) {
          setChatAnalytics(prev => ({
            ...prev,
            agents: agentsResponse.value.data
          }));
        } else {
          // Fallback to mock agent data
          setChatAnalytics(prev => ({
            ...prev,
            agents: [
              { name: 'Agent Smith', status: 'online', conversations: 18, rating: 4.9 },
              { name: 'Agent Johnson', status: 'away', conversations: 12, rating: 4.7 }
            ]
          }));
        }
      } catch (error) {
        console.error('Error loading chat analytics:', error);
        toast.error('Failed to load chat analytics');
      } finally {
        setAnalyticsLoading(false);
      }
    };

    loadChatAnalytics();
    loadSocialMediaData();
  }, [loadSocialMediaData]);

  // Test AI chat for social media
  const testSocialAIChat = async () => {
    if (!chatMessage.trim()) return;
    
    setSocialLoading(true);
    try {
      const response = await fetch('/api/social/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        },
        body: JSON.stringify({
          message: chatMessage,
          context: { source: 'chat_dashboard' }
        })
      });

      if (response.ok) {
        const data = await response.json();
        setChatResponse(data.response);
        if (data.isComplaint) {
          toast.warning('⚠️ Complaint detected! This message has been logged for review.');
        }
      } else {
        setChatResponse('Error: Failed to get AI response');
      }
    } catch (error) {
      console.error('AI chat error:', error);
      setChatResponse('Error: Failed to get AI response');
    } finally {
      setSocialLoading(false);
    }
  };

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'facebook': return '📘';
      case 'instagram': return '📷';
      case 'twitter': return '🐦';
      case 'whatsapp': return '💬';
      case 'ai': return '🤖';
      default: return '💬';
    }
  };

  const getStatusBadge = (status: any) => {
    if (status.connected && status.configured) {
      return <Badge className="bg-green-500 text-white">Connected</Badge>;
    } else if (status.connected) {
      return <Badge className="bg-yellow-500 text-white">Partial</Badge>;
    } else {
      return <Badge className="bg-red-500 text-white">Disconnected</Badge>;
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Chat & Messaging</h1>
          <p className="text-gray-600 mt-1">
            Manage customer conversations and support tickets
          </p>
        </div>
        
        <div className="flex items-center gap-4">
          {/* Real-time connection status */}
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="text-sm text-gray-600">
              {isConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          
          <Button>
            <span className="mr-2">➕</span>
            New Conversation
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Conversations</CardTitle>
            <span className="text-2xl">💬</span>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalCount}</div>
            <p className="text-xs text-muted-foreground">
              {isLoading ? 'Loading...' : 'Active conversations'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Tickets</CardTitle>
            <span className="text-2xl">🎫</span>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {conversations.filter(c => c.status === 'open').length}
            </div>
            <p className="text-xs text-muted-foreground">
              Awaiting response
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <span className="text-2xl">⏳</span>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {conversations.filter(c => c.status === 'pending').length}
            </div>
            <p className="text-xs text-muted-foreground">
              Needs attention
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Resolved</CardTitle>
            <span className="text-2xl">✅</span>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {conversations.filter(c => c.status === 'resolved').length}
            </div>
            <p className="text-xs text-muted-foreground">
              Completed today
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Error Display */}
      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-red-800">
              <span>⚠️</span>
              <p>Failed to load conversations: {error.message}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Unified Chat Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Sidebar - Social Media Status & Controls */}
        <div className="lg:col-span-1 space-y-4">
          <SocialMediaWidget />
          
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

          {/* AI Test */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Bot className="w-4 h-4" />
                Test AI
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                placeholder="Test message..."
                value={chatMessage}
                onChange={(e) => setChatMessage(e.target.value)}
                rows={2}
                className="text-sm"
              />
              <Button 
                onClick={testSocialAIChat} 
                disabled={socialLoading || !chatMessage.trim()}
                size="sm"
                className="w-full"
              >
                {socialLoading ? 'Testing...' : 'Test AI'}
              </Button>
              {chatResponse && (
                <div className="p-2 bg-gray-50 rounded text-xs">
                  {chatResponse}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Main Chat Area - Unified Conversations */}
        <div className="lg:col-span-3">
          <Tabs defaultValue="all" className="space-y-4">
            <TabsList>
              <TabsTrigger value="all">All Conversations</TabsTrigger>
              <TabsTrigger value="chat">Chat Only</TabsTrigger>
              <TabsTrigger value="social">Social Only</TabsTrigger>
              <TabsTrigger value="analytics">Analytics</TabsTrigger>
              <TabsTrigger value="settings">Settings</TabsTrigger>
            </TabsList>

            <TabsContent value="all" className="space-y-4">
              <Card className="h-[600px]">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span>Unified Conversations</span>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                        <span>Chat</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                        <span>Social</span>
                      </div>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0 h-full">
                  <div className="grid grid-cols-1 md:grid-cols-2 h-full">
                    {/* Conversation List */}
                    <div className="border-r p-4 overflow-y-auto">
                      <div className="space-y-3">
                        {/* Chat Conversations */}
                        {conversations.map((conv) => (
                          <div key={`chat-${conv.id}`} className="flex items-center gap-3 p-3 border rounded-lg hover:bg-gray-50 cursor-pointer">
                            <div className="w-3 h-3 bg-blue-500 rounded-full flex-shrink-0"></div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <p className="font-medium text-sm truncate">Chat - {(conv as any).contact_name || 'Unknown'}</p>
                                <Badge variant={conv.status === 'open' ? 'default' : 'secondary'} className="text-xs">
                                  {conv.status}
                                </Badge>
                              </div>
                              <p className="text-xs text-gray-600 truncate">
                                {typeof conv.last_message === 'string' ? conv.last_message : 'No messages'}
                              </p>
                              <p className="text-xs text-gray-400">{new Date(conv.created_at).toLocaleTimeString()}</p>
                            </div>
                          </div>
                        ))}

                        {/* Social Media Conversations */}
                        {socialConversations.map((conv: any) => (
                          <div key={`social-${conv.id}`} className="flex items-center gap-3 p-3 border rounded-lg hover:bg-gray-50 cursor-pointer">
                            <div className="w-3 h-3 bg-green-500 rounded-full flex-shrink-0"></div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="text-lg">{getPlatformIcon(conv.platform)}</span>
                                  <p className="font-medium text-sm truncate">{conv.senderId}</p>
                                </div>
                                {conv.isComplaint && (
                                  <Badge variant="destructive" className="text-xs">Complaint</Badge>
                                )}
                              </div>
                              <p className="text-xs text-gray-600 truncate">{conv.lastMessage}</p>
                              <p className="text-xs text-gray-400">{new Date(conv.timestamp).toLocaleTimeString()}</p>
                            </div>
                          </div>
                        ))}

                        {/* Empty State */}
                        {conversations.length === 0 && socialConversations.length === 0 && (
                          <div className="text-center py-8 text-gray-500">
                            <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
                            <p>No conversations yet</p>
                            <p className="text-sm">Conversations from chat and social media will appear here</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Chat Interface */}
                    <div className="p-4">
                      <ChatwootIntegration 
                        tenantId={tenantId}
                        currentUserId={1}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="chat" className="space-y-4">
              <Card className="h-[600px]">
                <CardContent className="p-0 h-full">
                  <ChatwootIntegration 
                    tenantId={tenantId}
                    currentUserId={1}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="social" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Social Media Conversations</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {socialConversations.length === 0 ? (
                      <div className="text-center py-8 text-gray-500">
                        <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p>No social media conversations yet</p>
                      </div>
                    ) : (
                      socialConversations.map((conv: any) => (
                        <div key={conv.id} className="flex items-center justify-between p-4 border rounded-lg">
                          <div className="flex items-center space-x-3">
                            <div className="text-2xl">{getPlatformIcon(conv.platform)}</div>
                            <div>
                              <p className="font-medium">{conv.senderId}</p>
                              <p className="text-sm text-gray-600">{conv.lastMessage}</p>
                            </div>
                          </div>
                          <Button size="sm" variant="outline">View</Button>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="analytics" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Response Times</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analyticsLoading ? (
                    <div className="text-center py-4 text-gray-500">Loading analytics...</div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">Average First Response</span>
                        <span className="font-medium">{chatAnalytics.avgFirstResponse}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">Average Resolution Time</span>
                        <span className="font-medium">{chatAnalytics.avgResolutionTime}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">Customer Satisfaction</span>
                        <span className="font-medium">{chatAnalytics.customerSatisfaction}</span>
                      </div>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Volume Trends</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analyticsLoading ? (
                    <div className="text-center py-4 text-gray-500">Loading trends...</div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">Today</span>
                        <span className="font-medium">{chatAnalytics.todayConversations} conversations</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">This Week</span>
                        <span className="font-medium">{chatAnalytics.weekConversations} conversations</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">This Month</span>
                        <span className="font-medium">{chatAnalytics.monthConversations} conversations</span>
                      </div>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle>Agent Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analyticsLoading ? (
                    <div className="text-center py-4 text-gray-500">Loading agent data...</div>
                  ) : chatAnalytics.agents.length > 0 ? (
                    chatAnalytics.agents.map((agent, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                        <div className="flex items-center gap-3">
                          <span>👤</span>
                          <div>
                            <p className="font-medium">{agent.name}</p>
                            <p className="text-sm text-gray-600 capitalize">{agent.status}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">{agent.conversations} conversations</p>
                          <p className="text-sm text-gray-600">{agent.rating}/5 rating</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-4 text-gray-500">No agent data available</div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="settings" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Brain className="w-5 h-5 text-purple-600" />
                  Gemini AI Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-medium">Auto Reply</span>
                    <p className="text-xs text-gray-600">AI responds automatically</p>
                  </div>
                  <Switch />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-medium">Reply Suggestions</span>
                    <p className="text-xs text-gray-600">Show AI suggestions to agents</p>
                  </div>
                  <Switch defaultChecked />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-medium">Sentiment Analysis</span>
                    <p className="text-xs text-gray-600">Analyze customer emotions</p>
                  </div>
                  <Switch defaultChecked />
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-medium">Conversation Summaries</span>
                    <p className="text-xs text-gray-600">Generate AI summaries</p>
                  </div>
                  <Switch defaultChecked />
                </div>
                
                <Button className="w-full">
                  <Zap className="w-4 h-4 mr-2" />
                  Test AI Connection
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Chat Widget Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Widget Color</label>
                  <input 
                    type="color" 
                    defaultValue="#3B82F6" 
                    className="w-full h-10 rounded border"
                    title="Select widget color"
                    aria-label="Widget color picker"
                  />
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium">Welcome Message</label>
                  <textarea 
                    className="w-full p-2 border rounded"
                    rows={3}
                    defaultValue="Hi! How can we help you today?"
                    title="Welcome message for chat widget"
                    aria-label="Welcome message"
                    placeholder="Enter welcome message..."
                  />
                </div>
                
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="auto-assign" defaultChecked />
                  <label htmlFor="auto-assign" className="text-sm">
                    Auto-assign conversations
                  </label>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Notification Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="email-notifications" defaultChecked />
                  <label htmlFor="email-notifications" className="text-sm">
                    Email notifications for new messages
                  </label>
                </div>
                
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="browser-notifications" defaultChecked />
                  <label htmlFor="browser-notifications" className="text-sm">
                    Browser push notifications
                  </label>
                </div>
                
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="sound-notifications" />
                  <label htmlFor="sound-notifications" className="text-sm">
                    Sound notifications
                  </label>
                </div>
                
                <Button className="w-full mt-4">
                  Save Settings
                </Button>
              </CardContent>
            </Card>

            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle>Integration Status</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-green-50 rounded border border-green-200">
                    <div className="flex items-center gap-3">
                      <span className="text-green-600">✅</span>
                      <div>
                        <p className="font-medium">Chatwoot Backend</p>
                        <p className="text-sm text-gray-600">Connected and operational</p>
                      </div>
                    </div>
                    <span className="text-green-600 font-medium">Active</span>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-blue-50 rounded border border-blue-200">
                    <div className="flex items-center gap-3">
                      <span className="text-blue-600">🔄</span>
                      <div>
                        <p className="font-medium">Real-time Events</p>
                        <p className="text-sm text-gray-600">WebSocket connection for live updates</p>
                      </div>
                    </div>
                    <span className={`font-medium ${isConnected ? 'text-green-600' : 'text-red-600'}`}>
                      {isConnected ? 'Connected' : 'Disconnected'}
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded border border-gray-200">
                    <div className="flex items-center gap-3">
                      <span className="text-gray-600">🏢</span>
                      <div>
                        <p className="font-medium">Multi-tenant Support</p>
                        <p className="text-sm text-gray-600">Tenant ID: {tenantId}</p>
                      </div>
                    </div>
                    <span className="text-green-600 font-medium">Enabled</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};

export default Chat;
