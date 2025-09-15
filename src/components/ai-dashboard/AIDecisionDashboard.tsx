import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Bot, 
  CheckCircle, 
  XCircle, 
  Clock, 
  TrendingUp,
  AlertTriangle,
  User,
  Zap,
  BarChart3,
  Settings
} from 'lucide-react';
import { aiOrchestratorApi } from '@/lib/api';

interface Decision {
  id: string;
  customerId: string;
  requestType: string;
  decision: {
    action: string;
    rationale: string;
    confidence: number;
    risk_level: string;
    expected_outcome: string;
  };
  execution: {
    status: 'completed' | 'failed' | 'escalated' | 'pending';
    result?: any;
    error?: string;
  };
  autonomous: boolean;
  timestamp: string;
  processingTime: number;
}

interface DecisionMetrics {
  totalDecisions: number;
  autonomousDecisions: number;
  escalatedDecisions: number;
  successRate: number;
  averageConfidence: number;
  averageProcessingTime: number;
  decisionsByType: Record<string, number>;
  recentDecisions: Decision[];
}

interface ConfidenceThresholds {
  refund_request: number;
  technical_issue: number;
  billing_inquiry: number;
  account_change: number;
  general_inquiry: number;
}

export const AIDecisionDashboard: React.FC = () => {
  const [metrics, setMetrics] = useState<DecisionMetrics | null>(null);
  const [thresholds, setThresholds] = useState<ConfidenceThresholds | null>(null);
  const [selectedDecision, setSelectedDecision] = useState<Decision | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDecisionMetrics();
    fetchConfidenceThresholds();
    const interval = setInterval(fetchDecisionMetrics, 15000); // Update every 15 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchDecisionMetrics = async () => {
    try {
      const response = await aiOrchestratorApi.get('/decision-metrics');
      setMetrics(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch decision metrics');
      console.error('Error fetching decision metrics:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchConfidenceThresholds = async () => {
    try {
      const response = await aiOrchestratorApi.get('/confidence-thresholds');
      setThresholds(response.data);
    } catch (err) {
      console.error('Error fetching confidence thresholds:', err);
    }
  };

  const updateConfidenceThreshold = async (requestType: string, threshold: number) => {
    try {
      await aiOrchestratorApi.post('/confidence-thresholds', {
        [requestType]: threshold
      });
      fetchConfidenceThresholds();
    } catch (err) {
      console.error('Error updating confidence threshold:', err);
    }
  };

  const retryDecision = async (decisionId: string) => {
    try {
      await aiOrchestratorApi.post(`/decisions/${decisionId}/retry`);
      fetchDecisionMetrics();
    } catch (err) {
      console.error('Error retrying decision:', err);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'escalated':
        return <User className="h-4 w-4 text-yellow-500" />;
      case 'pending':
        return <Clock className="h-4 w-4 text-blue-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      case 'escalated':
        return 'bg-yellow-100 text-yellow-800';
      case 'pending':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getRiskColor = (riskLevel: string) => {
    switch (riskLevel) {
      case 'low':
        return 'bg-green-100 text-green-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'high':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'text-green-600';
    if (confidence >= 0.6) return 'text-yellow-600';
    return 'text-red-600';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2">Loading AI decision metrics...</span>
      </div>
    );
  }

  if (error) {
    return (
      <Alert className="m-4">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">AI Decision Engine</h1>
          <p className="text-gray-600">Autonomous decision-making performance and monitoring</p>
        </div>
        <Button onClick={fetchDecisionMetrics} variant="outline">
          <BarChart3 className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Decisions</CardTitle>
            <Bot className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.totalDecisions || 0}</div>
            <p className="text-xs text-muted-foreground">All-time decisions made</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Autonomous Rate</CardTitle>
            <Zap className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {metrics?.totalDecisions ? Math.round((metrics.autonomousDecisions / metrics.totalDecisions) * 100) : 0}%
            </div>
            <p className="text-xs text-muted-foreground">{metrics?.autonomousDecisions || 0} autonomous decisions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{Math.round(metrics?.successRate || 0)}%</div>
            <p className="text-xs text-muted-foreground">Successful executions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Confidence</CardTitle>
            <TrendingUp className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getConfidenceColor(metrics?.averageConfidence || 0)}`}>
              {Math.round((metrics?.averageConfidence || 0) * 100)}%
            </div>
            <p className="text-xs text-muted-foreground">Decision confidence</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Escalations</CardTitle>
            <User className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{metrics?.escalatedDecisions || 0}</div>
            <p className="text-xs text-muted-foreground">Human intervention required</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Time</CardTitle>
            <Clock className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Math.round(metrics?.averageProcessingTime || 0)}ms</div>
            <p className="text-xs text-muted-foreground">Processing time</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="recent" className="space-y-4">
        <TabsList>
          <TabsTrigger value="recent">Recent Decisions</TabsTrigger>
          <TabsTrigger value="analysis">Decision Analysis</TabsTrigger>
          <TabsTrigger value="settings">Configuration</TabsTrigger>
        </TabsList>

        <TabsContent value="recent" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent AI Decisions</CardTitle>
              <CardDescription>
                Latest autonomous decisions made by the AI engine
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {metrics?.recentDecisions?.map((decision) => (
                  <div
                    key={decision.id}
                    className="border rounded-lg p-4 hover:bg-gray-50 cursor-pointer"
                    onClick={() => setSelectedDecision(decision)}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline">Customer {decision.customerId}</Badge>
                        <Badge variant="secondary">{decision.requestType}</Badge>
                        <Badge className={getStatusColor(decision.execution.status)}>
                          {getStatusIcon(decision.execution.status)}
                          <span className="ml-1">{decision.execution.status}</span>
                        </Badge>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-500">
                          {new Date(decision.timestamp).toLocaleTimeString()}
                        </span>
                        <Badge variant={decision.autonomous ? 'default' : 'destructive'}>
                          {decision.autonomous ? 'Autonomous' : 'Escalated'}
                        </Badge>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                      <div>
                        <span className="text-sm text-gray-500">Action:</span>
                        <div className="font-medium">{decision.decision.action}</div>
                      </div>
                      <div>
                        <span className="text-sm text-gray-500">Confidence:</span>
                        <div className={`font-medium ${getConfidenceColor(decision.decision.confidence)}`}>
                          {Math.round(decision.decision.confidence * 100)}%
                        </div>
                      </div>
                      <div>
                        <span className="text-sm text-gray-500">Risk Level:</span>
                        <Badge className={getRiskColor(decision.decision.risk_level)}>
                          {decision.decision.risk_level}
                        </Badge>
                      </div>
                    </div>

                    <div className="text-sm text-gray-600 mb-2">
                      <strong>Rationale:</strong> {decision.decision.rationale}
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="text-sm text-gray-500">
                        Processing time: {decision.processingTime}ms
                      </div>
                      {decision.execution.status === 'failed' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            retryDecision(decision.id);
                          }}
                        >
                          Retry
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analysis" className="space-y-4">
          {selectedDecision ? (
            <Card>
              <CardHeader>
                <CardTitle>Decision Analysis - {selectedDecision.id}</CardTitle>
                <CardDescription>
                  Detailed breakdown of AI decision-making process
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="font-semibold mb-3">Decision Details</h3>
                    <div className="space-y-3">
                      <div className="p-3 bg-gray-50 rounded-lg">
                        <div className="flex justify-between items-center mb-2">
                          <span className="font-medium">Customer ID:</span>
                          <Badge variant="outline">{selectedDecision.customerId}</Badge>
                        </div>
                        <div className="flex justify-between items-center mb-2">
                          <span className="font-medium">Request Type:</span>
                          <Badge variant="secondary">{selectedDecision.requestType}</Badge>
                        </div>
                        <div className="flex justify-between items-center mb-2">
                          <span className="font-medium">Processing Mode:</span>
                          <Badge variant={selectedDecision.autonomous ? 'default' : 'destructive'}>
                            {selectedDecision.autonomous ? 'Autonomous' : 'Human Escalation'}
                          </Badge>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="font-medium">Processing Time:</span>
                          <span>{selectedDecision.processingTime}ms</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold mb-3">Decision Quality</h3>
                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <span>Confidence Score</span>
                          <span className={getConfidenceColor(selectedDecision.decision.confidence)}>
                            {Math.round(selectedDecision.decision.confidence * 100)}%
                          </span>
                        </div>
                        <Progress value={selectedDecision.decision.confidence * 100} className="h-2" />
                      </div>
                      <div className="p-3 bg-blue-50 rounded-lg">
                        <div className="flex justify-between items-center mb-2">
                          <span className="font-medium">Risk Assessment:</span>
                          <Badge className={getRiskColor(selectedDecision.decision.risk_level)}>
                            {selectedDecision.decision.risk_level}
                          </Badge>
                        </div>
                        <div className="text-sm text-gray-600">
                          Expected outcome: {selectedDecision.decision.expected_outcome}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-3">AI Reasoning</h3>
                  <div className="p-4 bg-green-50 rounded-lg">
                    <div className="flex items-start space-x-2">
                      <Bot className="h-5 w-5 text-green-600 mt-0.5" />
                      <div>
                        <div className="font-medium text-green-800 mb-1">Decision Rationale</div>
                        <p className="text-green-700">{selectedDecision.decision.rationale}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-3">Execution Results</h3>
                  <div className={`p-4 rounded-lg ${
                    selectedDecision.execution.status === 'completed' ? 'bg-green-50' :
                    selectedDecision.execution.status === 'failed' ? 'bg-red-50' :
                    selectedDecision.execution.status === 'escalated' ? 'bg-yellow-50' :
                    'bg-blue-50'
                  }`}>
                    <div className="flex items-center space-x-2 mb-2">
                      {getStatusIcon(selectedDecision.execution.status)}
                      <span className="font-medium">Status: {selectedDecision.execution.status}</span>
                    </div>
                    {selectedDecision.execution.result && (
                      <div className="text-sm">
                        <strong>Result:</strong> {JSON.stringify(selectedDecision.execution.result, null, 2)}
                      </div>
                    )}
                    {selectedDecision.execution.error && (
                      <div className="text-sm text-red-600">
                        <strong>Error:</strong> {selectedDecision.execution.error}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="flex items-center justify-center py-8">
                <p className="text-gray-500">Select a decision from the recent decisions tab to view detailed analysis</p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Decision Type Distribution</CardTitle>
              <CardDescription>
                Breakdown of decisions by request type
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {Object.entries(metrics?.decisionsByType || {}).map(([type, count]) => (
                  <div key={type} className="flex items-center justify-between">
                    <span className="capitalize">{type.replace('_', ' ')}</span>
                    <div className="flex items-center space-x-2">
                      <div className="w-32 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{
                            width: `${((count / (metrics?.totalDecisions || 1)) * 100)}%`
                          }}
                        ></div>
                      </div>
                      <span className="text-sm font-medium w-8">{count}</span>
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
              <CardTitle>Confidence Thresholds</CardTitle>
              <CardDescription>
                Configure minimum confidence levels for autonomous decisions by request type
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {thresholds && Object.entries(thresholds).map(([requestType, threshold]) => (
                  <div key={requestType} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <span className="font-medium capitalize">{requestType.replace('_', ' ')}</span>
                      <p className="text-sm text-gray-500">
                        Minimum confidence required for autonomous handling
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input
                        type="range"
                        min="0.5"
                        max="1"
                        step="0.05"
                        value={threshold}
                        onChange={(e) => updateConfidenceThreshold(requestType, parseFloat(e.target.value))}
                        className="w-32"
                      />
                      <span className="font-medium w-12">{Math.round(threshold * 100)}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Performance Optimization</CardTitle>
              <CardDescription>
                AI engine performance settings and optimization controls
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Alert>
                  <Settings className="h-4 w-4" />
                  <AlertDescription>
                    Performance optimization settings will be available in the next update.
                    Current system is operating at optimal parameters.
                  </AlertDescription>
                </Alert>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
