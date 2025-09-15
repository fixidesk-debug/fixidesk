import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Loader2, 
  Settings, 
  MessageSquare, 
  Users, 
  Mail, 
  Phone, 
  Database,
  ExternalLink,
  RefreshCw,
  Save,
  TestTube
} from 'lucide-react';
import { settingsApi, crmApi, marketingApi, chatApi, aiOrchestratorApi, automationApi } from '@/lib/api';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface IntegrationStatus {
  enabled: boolean;
  connected: boolean;
  last_tested: string | null;
  error_message: string | null;
  config: Record<string, any>;
}

interface IntegrationConfig {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  category: 'communication' | 'crm' | 'marketing' | 'database' | 'automation';
  fields: ConfigField[];
  testEndpoint: string;
  status: IntegrationStatus;
}

interface ConfigField {
  key: string;
  label: string;
  type: 'text' | 'password' | 'url' | 'number';
  required: boolean;
  placeholder?: string;
  description?: string;
}

export default function IntegrationsSettings() {
  const [integrations, setIntegrations] = useState<IntegrationConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('communication');

  useEffect(() => {
    loadIntegrations();
  }, []);

  const loadIntegrations = async () => {
    setLoading(true);
    try {
      const response = await settingsApi.integrations.get();
      const integrationsData = response.data || {};
      
      // Initialize integrations with current status
      const initialIntegrations: IntegrationConfig[] = [
        {
          id: 'chatwoot',
          name: 'Chatwoot',
          description: 'Customer support chat platform',
          icon: <MessageSquare className="h-5 w-5" />,
          category: 'communication',
          fields: [
            { key: 'base_url', label: 'Base URL', type: 'url', required: true, placeholder: 'https://app.chatwoot.com' },
            { key: 'account_id', label: 'Account ID', type: 'number', required: true, placeholder: '1' },
            { key: 'access_token', label: 'Access Token', type: 'password', required: true, description: 'Platform API access token' },
            { key: 'inbox_id', label: 'Inbox ID', type: 'number', required: true, placeholder: '1' }
          ],
          testEndpoint: '/api/integrations/chatwoot/test',
          status: integrationsData.chatwoot || {
            enabled: false,
            connected: false,
            last_tested: null,
            error_message: null,
            config: {}
          }
        },
        {
          id: 'espocrm',
          name: 'EspoCRM',
          description: 'Customer relationship management system',
          icon: <Users className="h-5 w-5" />,
          category: 'crm',
          fields: [
            { key: 'base_url', label: 'CRM URL', type: 'url', required: true, placeholder: 'http://localhost:8083' },
            { key: 'api_key', label: 'API Key', type: 'password', required: true, description: 'EspoCRM API key' },
            { key: 'secret_key', label: 'Secret Key', type: 'password', required: true, description: 'EspoCRM secret key' }
          ],
          testEndpoint: '/api/integrations/espocrm/test',
          status: integrationsData.espocrm || {
            enabled: false,
            connected: false,
            last_tested: null,
            error_message: null,
            config: {}
          }
        },
        {
          id: 'mautic',
          name: 'Mautic',
          description: 'Marketing automation platform',
          icon: <Mail className="h-5 w-5" />,
          category: 'marketing',
          fields: [
            { key: 'base_url', label: 'Mautic URL', type: 'url', required: true, placeholder: 'http://localhost:8084' },
            { key: 'username', label: 'Username', type: 'text', required: true, placeholder: 'admin' },
            { key: 'password', label: 'Password', type: 'password', required: true, description: 'Mautic user password' }
          ],
          testEndpoint: '/api/integrations/mautic/test',
          status: integrationsData.mautic || {
            enabled: false,
            connected: false,
            last_tested: null,
            error_message: null,
            config: {}
          }
        },
        {
          id: 'twilio',
          name: 'Twilio',
          description: 'Voice and SMS communication platform',
          icon: <Phone className="h-5 w-5" />,
          category: 'communication',
          fields: [
            { key: 'account_sid', label: 'Account SID', type: 'text', required: true, placeholder: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' },
            { key: 'auth_token', label: 'Auth Token', type: 'password', required: true, description: 'Twilio authentication token' },
            { key: 'phone_number', label: 'Phone Number', type: 'text', required: true, placeholder: '+1234567890', description: 'Twilio phone number' }
          ],
          testEndpoint: '/api/integrations/twilio/test',
          status: integrationsData.twilio || {
            enabled: false,
            connected: false,
            last_tested: null,
            error_message: null,
            config: {}
          }
        },
        {
          id: 'supabase',
          name: 'Supabase',
          description: 'Backend database and authentication',
          icon: <Database className="h-5 w-5" />,
          category: 'database',
          fields: [
            { key: 'project_url', label: 'Project URL', type: 'url', required: true, placeholder: 'https://your-project.supabase.co' },
            { key: 'anon_key', label: 'Anon Key', type: 'password', required: true, description: 'Supabase anonymous key' },
            { key: 'service_role_key', label: 'Service Role Key', type: 'password', required: false, description: 'Service role key for admin operations' }
          ],
          testEndpoint: '/api/integrations/supabase/test',
          status: integrationsData.supabase || {
            enabled: true,
            connected: true,
            last_tested: new Date().toISOString(),
            error_message: null,
            config: {}
          }
        }
      ];
      
      setIntegrations(initialIntegrations);
    } catch (error) {
      console.error('Error loading integrations:', error);
      toast.error('Failed to load integration settings');
    } finally {
      setLoading(false);
    }
  };

  const testConnection = async (integrationId: string) => {
    setTesting(integrationId);
    const integration = integrations.find(i => i.id === integrationId);
    
    if (!integration) return;

    try {
      let testResult = false;
      let errorMessage = null;

      switch (integrationId) {
        case 'chatwoot':
          try {
            await chatApi.get('/api/v1/accounts/1/profile');
            testResult = true;
          } catch (error: any) {
            errorMessage = error.response?.data?.message || 'Connection failed';
          }
          break;
          
        case 'espocrm':
          try {
            await crmApi.get('/api/contacts?maxSize=1');
            testResult = true;
          } catch (error: any) {
            errorMessage = error.response?.data?.message || 'Connection failed';
          }
          break;
          
        case 'mautic':
          try {
            await marketingApi.get('/api/contacts?limit=1');
            testResult = true;
          } catch (error: any) {
            errorMessage = error.response?.data?.message || 'Connection failed';
          }
          break;
          
        case 'twilio':
          try {
            // Test Twilio connection through AI orchestrator
            await aiOrchestratorApi.post('/test-twilio', {
              account_sid: integration.status.config.account_sid,
              auth_token: integration.status.config.auth_token
            });
            testResult = true;
          } catch (error: any) {
            errorMessage = error.response?.data?.message || 'Connection failed';
          }
          break;
          
        case 'supabase':
          try {
            const { data, error } = await supabase.from('auth.users').select('count').limit(1);
            if (error) throw error;
            testResult = true;
          } catch (error: any) {
            errorMessage = error.message || 'Connection failed';
          }
          break;
      }

      // Update integration status
      setIntegrations(prev => prev.map(int => 
        int.id === integrationId 
          ? {
              ...int,
              status: {
                ...int.status,
                connected: testResult,
                last_tested: new Date().toISOString(),
                error_message: errorMessage
              }
            }
          : int
      ));

      if (testResult) {
        toast.success(`${integration.name} connection successful`);
      } else {
        toast.error(`${integration.name} connection failed: ${errorMessage}`);
      }

    } catch (error) {
      console.error(`Error testing ${integrationId}:`, error);
      toast.error(`Failed to test ${integration.name} connection`);
    } finally {
      setTesting(null);
    }
  };

  const saveIntegration = async (integrationId: string, config: Record<string, any>) => {
    setSaving(integrationId);
    try {
      await settingsApi.integrations.toggle(integrationId, true);
      
      // Update local state
      setIntegrations(prev => prev.map(int => 
        int.id === integrationId 
          ? {
              ...int,
              status: {
                ...int.status,
                config: config,
                enabled: true
              }
            }
          : int
      ));

      toast.success('Integration settings saved');
    } catch (error) {
      console.error('Error saving integration:', error);
      toast.error('Failed to save integration settings');
    } finally {
      setSaving(null);
    }
  };

  const toggleIntegration = async (integrationId: string, enabled: boolean) => {
    try {
      await settingsApi.integrations.toggle(integrationId, enabled);
      
      setIntegrations(prev => prev.map(int => 
        int.id === integrationId 
          ? {
              ...int,
              status: {
                ...int.status,
                enabled: enabled
              }
            }
          : int
      ));

      toast.success(`${integrationId} ${enabled ? 'enabled' : 'disabled'}`);
    } catch (error) {
      console.error('Error toggling integration:', error);
      toast.error('Failed to update integration status');
    }
  };

  const getStatusIcon = (status: IntegrationStatus) => {
    if (!status.enabled) {
      return <XCircle className="h-4 w-4 text-gray-400" />;
    }
    if (status.connected) {
      return <CheckCircle className="h-4 w-4 text-green-500" />;
    }
    if (status.error_message) {
      return <XCircle className="h-4 w-4 text-red-500" />;
    }
    return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
  };

  const getStatusBadge = (status: IntegrationStatus) => {
    if (!status.enabled) {
      return <Badge variant="secondary">Disabled</Badge>;
    }
    if (status.connected) {
      return <Badge className="bg-green-100 text-green-800">Connected</Badge>;
    }
    if (status.error_message) {
      return <Badge className="bg-red-100 text-red-800">Error</Badge>;
    }
    return <Badge className="bg-yellow-100 text-yellow-800">Not Tested</Badge>;
  };

  const filterIntegrationsByCategory = (category: string) => {
    return integrations.filter(int => int.category === category);
  };

  const renderIntegrationCard = (integration: IntegrationConfig) => {
    const [config, setConfig] = useState(integration.status.config || {});

    return (
      <Card key={integration.id} className="mb-4">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              {integration.icon}
              <div>
                <CardTitle className="text-lg">{integration.name}</CardTitle>
                <CardDescription>{integration.description}</CardDescription>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              {getStatusBadge(integration.status)}
              {getStatusIcon(integration.status)}
              <Switch
                checked={integration.status.enabled}
                onCheckedChange={(enabled) => toggleIntegration(integration.id, enabled)}
              />
            </div>
          </div>
        </CardHeader>
        
        {integration.status.enabled && (
          <CardContent>
            <div className="space-y-4">
              {integration.status.error_message && (
                <Alert className="border-red-200 bg-red-50">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  <AlertDescription className="text-red-800">
                    {integration.status.error_message}
                  </AlertDescription>
                </Alert>
              )}
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {integration.fields.map((field) => (
                  <div key={field.key} className="space-y-2">
                    <Label htmlFor={`${integration.id}-${field.key}`}>
                      {field.label}
                      {field.required && <span className="text-red-500 ml-1">*</span>}
                    </Label>
                    <Input
                      id={`${integration.id}-${field.key}`}
                      type={field.type}
                      value={config[field.key] || ''}
                      onChange={(e) => setConfig(prev => ({ ...prev, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                      required={field.required}
                    />
                    {field.description && (
                      <p className="text-xs text-gray-500">{field.description}</p>
                    )}
                  </div>
                ))}
              </div>
              
              {integration.status.last_tested && (
                <div className="text-sm text-gray-500">
                  Last tested: {new Date(integration.status.last_tested).toLocaleString()}
                </div>
              )}
              
              <div className="flex items-center space-x-2">
                <Button
                  onClick={() => saveIntegration(integration.id, config)}
                  disabled={saving === integration.id}
                  size="sm"
                >
                  {saving === integration.id ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  Save Configuration
                </Button>
                
                <Button
                  variant="outline"
                  onClick={() => testConnection(integration.id)}
                  disabled={testing === integration.id}
                  size="sm"
                >
                  {testing === integration.id ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <TestTube className="h-4 w-4 mr-2" />
                  )}
                  Test Connection
                </Button>
                
                {integration.id !== 'supabase' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => window.open(config.base_url || integration.fields.find(f => f.key === 'base_url')?.placeholder, '_blank')}
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open Dashboard
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        )}
      </Card>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2">Loading integrations...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Integration Settings</h1>
          <p className="text-gray-600 mt-1">
            Configure and manage your third-party integrations
          </p>
        </div>
        <Button onClick={loadIntegrations} variant="outline">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh Status
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="communication">Communication</TabsTrigger>
          <TabsTrigger value="crm">CRM</TabsTrigger>
          <TabsTrigger value="marketing">Marketing</TabsTrigger>
          <TabsTrigger value="database">Database</TabsTrigger>
        </TabsList>

        <TabsContent value="communication" className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            {filterIntegrationsByCategory('communication').map(renderIntegrationCard)}
          </div>
        </TabsContent>

        <TabsContent value="crm" className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            {filterIntegrationsByCategory('crm').map(renderIntegrationCard)}
          </div>
        </TabsContent>

        <TabsContent value="marketing" className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            {filterIntegrationsByCategory('marketing').map(renderIntegrationCard)}
          </div>
        </TabsContent>

        <TabsContent value="database" className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            {filterIntegrationsByCategory('database').map(renderIntegrationCard)}
          </div>
        </TabsContent>
      </Tabs>

      {/* Integration Status Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Integration Status Overview</CardTitle>
          <CardDescription>Quick overview of all integration statuses</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {integrations.map((integration) => (
              <div key={integration.id} className="flex items-center space-x-2 p-3 border rounded-lg">
                {integration.icon}
                <div className="flex-1">
                  <div className="font-medium text-sm">{integration.name}</div>
                  <div className="flex items-center space-x-1">
                    {getStatusIcon(integration.status)}
                    <span className="text-xs text-gray-500">
                      {integration.status.enabled 
                        ? integration.status.connected 
                          ? 'Connected' 
                          : 'Disconnected'
                        : 'Disabled'
                      }
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
