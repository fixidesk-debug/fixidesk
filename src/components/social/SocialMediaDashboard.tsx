import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MessageSquare, Bot, AlertTriangle, Users, Settings, Send } from 'lucide-react';

interface PlatformStatus {
  connected: boolean;
  configured: boolean;
}

interface SocialPlatforms {
  facebook: PlatformStatus;
  instagram: PlatformStatus;
  twitter: PlatformStatus;
  whatsapp: PlatformStatus;
  ai: PlatformStatus;
}

interface Complaint {
  id: string;
  platform: string;
  senderId: string;
  originalMessage: string;
  aiResponse: string;
  timestamp: string;
  confidence: number;
  status: 'open' | 'in_progress' | 'resolved';
}

interface Conversation {
  id: string;
  platform: string;
  senderId: string;
  lastMessage: string;
  timestamp: string;
  isComplaint: boolean;
}

export default function SocialMediaDashboard() {
  const [platforms, setPlatforms] = useState<SocialPlatforms>({
    facebook: { connected: false, configured: false },
    instagram: { connected: false, configured: false },
    twitter: { connected: false, configured: false },
    whatsapp: { connected: false, configured: false },
    ai: { connected: false, configured: false }
  });
  
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [chatMessage, setChatMessage] = useState('');
  const [chatResponse, setChatResponse] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Fetch platform status
  useEffect(() => {
    fetchPlatformStatus();
  }, []);

  const fetchPlatformStatus = async () => {
    try {
      const response = await fetch('/api/social/status', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setPlatforms(data.platforms);
      }
    } catch (error) {
      console.error('Failed to fetch platform status:', error);
    }
  };

  const testAIChat = async () => {
    if (!chatMessage.trim()) return;
    
    setIsLoading(true);
    try {
      const response = await fetch('/api/social/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        },
        body: JSON.stringify({
          message: chatMessage,
          context: { source: 'dashboard_test' }
        })
      });

      if (response.ok) {
        const data = await response.json();
        setChatResponse(data.response);
        if (data.isComplaint) {
          alert('⚠️ Complaint detected! This message has been logged for review.');
        }
      }
    } catch (error) {
      console.error('AI chat error:', error);
      setChatResponse('Error: Failed to get AI response');
    } finally {
      setIsLoading(false);
    }
  };

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'facebook': return '📘';
      case 'instagram': return '📷';
      case 'twitter': return '🐦';
      case 'whatsapp': return '💬';
      default: return '💬';
    }
  };

  const getStatusBadge = (status: PlatformStatus) => {
    if (status.connected && status.configured) {
      return <Badge className="bg-green-500">Connected</Badge>;
    } else if (status.connected) {
      return <Badge className="bg-yellow-500">Partial</Badge>;
    } else {
      return <Badge className="bg-red-500">Disconnected</Badge>;
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Social Media Integration</h1>
          <p className="text-gray-600">Manage your social media chatbots and customer interactions</p>
        </div>
        <Button onClick={fetchPlatformStatus}>
          <Settings className="w-4 h-4 mr-2" />
          Refresh Status
        </Button>
      </div>

      {/* Platform Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {Object.entries(platforms).map(([platform, status]) => (
          <Card key={platform}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium capitalize">
                {getPlatformIcon(platform)} {platform}
              </CardTitle>
              {getStatusBadge(status)}
            </CardHeader>
            <CardContent>
              <div className="text-xs text-gray-600">
                {status.connected ? 'API Connected' : 'Not Connected'}
                {status.configured && status.connected && ' • Fully Configured'}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="chat" className="space-y-4">
        <TabsList>
          <TabsTrigger value="chat">
            <Bot className="w-4 h-4 mr-2" />
            AI Chat Test
          </TabsTrigger>
          <TabsTrigger value="conversations">
            <MessageSquare className="w-4 h-4 mr-2" />
            Conversations
          </TabsTrigger>
          <TabsTrigger value="complaints">
            <AlertTriangle className="w-4 h-4 mr-2" />
            Complaints
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings className="w-4 h-4 mr-2" />
            Settings
          </TabsTrigger>
        </TabsList>

        {/* AI Chat Test Tab */}
        <TabsContent value="chat">
          <Card>
            <CardHeader>
              <CardTitle>Test AI Chatbot</CardTitle>
              <CardDescription>
                Test your AI chatbot responses and complaint detection
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Test Message</label>
                <Textarea
                  placeholder="Type a customer message to test the AI response..."
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  rows={3}
                />
              </div>
              
              <Button 
                onClick={testAIChat} 
                disabled={isLoading || !chatMessage.trim()}
                className="w-full"
              >
                <Send className="w-4 h-4 mr-2" />
                {isLoading ? 'Generating Response...' : 'Test AI Response'}
              </Button>

              {chatResponse && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">AI Response</label>
                  <div className="p-4 bg-gray-50 rounded-lg border">
                    <p className="text-sm">{chatResponse}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Conversations Tab */}
        <TabsContent value="conversations">
          <Card>
            <CardHeader>
              <CardTitle>Recent Conversations</CardTitle>
              <CardDescription>
                View and manage customer conversations across all platforms
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {conversations.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No conversations yet</p>
                    <p className="text-sm">Conversations will appear here when customers message your social media accounts</p>
                  </div>
                ) : (
                  conversations.map((conv) => (
                    <div key={conv.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className="text-2xl">{getPlatformIcon(conv.platform)}</div>
                        <div>
                          <p className="font-medium">{conv.senderId}</p>
                          <p className="text-sm text-gray-600">{conv.lastMessage}</p>
                          <p className="text-xs text-gray-400">{new Date(conv.timestamp).toLocaleString()}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {conv.isComplaint && (
                          <Badge variant="destructive">Complaint</Badge>
                        )}
                        <Button size="sm" variant="outline">View</Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Complaints Tab */}
        <TabsContent value="complaints">
          <Card>
            <CardHeader>
              <CardTitle>Customer Complaints</CardTitle>
              <CardDescription>
                Monitor and manage customer complaints detected by AI
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {complaints.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <AlertTriangle className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No complaints detected</p>
                    <p className="text-sm">AI-detected complaints will appear here for review</p>
                  </div>
                ) : (
                  complaints.map((complaint) => (
                    <div key={complaint.id} className="p-4 border rounded-lg space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="text-2xl">{getPlatformIcon(complaint.platform)}</span>
                          <span className="font-medium">{complaint.senderId}</span>
                          <Badge variant={complaint.status === 'open' ? 'destructive' : 'default'}>
                            {complaint.status}
                          </Badge>
                        </div>
                        <span className="text-sm text-gray-500">
                          Confidence: {Math.round(complaint.confidence * 100)}%
                        </span>
                      </div>
                      
                      <div className="space-y-2">
                        <div>
                          <p className="text-sm font-medium">Original Message:</p>
                          <p className="text-sm text-gray-700 bg-red-50 p-2 rounded">
                            {complaint.originalMessage}
                          </p>
                        </div>
                        
                        <div>
                          <p className="text-sm font-medium">AI Response:</p>
                          <p className="text-sm text-gray-700 bg-blue-50 p-2 rounded">
                            {complaint.aiResponse}
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex space-x-2">
                        <Button size="sm" variant="outline">Assign</Button>
                        <Button size="sm" variant="outline">Escalate</Button>
                        <Button size="sm">Mark Resolved</Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Platform Configuration */}
            <Card>
              <CardHeader>
                <CardTitle>Platform Configuration</CardTitle>
                <CardDescription>
                  Configure your social media platform integrations
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Facebook Page Access Token</label>
                  <Input type="password" placeholder="Enter your Facebook page access token" />
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium">Instagram Business Account ID</label>
                  <Input placeholder="Enter your Instagram business account ID" />
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium">Twitter Bearer Token</label>
                  <Input type="password" placeholder="Enter your Twitter bearer token" />
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium">WhatsApp Access Token</label>
                  <Input type="password" placeholder="Enter your WhatsApp access token" />
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium">WhatsApp Phone Number ID</label>
                  <Input placeholder="Enter your WhatsApp phone number ID" />
                </div>
                
                <Button className="w-full">Save Configuration</Button>
              </CardContent>
            </Card>

            {/* AI Configuration */}
            <Card>
              <CardHeader>
                <CardTitle>AI Configuration</CardTitle>
                <CardDescription>
                  Configure your AI chatbot settings
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Gemini API Key</label>
                  <Input type="password" placeholder="Enter your Gemini API key" />
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium">Complaint Detection Threshold</label>
                  <Input type="number" min="0" max="1" step="0.1" defaultValue="0.8" />
                  <p className="text-xs text-gray-500">
                    Confidence threshold for complaint detection (0.0 - 1.0)
                  </p>
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium">Auto-Response Enabled</label>
                  <div className="flex items-center space-x-2">
                    <input 
                      type="checkbox" 
                      defaultChecked 
                      id="auto-response-enabled"
                      aria-label="Enable automatic AI responses"
                    />
                    <label htmlFor="auto-response-enabled" className="text-sm">Enable automatic AI responses</label>
                  </div>
                </div>
                
                <Button className="w-full">Save AI Settings</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
