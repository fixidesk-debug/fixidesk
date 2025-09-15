import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Brain, 
  MessageSquare, 
  TrendingUp, 
  Settings, 
  Lightbulb,
  AlertTriangle,
  CheckCircle,
  Clock,
  Zap
} from 'lucide-react';
import geminiChatService from '@/services/geminiChatService';

interface GeminiAiPanelProps {
  conversationId: string;
  currentMessage?: string;
  onSuggestionSelect: (suggestion: string) => void;
  onSettingsChange?: (settings: any) => void;
}

interface Suggestion {
  content: string;
  confidence: number;
  suggestions: string[];
  escalate: boolean;
}

interface SentimentData {
  sentiment: 'positive' | 'neutral' | 'negative';
  emotion: string;
  urgency: 'low' | 'medium' | 'high';
  confidence: number;
  key_concerns: string[];
}

interface ConversationSummary {
  summary: string;
  key_points: string[];
  resolution_status: 'resolved' | 'pending' | 'in_progress';
  follow_up_required: boolean;
}

const GeminiAiPanel: React.FC<GeminiAiPanelProps> = ({
  conversationId,
  currentMessage = '',
  onSuggestionSelect,
  onSettingsChange
}) => {
  const [suggestions, setSuggestions] = useState<Suggestion | null>(null);
  const [sentiment, setSentiment] = useState<SentimentData | null>(null);
  const [summary, setSummary] = useState<ConversationSummary | null>(null);
  const [settings, setSettings] = useState({
    auto_reply_enabled: false,
    suggestion_enabled: true,
    sentiment_analysis_enabled: true,
    conversation_summary_enabled: true
  });
  const [loading, setLoading] = useState({
    suggestions: false,
    sentiment: false,
    summary: false,
    settings: false
  });
  const [draftMessage, setDraftMessage] = useState('');

  useEffect(() => {
    loadSettings();
    if (settings.sentiment_analysis_enabled) {
      analyzeSentiment();
    }
    if (settings.conversation_summary_enabled) {
      generateSummary();
    }
  }, [conversationId]);

  useEffect(() => {
    if (currentMessage && settings.suggestion_enabled) {
      const debounceTimer = setTimeout(() => {
        getSuggestions(currentMessage);
      }, 500);
      return () => clearTimeout(debounceTimer);
    }
  }, [currentMessage, settings.suggestion_enabled]);

  const loadSettings = async () => {
    setLoading(prev => ({ ...prev, settings: true }));
    try {
      const result = await geminiChatService.getSettings();
      if (result) {
        setSettings(result);
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    } finally {
      setLoading(prev => ({ ...prev, settings: false }));
    }
  };

  const getSuggestions = async (message?: string) => {
    if (!settings.suggestion_enabled) return;
    
    setLoading(prev => ({ ...prev, suggestions: true }));
    try {
      const result = await geminiChatService.suggestReply(conversationId, message || draftMessage);
      setSuggestions(result);
    } catch (error) {
      console.error('Failed to get suggestions:', error);
    } finally {
      setLoading(prev => ({ ...prev, suggestions: false }));
    }
  };

  const analyzeSentiment = async () => {
    if (!settings.sentiment_analysis_enabled || !currentMessage) return;
    
    setLoading(prev => ({ ...prev, sentiment: true }));
    try {
      const result = await geminiChatService.analyzeSentiment(conversationId, currentMessage);
      setSentiment(result);
    } catch (error) {
      console.error('Failed to analyze sentiment:', error);
    } finally {
      setLoading(prev => ({ ...prev, sentiment: false }));
    }
  };

  const generateSummary = async () => {
    if (!settings.conversation_summary_enabled) return;
    
    setLoading(prev => ({ ...prev, summary: true }));
    try {
      const result = await geminiChatService.summarizeConversation(conversationId);
      setSummary(result);
    } catch (error) {
      console.error('Failed to generate summary:', error);
    } finally {
      setLoading(prev => ({ ...prev, summary: false }));
    }
  };

  const updateSettings = async (key: string, value: boolean) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    
    try {
      await geminiChatService.updateSettings({ [key]: value });
      onSettingsChange?.(newSettings);
    } catch (error) {
      console.error('Failed to update settings:', error);
      // Revert on failure
      setSettings(settings);
    }
  };

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'positive': return 'text-green-600 bg-green-50';
      case 'negative': return 'text-red-600 bg-red-50';
      default: return 'text-yellow-600 bg-yellow-50';
    }
  };

  const getUrgencyIcon = (urgency: string) => {
    switch (urgency) {
      case 'high': return <AlertTriangle className="w-4 h-4 text-red-500" />;
      case 'medium': return <Clock className="w-4 h-4 text-yellow-500" />;
      default: return <CheckCircle className="w-4 h-4 text-green-500" />;
    }
  };

  return (
    <div className="w-80 border-l bg-gray-50 flex flex-col h-full">
      <div className="p-4 border-b bg-white">
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-purple-600" />
          <h3 className="font-semibold text-gray-900">Gemini AI Assistant</h3>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <Tabs defaultValue="suggestions" className="w-full">
          <TabsList className="grid w-full grid-cols-4 m-2">
            <TabsTrigger value="suggestions" className="text-xs">
              <Lightbulb className="w-3 h-3 mr-1" />
              Suggest
            </TabsTrigger>
            <TabsTrigger value="sentiment" className="text-xs">
              <TrendingUp className="w-3 h-3 mr-1" />
              Mood
            </TabsTrigger>
            <TabsTrigger value="summary" className="text-xs">
              <MessageSquare className="w-3 h-3 mr-1" />
              Summary
            </TabsTrigger>
            <TabsTrigger value="settings" className="text-xs">
              <Settings className="w-3 h-3 mr-1" />
              Settings
            </TabsTrigger>
          </TabsList>

          <TabsContent value="suggestions" className="p-4 space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Zap className="w-4 h-4" />
                  AI Suggestions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Textarea
                    placeholder="Type your message to get AI suggestions..."
                    value={draftMessage}
                    onChange={(e) => setDraftMessage(e.target.value)}
                    className="min-h-[60px] text-sm"
                  />
                  <Button 
                    onClick={() => getSuggestions()}
                    disabled={loading.suggestions || !draftMessage.trim()}
                    className="w-full mt-2"
                    size="sm"
                  >
                    {loading.suggestions ? 'Analyzing...' : 'Get Suggestions'}
                  </Button>
                </div>

                {suggestions && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-600">AI Recommendation</span>
                      <Badge variant="outline" className="text-xs">
                        {Math.round(suggestions.confidence * 100)}% confident
                      </Badge>
                    </div>
                    
                    <div 
                      className="p-3 bg-blue-50 border border-blue-200 rounded-lg cursor-pointer hover:bg-blue-100 transition-colors"
                      onClick={() => onSuggestionSelect(suggestions.content)}
                    >
                      <p className="text-sm text-gray-800">{suggestions.content}</p>
                    </div>

                    {suggestions.escalate && (
                      <div className="p-2 bg-orange-50 border border-orange-200 rounded-lg">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-orange-600" />
                          <span className="text-xs text-orange-800 font-medium">
                            Consider escalating to human agent
                          </span>
                        </div>
                      </div>
                    )}

                    {suggestions.suggestions.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-xs text-gray-600">Alternative suggestions:</span>
                        {suggestions.suggestions.slice(0, 3).map((alt, index) => (
                          <div
                            key={index}
                            className="p-2 bg-gray-50 border rounded cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => onSuggestionSelect(alt)}
                          >
                            <p className="text-xs text-gray-700">{alt}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sentiment" className="p-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  Sentiment Analysis
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loading.sentiment ? (
                  <div className="text-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600 mx-auto"></div>
                    <p className="text-xs text-gray-600 mt-2">Analyzing sentiment...</p>
                  </div>
                ) : sentiment ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge className={getSentimentColor(sentiment.sentiment)}>
                        {sentiment.sentiment.toUpperCase()}
                      </Badge>
                      <div className="flex items-center gap-1">
                        {getUrgencyIcon(sentiment.urgency)}
                        <span className="text-xs text-gray-600">{sentiment.urgency} urgency</span>
                      </div>
                    </div>

                    <div>
                      <span className="text-xs font-medium text-gray-700">Emotion:</span>
                      <p className="text-sm text-gray-600 capitalize">{sentiment.emotion}</p>
                    </div>

                    <div>
                      <span className="text-xs font-medium text-gray-700">Confidence:</span>
                      <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                        <div 
                          className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${sentiment.confidence * 100}%` }}
                        ></div>
                      </div>
                      <span className="text-xs text-gray-600">{Math.round(sentiment.confidence * 100)}%</span>
                    </div>

                    {sentiment.key_concerns.length > 0 && (
                      <div>
                        <span className="text-xs font-medium text-gray-700">Key Concerns:</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {sentiment.key_concerns.map((concern, index) => (
                            <Badge key={index} variant="secondary" className="text-xs">
                              {concern}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <TrendingUp className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-xs text-gray-600">No sentiment data available</p>
                    <Button 
                      onClick={analyzeSentiment}
                      variant="outline"
                      size="sm"
                      className="mt-2"
                    >
                      Analyze Current Message
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="summary" className="p-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  Conversation Summary
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loading.summary ? (
                  <div className="text-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600 mx-auto"></div>
                    <p className="text-xs text-gray-600 mt-2">Generating summary...</p>
                  </div>
                ) : summary ? (
                  <div className="space-y-3">
                    <div>
                      <span className="text-xs font-medium text-gray-700">Summary:</span>
                      <p className="text-sm text-gray-600 mt-1">{summary.summary}</p>
                    </div>

                    {summary.key_points.length > 0 && (
                      <div>
                        <span className="text-xs font-medium text-gray-700">Key Points:</span>
                        <ul className="text-sm text-gray-600 mt-1 space-y-1">
                          {summary.key_points.map((point, index) => (
                            <li key={index} className="flex items-start gap-2">
                              <span className="text-purple-600 mt-1">•</span>
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-medium text-gray-700">Status:</span>
                        <Badge 
                          variant={summary.resolution_status === 'resolved' ? 'default' : 'secondary'}
                          className="ml-2"
                        >
                          {summary.resolution_status}
                        </Badge>
                      </div>
                      
                      {summary.follow_up_required && (
                        <Badge variant="outline" className="text-orange-600 border-orange-600">
                          Follow-up needed
                        </Badge>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <MessageSquare className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-xs text-gray-600">No summary available</p>
                    <Button 
                      onClick={generateSummary}
                      variant="outline"
                      size="sm"
                      className="mt-2"
                    >
                      Generate Summary
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="settings" className="p-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  AI Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-medium">Auto Reply</span>
                    <p className="text-xs text-gray-600">Automatically respond to messages</p>
                  </div>
                  <Switch
                    checked={settings.auto_reply_enabled}
                    onCheckedChange={(checked) => updateSettings('auto_reply_enabled', checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-medium">Suggestions</span>
                    <p className="text-xs text-gray-600">Show AI reply suggestions</p>
                  </div>
                  <Switch
                    checked={settings.suggestion_enabled}
                    onCheckedChange={(checked) => updateSettings('suggestion_enabled', checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-medium">Sentiment Analysis</span>
                    <p className="text-xs text-gray-600">Analyze customer emotions</p>
                  </div>
                  <Switch
                    checked={settings.sentiment_analysis_enabled}
                    onCheckedChange={(checked) => updateSettings('sentiment_analysis_enabled', checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-medium">Summaries</span>
                    <p className="text-xs text-gray-600">Generate conversation summaries</p>
                  </div>
                  <Switch
                    checked={settings.conversation_summary_enabled}
                    onCheckedChange={(checked) => updateSettings('conversation_summary_enabled', checked)}
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default GeminiAiPanel;
