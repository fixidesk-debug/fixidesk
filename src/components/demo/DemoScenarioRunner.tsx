import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  CheckCircle, 
  Clock, 
  ArrowRight,
  Users,
  Phone,
  Mail,
  MessageSquare,
  Target,
  Zap
} from 'lucide-react';
import { testScenarios, demoCustomers, demoNotifications } from '@/utils/demoData';

interface ScenarioStep {
  id: string;
  description: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  duration: number;
  details?: string;
  data?: any;
}

interface DemoScenarioRunnerProps {
  onScenarioComplete?: (scenarioId: string, results: any) => void;
}

const DemoScenarioRunner: React.FC<DemoScenarioRunnerProps> = ({ onScenarioComplete }) => {
  const [selectedScenario, setSelectedScenario] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [scenarioSteps, setScenarioSteps] = useState<ScenarioStep[]>([]);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<any>(null);

  const scenarios = [
    {
      id: 'lead_to_customer',
      name: 'New Lead to Customer Journey',
      description: 'Complete workflow from lead capture through conversion',
      icon: <Users className="h-6 w-6" />,
      color: 'bg-blue-500',
      steps: [
        { description: 'Lead submits contact form on website', duration: 2000 },
        { description: 'AI automatically scores and segments lead', duration: 1500 },
        { description: 'Welcome email sequence triggered', duration: 1000 },
        { description: 'AI chat widget engages visitor', duration: 3000 },
        { description: 'Sales call automatically scheduled', duration: 2000 },
        { description: 'Personalized demo conducted', duration: 4000 },
        { description: 'Follow-up sequence initiated', duration: 1500 },
        { description: 'Deal closed and onboarding started', duration: 2000 }
      ]
    },
    {
      id: 'support_escalation',
      name: 'AI Chat to Human Escalation',
      description: 'Seamless escalation with full context preservation',
      icon: <MessageSquare className="h-6 w-6" />,
      color: 'bg-green-500',
      steps: [
        { description: 'Customer initiates chat with complex question', duration: 2000 },
        { description: 'AI searches knowledge base for solution', duration: 1500 },
        { description: 'AI determines human assistance needed', duration: 1000 },
        { description: 'Agent receives full conversation context', duration: 1500 },
        { description: 'Human agent takes over seamlessly', duration: 2000 },
        { description: 'Issue resolved with high satisfaction', duration: 3000 }
      ]
    },
    {
      id: 'cross_channel_campaign',
      name: 'Cross-Channel Marketing Campaign',
      description: 'Multi-channel campaign with intelligent follow-up',
      icon: <Target className="h-6 w-6" />,
      color: 'bg-purple-500',
      steps: [
        { description: 'Email campaign launched to prospect list', duration: 1500 },
        { description: 'Engagement tracking and lead scoring', duration: 2000 },
        { description: 'High-engagement prospects identified', duration: 1000 },
        { description: 'Automated call scheduling triggered', duration: 1500 },
        { description: 'Personalized calls with email context', duration: 4000 },
        { description: 'Outcomes tracked and campaigns optimized', duration: 2000 }
      ]
    },
    {
      id: 'voice_ai_integration',
      name: 'Voice AI Integration Demo',
      description: 'Complete voice calling with AI assistance',
      icon: <Phone className="h-6 w-6" />,
      color: 'bg-orange-500',
      steps: [
        { description: 'Incoming call received from customer', duration: 2000 },
        { description: 'AI identifies caller and loads context', duration: 1500 },
        { description: 'Real-time transcription and sentiment analysis', duration: 3000 },
        { description: 'AI suggests responses and next actions', duration: 2000 },
        { description: 'Call summary auto-generated', duration: 1500 },
        { description: 'Follow-up tasks created automatically', duration: 1000 }
      ]
    }
  ];

  const runScenario = async (scenarioId: string) => {
    const scenario = scenarios.find(s => s.id === scenarioId);
    if (!scenario) return;

    setSelectedScenario(scenarioId);
    setIsRunning(true);
    setCurrentStep(0);
    setProgress(0);
    setResults(null);

    const steps: ScenarioStep[] = scenario.steps.map((step, index) => ({
      id: `step_${index}`,
      description: step.description,
      status: 'pending',
      duration: step.duration
    }));

    setScenarioSteps(steps);

    // Execute steps sequentially
    for (let i = 0; i < steps.length; i++) {
      setCurrentStep(i);
      setScenarioSteps(prev => prev.map((step, index) => 
        index === i ? { ...step, status: 'running' } : step
      ));

      // Simulate step execution
      await new Promise(resolve => setTimeout(resolve, steps[i].duration));

      // Add realistic demo data based on step
      const stepData = generateStepData(scenarioId, i);
      
      setScenarioSteps(prev => prev.map((step, index) => 
        index === i ? { 
          ...step, 
          status: 'completed', 
          details: stepData.details,
          data: stepData.data 
        } : step
      ));

      setProgress(((i + 1) / steps.length) * 100);
    }

    // Generate final results
    const finalResults = generateScenarioResults(scenarioId);
    setResults(finalResults);
    setIsRunning(false);
    onScenarioComplete?.(scenarioId, finalResults);
  };

  const generateStepData = (scenarioId: string, stepIndex: number) => {
    const dataMap: any = {
      lead_to_customer: [
        { details: 'Lead: John Smith from Acme Corp', data: { leadScore: 85, source: 'website' } },
        { details: 'Score: 85/100 - High priority lead', data: { segment: 'enterprise', priority: 'high' } },
        { details: 'Email sent: Welcome to FixiDesk', data: { emailId: 'welcome_001', deliveryStatus: 'delivered' } },
        { details: 'Chat initiated: "Tell me about pricing"', data: { chatId: 'chat_001', sentiment: 'interested' } },
        { details: 'Call scheduled for tomorrow 2 PM', data: { callId: 'call_001', agent: 'Sarah Johnson' } },
        { details: 'Demo completed - very interested', data: { demoRating: 9, nextStep: 'proposal' } },
        { details: 'Follow-up email with proposal sent', data: { proposalId: 'prop_001', value: 45000 } },
        { details: 'Deal closed: $45,000 annual contract', data: { dealId: 'deal_001', value: 45000 } }
      ],
      support_escalation: [
        { details: 'Customer: "Integration with Salesforce not working"', data: { customerId: 'cust_002', issue: 'integration' } },
        { details: 'AI found 3 relevant articles', data: { articles: 3, confidence: 0.7 } },
        { details: 'Complex technical issue detected', data: { escalationReason: 'technical_complexity' } },
        { details: 'Agent Mike received full chat history', data: { agentId: 'agent_003', context: 'complete' } },
        { details: 'Agent took over chat seamlessly', data: { handoffTime: '15 seconds' } },
        { details: 'Issue resolved in 8 minutes', data: { resolutionTime: 8, satisfaction: 5 } }
      ],
      cross_channel_campaign: [
        { details: 'Campaign sent to 2,500 prospects', data: { sent: 2500, campaign: 'Q1_launch' } },
        { details: '875 opens, 210 clicks tracked', data: { opens: 875, clicks: 210, rate: 35 } },
        { details: '45 high-engagement prospects identified', data: { hotLeads: 45, score: '>80' } },
        { details: '15 calls scheduled automatically', data: { callsScheduled: 15, success: true } },
        { details: '12 calls completed, 8 interested', data: { completed: 12, interested: 8, conversion: 67 } },
        { details: 'Campaign ROI: 340%', data: { roi: 340, revenue: 85000 } }
      ],
      voice_ai_integration: [
        { details: 'Call from +1-555-0123 (John Smith)', data: { callerId: 'cust_001', identified: true } },
        { details: 'Customer context loaded instantly', data: { loadTime: '0.3s', context: 'complete' } },
        { details: 'Real-time transcription active', data: { accuracy: 96, sentiment: 'neutral' } },
        { details: 'AI suggests: "Offer premium upgrade"', data: { suggestion: 'upsell', confidence: 0.85 } },
        { details: 'Call summary: Interested in new features', data: { duration: '12m 30s', outcome: 'positive' } },
        { details: 'Follow-up demo scheduled automatically', data: { taskCreated: true, dueDate: 'tomorrow' } }
      ]
    };

    return dataMap[scenarioId]?.[stepIndex] || { details: 'Step completed', data: {} };
  };

  const generateScenarioResults = (scenarioId: string) => {
    const resultsMap: any = {
      lead_to_customer: {
        success: true,
        conversionRate: 23,
        timeToClose: '14 days',
        dealValue: 45000,
        touchpoints: 8,
        satisfaction: 4.8
      },
      support_escalation: {
        success: true,
        resolutionTime: '8 minutes',
        escalationTime: '15 seconds',
        customerSatisfaction: 5.0,
        aiAccuracy: 96,
        contextPreserved: true
      },
      cross_channel_campaign: {
        success: true,
        roi: 340,
        conversionRate: 12.8,
        revenue: 85000,
        engagementLift: 45,
        callConnectRate: 87
      },
      voice_ai_integration: {
        success: true,
        transcriptionAccuracy: 96,
        contextLoadTime: '0.3s',
        aiSuggestionAccuracy: 85,
        callOutcome: 'positive',
        automationSaved: '5 minutes'
      }
    };

    return resultsMap[scenarioId] || { success: true };
  };

  const resetScenario = () => {
    setSelectedScenario(null);
    setIsRunning(false);
    setCurrentStep(0);
    setScenarioSteps([]);
    setProgress(0);
    setResults(null);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5" />
            Demo Scenario Runner
          </CardTitle>
          <p className="text-sm text-gray-600">
            Test the unified FixiDesk platform with realistic scenarios
          </p>
        </CardHeader>
        <CardContent>
          {!selectedScenario ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scenarios.map((scenario) => (
                <Card key={scenario.id} className="cursor-pointer hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                      <div className={`p-3 rounded-lg ${scenario.color} text-white`}>
                        {scenario.icon}
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold mb-2">{scenario.name}</h3>
                        <p className="text-sm text-gray-600 mb-4">{scenario.description}</p>
                        <div className="flex items-center justify-between">
                          <Badge variant="outline">{scenario.steps.length} steps</Badge>
                          <Button
                            onClick={() => runScenario(scenario.id)}
                            size="sm"
                          >
                            <Play className="h-4 w-4 mr-2" />
                            Run Demo
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Scenario Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold">
                    {scenarios.find(s => s.id === selectedScenario)?.name}
                  </h3>
                  <p className="text-sm text-gray-600">
                    {scenarios.find(s => s.id === selectedScenario)?.description}
                  </p>
                </div>
                <div className="flex gap-2">
                  {!isRunning && (
                    <Button variant="outline" onClick={resetScenario}>
                      <RotateCcw className="h-4 w-4 mr-2" />
                      Reset
                    </Button>
                  )}
                </div>
              </div>

              {/* Progress */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Progress</span>
                  <span className="text-sm text-gray-600">{Math.round(progress)}%</span>
                </div>
                <Progress value={progress} className="h-2" />
              </div>

              {/* Steps */}
              <ScrollArea className="h-96">
                <div className="space-y-3">
                  {scenarioSteps.map((step, index) => (
                    <div
                      key={step.id}
                      className={`flex items-start gap-3 p-4 border rounded-lg ${
                        step.status === 'running' ? 'border-blue-500 bg-blue-50' :
                        step.status === 'completed' ? 'border-green-500 bg-green-50' :
                        'border-gray-200'
                      }`}
                    >
                      <div className="flex-shrink-0 mt-1">
                        {step.status === 'completed' ? (
                          <CheckCircle className="h-5 w-5 text-green-600" />
                        ) : step.status === 'running' ? (
                          <div className="h-5 w-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Clock className="h-5 w-5 text-gray-400" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{step.description}</p>
                        {step.details && (
                          <p className="text-sm text-gray-600 mt-1">{step.details}</p>
                        )}
                        {step.data && Object.keys(step.data).length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {Object.entries(step.data).map(([key, value]) => (
                              <Badge key={key} variant="secondary" className="text-xs">
                                {key}: {String(value)}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                      {index < scenarioSteps.length - 1 && step.status === 'completed' && (
                        <ArrowRight className="h-4 w-4 text-gray-400 mt-1" />
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>

              {/* Results */}
              {results && (
                <Card className="border-green-200 bg-green-50">
                  <CardHeader>
                    <CardTitle className="text-green-800 flex items-center gap-2">
                      <CheckCircle className="h-5 w-5" />
                      Scenario Completed Successfully
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {Object.entries(results).map(([key, value]) => (
                        <div key={key} className="text-center">
                          <div className="text-lg font-semibold text-green-800">
                            {String(value)}
                          </div>
                          <div className="text-sm text-green-600 capitalize">
                            {key.replace(/([A-Z])/g, ' $1').toLowerCase()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default DemoScenarioRunner;
