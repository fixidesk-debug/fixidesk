import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Users, 
  Phone, 
  MessageSquare, 
  Mail, 
  TrendingUp,
  Calendar,
  Search,
  Filter,
  Plus,
  MoreHorizontal,
  PhoneCall,
  Send,
  Eye,
  Edit,
  Star,
  Clock,
  CheckCircle,
  AlertCircle,
  Target,
  BarChart3
} from 'lucide-react';
import VoiceCallManager from '@/components/calling/VoiceCallManager';
import InboundCallHandler from '@/components/calling/InboundCallHandler';
import AIChatWidget from '@/components/ai-chat/AIChatWidget';

interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  status: 'lead' | 'prospect' | 'customer' | 'churned';
  value: number;
  lastContact: string;
  nextAction: string;
  tags: string[];
  interactions: Interaction[];
}

interface Interaction {
  id: string;
  type: 'call' | 'email' | 'chat' | 'meeting';
  direction: 'inbound' | 'outbound';
  timestamp: string;
  duration?: number;
  summary: string;
  outcome: string;
  nextAction?: string;
}

interface Campaign {
  id: string;
  name: string;
  type: 'email' | 'sms' | 'call' | 'social';
  status: 'active' | 'paused' | 'completed';
  sent: number;
  opened: number;
  clicked: number;
  converted: number;
  startDate: string;
  endDate?: string;
}

interface UnifiedDashboardProps {
  tenantId: string;
}

