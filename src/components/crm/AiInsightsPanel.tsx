import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Brain, 
  TrendingUp, 
  Target, 
  Mail, 
  AlertTriangle,
  CheckCircle,
  Clock,
  Zap,
  Users,
  DollarSign
} from 'lucide-react';
import geminiCrmService from '@/services/geminiCrmService';

interface AiInsightsPanelProps {
  entityType: 'contact' | 'account' | 'opportunity';
  entityId: string;
  onActionTaken?: (action: string, data: any) => void;
}

interface ContactScore {
  score: number;
  confidence: number;
  factors: string[];
  recommendations: string[];
  priority: 'high' | 'medium' | 'low';
}

interface AccountInsights {
  health_score: number;
  growth_potential: 'high' | 'medium' | 'low';
  risk_factors: string[];
  opportunities: string[];
  next_actions: string[];
  relationship_strength: 'strong' | 'moderate' | 'weak';
}

interface OpportunityPrediction {
  win_probability: number;
  confidence: number;
  key_factors: string[];
  recommendations: string[];
  risk_factors: string[];
  timeline_prediction: string;
}

const AiInsightsPanel: React.FC<AiInsightsPanelProps> = ({
  entityType,
  entityId,
  onActionTaken
}) => {
  const [contactScore, setContactScore] = useState<ContactScore | null>(null);
  const [accountInsights, setAccountInsights] = useState<AccountInsights | null>(null);
  const [opportunityPrediction, setOpportunityPrediction] = useState<OpportunityPrediction | null>(null);
  const [emailContent, setEmailContent] = useState<any>(null);
  const [loading, setLoading] = useState({
    score: false,
    insights: false,
    prediction: false,
    email: false
  });

  useEffect(() => {
    loadAiData();
  }, [entityType, entityId]);

  const loadAiData = async () => {
    switch (entityType) {
      case 'contact':
        await loadContactScore();
        break;
      case 'account':
        await loadAccountInsights();
        break;
      case 'opportunity':
        await loadOpportunityPrediction();
        break;
    }
  };

  const loadContactScore = async () => {
    setLoading(prev => ({ ...prev, score: true }));
    try {
      const score = await geminiCrmService.scoreContact(entityId);
      setContactScore(score);
    } catch (error) {
      console.error('Failed to load contact score:', error);
    } finally {
      setLoading(prev => ({ ...prev, score: false }));
    }
  };

  const loadAccountInsights = async () => {
    setLoading(prev => ({ ...prev, insights: true }));
    try {
      const insights = await geminiCrmService.getAccountInsights(entityId);
      setAccountInsights(insights);
    } catch (error) {
      console.error('Failed to load account insights:', error);
    } finally {
      setLoading(prev => ({ ...prev, insights: false }));
    }
  };

  const loadOpportunityPrediction = async () => {
    setLoading(prev => ({ ...prev, prediction: true }));
    try {
      const prediction = await geminiCrmService.predictOpportunity(entityId);
      setOpportunityPrediction(prediction);
    } catch (error) {
      console.error('Failed to load opportunity prediction:', error);
    } finally {
      setLoading(prev => ({ ...prev, prediction: false }));
    }
  };

  const generateEmail = async (purpose: string) => {
    setLoading(prev => ({ ...prev, email: true }));
    try {
      const email = await geminiCrmService.generateEmail(entityId, purpose);
      setEmailContent(email);
      onActionTaken?.('email_generated', email);
    } catch (error) {
      console.error('Failed to generate email:', error);
    } finally {
      setLoading(prev => ({ ...prev, email: false }));
    }
  };

  const renderContactScoreTab = () => (
    <TabsContent value="score" className="space-y-4">
      {loading.score ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto"></div>
          <p className="text-sm text-gray-600 mt-2">Analyzing contact...</p>
        </div>
      ) : contactScore ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg font-semibold">Lead Score</h3>
                  <p className="text-sm text-gray-600">AI-powered lead qualification</p>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-bold text-purple-600">{contactScore.score}</div>
                  <div className="text-sm text-gray-500">out of 100</div>
                </div>
              </div>
              
              <Progress value={contactScore.score} className="mb-4" />
              
              <div className="flex items-center justify-between">
                <Badge className={geminiCrmService.getScoreColor(contactScore.score)}>
                  {geminiCrmService.getScoreLabel(contactScore.score)}
                </Badge>
                <Badge className={geminiCrmService.getPriorityColor(contactScore.priority)}>
                  {contactScore.priority.toUpperCase()} PRIORITY
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Target className="w-4 h-4" />
                Key Factors
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {contactScore.factors.map((factor, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <span>{factor}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Zap className="w-4 h-4" />
                Recommendations
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {contactScore.recommendations.map((rec, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <AlertTriangle className="w-4 h-4 text-yellow-500 mt-0.5 flex-shrink-0" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <div className="flex gap-2">
            <Button 
              onClick={() => generateEmail('follow-up')}
              disabled={loading.email}
              className="flex-1"
            >
              <Mail className="w-4 h-4 mr-2" />
              Generate Follow-up Email
            </Button>
            <Button 
              variant="outline"
              onClick={() => onActionTaken?.('schedule_call', contactScore)}
              className="flex-1"
            >
              <Clock className="w-4 h-4 mr-2" />
              Schedule Call
            </Button>
          </div>
        </div>
      ) : (
        <div className="text-center py-8">
          <Brain className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">No AI insights available</p>
          <Button onClick={loadContactScore} className="mt-4">
            Analyze Contact
          </Button>
        </div>
      )}
    </TabsContent>
  );

  const renderAccountInsightsTab = () => (
    <TabsContent value="insights" className="space-y-4">
      {loading.insights ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto"></div>
          <p className="text-sm text-gray-600 mt-2">Analyzing account...</p>
        </div>
      ) : accountInsights ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h3 className="text-sm font-medium text-gray-600">Health Score</h3>
                  <div className={`text-2xl font-bold ${geminiCrmService.getHealthScoreColor(accountInsights.health_score)}`}>
                    {accountInsights.health_score}/100
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-gray-600">Growth Potential</h3>
                  <Badge className={`mt-1 ${
                    accountInsights.growth_potential === 'high' ? 'bg-green-100 text-green-800' :
                    accountInsights.growth_potential === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {accountInsights.growth_potential.toUpperCase()}
                  </Badge>
                </div>
              </div>
              
              <Progress value={accountInsights.health_score} className="mt-4" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Growth Opportunities
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {accountInsights.opportunities.map((opp, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <DollarSign className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <span>{opp}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {accountInsights.risk_factors.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Risk Factors
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {accountInsights.risk_factors.map((risk, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                      <span>{risk}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Users className="w-4 h-4" />
                Next Actions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {accountInsights.next_actions.map((action, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <CheckCircle className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                    <span>{action}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="text-center py-8">
          <Brain className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">No account insights available</p>
          <Button onClick={loadAccountInsights} className="mt-4">
            Analyze Account
          </Button>
        </div>
      )}
    </TabsContent>
  );

  const renderOpportunityPredictionTab = () => (
    <TabsContent value="prediction" className="space-y-4">
      {loading.prediction ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto"></div>
          <p className="text-sm text-gray-600 mt-2">Analyzing opportunity...</p>
        </div>
      ) : opportunityPrediction ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <h3 className="text-lg font-semibold mb-2">Win Probability</h3>
                <div className={`text-4xl font-bold ${geminiCrmService.getWinProbabilityColor(opportunityPrediction.win_probability)}`}>
                  {opportunityPrediction.win_probability}%
                </div>
                <p className="text-sm text-gray-600 mt-2">
                  Confidence: {geminiCrmService.formatConfidence(opportunityPrediction.confidence)}
                </p>
              </div>
              
              <Progress value={opportunityPrediction.win_probability} className="mt-4" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Target className="w-4 h-4" />
                Key Success Factors
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {opportunityPrediction.key_factors.map((factor, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <span>{factor}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {opportunityPrediction.risk_factors.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Risk Factors
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {opportunityPrediction.risk_factors.map((risk, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                      <span>{risk}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Zap className="w-4 h-4" />
                Recommendations
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {opportunityPrediction.recommendations.map((rec, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <Zap className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <div className="bg-blue-50 p-4 rounded-lg">
            <h4 className="font-medium text-blue-900 mb-2">Timeline Prediction</h4>
            <p className="text-sm text-blue-800">{opportunityPrediction.timeline_prediction}</p>
          </div>
        </div>
      ) : (
        <div className="text-center py-8">
          <Brain className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">No opportunity prediction available</p>
          <Button onClick={loadOpportunityPrediction} className="mt-4">
            Analyze Opportunity
          </Button>
        </div>
      )}
    </TabsContent>
  );

  const renderEmailTab = () => (
    <TabsContent value="email" className="space-y-4">
      {emailContent ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Generated Email</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700">Subject</label>
                <div className="mt-1 p-3 bg-gray-50 rounded border">
                  {emailContent.subject}
                </div>
              </div>
              
              <div>
                <label className="text-sm font-medium text-gray-700">Body</label>
                <div className="mt-1 p-3 bg-gray-50 rounded border whitespace-pre-wrap">
                  {emailContent.body}
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <Badge variant="outline">
                  Tone: {emailContent.tone}
                </Badge>
                <Badge variant="outline">
                  Confidence: {geminiCrmService.formatConfidence(emailContent.confidence)}
                </Badge>
              </div>
              
              <div className="flex gap-2">
                <Button 
                  onClick={() => onActionTaken?.('use_email', emailContent)}
                  className="flex-1"
                >
                  Use This Email
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => generateEmail('follow-up')}
                  disabled={loading.email}
                  className="flex-1"
                >
                  Regenerate
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="text-center py-8">
            <Mail className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 mb-4">Generate personalized email content</p>
            
            <div className="grid grid-cols-2 gap-2">
              <Button 
                onClick={() => generateEmail('follow-up')}
                disabled={loading.email}
                variant="outline"
              >
                Follow-up
              </Button>
              <Button 
                onClick={() => generateEmail('introduction')}
                disabled={loading.email}
                variant="outline"
              >
                Introduction
              </Button>
              <Button 
                onClick={() => generateEmail('proposal')}
                disabled={loading.email}
                variant="outline"
              >
                Proposal
              </Button>
              <Button 
                onClick={() => generateEmail('meeting-request')}
                disabled={loading.email}
                variant="outline"
              >
                Meeting Request
              </Button>
            </div>
          </div>
        </div>
      )}
    </TabsContent>
  );

  return (
    <div className="w-80 border-l bg-gray-50 flex flex-col h-full">
      <div className="p-4 border-b bg-white">
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-purple-600" />
          <h3 className="font-semibold text-gray-900">AI Insights</h3>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <Tabs defaultValue={entityType === 'contact' ? 'score' : entityType === 'account' ? 'insights' : 'prediction'} className="w-full">
          <TabsList className="grid w-full grid-cols-2 m-2">
            {entityType === 'contact' && (
              <TabsTrigger value="score" className="text-xs">
                <Target className="w-3 h-3 mr-1" />
                Score
              </TabsTrigger>
            )}
            {entityType === 'account' && (
              <TabsTrigger value="insights" className="text-xs">
                <TrendingUp className="w-3 h-3 mr-1" />
                Insights
              </TabsTrigger>
            )}
            {entityType === 'opportunity' && (
              <TabsTrigger value="prediction" className="text-xs">
                <Target className="w-3 h-3 mr-1" />
                Prediction
              </TabsTrigger>
            )}
            <TabsTrigger value="email" className="text-xs">
              <Mail className="w-3 h-3 mr-1" />
              Email
            </TabsTrigger>
          </TabsList>

          <div className="p-4">
            {entityType === 'contact' && renderContactScoreTab()}
            {entityType === 'account' && renderAccountInsightsTab()}
            {entityType === 'opportunity' && renderOpportunityPredictionTab()}
            {renderEmailTab()}
          </div>
        </Tabs>
      </div>
    </div>
  );
};

export default AiInsightsPanel;
