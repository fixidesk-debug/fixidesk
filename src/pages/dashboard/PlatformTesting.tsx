import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { 
  TestTube, 
  Activity, 
  Database, 
  Zap,
  BarChart3,
  Settings,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Clock
} from 'lucide-react';
import PlatformTester from '@/components/demo/PlatformTester';
import DemoScenarioRunner from '@/components/demo/DemoScenarioRunner';
import { demoAnalytics } from '@/utils/demoData';

interface SystemHealth {
  service: string;
  status: 'healthy' | 'warning' | 'error';
  responseTime: number;
  uptime: string;
  lastCheck: string;
}

const PlatformTesting: React.FC = () => {
  const [systemHealth, setSystemHealth] = useState<SystemHealth[]>([
    {
      service: 'CRM API',
      status: 'healthy',
      responseTime: 120,
      uptime: '99.9%',
      lastCheck: '2 minutes ago'
    },
    {
      service: 'Voice Service (Twilio)',
      status: 'healthy',
      responseTime: 89,
      uptime: '99.8%',
      lastCheck: '1 minute ago'
    },
    {
      service: 'AI Chat (Gemini)',
      status: 'warning',
      responseTime: 450,
      uptime: '99.5%',
      lastCheck: '30 seconds ago'
    },
    {
      service: 'Marketing API',
      status: 'healthy',
      responseTime: 95,
      uptime: '99.9%',
      lastCheck: '1 minute ago'
    },
    {
      service: 'Database (Supabase)',
      status: 'healthy',
      responseTime: 45,
      uptime: '100%',
      lastCheck: '30 seconds ago'
    },
    {
      service: 'AI Orchestrator',
      status: 'healthy',
      responseTime: 180,
      uptime: '99.7%',
      lastCheck: '2 minutes ago'
    }
  ]);

  const [isRunningHealthCheck, setIsRunningHealthCheck] = useState(false);

  const runHealthCheck = async () => {
    setIsRunningHealthCheck(true);
    
    // Simulate health check
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Update health status with simulated results
    setSystemHealth(prev => prev.map(service => ({
      ...service,
      responseTime: Math.round(Math.random() * 200 + 50),
      lastCheck: 'Just now',
      status: Math.random() > 0.8 ? 'warning' : 'healthy'
    })));
    
    setIsRunningHealthCheck(false);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy': return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'warning': return <AlertTriangle className="h-4 w-4 text-yellow-600" />;
      case 'error': return <XCircle className="h-4 w-4 text-red-600" />;
      default: return <Clock className="h-4 w-4 text-gray-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return 'bg-green-50 border-green-200';
      case 'warning': return 'bg-yellow-50 border-yellow-200';
      case 'error': return 'bg-red-50 border-red-200';
      default: return 'bg-gray-50 border-gray-200';
    }
  };

  const healthyServices = systemHealth.filter(s => s.status === 'healthy').length;
  const totalServices = systemHealth.length;
  const overallHealth = (healthyServices / totalServices) * 100;

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Platform Testing & Monitoring</h1>
          <p className="text-gray-600 mt-1">
            Comprehensive testing and health monitoring for the unified FixiDesk platform
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={overallHealth > 90 ? 'default' : 'destructive'}>
            System Health: {Math.round(overallHealth)}%
          </Badge>
        </div>
      </div>

      <Tabs defaultValue="testing" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="testing" className="flex items-center gap-2">
            <TestTube className="h-4 w-4" />
            Integration Testing
          </TabsTrigger>
          <TabsTrigger value="health" className="flex items-center gap-2">
            <Activity className="h-4 w-4" />
            System Health
          </TabsTrigger>
          <TabsTrigger value="scenarios" className="flex items-center gap-2">
            <Zap className="h-4 w-4" />
            Demo Scenarios
          </TabsTrigger>
          <TabsTrigger value="analytics" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Performance Analytics
          </TabsTrigger>
        </TabsList>

        <TabsContent value="testing">
          <PlatformTester />
        </TabsContent>

        <TabsContent value="health" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5" />
                  System Health Monitor
                </CardTitle>
                <Button 
                  onClick={runHealthCheck}
                  disabled={isRunningHealthCheck}
                  variant="outline"
                  size="sm"
                >
                  {isRunningHealthCheck ? (
                    <div className="h-4 w-4 border-2 border-gray-600 border-t-transparent rounded-full animate-spin mr-2" />
                  ) : (
                    <Activity className="h-4 w-4 mr-2" />
                  )}
                  Run Health Check
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                {systemHealth.map((service, index) => (
                  <div
                    key={index}
                    className={`p-4 border rounded-lg ${getStatusColor(service.status)}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {getStatusIcon(service.status)}
                        <div>
                          <h3 className="font-semibold">{service.service}</h3>
                          <p className="text-sm text-gray-600">
                            Response: {service.responseTime}ms • Uptime: {service.uptime}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge variant="outline" className="text-xs">
                          {service.status.toUpperCase()}
                        </Badge>
                        <p className="text-xs text-gray-500 mt-1">
                          {service.lastCheck}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="scenarios">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5" />
                Demo Scenarios
              </CardTitle>
              <p className="text-sm text-gray-600">
                Run realistic scenarios to test the unified platform capabilities
              </p>
            </CardHeader>
            <CardContent>
              <DemoScenarioRunner 
                onScenarioComplete={(scenarioId, results) => {
                  console.log('Scenario completed:', scenarioId, results);
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Tests Run</p>
                    <p className="text-2xl font-bold">1,247</p>
                  </div>
                  <TestTube className="h-8 w-8 text-blue-600" />
                </div>
                <p className="text-xs text-gray-500 mt-2">+12% from last week</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Success Rate</p>
                    <p className="text-2xl font-bold">94.2%</p>
                  </div>
                  <CheckCircle className="h-8 w-8 text-green-600" />
                </div>
                <p className="text-xs text-gray-500 mt-2">+2.1% improvement</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Avg Response Time</p>
                    <p className="text-2xl font-bold">156ms</p>
                  </div>
                  <Activity className="h-8 w-8 text-orange-600" />
                </div>
                <p className="text-xs text-gray-500 mt-2">-23ms faster</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">System Uptime</p>
                    <p className="text-2xl font-bold">99.8%</p>
                  </div>
                  <Database className="h-8 w-8 text-purple-600" />
                </div>
                <p className="text-xs text-gray-500 mt-2">Last 30 days</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Performance Trends</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">API Response Time</span>
                    <span className="text-sm text-gray-600">156ms avg</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-blue-600 h-2 rounded-full" style={{ width: '78%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Database Query Performance</span>
                    <span className="text-sm text-gray-600">45ms avg</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-green-600 h-2 rounded-full" style={{ width: '90%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Voice Call Quality</span>
                    <span className="text-sm text-gray-600">4.8/5.0</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-purple-600 h-2 rounded-full" style={{ width: '96%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">AI Response Accuracy</span>
                    <span className="text-sm text-gray-600">92.4%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-orange-600 h-2 rounded-full" style={{ width: '92%' }}></div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default PlatformTesting;