const UnifiedDashboard: React.FC<UnifiedDashboardProps> = ({ tenantId }) => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCallManager, setShowCallManager] = useState(false);
  const [showAIChat, setShowAIChat] = useState(false);
  const [incomingCall, setIncomingCall] = useState<any>(null);

  useEffect(() => {
    loadDashboardData();
    
    // Simulate incoming call
    const callInterval = setInterval(() => {
      if (Math.random() > 0.98) { // 2% chance every second
        setIncomingCall({
          id: `call_${Date.now()}`,
          customerName: 'John Doe',
          customerPhone: '+1234567890',
          customerAvatar: null
        });
      }
    }, 1000);

    return () => clearInterval(callInterval);
  }, [tenantId]);

  const loadDashboardData = async () => {
    // Mock data - in production, fetch from APIs
    setCustomers([
      {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+1234567890',
        company: 'Acme Corp',
        status: 'prospect',
        value: 15000,
        lastContact: '2024-01-09T10:30:00Z',
        nextAction: 'Follow-up call scheduled',
        tags: ['hot-lead', 'enterprise'],
        interactions: [
          {
            id: '1',
            type: 'call',
            direction: 'outbound',
            timestamp: '2024-01-09T10:30:00Z',
            duration: 15,
            summary: 'Discussed product features and pricing',
            outcome: 'Interested, requested demo',
            nextAction: 'Schedule demo'
          },
          {
            id: '2',
            type: 'email',
            direction: 'outbound',
            timestamp: '2024-01-08T14:20:00Z',
            summary: 'Sent product brochure and case studies',
            outcome: 'Opened and clicked links'
          }
        ]
      },
      {
        id: '2',
        name: 'Sarah Johnson',
        email: 'sarah@techstart.io',
        phone: '+1987654321',
        company: 'TechStart',
        status: 'customer',
        value: 25000,
        lastContact: '2024-01-08T16:45:00Z',
        nextAction: 'Quarterly check-in',
        tags: ['customer', 'satisfied'],
        interactions: [
          {
            id: '3',
            type: 'chat',
            direction: 'inbound',
            timestamp: '2024-01-08T16:45:00Z',
            summary: 'Support question about integration',
            outcome: 'Resolved successfully'
          }
        ]
      }
    ]);

    setCampaigns([
      {
        id: '1',
        name: 'Q1 Product Launch',
        type: 'email',
        status: 'active',
        sent: 1250,
        opened: 425,
        clicked: 89,
        converted: 12,
        startDate: '2024-01-01T00:00:00Z'
      },
      {
        id: '2',
        name: 'Cold Outreach - Enterprise',
        type: 'call',
        status: 'active',
        sent: 200,
        opened: 0,
        clicked: 0,
        converted: 8,
        startDate: '2024-01-05T00:00:00Z'
      }
    ]);
  };

  const initiateCall = (customer: Customer) => {
    setSelectedCustomer(customer);
    setShowCallManager(true);
  };

  const sendEmail = (customer: Customer) => {
    // Integrate with email system
    console.log('Sending email to:', customer.email);
  };

  const startChat = (customer: Customer) => {
    setSelectedCustomer(customer);
    setShowAIChat(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'lead': return 'bg-blue-100 text-blue-800';
      case 'prospect': return 'bg-yellow-100 text-yellow-800';
      case 'customer': return 'bg-green-100 text-green-800';
      case 'churned': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getInteractionIcon = (type: string) => {
    switch (type) {
      case 'call': return <Phone className="h-4 w-4" />;
      case 'email': return <Mail className="h-4 w-4" />;
      case 'chat': return <MessageSquare className="h-4 w-4" />;
      case 'meeting': return <Calendar className="h-4 w-4" />;
      default: return <MessageSquare className="h-4 w-4" />;
    }
  };

  const filteredCustomers = customers.filter(customer =>
    customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    customer.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    customer.company.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">FixiDesk Unified Dashboard</h1>
            <p className="text-gray-600 mt-2">
              Seamlessly manage CRM, marketing, chat, and voice calls in one place
            </p>
          </div>
          <div className="flex gap-3">
            <Button onClick={() => setShowAIChat(true)}>
              <MessageSquare className="h-4 w-4 mr-2" />
              AI Assistant
            </Button>
            <Button variant="outline">
              <Plus className="h-4 w-4 mr-2" />
              Add Customer
            </Button>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Customers</p>
                  <p className="text-2xl font-bold text-gray-900">2,847</p>
                </div>
                <Users className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Calls Today</p>
                  <p className="text-2xl font-bold text-gray-900">47</p>
                </div>
                <Phone className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Active Campaigns</p>
                  <p className="text-2xl font-bold text-gray-900">12</p>
                </div>
                <Target className="h-8 w-8 text-purple-600" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Revenue This Month</p>
                  <p className="text-2xl font-bold text-gray-900">$124K</p>
                </div>
                <TrendingUp className="h-8 w-8 text-orange-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="customers">Customers</TabsTrigger>
            <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Recent Activities */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Recent Activities</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-80">
                    <div className="space-y-4">
                      {customers.flatMap(customer => 
                        customer.interactions.map(interaction => (
                          <div key={interaction.id} className="flex items-start gap-3 p-3 border rounded-lg">
                            <div className="p-2 bg-gray-100 rounded-full">
                              {getInteractionIcon(interaction.type)}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center justify-between">
                                <p className="font-medium">{customer.name}</p>
                                <span className="text-xs text-gray-500">
                                  {new Date(interaction.timestamp).toLocaleTimeString()}
                                </span>
                              </div>
                              <p className="text-sm text-gray-600">{interaction.summary}</p>
                              <Badge variant="secondary" className="mt-1">
                                {interaction.outcome}
                              </Badge>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              {/* Quick Actions */}
              <Card>
                <CardHeader>
                  <CardTitle>Quick Actions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Button className="w-full justify-start" onClick={() => setShowCallManager(true)}>
                    <PhoneCall className="h-4 w-4 mr-2" />
                    Make a Call
                  </Button>
                  <Button variant="outline" className="w-full justify-start">
                    <Send className="h-4 w-4 mr-2" />
                    Send Campaign
                  </Button>
                  <Button variant="outline" className="w-full justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Lead
                  </Button>
                  <Button variant="outline" className="w-full justify-start">
                    <BarChart3 className="h-4 w-4 mr-2" />
                    View Reports
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="customers">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Customer Management</CardTitle>
                  <div className="flex gap-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search customers..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button variant="outline" size="sm">
                      <Filter className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {filteredCustomers.map((customer) => (
                    <div key={customer.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                      <div className="flex items-center gap-4">
                        <Avatar>
                          <AvatarFallback>{customer.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-medium">{customer.name}</h3>
                            <Badge className={getStatusColor(customer.status)}>
                              {customer.status}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600">{customer.email} • {customer.company}</p>
                          <div className="flex items-center gap-4 mt-1">
                            <span className="text-sm text-gray-500">Value: ${customer.value.toLocaleString()}</span>
                            <span className="text-sm text-gray-500">
                              Last contact: {new Date(customer.lastContact).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => initiateCall(customer)}
                        >
                          <Phone className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => sendEmail(customer)}
                        >
                          <Mail className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => startChat(customer)}
                        >
                          <MessageSquare className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="campaigns">
            <Card>
              <CardHeader>
                <CardTitle>Marketing Campaigns</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {campaigns.map((campaign) => (
                    <div key={campaign.id} className="p-4 border rounded-lg">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <h3 className="font-medium">{campaign.name}</h3>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant={campaign.status === 'active' ? 'default' : 'secondary'}>
                              {campaign.status}
                            </Badge>
                            <Badge variant="outline">{campaign.type}</Badge>
                          </div>
                        </div>
                        <Button variant="outline" size="sm">
                          <Eye className="h-4 w-4 mr-2" />
                          View Details
                        </Button>
                      </div>
                      <div className="grid grid-cols-4 gap-4 text-sm">
                        <div>
                          <p className="text-gray-500">Sent</p>
                          <p className="font-medium">{campaign.sent.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Opened</p>
                          <p className="font-medium">{campaign.opened.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Clicked</p>
                          <p className="font-medium">{campaign.clicked.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Converted</p>
                          <p className="font-medium">{campaign.converted.toLocaleString()}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Performance Metrics</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <span>Call Success Rate</span>
                      <span className="font-semibold text-green-600">87%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Email Open Rate</span>
                      <span className="font-semibold text-blue-600">34%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Chat Resolution Rate</span>
                      <span className="font-semibold text-purple-600">92%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Lead Conversion Rate</span>
                      <span className="font-semibold text-orange-600">12%</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Revenue Tracking</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <span>This Month</span>
                      <span className="font-semibold">$124,000</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Last Month</span>
                      <span className="font-semibold">$98,500</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Growth</span>
                      <span className="font-semibold text-green-600">+25.9%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Pipeline Value</span>
                      <span className="font-semibold">$450,000</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        {/* Voice Call Manager */}
        {showCallManager && selectedCustomer && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-96">
              <VoiceCallManager
                tenantId={tenantId}
                customerId={selectedCustomer.id}
                customerName={selectedCustomer.name}
                customerPhone={selectedCustomer.phone}
                onCallEnd={() => {
                  setShowCallManager(false);
                  setSelectedCustomer(null);
                }}
              />
            </div>
          </div>
        )}

        {/* Incoming Call Handler */}
        {incomingCall && (
          <InboundCallHandler
            call={incomingCall}
            onAccept={() => setIncomingCall(null)}
            onReject={() => setIncomingCall(null)}
            onTransferToAI={() => setIncomingCall(null)}
          />
        )}

        {/* AI Chat Widget */}
        {showAIChat && (
          <AIChatWidget
            tenantId={tenantId}
            customerId={selectedCustomer?.id}
            onClose={() => {
              setShowAIChat(false);
              setSelectedCustomer(null);
            }}
          />
        )}
      </div>
    </div>
  );
};

export default UnifiedDashboard;
