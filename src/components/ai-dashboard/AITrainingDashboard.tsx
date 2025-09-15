import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { 
  Brain, 
  TrendingUp, 
  Users, 
  MessageSquare, 
  Clock, 
  Target, 
  AlertTriangle, 
  CheckCircle,
  Upload,
  Download,
  Settings,
  BarChart3,
  Activity,
  Zap,
  FileText,
  Database,
  Cpu,
  Eye,
  RefreshCw
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';

interface AIMetrics {
  totalInteractions: number;
  resolutionRate: number;
  avgConfidence: number;
  escalationRate: number;
  customerSatisfaction: number;
  responseTime: number;
  knowledgeBaseSize: number;
  trainingDataPoints: number;
}

interface TrainingSession {
  id: string;
  name: string;
  status: 'running' | 'completed' | 'failed' | 'queued';
  progress: number;
  startTime: string;
  duration?: number;
  accuracy?: number;
  dataPoints: number;
}

interface KnowledgeBase {
  id: string;
  name: string;
  documents: number;
  lastUpdated: string;
  size: string;
  status: 'active' | 'updating' | 'error';
}

const AITrainingDashboard: React.FC = () => {
  const [metrics, setMetrics] = useState<AIMetrics>({
    totalInteractions: 15420,
    resolutionRate: 87.3,
    avgConfidence: 0.89,
    escalationRate: 12.7,
    customerSatisfaction: 4.6,
    responseTime: 1.2,
    knowledgeBaseSize: 2847,
    trainingDataPoints: 45230
  });

  const [trainingSessions, setTrainingSessions] = useState<TrainingSession[]>([
    {
      id: '1',
      name: 'Customer Intent Classification',
      status: 'running',
      progress: 67,
      startTime: '2024-01-15T10:30:00Z',
      dataPoints: 12500
    },
    {
      id: '2',
      name: 'Response Quality Optimization',
      status: 'completed',
      progress: 100,
      startTime: '2024-01-14T08:15:00Z',
      duration: 3600,
      accuracy: 94.2,
      dataPoints: 8900
    },
    {
      id: '3',
      name: 'Sentiment Analysis Enhancement',
      status: 'queued',
      progress: 0,
      startTime: '2024-01-16T09:00:00Z',
      dataPoints: 15600
    }
  ]);

  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([
    {
      id: '1',
      name: 'Product Documentation',
      documents: 1247,
      lastUpdated: '2024-01-15T14:30:00Z',
      size: '2.4 GB',
      status: 'active'
    },
    {
      id: '2',
      name: 'FAQ Database',
      documents: 892,
      lastUpdated: '2024-01-14T16:45:00Z',
      size: '1.8 GB',
      status: 'active'
    },
    {
      id: '3',
      name: 'Support Conversations',
      documents: 708,
      lastUpdated: '2024-01-15T12:20:00Z',
      size: '3.1 GB',
      status: 'updating'
    }
  ]);

  const [selectedTimeRange, setSelectedTimeRange] = useState('7d');
  const [isTraining, setIsTraining] = useState(false);
  const [newTrainingName, setNewTrainingName] = useState('');
  const [trainingType, setTrainingType] = useState('');

  // Mock performance data
  const performanceData = [
    { date: '2024-01-08', confidence: 0.82, resolution: 84, satisfaction: 4.2 },
    { date: '2024-01-09', confidence: 0.85, resolution: 86, satisfaction: 4.3 },
    { date: '2024-01-10', confidence: 0.87, resolution: 87, satisfaction: 4.4 },
    { date: '2024-01-11', confidence: 0.88, resolution: 88, satisfaction: 4.5 },
    { date: '2024-01-12', confidence: 0.89, resolution: 89, satisfaction: 4.6 },
    { date: '2024-01-13', confidence: 0.91, resolution: 90, satisfaction: 4.7 },
    { date: '2024-01-14', confidence: 0.89, resolution: 87, satisfaction: 4.6 }
  ];

  const intentDistribution = [
    { name: 'Support Request', value: 35, color: '#8884d8' },
    { name: 'Product Inquiry', value: 28, color: '#82ca9d' },
    { name: 'Billing Question', value: 18, color: '#ffc658' },
    { name: 'Technical Issue', value: 12, color: '#ff7300' },
    { name: 'Other', value: 7, color: '#00ff88' }
  ];

  const trainingProgress = [
    { epoch: 1, loss: 0.85, accuracy: 72.3 },
    { epoch: 2, loss: 0.72, accuracy: 78.1 },
    { epoch: 3, loss: 0.65, accuracy: 82.4 },
    { epoch: 4, loss: 0.58, accuracy: 85.7 },
    { epoch: 5, loss: 0.52, accuracy: 88.2 },
    { epoch: 6, loss: 0.48, accuracy: 90.1 },
    { epoch: 7, loss: 0.45, accuracy: 91.8 }
  ];

  const handleStartTraining = () => {
    if (!newTrainingName || !trainingType) return;

    const newSession: TrainingSession = {
      id: Date.now().toString(),
      name: newTrainingName,
      status: 'queued',
      progress: 0,
      startTime: new Date().toISOString(),
      dataPoints: Math.floor(Math.random() * 20000) + 5000
    };

    setTrainingSessions(prev => [...prev, newSession]);
    setNewTrainingName('');
    setTrainingType('');
    setIsTraining(true);

    // Simulate training progress
    setTimeout(() => {
      setTrainingSessions(prev => 
        prev.map(session => 
          session.id === newSession.id 
            ? { ...session, status: 'running' }
            : session
        )
      );
    }, 1000);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running': return 'bg-blue-100 text-blue-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'failed': return 'bg-red-100 text-red-800';
      case 'queued': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'running': return <Activity className="h-4 w-4" />;
      case 'completed': return <CheckCircle className="h-4 w-4" />;
      case 'failed': return <AlertTriangle className="h-4 w-4" />;
      case 'queued': return <Clock className="h-4 w-4" />;
      default: return <Clock className="h-4 w-4" />;
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">AI Training & Performance</h1>
          <p className="text-gray-600 mt-1">Monitor and optimize your AI assistant's performance</p>
        </div>
        <div className="flex items-center space-x-3">
          <Select value={selectedTimeRange} onValueChange={setSelectedTimeRange}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Resolution Rate</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.resolutionRate}%</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600">+2.1%</span> from last week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Confidence</CardTitle>
            <Brain className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{(metrics.avgConfidence * 100).toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600">+0.3%</span> from last week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Response Time</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.responseTime}s</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600">-0.2s</span> from last week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Customer Satisfaction</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.customerSatisfaction}/5</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600">+0.1</span> from last week
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="performance" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="training">Training</TabsTrigger>
          <TabsTrigger value="knowledge">Knowledge Base</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="performance" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Performance Trends */}
            <Card>
              <CardHeader>
                <CardTitle>Performance Trends</CardTitle>
                <CardDescription>AI confidence and resolution rates over time</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={performanceData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="confidence" 
                      stroke="#8884d8" 
                      name="Confidence"
                      strokeWidth={2}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="resolution" 
                      stroke="#82ca9d" 
                      name="Resolution %"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Intent Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Intent Distribution</CardTitle>
                <CardDescription>Most common customer intents</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={intentDistribution}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {intentDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Training Progress */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Training Progress</CardTitle>
              <CardDescription>Model accuracy and loss over training epochs</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={trainingProgress}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="epoch" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip />
                  <Legend />
                  <Line 
                    yAxisId="left"
                    type="monotone" 
                    dataKey="accuracy" 
                    stroke="#82ca9d" 
                    name="Accuracy %"
                    strokeWidth={2}
                  />
                  <Line 
                    yAxisId="right"
                    type="monotone" 
                    dataKey="loss" 
                    stroke="#ff7300" 
                    name="Loss"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="training" className="space-y-6">
          {/* Start New Training */}
          <Card>
            <CardHeader>
              <CardTitle>Start New Training Session</CardTitle>
              <CardDescription>Train your AI model with new data or optimize existing capabilities</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="training-name">Training Session Name</Label>
                  <Input
                    id="training-name"
                    placeholder="e.g., Product Knowledge Update"
                    value={newTrainingName}
                    onChange={(e) => setNewTrainingName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="training-type">Training Type</Label>
                  <Select value={trainingType} onValueChange={setTrainingType}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select training type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="intent-classification">Intent Classification</SelectItem>
                      <SelectItem value="response-generation">Response Generation</SelectItem>
                      <SelectItem value="sentiment-analysis">Sentiment Analysis</SelectItem>
                      <SelectItem value="knowledge-retrieval">Knowledge Retrieval</SelectItem>
                      <SelectItem value="conversation-flow">Conversation Flow</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button 
                onClick={handleStartTraining} 
                disabled={!newTrainingName || !trainingType || isTraining}
                className="w-full md:w-auto"
              >
                <Brain className="h-4 w-4 mr-2" />
                Start Training Session
              </Button>
            </CardContent>
          </Card>

          {/* Active Training Sessions */}
          <Card>
            <CardHeader>
              <CardTitle>Training Sessions</CardTitle>
              <CardDescription>Monitor ongoing and completed training sessions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {trainingSessions.map((session) => (
                  <div key={session.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-3">
                        <div className={`px-2 py-1 rounded-full text-xs font-medium flex items-center space-x-1 ${getStatusColor(session.status)}`}>
                          {getStatusIcon(session.status)}
                          <span className="capitalize">{session.status}</span>
                        </div>
                        <h3 className="font-medium">{session.name}</h3>
                      </div>
                      <div className="text-sm text-gray-500">
                        {session.dataPoints.toLocaleString()} data points
                      </div>
                    </div>
                    
                    {session.status === 'running' && (
                      <div className="mb-3">
                        <div className="flex justify-between text-sm mb-1">
                          <span>Progress</span>
                          <span>{session.progress}%</span>
                        </div>
                        <Progress value={session.progress} className="h-2" />
                      </div>
                    )}
                    
                    <div className="flex items-center justify-between text-sm text-gray-500">
                      <span>Started: {new Date(session.startTime).toLocaleString()}</span>
                      {session.accuracy && (
                        <span>Accuracy: {session.accuracy}%</span>
                      )}
                      {session.duration && (
                        <span>Duration: {Math.round(session.duration / 60)}m</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="knowledge" className="space-y-6">
          {/* Knowledge Base Overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Documents</CardTitle>
                <FileText className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics.knowledgeBaseSize.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground">
                  <span className="text-green-600">+127</span> this week
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Storage Used</CardTitle>
                <Database className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">7.3 GB</div>
                <p className="text-xs text-muted-foreground">
                  <span className="text-blue-600">68%</span> of 10.7 GB limit
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Processing Queue</CardTitle>
                <Cpu className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">3</div>
                <p className="text-xs text-muted-foreground">
                  Documents pending processing
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Knowledge Bases */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Knowledge Bases</CardTitle>
                  <CardDescription>Manage your AI's knowledge sources</CardDescription>
                </div>
                <Button>
                  <Upload className="h-4 w-4 mr-2" />
                  Upload Documents
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {knowledgeBases.map((kb) => (
                  <div key={kb.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className={`w-3 h-3 rounded-full ${
                          kb.status === 'active' ? 'bg-green-500' : 
                          kb.status === 'updating' ? 'bg-yellow-500' : 'bg-red-500'
                        }`} />
                        <div>
                          <h3 className="font-medium">{kb.name}</h3>
                          <p className="text-sm text-gray-500">
                            {kb.documents.toLocaleString()} documents • {kb.size}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Button variant="outline" size="sm">
                          <Eye className="h-4 w-4 mr-2" />
                          View
                        </Button>
                        <Button variant="outline" size="sm">
                          <Settings className="h-4 w-4 mr-2" />
                          Configure
                        </Button>
                      </div>
                    </div>
                    <div className="mt-3 text-xs text-gray-500">
                      Last updated: {new Date(kb.lastUpdated).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          {/* AI Configuration */}
          <Card>
            <CardHeader>
              <CardTitle>AI Model Configuration</CardTitle>
              <CardDescription>Configure your AI assistant's behavior and parameters</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="confidence-threshold">Confidence Threshold</Label>
                    <Input
                      id="confidence-threshold"
                      type="number"
                      min="0"
                      max="1"
                      step="0.01"
                      defaultValue="0.7"
                    />
                    <p className="text-xs text-gray-500">
                      Minimum confidence required before AI responds
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="max-tokens">Max Response Tokens</Label>
                    <Input
                      id="max-tokens"
                      type="number"
                      min="50"
                      max="4000"
                      defaultValue="500"
                    />
                    <p className="text-xs text-gray-500">
                      Maximum length of AI responses
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="temperature">Response Creativity</Label>
                    <Input
                      id="temperature"
                      type="number"
                      min="0"
                      max="2"
                      step="0.1"
                      defaultValue="0.7"
                    />
                    <p className="text-xs text-gray-500">
                      Higher values make responses more creative
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="auto-escalation">Auto Escalation</Label>
                      <p className="text-xs text-gray-500">
                        Automatically escalate low-confidence interactions
                      </p>
                    </div>
                    <Switch id="auto-escalation" defaultChecked />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="learning-mode">Continuous Learning</Label>
                      <p className="text-xs text-gray-500">
                        Learn from new conversations automatically
                      </p>
                    </div>
                    <Switch id="learning-mode" defaultChecked />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="sentiment-analysis">Sentiment Analysis</Label>
                      <p className="text-xs text-gray-500">
                        Analyze customer sentiment in real-time
                      </p>
                    </div>
                    <Switch id="sentiment-analysis" defaultChecked />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="system-prompt">System Prompt</Label>
                <Textarea
                  id="system-prompt"
                  rows={4}
                  defaultValue="You are a helpful customer service AI assistant. Be professional, empathetic, and provide accurate information based on the knowledge base."
                />
                <p className="text-xs text-gray-500">
                  Define your AI assistant's personality and behavior
                </p>
              </div>

              <div className="flex justify-end space-x-3">
                <Button variant="outline">Reset to Defaults</Button>
                <Button>Save Configuration</Button>
              </div>
            </CardContent>
          </Card>

          {/* Training Schedule */}
          <Card>
            <CardHeader>
              <CardTitle>Automated Training Schedule</CardTitle>
              <CardDescription>Configure automatic model retraining</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="auto-training">Enable Scheduled Training</Label>
                  <p className="text-xs text-gray-500">
                    Automatically retrain model with new data
                  </p>
                </div>
                <Switch id="auto-training" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="training-frequency">Training Frequency</Label>
                  <Select defaultValue="weekly">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="min-data-points">Minimum Data Points</Label>
                  <Input
                    id="min-data-points"
                    type="number"
                    min="100"
                    defaultValue="1000"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AITrainingDashboard;
