import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Brain, 
  TrendingUp, 
  Users, 
  AlertTriangle, 
  CheckCircle, 
  Clock,
  Target,
  Activity
} from 'lucide-react';
import { aiOrchestratorApi } from '@/lib/api';

interface CustomerBehaviorProfile {
  customerId: string;
  timestamp: string;
  patterns: {
    engagement_level: number;
    intent_signals: string[];
    behavior_type: string;
    urgency_indicators: string[];
  };
  predictions: {
    likely_intent: {
      intent: string;
      confidence: number;
      reasoning: string;
    };
    next_action_probability: {
      contact_support: number;
      make_purchase: number;
      cancel_service: number;
      upgrade_plan: number;
    };
    support_need_likelihood: number;
    satisfaction_prediction: number;
    churn_risk_score: number;
    recommended_approach: string;
  };
  confidence: number;
}

interface PredictiveInsights {
  totalCustomersAnalyzed: number;
  highRiskCustomers: number;
  proactiveInterventions: number;
  accuracyRate: number;
  recentPredictions: CustomerBehaviorProfile[];
}

export const PredictiveIntentDashboard: React.FC = () => {
  const [insights, setInsights] = useState<PredictiveInsights | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerBehaviorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchPredictiveInsights();
    const interval = setInterval(fetchPredictiveInsights, 30000); // Update every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchPredictiveInsights = async () => {
    try {
      const response = await aiOrchestratorApi.get('/predictive-insights');
      setInsights(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch predictive insights');
      console.error('Error fetching predictive insights:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleProactiveAction = async (customerId: string, action: string) => {
    try {
      await aiOrchestratorApi.post('/proactive-action', {
        customerId,
        action,
        timestamp: new Date().toISOString()
      });
      
      // Refresh insights after action
      fetchPredictiveInsights();
    } catch (err) {
      console.error('Error executing proactive action:', err);
    }
  };

  const getIntentColor = (intent: string) => {
    const colors: Record<string, string> = {
      'billing_inquiry': 'bg-blue-100 text-blue-800',
      'technical_support': 'bg-red-100 text-red-800',
      'cancellation_intent': 'bg-red-100 text-red-800',
      'upgrade_interest': 'bg-green-100 text-green-800',
      'product_question': 'bg-purple-100 text-purple-800',
      'complaint': 'bg-orange-100 text-orange-800'
    };
    return colors[intent] || 'bg-gray-100 text-gray-800';
  };

  const getRiskLevel = (score: number) => {
    if (score > 0.7) return { level: 'High', color: 'text-red-600', bg: 'bg-red-100' };
    if (score > 0.4) return { level: 'Medium', color: 'text-yellow-600', bg: 'bg-yellow-100' };
    return { level: 'Low', color: 'text-green-600', bg: 'bg-green-100' };
  };

  const getApproachAction = (approach: string) => {
    const actions: Record<string, { label: string; color: string }> = {
      'proactive_support_outreach': { label: 'Initiate Support Chat', color: 'bg-blue-600' },
      'retention_intervention': { label: 'Retention Call', color: 'bg-red-600' },
      'sales_assistance': { label: 'Sales Outreach', color: 'bg-green-600' },
      'technical_support_ready': { label: 'Prepare Tech Support', color: 'bg-purple-600' },
      'standard_monitoring': { label: 'Continue Monitoring', color: 'bg-gray-600' }
    };
    return actions[approach] || { label: 'Monitor', color: 'bg-gray-600' };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2">Loading predictive insights...</span>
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
          <h1 className="text-3xl font-bold">Predictive Intent Engine</h1>
          <p className="text-gray-600">AI-powered customer behavior analysis and proactive intervention</p>
        </div>
        <Button onClick={fetchPredictiveInsights} variant="outline">
          <Activity className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Customers Analyzed</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{insights?.totalCustomersAnalyzed || 0}</div>
            <p className="text-xs text-muted-foreground">Active behavioral analysis</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">High Risk Customers</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{insights?.highRiskCustomers || 0}</div>
            <p className="text-xs text-muted-foreground">Requiring immediate attention</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Proactive Interventions</CardTitle>
            <Target className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{insights?.proactiveInterventions || 0}</div>
            <p className="text-xs text-muted-foreground">Successful predictions acted upon</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Accuracy Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{insights?.accuracyRate || 0}%</div>
            <p className="text-xs text-muted-foreground">Prediction accuracy</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="predictions" className="space-y-4">
        <TabsList>
          <TabsTrigger value="predictions">Recent Predictions</TabsTrigger>
          <TabsTrigger value="analysis">Detailed Analysis</TabsTrigger>
          <TabsTrigger value="actions">Recommended Actions</TabsTrigger>
        </TabsList>

        <TabsContent value="predictions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Customer Behavior Predictions</CardTitle>
              <CardDescription>
                Latest AI-powered behavioral analysis and intent predictions
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {insights?.recentPredictions?.map((prediction, index) => (
                  <div
                    key={index}
                    className="border rounded-lg p-4 hover:bg-gray-50 cursor-pointer"
                    onClick={() => setSelectedCustomer(prediction)}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline">Customer {prediction.customerId}</Badge>
                        <Badge className={getIntentColor(prediction.predictions.likely_intent?.intent || 'unknown')}>
                          {prediction.predictions.likely_intent?.intent || 'Unknown'}
                        </Badge>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-500">
                          Confidence: {Math.round(prediction.confidence * 100)}%
                        </span>
                        <Badge variant={getRiskLevel(prediction.predictions.churn_risk_score).level === 'High' ? 'destructive' : 'secondary'}>
                          {getRiskLevel(prediction.predictions.churn_risk_score).level} Risk
                        </Badge>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500">Support Need:</span>
                        <div className="mt-1">
                          <Progress value={prediction.predictions.support_need_likelihood * 100} className="h-2" />
                          <span className="text-xs">{Math.round(prediction.predictions.support_need_likelihood * 100)}%</span>
                        </div>
                      </div>
                      <div>
                        <span className="text-gray-500">Purchase Intent:</span>
                        <div className="mt-1">
                          <Progress value={prediction.predictions.next_action_probability.make_purchase * 100} className="h-2" />
                          <span className="text-xs">{Math.round(prediction.predictions.next_action_probability.make_purchase * 100)}%</span>
                        </div>
                      </div>
                      <div>
                        <span className="text-gray-500">Churn Risk:</span>
                        <div className="mt-1">
                          <Progress value={prediction.predictions.churn_risk_score * 100} className="h-2" />
                          <span className="text-xs">{Math.round(prediction.predictions.churn_risk_score * 100)}%</span>
                        </div>
                      </div>
                      <div>
                        <span className="text-gray-500">Satisfaction:</span>
                        <div className="mt-1">
                          <Progress value={prediction.predictions.satisfaction_prediction * 100} className="h-2" />
                          <span className="text-xs">{Math.round(prediction.predictions.satisfaction_prediction * 100)}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Brain className="h-4 w-4 text-blue-500" />
                        <span className="text-sm text-gray-600">
                          Behavior: {prediction.patterns.behavior_type}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        className={getApproachAction(prediction.predictions.recommended_approach).color}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleProactiveAction(prediction.customerId, prediction.predictions.recommended_approach);
                        }}
                      >
                        {getApproachAction(prediction.predictions.recommended_approach).label}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analysis" className="space-y-4">
          {selectedCustomer ? (
            <Card>
              <CardHeader>
                <CardTitle>Detailed Analysis - Customer {selectedCustomer.customerId}</CardTitle>
                <CardDescription>
                  Comprehensive behavioral analysis and predictions
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="font-semibold mb-3">Behavioral Patterns</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Engagement Level:</span>
                        <div className="flex items-center space-x-2">
                          <Progress value={selectedCustomer.patterns.engagement_level * 100} className="w-20 h-2" />
                          <span className="text-sm">{Math.round(selectedCustomer.patterns.engagement_level * 100)}%</span>
                        </div>
                      </div>
                      <div>
                        <span>Behavior Type:</span>
                        <Badge className="ml-2" variant="outline">{selectedCustomer.patterns.behavior_type}</Badge>
                      </div>
                      <div>
                        <span>Intent Signals:</span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {selectedCustomer.patterns.intent_signals.map((signal, idx) => (
                            <Badge key={idx} variant="secondary" className="text-xs">
                              {signal}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      {selectedCustomer.patterns.urgency_indicators.length > 0 && (
                        <div>
                          <span>Urgency Indicators:</span>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {selectedCustomer.patterns.urgency_indicators.map((indicator, idx) => (
                              <Badge key={idx} variant="destructive" className="text-xs">
                                {indicator}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold mb-3">AI Predictions</h3>
                    <div className="space-y-3">
                      <div className="p-3 bg-blue-50 rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium">Likely Intent</span>
                          <Badge className={getIntentColor(selectedCustomer.predictions.likely_intent?.intent)}>
                            {selectedCustomer.predictions.likely_intent?.intent}
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-600">
                          {selectedCustomer.predictions.likely_intent?.reasoning}
                        </p>
                        <div className="mt-2">
                          <Progress value={selectedCustomer.predictions.likely_intent?.confidence * 100} className="h-2" />
                          <span className="text-xs">Confidence: {Math.round(selectedCustomer.predictions.likely_intent?.confidence * 100)}%</span>
                        </div>
                      </div>

                      <div className="p-3 bg-gray-50 rounded-lg">
                        <span className="font-medium">Next Action Probabilities</span>
                        <div className="mt-2 space-y-2">
                          {Object.entries(selectedCustomer.predictions.next_action_probability).map(([action, probability]) => (
                            <div key={action} className="flex justify-between items-center">
                              <span className="text-sm capitalize">{action.replace('_', ' ')}</span>
                              <div className="flex items-center space-x-2">
                                <Progress value={probability * 100} className="w-16 h-2" />
                                <span className="text-xs w-8">{Math.round(probability * 100)}%</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-3">Recommended Approach</h3>
                  <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg">
                    <div>
                      <span className="font-medium">{selectedCustomer.predictions.recommended_approach}</span>
                      <p className="text-sm text-gray-600 mt-1">
                        Based on behavioral analysis and risk assessment
                      </p>
                    </div>
                    <Button
                      className={getApproachAction(selectedCustomer.predictions.recommended_approach).color}
                      onClick={() => handleProactiveAction(selectedCustomer.customerId, selectedCustomer.predictions.recommended_approach)}
                    >
                      Execute Action
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="flex items-center justify-center py-8">
                <p className="text-gray-500">Select a customer from the predictions tab to view detailed analysis</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="actions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recommended Proactive Actions</CardTitle>
              <CardDescription>
                AI-generated recommendations for customer engagement
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {insights?.recentPredictions
                  ?.filter(p => p.predictions.support_need_likelihood > 0.6 || p.predictions.churn_risk_score > 0.7)
                  .map((prediction, index) => (
                    <div key={index} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center space-x-2">
                          <Badge variant="outline">Customer {prediction.customerId}</Badge>
                          <Badge variant={getRiskLevel(prediction.predictions.churn_risk_score).level === 'High' ? 'destructive' : 'secondary'}>
                            {getRiskLevel(prediction.predictions.churn_risk_score).level} Priority
                          </Badge>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Clock className="h-4 w-4 text-gray-400" />
                          <span className="text-sm text-gray-500">
                            {new Date(prediction.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                        <div className="text-center p-3 bg-red-50 rounded">
                          <div className="text-lg font-bold text-red-600">
                            {Math.round(prediction.predictions.churn_risk_score * 100)}%
                          </div>
                          <div className="text-sm text-gray-600">Churn Risk</div>
                        </div>
                        <div className="text-center p-3 bg-blue-50 rounded">
                          <div className="text-lg font-bold text-blue-600">
                            {Math.round(prediction.predictions.support_need_likelihood * 100)}%
                          </div>
                          <div className="text-sm text-gray-600">Support Need</div>
                        </div>
                        <div className="text-center p-3 bg-green-50 rounded">
                          <div className="text-lg font-bold text-green-600">
                            {Math.round(prediction.predictions.satisfaction_prediction * 100)}%
                          </div>
                          <div className="text-sm text-gray-600">Satisfaction</div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-medium">Recommended Action:</span>
                          <span className="ml-2 text-gray-600">
                            {getApproachAction(prediction.predictions.recommended_approach).label}
                          </span>
                        </div>
                        <Button
                          className={getApproachAction(prediction.predictions.recommended_approach).color}
                          onClick={() => handleProactiveAction(prediction.customerId, prediction.predictions.recommended_approach)}
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Execute
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
