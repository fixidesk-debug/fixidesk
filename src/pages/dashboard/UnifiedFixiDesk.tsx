import React, { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  LayoutDashboard, 
  Users, 
  Phone, 
  MessageSquare, 
  Mail, 
  Target,
  BarChart3,
  Settings,
  Workflow,
  Bell,
  Search,
  Plus
} from 'lucide-react';

// Import all dashboard components
import UnifiedDashboard from '@/components/unified-dashboard/UnifiedDashboard';
import CustomerInteractionTimeline from '@/components/unified-dashboard/CustomerInteractionTimeline';
import IntegratedWorkflow from '@/components/unified-dashboard/IntegratedWorkflow';
import CrossModuleNotifications from '@/components/unified-dashboard/CrossModuleNotifications';
import CallDashboard from '@/components/calling/CallDashboard';
import AIChatWidget from '@/components/ai-chat/AIChatWidget';
import KnowledgeBaseUpload from '@/components/knowledge-base/KnowledgeBaseUpload';

// Import existing CRM components
import { MarketingAPI } from '@/services/marketingApi';
import { supabase } from '@/integrations/supabase/client';

interface UnifiedFixiDeskProps {
  tenantId?: string;
}

const UnifiedFixiDesk: React.FC<UnifiedFixiDeskProps> = ({ 
  tenantId = 'tenant_demo' 
}) => {
  const [activeModule, setActiveModule] = useState('dashboard');
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  const [showAIChat, setShowAIChat] = useState(false);
  const [showNotifications, setShowNotifications] = useState(true);
  const [quickStats, setQuickStats] = useState({
    totalCustomers: 0,
    activeCalls: 0,
    unreadChats: 0,
    campaignsRunning: 0,
    todayRevenue: 0
  });

  useEffect(() => {
    loadQuickStats();
  }, [tenantId]);

  const loadQuickStats = async () => {
    try {
      // In production, fetch real stats from APIs
      setQuickStats({
        totalCustomers: 2847,
        activeCalls: 3,
        unreadChats: 12,
        campaignsRunning: 8,
        todayRevenue: 15420
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const handleNotificationAction = (notificationId: string, action: string) => {
    console.log('Notification action:', { notificationId, action });
    
    switch (action) {
      case 'call_back':
      case 'call_lead':
        setActiveModule('voice');
        break;
      case 'take_chat':
        setShowAIChat(true);
        break;
      case 'view_campaign':
        setActiveModule('marketing');
        break;
      case 'view_history':
        setActiveModule('customers');
        break;
      default:
        console.log('Unknown action:', action);
    }
  };

  const moduleConfig = [
    {
      id: 'dashboard',
      label: 'Overview',
      icon: <LayoutDashboard className="h-4 w-4" />,
      component: <UnifiedDashboard tenantId={tenantId} />
    },
    {
      id: 'customers',
      label: 'Customers',
      icon: <Users className="h-4 w-4" />,
      component: selectedCustomer ? (
        <CustomerInteractionTimeline 
          customerId={selectedCustomer} 
          tenantId={tenantId}
          onAddInteraction={(interaction) => console.log('New interaction:', interaction)}
        />
      ) : (
        <UnifiedDashboard tenantId={tenantId} />
      )
    },
    {
      id: 'voice',
      label: 'Voice & Calls',
      icon: <Phone className="h-4 w-4" />,
      badge: quickStats.activeCalls > 0 ? quickStats.activeCalls : undefined,
      component: <CallDashboard tenantId={tenantId} />
    },
    {
      id: 'chat',
      label: 'AI Chat',
      icon: <MessageSquare className="h-4 w-4" />,
      badge: quickStats.unreadChats > 0 ? quickStats.unreadChats : undefined,
      component: (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>AI Chat Management</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-semibold mb-4">Active Conversations</h3>
                  <div className="space-y-3">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="p-3 border rounded-lg">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">Customer {i}</span>
                          <Badge variant="outline">Active</Badge>
                        </div>
                        <p className="text-sm text-gray-600 mt-1">Last message 2 minutes ago</p>
                      </div>
                    ))}
                  </div>
                </div>
                <KnowledgeBaseUpload tenantId={tenantId} />
              </div>
            </CardContent>
          </Card>
        </div>
      )
    },
    {
      id: 'marketing',
      label: 'Marketing',
      icon: <Mail className="h-4 w-4" />,
      component: (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Marketing Campaigns</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div>
                  <h3 className="font-semibold mb-4">Active Campaigns</h3>
                  <div className="text-2xl font-bold text-blue-600">{quickStats.campaignsRunning}</div>
                </div>
                <div>
                  <h3 className="font-semibold mb-4">Email Open Rate</h3>
                  <div className="text-2xl font-bold text-green-600">34.2%</div>
                </div>
                <div>
                  <h3 className="font-semibold mb-4">Conversion Rate</h3>
                  <div className="text-2xl font-bold text-purple-600">12.8%</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )
    },
    {
      id: 'workflows',
      label: 'Workflows',
      icon: <Workflow className="h-4 w-4" />,
      component: <IntegratedWorkflow tenantId={tenantId} />
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: <BarChart3 className="h-4 w-4" />,
      component: (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Revenue</p>
                    <p className="text-2xl font-bold text-gray-900">${quickStats.todayRevenue.toLocaleString()}</p>
                  </div>
                  <Target className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Conversion Rate</p>
                    <p className="text-2xl font-bold text-gray-900">12.8%</p>
                  </div>
                  <BarChart3 className="h-8 w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Customer Satisfaction</p>
                    <p className="text-2xl font-bold text-gray-900">4.7/5</p>
                  </div>
                  <Users className="h-8 w-8 text-purple-600" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Response Time</p>
                    <p className="text-2xl font-bold text-gray-900">1.2m</p>
                  </div>
                  <MessageSquare className="h-8 w-8 text-orange-600" />
                </div>
              </CardContent>
            </Card>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Channel Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span>Voice Calls</span>
                    <span className="font-semibold">87% success rate</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Email Campaigns</span>
                    <span className="font-semibold">34% open rate</span>
                  </div>
                  <div className="flex justify-between">
                    <span>AI Chat</span>
                    <span className="font-semibold">92% resolution</span>
                  </div>
                  <div className="flex justify-between">
                    <span>SMS Outreach</span>
                    <span className="font-semibold">45% response rate</span>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>Integration Health</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span>Twilio Voice</span>
                    <Badge variant="default">Connected</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Gemini AI</span>
                    <Badge variant="default">Connected</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Email Service</span>
                    <Badge variant="default">Connected</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>CRM Sync</span>
                    <Badge variant="default">Connected</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )
    }
  ];

  const activeModuleConfig = moduleConfig.find(m => m.id === activeModule);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-30">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h1 className="text-2xl font-bold text-gray-900">FixiDesk</h1>
              <Badge variant="outline">Unified Platform</Badge>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm">
                <Search className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm">
                <Settings className="h-4 w-4" />
              </Button>
              <Button onClick={() => setShowAIChat(true)}>
                <MessageSquare className="h-4 w-4 mr-2" />
                AI Assistant
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-6 py-6">
        <Tabs value={activeModule} onValueChange={setActiveModule}>
          <TabsList className="grid grid-cols-7 w-full mb-6">
            {moduleConfig.map((module) => (
              <TabsTrigger 
                key={module.id} 
                value={module.id}
                className="flex items-center gap-2 relative"
              >
                {module.icon}
                <span className="hidden sm:inline">{module.label}</span>
                {module.badge && (
                  <Badge className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center text-xs">
                    {module.badge}
                  </Badge>
                )}
              </TabsTrigger>
            ))}
          </TabsList>

          {moduleConfig.map((module) => (
            <TabsContent key={module.id} value={module.id} className="mt-0">
              {module.component}
            </TabsContent>
          ))}
        </Tabs>
      </div>

      {/* Cross-Module Notifications */}
      {showNotifications && (
        <CrossModuleNotifications
          tenantId={tenantId}
          onNotificationAction={handleNotificationAction}
        />
      )}

      {/* AI Chat Widget */}
      {showAIChat && (
        <AIChatWidget
          tenantId={tenantId}
          customerId={selectedCustomer || undefined}
          onClose={() => setShowAIChat(false)}
        />
      )}
    </div>
  );
};

export default UnifiedFixiDesk;
