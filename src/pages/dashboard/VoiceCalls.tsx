import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Phone, Settings, BarChart3, Users } from 'lucide-react';
import CallDashboard from '@/components/calling/CallDashboard';
import AIChatWidget from '@/components/ai-chat/AIChatWidget';
import KnowledgeBaseUpload from '@/components/knowledge-base/KnowledgeBaseUpload';

const VoiceCallsPage: React.FC = () => {
  const [showAIChat, setShowAIChat] = useState(false);
  const [isChatMinimized, setIsChatMinimized] = useState(false);
  
  // Mock tenant ID - in production, get from auth context
  const tenantId = 'tenant_123';

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Voice & AI Management</h1>
            <p className="text-gray-600 mt-2">
              Manage voice calls, AI chat, and knowledge base for your customer support
            </p>
          </div>
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={() => setShowAIChat(!showAIChat)}
            >
              AI Assistant
            </Button>
          </div>
        </div>

        <Tabs defaultValue="calls" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="calls" className="flex items-center gap-2">
              <Phone className="h-4 w-4" />
              Voice Calls
            </TabsTrigger>
            <TabsTrigger value="knowledge" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Knowledge Base
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Analytics
            </TabsTrigger>
          </TabsList>

          <TabsContent value="calls">
            <CallDashboard tenantId={tenantId} />
          </TabsContent>

          <TabsContent value="knowledge">
            <KnowledgeBaseUpload 
              tenantId={tenantId}
              onUploadComplete={(files) => {
                console.log('Knowledge base updated with:', files);
              }}
            />
          </TabsContent>

          <TabsContent value="analytics">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Call Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <span>Total Calls Today</span>
                      <span className="font-semibold">47</span>
                    </div>
                    <div className="flex justify-between">
                      <span>AI Resolution Rate</span>
                      <span className="font-semibold text-green-600">89%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Avg Call Duration</span>
                      <span className="font-semibold">3:24</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Customer Satisfaction</span>
                      <span className="font-semibold text-blue-600">4.7/5</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>AI Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <span>Knowledge Base Queries</span>
                      <span className="font-semibold">156</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Successful Resolutions</span>
                      <span className="font-semibold text-green-600">142</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Escalation Rate</span>
                      <span className="font-semibold text-yellow-600">11%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Response Accuracy</span>
                      <span className="font-semibold text-blue-600">94.2%</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        {/* AI Chat Widget */}
        {showAIChat && (
          <AIChatWidget
            tenantId={tenantId}
            isMinimized={isChatMinimized}
            onToggleMinimize={() => setIsChatMinimized(!isChatMinimized)}
            onClose={() => setShowAIChat(false)}
          />
        )}
      </div>
    </div>
  );
};

export default VoiceCallsPage;
