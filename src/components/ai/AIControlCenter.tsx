import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Brain, 
  Settings, 
  Activity, 
  Zap, 
  MessageSquare, 
  Users, 
  BarChart3,
  Database,
  Cpu,
  Network,
  Shield,
  AlertTriangle,
  CheckCircle,
  Clock,
  Play,
  Pause,
  RotateCcw,
  Eye,
  EyeOff,
  Loader2
} from 'lucide-react';

interface AIService {
  id: string;
  name: string;
  status: 'active' | 'inactive' | 'error' | 'maintenance';
  description: string;
  lastActivity: string;
  performance: number;
  requests: number;
  errors: number;
}

interface AIControlCenterProps {
  tenantId: string;
}

const AIControlCenter: React.FC<AIControlCenterProps> = ({ tenantId }) => {
  const [services, setServices] = useState<AIService[]>([]);
  const [loading, setLoading] = useState(true);
  const [globalAIEnabled, setGlobalAIEnabled] = useState(true);
  const [aiSettings, setAiSettings] = useState({
    responseTime: 'fast',
    confidenceThreshold: 0.8,
    escalationEnabled: true,
    learningMode: true,
    debugMode: false,
    maxTokens: 1000,
    temperature: 0.7
  });
  const [systemMetrics, setSystemMetrics] = useState({
    totalRequests: 0,
    successRate: 0,
    avgResponseTime: 0,
    activeConnections: 0,
    knowledgeBaseSize: 0,
    lastSync: null as string | null
  });
  const [realtimeUpdates, setRealtimeUpdates] = useState(true);

  const fetchServices = useCallback(async () => {
    try {
      const response = await fetch('/api/ai/services', {
        headers: { 'x-tenant-id': tenantId }
      });
      
      if (response.ok) {
        const data = await response.json();
        setServices(data.services || []);
      } else {
        // Fallback mock data
        setServices([
          {
            id: 'chat-ai',
            name: 'Chat AI Assistant',
            status: 'active',
            description: 'Handles customer chat interactions with AI responses',
            lastActivity: new Date().toISOString(),
            performance: 94,
            requests: 1247,
            errors: 3
          },
          {
            id: 'lead-scoring',
            name: 'Lead Scoring Engine',
            status: 'active',
            description: 'AI-powered lead qualification and scoring',
            lastActivity: new Date(Date.now() - 300000).toISOString(),
            performance: 87,
            requests: 892,
            errors: 12
          },
          {
            id: 'sentiment-analysis',
            name: 'Sentiment Analysis',
            status: 'active',
            description: 'Real-time sentiment detection for customer interactions',
            lastActivity: new Date(Date.now() - 120000).toISOString(),
            performance: 91,
            requests: 2341,
            errors: 8
          },
          {
            id: 'knowledge-base',
            name: 'Knowledge Base AI',
            status: 'active',
            description: 'Semantic search and content recommendations',
            lastActivity: new Date(Date.now() - 60000).toISOString(),
            performance: 96,
            requests: 567,
            errors: 1
          },
          {
            id: 'automation-engine',
            name: 'Automation Engine',
            status: 'active',
            description: 'Workflow automation and decision making',
            lastActivity: new Date(Date.now() - 180000).toISOString(),
            performance: 89,
            requests: 445,
            errors: 5
          }
        ]);
      }
    } catch (error) {
      console.error('Error fetching AI services:', error);
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  const fetchMetrics = useCallback(async () => {
    try {
      const response = await fetch('/api/ai/metrics', {
        headers: { 'x-tenant-id': tenantId }
      });
      
      if (response.ok) {
        const data = await response.json();
        setSystemMetrics(data.metrics || systemMetrics);
      } else {
        // Fallback mock data
        setSystemMetrics({
          totalRequests: 5492,
          successRate: 92.4,
          avgResponseTime: 1.2,
          activeConnections: 23,
          knowledgeBaseSize: 1847,
          lastSync: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('Error fetching AI metrics:', error);
    }
  }, [tenantId, systemMetrics]);

  useEffect(() => {
    fetchServices();
    fetchMetrics();
    
    if (realtimeUpdates) {
      const interval = setInterval(() => {
        fetchServices();
        fetchMetrics();
      }, 10000); // Update every 10 seconds
      
      return () => clearInterval(interval);
    }
  }, [fetchServices, fetchMetrics, realtimeUpdates]);

  const toggleService = async (serviceId: string, enabled: boolean) => {
    try {
      const response = await fetch(`/api/ai/services/${serviceId}/toggle`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': tenantId
        },
        body: JSON.stringify({ enabled })
      });

      if (response.ok) {
        setServices(prev => prev.map(service => 
          service.id === serviceId 
            ? { ...service, status: enabled ? 'active' : 'inactive' }
            : service
        ));
      }
    } catch (error) {
      console.error('Error toggling service:', error);
    }
  };

  const restartService = async (serviceId: string) => {
    try {
      setServices(prev => prev.map(service => 
        service.id === serviceId 
          ? { ...service, status: 'maintenance' }
          : service
      ));

      const response = await fetch(`/api/ai/services/${serviceId}/restart`, {
        method: 'POST',
        headers: { 'x-tenant-id': tenantId }
      });

      if (response.ok) {
        setTimeout(() => {
          setServices(prev => prev.map(service => 
            service.id === serviceId 
              ? { ...service, status: 'active' }
              : service
          ));
        }, 3000);
      }
    } catch (error) {
      console.error('Error restarting service:', error);
    }
  };

  const updateAISettings = async (newSettings: typeof aiSettings) => {
    try {
      const response = await fetch('/api/ai/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': tenantId
        },
        body: JSON.stringify(newSettings)
      });

      if (response.ok) {
        setAiSettings(newSettings);
      }
    } catch (error) {
      console.error('Error updating AI settings:', error);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'inactive':
        return <Eye className="h-4 w-4 text-gray-500" />;
      case 'error':
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      case 'maintenance':
        return <Loader2 className="h-4 w-4 text-yellow-500 animate-spin" />;
      default:
        return <Clock className="h-4 w-4 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      active: 'default',
      inactive: 'secondary',
      error: 'destructive',
      maintenance: 'outline'
    } as const;
    
    return (
      <Badge variant={variants[status as keyof typeof variants] || 'secondary'}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
        <span className="ml-2">Loading AI Control Center...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Brain className="h-8 w-8 text-blue-600" />
            AI Control Center
          </h1>
          <p className="text-gray-600 mt-1">
            Centralized control and monitoring for all AI services
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Label htmlFor="realtime">Real-time Updates</Label>
            <Switch
              id="realtime"
              checked={realtimeUpdates}
              onCheckedChange={setRealtimeUpdates}
            />
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="global-ai">Global AI</Label>
            <Switch
              id="global-ai"
              checked={globalAIEnabled}
              onCheckedChange={setGlobalAIEnabled}
            />
          </div>
        </div>
      </div>

      {/* System Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Requests</p>
                <p className="text-2xl font-bold">{systemMetrics.totalRequests.toLocaleString()}</p>
              </div>
              <Activity className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Success Rate</p>
                <p className="text-2xl font-bold">{systemMetrics.successRate}%</p>
              </div>
              <BarChart3 className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Avg Response</p>
                <p className="text-2xl font-bold">{systemMetrics.avgResponseTime}s</p>
              </div>
              <Zap className="h-8 w-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Active Connections</p>
                <p className="text-2xl font-bold">{systemMetrics.activeConnections}</p>
              </div>
              <Network className="h-8 w-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Tabs defaultValue="services" className="space-y-4">
        <TabsList>
          <TabsTrigger value="services">AI Services</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="monitoring">Monitoring</TabsTrigger>
          <TabsTrigger value="knowledge">Knowledge Base</TabsTrigger>
        </TabsList>

        <TabsContent value="services" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cpu className="h-5 w-5" />
                AI Services Status
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {services.map((service) => (
                  <div key={service.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-4">
                      {getStatusIcon(service.status)}
                      <div>
                        <h4 className="font-medium">{service.name}</h4>
                        <p className="text-sm text-gray-600">{service.description}</p>
                        <div className="flex items-center gap-4 mt-1 text-xs text-gray-500">
                          <span>Last active: {formatTime(service.lastActivity)}</span>
                          <span>Performance: {service.performance}%</span>
                          <span>Requests: {service.requests}</span>
                          <span>Errors: {service.errors}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {getStatusBadge(service.status)}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleService(service.id, service.status !== 'active')}
                        disabled={service.status === 'maintenance'}
                      >
                        {service.status === 'active' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => restartService(service.id)}
                        disabled={service.status === 'maintenance'}
                      >
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                AI Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="response-time">Response Time Priority</Label>
                    <Select value={aiSettings.responseTime} onValueChange={(value) => 
                      updateAISettings({ ...aiSettings, responseTime: value })
                    }>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fast">Fast (Lower accuracy)</SelectItem>
                        <SelectItem value="balanced">Balanced</SelectItem>
                        <SelectItem value="accurate">Accurate (Slower)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="confidence">Confidence Threshold</Label>
                    <Input
                      id="confidence"
                      type="number"
                      min="0"
                      max="1"
                      step="0.1"
                      value={aiSettings.confidenceThreshold}
                      onChange={(e) => updateAISettings({ 
                        ...aiSettings, 
                        confidenceThreshold: parseFloat(e.target.value) 
                      })}
                    />
                  </div>

                  <div>
                    <Label htmlFor="max-tokens">Max Tokens</Label>
                    <Input
                      id="max-tokens"
                      type="number"
                      min="100"
                      max="4000"
                      value={aiSettings.maxTokens}
                      onChange={(e) => updateAISettings({ 
                        ...aiSettings, 
                        maxTokens: parseInt(e.target.value) 
                      })}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label htmlFor="temperature">Temperature</Label>
                    <Input
                      id="temperature"
                      type="number"
                      min="0"
                      max="2"
                      step="0.1"
                      value={aiSettings.temperature}
                      onChange={(e) => updateAISettings({ 
                        ...aiSettings, 
                        temperature: parseFloat(e.target.value) 
                      })}
                    />
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="escalation">Auto Escalation</Label>
                      <Switch
                        id="escalation"
                        checked={aiSettings.escalationEnabled}
                        onCheckedChange={(checked) => updateAISettings({ 
                          ...aiSettings, 
                          escalationEnabled: checked 
                        })}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <Label htmlFor="learning">Learning Mode</Label>
                      <Switch
                        id="learning"
                        checked={aiSettings.learningMode}
                        onCheckedChange={(checked) => updateAISettings({ 
                          ...aiSettings, 
                          learningMode: checked 
                        })}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <Label htmlFor="debug">Debug Mode</Label>
                      <Switch
                        id="debug"
                        checked={aiSettings.debugMode}
                        onCheckedChange={(checked) => updateAISettings({ 
                          ...aiSettings, 
                          debugMode: checked 
                        })}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="monitoring" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                System Monitoring
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <Activity className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">Real-time Monitoring</h3>
                <p className="text-gray-600 mb-4">
                  Advanced monitoring dashboard with performance metrics, error tracking, and alerts.
                </p>
                <Button>View Detailed Metrics</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="knowledge" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                Knowledge Base Integration
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600">
                      {systemMetrics.knowledgeBaseSize.toLocaleString()}
                    </div>
                    <div className="text-sm text-gray-500">Knowledge Entries</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">94%</div>
                    <div className="text-sm text-gray-500">AI Accuracy</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-purple-600">1.2s</div>
                    <div className="text-sm text-gray-500">Avg Query Time</div>
                  </div>
                </div>
                
                {systemMetrics.lastSync && (
                  <div className="text-center text-sm text-gray-500">
                    Last sync: {formatTime(systemMetrics.lastSync)}
                  </div>
                )}
                
                <div className="flex justify-center gap-2">
                  <Button variant="outline">Sync Knowledge Base</Button>
                  <Button>Train AI Model</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AIControlCenter;
