import React, { useState, useEffect, useCallback } from 'react';
import { useWebSocket } from '@/services/WebSocketService';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { 
  Settings, 
  Activity, 
  CheckCircle, 
  XCircle, 
  RefreshCw, 
  ExternalLink,
  Wifi,
  WifiOff,
  Clock
} from 'lucide-react';
import { toast } from 'sonner';

interface ServiceConfig {
  id: string;
  name: string;
  type: 'chatwoot' | 'espocrm' | 'mautic';
  status: 'active' | 'inactive' | 'error' | 'configuring';
  url: string;
  apiKey?: string;
  username?: string;
  password?: string;
  enabled: boolean;
  lastSync?: string;
  health?: {
    status: string;
    responseTime: number;
    uptime: number;
    version?: string;
  };
  stats?: {
    totalRecords: number;
    activeUsers: number;
    dailyActivity: number;
  };
}

interface ServiceStats {
  chatwoot: {
    conversations: number;
    agents: number;
    avgResponseTime: number;
    satisfaction: number;
  };
  espocrm: {
    accounts: number;
    contacts: number;
    opportunities: number;
    revenue: number;
  };
  mautic: {
    contacts: number;
    campaigns: number;
    emails: number;
    openRate: number;
  };
}

const ServiceManagementDashboard: React.FC = () => {
  const [services, setServices] = useState<ServiceConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedService, setSelectedService] = useState<ServiceConfig | null>(null);
  const [configDialogOpen, setConfigDialogOpen] = useState(false);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [lastUpdate, setLastUpdate] = useState<string>('');
  const [configForm, setConfigForm] = useState<any>({});
  const [testingConnection, setTestingConnection] = useState(false);

  const webSocket = useWebSocket();

  // Fetch services configuration
  const fetchServices = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/services/config');
      const data = await response.json();
      setServices(data.services || []);
    } catch (error) {
      console.error('Failed to load services:', error);
      toast.error('Failed to load services configuration');
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch dashboard stats
  const fetchDashboardData = useCallback(async () => {
    try {
      const response = await fetch('/api/services/dashboard');
      const data = await response.json();
      setDashboardData(data);
    } catch (error) {
      console.error('Failed to load dashboard stats:', error);
    }
  }, []);

  // Test service connection
  const testConnection = async (service: ServiceConfig) => {
    try {
      setTestingConnection(true);
      const response = await fetch(`/api/services/${service.type}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: service.url,
          apiKey: service.apiKey,
          username: service.username,
          password: service.password
        })
      });
      
      const result = await response.json();
      
      if (result.success) {
        toast.success(`${service.name} connection successful`);
      } else {
        toast.error(`${service.name} connection failed: ${result.error}`);
      }
    } catch (error) {
      toast.error(`Failed to test ${service.name} connection`);
    } finally {
      setTestingConnection(false);
    }
  };

  // Toggle service status
  const toggleService = async (service: ServiceConfig) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/services/${service.type}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: service.status !== 'active' })
      });
      
      if (response.ok) {
        toast.success(`${service.name} ${service.status === 'active' ? 'disabled' : 'enabled'}`);
        fetchServices();
      } else {
        toast.error(`Failed to toggle ${service.name}`);
      }
    } catch (error) {
      toast.error(`Failed to toggle ${service.name}`);
    } finally {
      setLoading(false);
    }
  };

  // Sync service data
  const syncService = async (serviceId: string) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/services/${serviceId}/sync`, {
        method: 'POST'
      });
      
      if (response.ok) {
        toast.success('Data synchronization started');
        loadServices();
        loadStats();
      } else {
        toast.error('Failed to start synchronization');
      }
    } catch (error) {
      toast.error('Failed to start synchronization');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
    fetchDashboardData();
    
    // Set up WebSocket subscriptions
    const unsubscribeDashboard = webSocket.subscribeToDashboard((data) => {
      setDashboardData(data);
      setLastUpdate(new Date().toLocaleTimeString());
    });
    
    const unsubscribeSync = webSocket.subscribeToSyncStatus((status) => {
      if (status.status === 'completed') {
        fetchServices();
        fetchDashboardData();
      }
    });
    
    // Update connection status
    const checkConnection = () => {
      setConnectionStatus(webSocket.getConnectionStatus());
    };
    
    checkConnection();
    const connectionInterval = setInterval(checkConnection, 5000);
    
    return () => {
      unsubscribeDashboard();
      unsubscribeSync();
      clearInterval(connectionInterval);
    };
  }, []);
    
  }, [fetchServices, fetchDashboardData, webSocket]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'inactive': return 'bg-gray-100 text-gray-800';
      case 'error': return 'bg-red-100 text-red-800';
      case 'configuring': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active': return <CheckCircle className="h-4 w-4" />;
      case 'error': return <AlertCircle className="h-4 w-4" />;
      default: return <Activity className="h-4 w-4" />;
    }
  };

  const OverviewTab = () => (
    <div className="space-y-6">
      {/* Service Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {services.map((service) => (
          <Card key={service.id} className="relative">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  {service.type === 'chatwoot' && <MessageSquare className="h-5 w-5" />}
                  {service.type === 'espocrm' && <Database className="h-5 w-5" />}
                  {service.type === 'mautic' && <Mail className="h-5 w-5" />}
                  <CardTitle className="text-lg">{service.name}</CardTitle>
                </div>
                <Badge className={getStatusColor(service.status)}>
                  <div className="flex items-center space-x-1">
                    {getStatusIcon(service.status)}
                    <span>{service.status}</span>
                  </div>
                </Badge>
              </div>
              <CardDescription>{service.url}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {service.health && (
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-muted-foreground">Response Time</p>
                      <p className="font-medium">{service.health.responseTime}ms</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Uptime</p>
                      <p className="font-medium">{service.health.uptime}%</p>
                    </div>
                  </div>
                )}
                
                {service.stats && (
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-muted-foreground">Records</p>
                      <p className="font-medium">{service.stats.totalRecords.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Active Users</p>
                      <p className="font-medium">{service.stats.activeUsers}</p>
                    </div>
                  </div>
                )}
                
                <div className="flex items-center justify-between pt-2">
                  <Switch
                    checked={service.enabled}
                    onCheckedChange={(checked) => toggleService(service.id, checked)}
                  />
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => testConnection(service.id)}
                      disabled={testingConnection === service.id}
                    >
                      {testingConnection === service.id ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <TestTube className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => syncService(service.id)}
                      disabled={loading}
                    >
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedService(service);
                        setConfigForm(service);
                      }}
                    >
                      <Settings className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Statistics Overview */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <MessageSquare className="h-5 w-5" />
                <span>Chatwoot</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Conversations</span>
                  <span className="font-medium">{stats.chatwoot.conversations}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Agents</span>
                  <span className="font-medium">{stats.chatwoot.agents}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Avg Response</span>
                  <span className="font-medium">{stats.chatwoot.avgResponseTime}min</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Satisfaction</span>
                  <div className="flex items-center space-x-2">
                    <Progress value={stats.chatwoot.satisfaction} className="w-16" />
                    <span className="font-medium">{stats.chatwoot.satisfaction}%</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Database className="h-5 w-5" />
                <span>EspoCRM</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Accounts</span>
                  <span className="font-medium">{stats.espocrm.accounts}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Contacts</span>
                  <span className="font-medium">{stats.espocrm.contacts}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Opportunities</span>
                  <span className="font-medium">{stats.espocrm.opportunities}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Revenue</span>
                  <span className="font-medium">${stats.espocrm.revenue.toLocaleString()}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Mail className="h-5 w-5" />
                <span>Mautic</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Contacts</span>
                  <span className="font-medium">{stats.mautic.contacts}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Campaigns</span>
                  <span className="font-medium">{stats.mautic.campaigns}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Emails Sent</span>
                  <span className="font-medium">{stats.mautic.emails}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Open Rate</span>
                  <div className="flex items-center space-x-2">
                    <Progress value={stats.mautic.openRate} className="w-16" />
                    <span className="font-medium">{stats.mautic.openRate}%</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );

  const ConfigurationTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Service List */}
        <Card>
          <CardHeader>
            <CardTitle>Services</CardTitle>
            <CardDescription>Configure your integrated services</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {services.map((service) => (
                <div
                  key={service.id}
                  className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                    selectedService?.id === service.id ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
                  }`}
                  onClick={() => {
                    setSelectedService(service);
                    setConfigForm(service);
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      {service.type === 'chatwoot' && <MessageSquare className="h-5 w-5" />}
                      {service.type === 'espocrm' && <Database className="h-5 w-5" />}
                      {service.type === 'mautic' && <Mail className="h-5 w-5" />}
                      <div>
                        <p className="font-medium">{service.name}</p>
                        <p className="text-sm text-muted-foreground">{service.url}</p>
                      </div>
                    </div>
                    <Badge className={getStatusColor(service.status)}>
                      {service.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Configuration Form */}
        {selectedService && (
          <Card>
            <CardHeader>
              <CardTitle>Configure {selectedService.name}</CardTitle>
              <CardDescription>Update service connection settings</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="name">Service Name</Label>
                  <Input
                    id="name"
                    value={configForm.name || ''}
                    onChange={(e) => setConfigForm(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>

                <div>
                  <Label htmlFor="url">Service URL</Label>
                  <Input
                    id="url"
                    value={configForm.url || ''}
                    onChange={(e) => setConfigForm(prev => ({ ...prev, url: e.target.value }))}
                    placeholder="https://your-service.com"
                  />
                </div>

                {selectedService.type === 'chatwoot' && (
                  <div>
                    <Label htmlFor="apiKey">API Access Token</Label>
                    <Input
                      id="apiKey"
                      type="password"
                      value={configForm.apiKey || ''}
                      onChange={(e) => setConfigForm(prev => ({ ...prev, apiKey: e.target.value }))}
                      placeholder="Enter Chatwoot access token"
                    />
                  </div>
                )}

                {selectedService.type === 'espocrm' && (
                  <>
                    <div>
                      <Label htmlFor="username">Username</Label>
                      <Input
                        id="username"
                        value={configForm.username || ''}
                        onChange={(e) => setConfigForm(prev => ({ ...prev, username: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="password">Password</Label>
                      <Input
                        id="password"
                        type="password"
                        value={configForm.password || ''}
                        onChange={(e) => setConfigForm(prev => ({ ...prev, password: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                {selectedService.type === 'mautic' && (
                  <>
                    <div>
                      <Label htmlFor="username">Username</Label>
                      <Input
                        id="username"
                        value={configForm.username || ''}
                        onChange={(e) => setConfigForm(prev => ({ ...prev, username: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="password">Password</Label>
                      <Input
                        id="password"
                        type="password"
                        value={configForm.password || ''}
                        onChange={(e) => setConfigForm(prev => ({ ...prev, password: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                <div className="flex items-center space-x-2">
                  <Switch
                    id="enabled"
                    checked={configForm.enabled || false}
                    onCheckedChange={(checked) => setConfigForm(prev => ({ ...prev, enabled: checked }))}
                  />
                  <Label htmlFor="enabled">Enable Service</Label>
                </div>

                <div className="flex space-x-2 pt-4">
                  <Button onClick={saveServiceConfig} disabled={loading}>
                    <Save className="h-4 w-4 mr-2" />
                    Save Configuration
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => testConnection(selectedService.id)}
                    disabled={testingConnection === selectedService.id}
                  >
                    {testingConnection === selectedService.id ? (
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <TestTube className="h-4 w-4 mr-2" />
                    )}
                    Test Connection
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => window.open(selectedService.url, '_blank')}
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open Service
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Service Management</h1>
          <p className="text-muted-foreground">
            Manage and monitor your integrated services
          </p>
        </div>
        <Button onClick={() => { loadServices(); loadStats(); }} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="configuration">Configuration</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab />
        </TabsContent>

        <TabsContent value="configuration">
          <ConfigurationTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default ServiceManagementDashboard;
