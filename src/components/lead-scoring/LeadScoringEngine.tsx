import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { 
  Target, 
  TrendingUp, 
  Users, 
  MessageSquare, 
  Mail,
  Star,
  Settings,
  Plus,
  Edit,
  Trash2,
  Save
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { MarketingAPI } from '@/services/marketingApi';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface ScoringRule {
  id: string;
  name: string;
  description: string;
  event_type: string;
  points: number;
  conditions: Record<string, any>;
  active: boolean;
  created_at: string;
}

interface LeadScore {
  contact_id: string;
  contact_name: string;
  contact_email: string;
  current_score: number;
  previous_score: number;
  score_change: number;
  last_activity: string;
  qualification_status: 'cold' | 'warm' | 'hot' | 'qualified';
  activities: ScoringActivity[];
}

interface ScoringActivity {
  id: string;
  event_type: string;
  points_awarded: number;
  description: string;
  timestamp: string;
  rule_name: string;
}

export function LeadScoringEngine() {
  const { user } = useAuth();
  const [scoringRules, setScoringRules] = useState<ScoringRule[]>([]);
  const [leadScores, setLeadScores] = useState<LeadScore[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingRule, setEditingRule] = useState<ScoringRule | null>(null);
  const [newRule, setNewRule] = useState({
    name: '',
    description: '',
    event_type: 'chat_message',
    points: 10,
    conditions: {}
  });

  useEffect(() => {
    if (user) {
      loadScoringRules();
      loadLeadScores();
      setupRealtimeSubscription();
    }
  }, [user]);

  const loadScoringRules = async () => {
    try {
      const { data, error } = await supabase
        .from('scoring_rules')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setScoringRules(data || []);
    } catch (error) {
      console.error('Error loading scoring rules:', error);
    }
  };

  const loadLeadScores = async () => {
    setLoading(true);
    try {
      const { data: contacts } = await supabase
        .from('contacts')
        .select(`
          *,
          scoring_activities:scoring_activities(*)
        `)
        .eq('user_id', user?.id)
        .order('lead_score', { ascending: false });

      const scores: LeadScore[] = (contacts || []).map(contact => ({
        contact_id: contact.id,
        contact_name: contact.name,
        contact_email: contact.email,
        current_score: contact.lead_score || 0,
        previous_score: contact.previous_score || 0,
        score_change: (contact.lead_score || 0) - (contact.previous_score || 0),
        last_activity: contact.last_activity || contact.created_at,
        qualification_status: getQualificationStatus(contact.lead_score || 0),
        activities: contact.scoring_activities || []
      }));

      setLeadScores(scores);
    } catch (error) {
      console.error('Error loading lead scores:', error);
    } finally {
      setLoading(false);
    }
  };

  const setupRealtimeSubscription = () => {
    const channel = supabase
      .channel('scoring-updates')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'scoring_activities' },
        () => loadLeadScores()
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  };

  const getQualificationStatus = (score: number): 'cold' | 'warm' | 'hot' | 'qualified' => {
    if (score >= 80) return 'qualified';
    if (score >= 60) return 'hot';
    if (score >= 30) return 'warm';
    return 'cold';
  };

  const getStatusColor = (status: string) => {
    const colors = {
      cold: 'bg-blue-100 text-blue-800',
      warm: 'bg-yellow-100 text-yellow-800',
      hot: 'bg-orange-100 text-orange-800',
      qualified: 'bg-green-100 text-green-800'
    };
    return colors[status as keyof typeof colors] || colors.cold;
  };

  const createDefaultRules = async () => {
    const defaultRules = [
      {
        name: 'Chat Message Sent',
        description: 'User sends a message in chat',
        event_type: 'chat_message',
        points: 5,
        conditions: { message_type: 'text' },
        active: true
      },
      {
        name: 'Email Opened',
        description: 'User opens marketing email',
        event_type: 'email_open',
        points: 3,
        conditions: {},
        active: true
      },
      {
        name: 'Link Clicked',
        description: 'User clicks link in email',
        event_type: 'email_click',
        points: 8,
        conditions: {},
        active: true
      },
      {
        name: 'Form Submitted',
        description: 'User submits contact form',
        event_type: 'form_submit',
        points: 15,
        conditions: {},
        active: true
      },
      {
        name: 'Page Visit - Pricing',
        description: 'User visits pricing page',
        event_type: 'page_visit',
        points: 12,
        conditions: { page: '/pricing' },
        active: true
      },
      {
        name: 'File Download',
        description: 'User downloads resource',
        event_type: 'file_download',
        points: 10,
        conditions: {},
        active: true
      }
    ];

    try {
      const { error } = await supabase
        .from('scoring_rules')
        .insert(defaultRules.map(rule => ({ ...rule, user_id: user?.id })));

      if (error) throw error;
      loadScoringRules();
      toast.success('Default scoring rules created');
    } catch (error) {
      console.error('Error creating default rules:', error);
      toast.error('Failed to create default rules');
    }
  };

  const saveRule = async () => {
    try {
      if (editingRule) {
        const { error } = await supabase
          .from('scoring_rules')
          .update(newRule)
          .eq('id', editingRule.id);
        if (error) throw error;
        toast.success('Rule updated successfully');
      } else {
        const { error } = await supabase
          .from('scoring_rules')
          .insert([{ ...newRule, user_id: user?.id, active: true }]);
        if (error) throw error;
        toast.success('Rule created successfully');
      }

      setEditingRule(null);
      setNewRule({
        name: '',
        description: '',
        event_type: 'chat_message',
        points: 10,
        conditions: {}
      });
      loadScoringRules();
    } catch (error) {
      console.error('Error saving rule:', error);
      toast.error('Failed to save rule');
    }
  };

  const deleteRule = async (ruleId: string) => {
    try {
      const { error } = await supabase
        .from('scoring_rules')
        .delete()
        .eq('id', ruleId);

      if (error) throw error;
      loadScoringRules();
      toast.success('Rule deleted successfully');
    } catch (error) {
      console.error('Error deleting rule:', error);
      toast.error('Failed to delete rule');
    }
  };

  const toggleRuleStatus = async (ruleId: string, active: boolean) => {
    try {
      const { error } = await supabase
        .from('scoring_rules')
        .update({ active })
        .eq('id', ruleId);

      if (error) throw error;
      loadScoringRules();
    } catch (error) {
      console.error('Error updating rule status:', error);
    }
  };

  const processEvent = async (contactId: string, eventType: string, eventData: any) => {
    try {
      // Find matching rules
      const matchingRules = scoringRules.filter(rule => 
        rule.active && 
        rule.event_type === eventType &&
        matchesConditions(eventData, rule.conditions)
      );

      let totalPoints = 0;
      const activities: any[] = [];

      for (const rule of matchingRules) {
        totalPoints += rule.points;
        activities.push({
          contact_id: contactId,
          rule_id: rule.id,
          event_type: eventType,
          points_awarded: rule.points,
          description: `${rule.name}: ${rule.description}`,
          event_data: eventData,
          user_id: user?.id
        });
      }

      if (totalPoints > 0) {
        // Record activities
        await supabase
          .from('scoring_activities')
          .insert(activities);

        // Update contact score
        const { data: contact } = await supabase
          .from('contacts')
          .select('lead_score')
          .eq('id', contactId)
          .single();

        const currentScore = contact?.lead_score || 0;
        const newScore = currentScore + totalPoints;

        await supabase
          .from('contacts')
          .update({ 
            lead_score: newScore,
            previous_score: currentScore,
            last_activity: new Date().toISOString()
          })
          .eq('id', contactId);

        // Trigger automation if qualified
        if (newScore >= 80 && currentScore < 80) {
          await triggerQualificationAutomation(contactId);
        }

        loadLeadScores();
      }
    } catch (error) {
      console.error('Error processing scoring event:', error);
    }
  };

  const matchesConditions = (eventData: any, conditions: Record<string, any>): boolean => {
    for (const [key, value] of Object.entries(conditions)) {
      if (eventData[key] !== value) {
        return false;
      }
    }
    return true;
  };

  const triggerQualificationAutomation = async (contactId: string) => {
    try {
      // Create high-priority automation execution
      await supabase
        .from('automation_executions')
        .insert([{
          rule_id: 'lead-qualification',
          contact_id: contactId,
          user_id: user?.id,
          status: 'pending',
          priority: 'high',
          trigger_data: { event: 'lead_qualified', score_threshold: 80 }
        }]);
    } catch (error) {
      console.error('Error triggering qualification automation:', error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Lead Scoring Engine</h2>
          <p className="text-muted-foreground">
            Automatically score and qualify leads based on their behavior
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={createDefaultRules}>
            <Target className="h-4 w-4 mr-2" />
            Add Default Rules
          </Button>
          <Button onClick={() => setEditingRule({} as ScoringRule)}>
            <Plus className="h-4 w-4 mr-2" />
            Create Rule
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Rules</CardTitle>
            <Settings className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {scoringRules.filter(r => r.active).length}
            </div>
            <p className="text-xs text-muted-foreground">
              {scoringRules.length} total rules
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Qualified Leads</CardTitle>
            <Star className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {leadScores.filter(l => l.qualification_status === 'qualified').length}
            </div>
            <p className="text-xs text-muted-foreground">
              Score ≥ 80 points
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Hot Leads</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">
              {leadScores.filter(l => l.qualification_status === 'hot').length}
            </div>
            <p className="text-xs text-muted-foreground">
              Score 60-79 points
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Score</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {leadScores.length > 0 
                ? Math.round(leadScores.reduce((sum, l) => sum + l.current_score, 0) / leadScores.length)
                : 0
              }
            </div>
            <p className="text-xs text-muted-foreground">
              Across all contacts
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="scores" className="space-y-4">
        <TabsList>
          <TabsTrigger value="scores">Lead Scores</TabsTrigger>
          <TabsTrigger value="rules">Scoring Rules</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="scores" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Lead Scores</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {leadScores.map((lead) => (
                  <div key={lead.contact_id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full flex items-center justify-center">
                        <span className="text-white font-medium">
                          {lead.contact_name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <div className="font-medium">{lead.contact_name}</div>
                        <div className="text-sm text-muted-foreground">{lead.contact_email}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-center">
                        <div className="text-2xl font-bold">{lead.current_score}</div>
                        <div className="text-xs text-muted-foreground">Score</div>
                      </div>

                      <div className="text-center">
                        <div className={`text-lg font-bold ${lead.score_change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {lead.score_change >= 0 ? '+' : ''}{lead.score_change}
                        </div>
                        <div className="text-xs text-muted-foreground">Change</div>
                      </div>

                      <Badge className={getStatusColor(lead.qualification_status)}>
                        {lead.qualification_status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rules" className="space-y-4">
          <div className="grid gap-4">
            {scoringRules.map((rule) => (
              <Card key={rule.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">{rule.name}</CardTitle>
                      <p className="text-sm text-muted-foreground">{rule.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={rule.active ? "default" : "secondary"}>
                        {rule.active ? 'Active' : 'Inactive'}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingRule(rule)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteRule(rule.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <span className="text-sm">Event: {rule.event_type}</span>
                      <span className="text-sm font-bold">+{rule.points} points</span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleRuleStatus(rule.id, !rule.active)}
                    >
                      {rule.active ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Score Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span>Cold (0-29)</span>
                    <span className="font-bold">
                      {leadScores.filter(l => l.qualification_status === 'cold').length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Warm (30-59)</span>
                    <span className="font-bold">
                      {leadScores.filter(l => l.qualification_status === 'warm').length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Hot (60-79)</span>
                    <span className="font-bold">
                      {leadScores.filter(l => l.qualification_status === 'hot').length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Qualified (80+)</span>
                    <span className="font-bold">
                      {leadScores.filter(l => l.qualification_status === 'qualified').length}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Top Scoring Events</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {scoringRules
                    .sort((a, b) => b.points - a.points)
                    .slice(0, 5)
                    .map((rule) => (
                      <div key={rule.id} className="flex justify-between">
                        <span className="truncate">{rule.name}</span>
                        <span className="font-bold">+{rule.points}</span>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {editingRule && (
        <Card>
          <CardHeader>
            <CardTitle>
              {editingRule.id ? 'Edit Scoring Rule' : 'Create Scoring Rule'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="text-sm font-medium">Rule Name</label>
                <Input
                  value={newRule.name}
                  onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
                  placeholder="Enter rule name"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Points</label>
                <Input
                  type="number"
                  value={newRule.points}
                  onChange={(e) => setNewRule({ ...newRule, points: parseInt(e.target.value) })}
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <Input
                value={newRule.description}
                onChange={(e) => setNewRule({ ...newRule, description: e.target.value })}
                placeholder="Describe when this rule applies"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Event Type</label>
              <select
                value={newRule.event_type}
                onChange={(e) => setNewRule({ ...newRule, event_type: e.target.value })}
                className="w-full px-3 py-2 border rounded-md"
              >
                <option value="chat_message">Chat Message</option>
                <option value="email_open">Email Open</option>
                <option value="email_click">Email Click</option>
                <option value="page_visit">Page Visit</option>
                <option value="form_submit">Form Submit</option>
                <option value="file_download">File Download</option>
              </select>
            </div>
            <div className="flex gap-2">
              <Button onClick={saveRule}>
                <Save className="h-4 w-4 mr-2" />
                Save Rule
              </Button>
              <Button variant="outline" onClick={() => setEditingRule(null)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

