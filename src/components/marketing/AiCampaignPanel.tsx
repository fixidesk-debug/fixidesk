import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Brain, 
  TrendingUp, 
  Target, 
  Mail, 
  Users,
  BarChart3,
  Lightbulb,
  Zap,
  TestTube,
  Heart
} from 'lucide-react';
import geminiMarketingService from '@/services/geminiMarketingService';

interface AiCampaignPanelProps {
  campaignId?: string;
  campaignData?: any;
  onContentGenerated?: (content: any) => void;
  onOptimizationApplied?: (optimization: any) => void;
}

interface CampaignContent {
  subject_lines: string[];
  email_body: string;
  call_to_action: string;
  tone: string;
  confidence: number;
  personalization_suggestions: string[];
}

interface CampaignOptimization {
  recommendations: string[];
  predicted_improvement: number;
  suggested_changes: any;
  risk_factors: string[];
  priority_actions: string[];
}

interface PerformancePrediction {
  predicted_open_rate: number;
  predicted_click_rate: number;
  predicted_conversion_rate: number;
  confidence: number;
  factors: string[];
  benchmarks: any;
}

const AiCampaignPanel: React.FC<AiCampaignPanelProps> = ({
  campaignId,
  campaignData,
  onContentGenerated,
  onOptimizationApplied
}) => {
  const [generatedContent, setGeneratedContent] = useState<CampaignContent | null>(null);
  const [optimization, setOptimization] = useState<CampaignOptimization | null>(null);
  const [prediction, setPrediction] = useState<PerformancePrediction | null>(null);
  const [sentiment, setSentiment] = useState<any>(null);
  const [abTests, setAbTests] = useState<any>(null);
  const [loading, setLoading] = useState({
    content: false,
    optimization: false,
    prediction: false,
    sentiment: false,
    abtest: false
  });
  const [contentForm, setContentForm] = useState({
    campaignType: 'promotional',
    audience: 'general',
    goal: 'engagement'
  });

  useEffect(() => {
    if (campaignId) {
      loadCampaignAnalysis();
    }
  }, [campaignId]);

  const loadCampaignAnalysis = async () => {
    if (!campaignId) return;

    // Load optimization suggestions
    setLoading(prev => ({ ...prev, optimization: true }));
    try {
      const opt = await geminiMarketingService.optimizeCampaign(campaignId);
      setOptimization(opt);
    } catch (error) {
      console.error('Failed to load optimization:', error);
    } finally {
      setLoading(prev => ({ ...prev, optimization: false }));
    }

    // Load sentiment analysis
    setLoading(prev => ({ ...prev, sentiment: true }));
    try {
      const sent = await geminiMarketingService.analyzeSentiment(campaignId);
      setSentiment(sent);
    } catch (error) {
      console.error('Failed to load sentiment:', error);
    } finally {
      setLoading(prev => ({ ...prev, sentiment: false }));
    }
  };

  const generateContent = async () => {
    setLoading(prev => ({ ...prev, content: true }));
    try {
      const campaign = {
        type: contentForm.campaignType,
        goal: contentForm.goal,
        ...campaignData
      };
      const audience = { segment: contentForm.audience };
      
      const content = await geminiMarketingService.generateCampaignContent(campaign, audience);
      setGeneratedContent(content);
      onContentGenerated?.(content);
    } catch (error) {
      console.error('Failed to generate content:', error);
    } finally {
      setLoading(prev => ({ ...prev, content: false }));
    }
  };

  const predictPerformance = async () => {
    setLoading(prev => ({ ...prev, prediction: true }));
    try {
      const campaign = { ...campaignData, ...contentForm };
      const historical = {}; // This would come from actual historical data
      
      const pred = await geminiMarketingService.predictPerformance(campaign, historical);
      setPrediction(pred);
    } catch (error) {
      console.error('Failed to predict performance:', error);
    } finally {
      setLoading(prev => ({ ...prev, prediction: false }));
    }
  };

  const generateAbTests = async () => {
    if (!generatedContent) return;
    
    setLoading(prev => ({ ...prev, abtest: true }));
    try {
      const tests = await geminiMarketingService.generateAbTests(generatedContent);
      setAbTests(tests);
    } catch (error) {
      console.error('Failed to generate A/B tests:', error);
    } finally {
      setLoading(prev => ({ ...prev, abtest: false }));
    }
  };

  const renderContentGenerationTab = () => (
    <TabsContent value="content" className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <Lightbulb className="w-4 h-4" />
            Campaign Setup
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium">Campaign Type</label>
            <select 
              className="w-full mt-1 p-2 border rounded"
              value={contentForm.campaignType}
              onChange={(e) => setContentForm(prev => ({ ...prev, campaignType: e.target.value }))}
            >
              <option value="promotional">Promotional</option>
              <option value="educational">Educational</option>
              <option value="newsletter">Newsletter</option>
              <option value="welcome">Welcome Series</option>
              <option value="re-engagement">Re-engagement</option>
            </select>
          </div>
          
          <div>
            <label className="text-sm font-medium">Target Audience</label>
            <select 
              className="w-full mt-1 p-2 border rounded"
              value={contentForm.audience}
              onChange={(e) => setContentForm(prev => ({ ...prev, audience: e.target.value }))}
            >
              <option value="general">General Audience</option>
              <option value="enterprise">Enterprise</option>
              <option value="smb">Small Business</option>
              <option value="prospects">Prospects</option>
              <option value="customers">Existing Customers</option>
            </select>
          </div>
          
          <div>
            <label className="text-sm font-medium">Primary Goal</label>
            <select 
              className="w-full mt-1 p-2 border rounded"
              value={contentForm.goal}
              onChange={(e) => setContentForm(prev => ({ ...prev, goal: e.target.value }))}
            >
              <option value="engagement">Engagement</option>
              <option value="conversion">Conversion</option>
              <option value="awareness">Brand Awareness</option>
              <option value="retention">Customer Retention</option>
            </select>
          </div>
          
          <Button 
            onClick={generateContent}
            disabled={loading.content}
            className="w-full"
          >
            {loading.content ? 'Generating...' : 'Generate AI Content'}
          </Button>
        </CardContent>
      </Card>

      {generatedContent && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Mail className="w-4 h-4" />
              Generated Content
              <Badge variant="outline" className="ml-auto">
                {Math.round(generatedContent.confidence * 100)}% confidence
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Subject Lines</label>
              <div className="mt-2 space-y-2">
                {generatedContent.subject_lines.map((subject, index) => (
                  <div 
                    key={index}
                    className="p-3 bg-gray-50 border rounded cursor-pointer hover:bg-gray-100"
                    onClick={() => onContentGenerated?.({ ...generatedContent, selected_subject: subject })}
                  >
                    <p className="text-sm">{subject}</p>
                  </div>
                ))}
              </div>
            </div>
            
            <div>
              <label className="text-sm font-medium">Email Body</label>
              <div className="mt-1 p-3 bg-gray-50 border rounded max-h-40 overflow-y-auto">
                <p className="text-sm whitespace-pre-wrap">{generatedContent.email_body}</p>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Call to Action</label>
                <div className="mt-1 p-2 bg-blue-50 border border-blue-200 rounded text-center">
                  <span className="text-sm font-medium text-blue-800">{generatedContent.call_to_action}</span>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">Tone</label>
                <Badge className="mt-1 capitalize">{generatedContent.tone}</Badge>
              </div>
            </div>
            
            {generatedContent.personalization_suggestions.length > 0 && (
              <div>
                <label className="text-sm font-medium">Personalization Ideas</label>
                <ul className="mt-2 space-y-1">
                  {generatedContent.personalization_suggestions.map((suggestion, index) => (
                    <li key={index} className="text-sm text-gray-600 flex items-start gap-2">
                      <Zap className="w-3 h-3 text-yellow-500 mt-0.5 flex-shrink-0" />
                      {suggestion}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            
            <div className="flex gap-2">
              <Button 
                onClick={() => onContentGenerated?.(generatedContent)}
                className="flex-1"
              >
                Use This Content
              </Button>
              <Button 
                onClick={generateAbTests}
                disabled={loading.abtest}
                variant="outline"
                className="flex-1"
              >
                <TestTube className="w-4 h-4 mr-2" />
                Create A/B Tests
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </TabsContent>
  );

  const renderOptimizationTab = () => (
    <TabsContent value="optimization" className="space-y-4">
      {loading.optimization ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto"></div>
          <p className="text-sm text-gray-600 mt-2">Analyzing campaign...</p>
        </div>
      ) : optimization ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Performance Improvement
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600">
                  +{optimization.predicted_improvement}%
                </div>
                <p className="text-sm text-gray-600">Expected improvement</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Priority Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {optimization.priority_actions.map((action, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <Target className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                    <span>{action}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Suggested Changes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {optimization.suggested_changes.subject_line && (
                <div>
                  <label className="text-xs font-medium text-gray-600">Subject Line</label>
                  <div className="mt-1 p-2 bg-blue-50 border rounded text-sm">
                    {optimization.suggested_changes.subject_line}
                  </div>
                </div>
              )}
              
              {optimization.suggested_changes.timing && (
                <div>
                  <label className="text-xs font-medium text-gray-600">Optimal Timing</label>
                  <div className="mt-1 p-2 bg-green-50 border rounded text-sm">
                    {optimization.suggested_changes.timing}
                  </div>
                </div>
              )}
              
              {optimization.suggested_changes.segmentation && (
                <div>
                  <label className="text-xs font-medium text-gray-600">Segmentation</label>
                  <div className="mt-1 p-2 bg-yellow-50 border rounded text-sm">
                    {optimization.suggested_changes.segmentation}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Button 
            onClick={() => onOptimizationApplied?.(optimization)}
            className="w-full"
          >
            Apply Optimizations
          </Button>
        </div>
      ) : (
        <div className="text-center py-8">
          <TrendingUp className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">No optimization data available</p>
          {campaignId && (
            <Button onClick={loadCampaignAnalysis} className="mt-4">
              Analyze Campaign
            </Button>
          )}
        </div>
      )}
    </TabsContent>
  );

  const renderPredictionTab = () => (
    <TabsContent value="prediction" className="space-y-4">
      {prediction ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                Performance Prediction
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {prediction.predicted_open_rate}%
                  </div>
                  <p className="text-xs text-gray-600">Open Rate</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {prediction.predicted_click_rate}%
                  </div>
                  <p className="text-xs text-gray-600">Click Rate</p>
                </div>
              </div>
              
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600">
                  {prediction.predicted_conversion_rate}%
                </div>
                <p className="text-sm text-gray-600">Conversion Rate</p>
                <Badge variant="outline" className="mt-2">
                  {Math.round(prediction.confidence * 100)}% confidence
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Key Factors</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {prediction.factors.map((factor, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <Target className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                    <span>{factor}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {prediction.benchmarks && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Industry Benchmarks</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Industry Open Rate:</span>
                    <span className="font-medium">{prediction.benchmarks.industry_average_open}%</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Industry Click Rate:</span>
                    <span className="font-medium">{prediction.benchmarks.industry_average_click}%</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <div className="text-center py-8">
          <BarChart3 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 mb-4">Predict campaign performance</p>
          <Button onClick={predictPerformance} disabled={loading.prediction}>
            {loading.prediction ? 'Analyzing...' : 'Generate Prediction'}
          </Button>
        </div>
      )}
    </TabsContent>
  );

  const renderSentimentTab = () => (
    <TabsContent value="sentiment" className="space-y-4">
      {sentiment ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Heart className="w-4 h-4" />
                Campaign Sentiment
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center">
                <Badge className={geminiMarketingService.getSentimentColor(sentiment.overall_sentiment)}>
                  {sentiment.overall_sentiment.toUpperCase()}
                </Badge>
                <div className="mt-2">
                  <div className="text-2xl font-bold">
                    {sentiment.sentiment_score > 0 ? '+' : ''}{sentiment.sentiment_score}
                  </div>
                  <p className="text-sm text-gray-600">Sentiment Score</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Key Themes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {sentiment.key_themes.map((theme: string, index: number) => (
                  <Badge key={index} variant="outline" className="text-xs">
                    {theme}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          {sentiment.positive_aspects.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm text-green-700">What's Working</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1">
                  {sentiment.positive_aspects.map((aspect: string, index: number) => (
                    <li key={index} className="text-sm text-green-600">• {aspect}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {sentiment.negative_aspects.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm text-red-700">Areas for Improvement</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1">
                  {sentiment.negative_aspects.map((aspect: string, index: number) => (
                    <li key={index} className="text-sm text-red-600">• {aspect}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <div className="text-center py-8">
          <Heart className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">No sentiment data available</p>
          {campaignId && (
            <Button onClick={loadCampaignAnalysis} className="mt-4">
              Analyze Sentiment
            </Button>
          )}
        </div>
      )}
    </TabsContent>
  );

  return (
    <div className="w-80 border-l bg-gray-50 flex flex-col h-full">
      <div className="p-4 border-b bg-white">
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-purple-600" />
          <h3 className="font-semibold text-gray-900">AI Campaign Assistant</h3>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <Tabs defaultValue="content" className="w-full">
          <TabsList className="grid w-full grid-cols-4 m-2">
            <TabsTrigger value="content" className="text-xs">
              <Lightbulb className="w-3 h-3 mr-1" />
              Content
            </TabsTrigger>
            <TabsTrigger value="optimization" className="text-xs">
              <TrendingUp className="w-3 h-3 mr-1" />
              Optimize
            </TabsTrigger>
            <TabsTrigger value="prediction" className="text-xs">
              <BarChart3 className="w-3 h-3 mr-1" />
              Predict
            </TabsTrigger>
            <TabsTrigger value="sentiment" className="text-xs">
              <Heart className="w-3 h-3 mr-1" />
              Sentiment
            </TabsTrigger>
          </TabsList>

          <div className="p-4">
            {renderContentGenerationTab()}
            {renderOptimizationTab()}
            {renderPredictionTab()}
            {renderSentimentTab()}
          </div>
        </Tabs>
      </div>
    </div>
  );
};

export default AiCampaignPanel;
