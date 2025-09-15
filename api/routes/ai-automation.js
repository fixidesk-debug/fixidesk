const express = require('express');
const router = express.Router();
const AdvancedAutomationOrchestrator = require('../../ai-orchestrator/services/AdvancedAutomationOrchestrator');

// Initialize the AI orchestrator
const aiOrchestrator = new AdvancedAutomationOrchestrator();

// Middleware for authentication (implement as needed)
const authenticateRequest = (req, res, next) => {
  // Add authentication logic here
  next();
};

// Apply authentication to all routes
router.use(authenticateRequest);

// Workflow Management Routes
router.get('/workflows', async (req, res) => {
  try {
    const workflows = Array.from(aiOrchestrator.workflows.values());
    res.json({ 
      success: true, 
      workflows: workflows.map(w => ({
        ...w,
        lastRun: w.lastRun || new Date().toISOString()
      }))
    });
  } catch (error) {
    console.error('Get workflows error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/workflows', async (req, res) => {
  try {
    const { name, description, triggers, actions, conditions, aiEnabled } = req.body;
    
    const workflow = await aiOrchestrator.createWorkflow(name, {
      description,
      triggers: triggers || [],
      actions: actions || [],
      conditions: conditions || [],
      aiEnabled: aiEnabled !== false
    });
    
    res.json({ success: true, workflow });
  } catch (error) {
    console.error('Create workflow error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/workflows/:id/toggle', async (req, res) => {
  try {
    const { id } = req.params;
    const workflow = aiOrchestrator.workflows.get(id);
    
    if (!workflow) {
      return res.status(404).json({ success: false, error: 'Workflow not found' });
    }
    
    workflow.status = workflow.status === 'active' ? 'paused' : 'active';
    
    res.json({ success: true, workflow });
  } catch (error) {
    console.error('Toggle workflow error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/workflows/:id/execute', async (req, res) => {
  try {
    const { id } = req.params;
    const workflow = aiOrchestrator.workflows.get(id);
    
    if (!workflow) {
      return res.status(404).json({ success: false, error: 'Workflow not found' });
    }
    
    const execution = await aiOrchestrator.executeWorkflow(workflow, req.body.data || {});
    
    res.json({ success: true, execution });
  } catch (error) {
    console.error('Execute workflow error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.delete('/workflows/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = aiOrchestrator.workflows.delete(id);
    
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Workflow not found' });
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Delete workflow error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Lead Scoring Routes
router.get('/lead-scores', async (req, res) => {
  try {
    // Mock lead scores - in production, fetch from database
    const leadScores = [
      {
        id: '1',
        name: 'John Smith',
        email: 'john@techcorp.com',
        score: 85,
        factors: {
          demographic: 75,
          behavioral: 90,
          engagement: 80,
          firmographic: 95
        },
        recommendation: 'High-value lead - immediate sales follow-up recommended',
        assignedAgent: null
      },
      {
        id: '2',
        name: 'Sarah Johnson',
        email: 'sarah@startup.io',
        score: 72,
        factors: {
          demographic: 60,
          behavioral: 85,
          engagement: 70,
          firmographic: 75
        },
        recommendation: 'Good potential - nurture with educational content',
        assignedAgent: 'Agent Smith'
      },
      {
        id: '3',
        name: 'Mike Chen',
        email: 'mike@enterprise.com',
        score: 91,
        factors: {
          demographic: 85,
          behavioral: 95,
          engagement: 90,
          firmographic: 95
        },
        recommendation: 'Premium lead - executive-level engagement suggested',
        assignedAgent: null
      }
    ];
    
    res.json({ success: true, scores: leadScores });
  } catch (error) {
    console.error('Get lead scores error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/leads/:id/score', async (req, res) => {
  try {
    const { id } = req.params;
    const leadData = req.body;
    
    const result = await aiOrchestrator.scoreAndRouteLead({
      id,
      ...leadData
    });
    
    res.json({ success: true, ...result });
  } catch (error) {
    console.error('Score lead error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/leads/:id/assign', async (req, res) => {
  try {
    const { id } = req.params;
    const { agentId } = req.body;
    
    // In production, update the lead assignment in database
    // For now, just return success
    
    res.json({ 
      success: true, 
      message: `Lead ${id} assigned to agent ${agentId}` 
    });
  } catch (error) {
    console.error('Assign lead error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Chat AI Routes
router.get('/chat-suggestions', async (req, res) => {
  try {
    // Mock chat suggestions - in production, fetch active conversations
    const suggestions = [
      {
        id: '1',
        conversationId: '12345',
        message: 'I\'m having trouble with the integration setup',
        suggestions: [
          {
            text: 'I understand you\'re experiencing integration issues. Let me help you troubleshoot this step by step.',
            type: 'helpful',
            confidence: 0.92
          },
          {
            text: 'I\'ll connect you with our technical support team who can provide detailed integration assistance.',
            type: 'escalation',
            confidence: 0.85
          }
        ],
        sentiment: {
          score: -0.3,
          label: 'neutral'
        },
        urgency: 'medium'
      },
      {
        id: '2',
        conversationId: '12346',
        message: 'This is exactly what I was looking for! Amazing product.',
        suggestions: [
          {
            text: 'I\'m thrilled to hear you\'re loving our product! Is there anything specific you\'d like to explore further?',
            type: 'engaging',
            confidence: 0.95
          },
          {
            text: 'Thank you for the positive feedback! Would you be interested in learning about our advanced features?',
            type: 'upsell',
            confidence: 0.78
          }
        ],
        sentiment: {
          score: 0.8,
          label: 'positive'
        },
        urgency: 'low'
      }
    ];
    
    res.json({ success: true, suggestions });
  } catch (error) {
    console.error('Get chat suggestions error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/chat/:conversationId/suggestions', async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { message, context } = req.body;
    
    const suggestions = await aiOrchestrator.generateChatSuggestions(
      conversationId, 
      message, 
      context
    );
    
    res.json({ success: true, ...suggestions });
  } catch (error) {
    console.error('Generate chat suggestions error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/chat-suggestions/:id/apply', async (req, res) => {
  try {
    const { id } = req.params;
    const { text } = req.body;
    
    // In production, send the message via Chatwoot API
    // For now, just return success
    
    res.json({ 
      success: true, 
      message: 'Response sent successfully' 
    });
  } catch (error) {
    console.error('Apply chat suggestion error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Customer Journey Routes
router.post('/customer/:id/journey', async (req, res) => {
  try {
    const { id } = req.params;
    const { event } = req.body;
    
    const result = await aiOrchestrator.orchestrateCustomerJourney(id, event);
    
    res.json({ success: true, ...result });
  } catch (error) {
    console.error('Customer journey error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Predictive Insights Routes
router.get('/insights', async (req, res) => {
  try {
    const { timeframe } = req.query;
    
    // Mock insights - in production, generate from AI analysis
    const insights = [
      {
        type: 'lead_generation',
        title: 'Lead Quality Improvement',
        description: 'Lead quality has improved by 23% this month due to better targeting',
        confidence: 87,
        impact: 'high',
        recommendation: 'Continue current lead generation strategy and consider expanding to similar channels',
        data: {
          improvement: 23,
          period: 'month'
        }
      },
      {
        type: 'customer_satisfaction',
        title: 'Response Time Optimization',
        description: 'Reducing average response time by 2 minutes could increase satisfaction by 15%',
        confidence: 92,
        impact: 'medium',
        recommendation: 'Implement automated response suggestions to reduce agent response time',
        data: {
          currentResponseTime: 8,
          targetResponseTime: 6,
          expectedImprovement: 15
        }
      },
      {
        type: 'revenue_forecast',
        title: 'Q4 Revenue Projection',
        description: 'Current trends indicate 18% revenue growth potential for Q4',
        confidence: 78,
        impact: 'high',
        recommendation: 'Focus on high-value leads and implement upselling campaigns',
        data: {
          projectedGrowth: 18,
          confidence: 78
        }
      },
      {
        type: 'churn_prevention',
        title: 'Churn Risk Identification',
        description: '12 customers showing early churn indicators detected',
        confidence: 85,
        impact: 'medium',
        recommendation: 'Initiate proactive retention campaigns for at-risk customers',
        data: {
          atRiskCustomers: 12,
          retentionProbability: 73
        }
      }
    ];
    
    res.json({ success: true, insights });
  } catch (error) {
    console.error('Get insights error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/insights/predictive', async (req, res) => {
  try {
    const { timeframe = '30d' } = req.query;
    
    const insights = await aiOrchestrator.generatePredictiveInsights(timeframe);
    
    res.json({ success: true, ...insights });
  } catch (error) {
    console.error('Predictive insights error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// AI Metrics and Analytics
router.get('/metrics', async (req, res) => {
  try {
    const metrics = {
      totalWorkflows: aiOrchestrator.workflows.size,
      activeWorkflows: Array.from(aiOrchestrator.workflows.values())
        .filter(w => w.status === 'active').length,
      totalExecutions: Array.from(aiOrchestrator.workflows.values())
        .reduce((sum, w) => sum + w.executions, 0),
      averageSuccessRate: Array.from(aiOrchestrator.workflows.values())
        .reduce((sum, w) => sum + w.successRate, 0) / aiOrchestrator.workflows.size || 0,
      aiAccuracy: 94.2,
      automationSavings: {
        timeHours: 47,
        costSavings: 2340
      },
      leadsScoredToday: 23,
      chatSuggestionsGenerated: 156,
      customerJourneysOrchestrated: 89
    };
    
    res.json({ success: true, metrics });
  } catch (error) {
    console.error('Get AI metrics error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Automation Settings
router.get('/settings', async (req, res) => {
  try {
    const settings = {
      aiEnabled: true,
      autoLeadScoring: true,
      chatSuggestions: true,
      predictiveInsights: true,
      automationThresholds: {
        leadScore: 70,
        responseTime: 300,
        urgencyDetection: true
      },
      integrations: {
        chatwoot: true,
        espocrm: true,
        mautic: true
      }
    };
    
    res.json({ success: true, settings });
  } catch (error) {
    console.error('Get AI settings error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.put('/settings', async (req, res) => {
  try {
    const settings = req.body;
    
    // In production, save settings to database
    // For now, just return success
    
    res.json({ 
      success: true, 
      message: 'AI settings updated successfully',
      settings 
    });
  } catch (error) {
    console.error('Update AI settings error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Real-time AI Events
router.get('/events/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Cache-Control'
  });

  // Send initial connection event
  res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date() })}\n\n`);

  // Set up event listeners for AI orchestrator events
  const onWorkflowCompleted = (data) => {
    res.write(`data: ${JSON.stringify({ 
      type: 'workflow_completed', 
      data,
      timestamp: new Date() 
    })}\n\n`);
  };

  const onLeadScored = (data) => {
    res.write(`data: ${JSON.stringify({ 
      type: 'lead_scored', 
      data,
      timestamp: new Date() 
    })}\n\n`);
  };

  aiOrchestrator.on('workflow_completed', onWorkflowCompleted);
  aiOrchestrator.on('lead_scored', onLeadScored);

  // Clean up on client disconnect
  req.on('close', () => {
    aiOrchestrator.off('workflow_completed', onWorkflowCompleted);
    aiOrchestrator.off('lead_scored', onLeadScored);
  });
});

// Health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    aiModelsLoaded: Object.values(aiOrchestrator.aiModels).every(model => model?.loaded),
    activeWorkflows: Array.from(aiOrchestrator.workflows.values())
      .filter(w => w.status === 'active').length,
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
