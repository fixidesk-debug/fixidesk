const { supabase } = require('../lib/database');
const { GeminiAIOrchestrator } = require('./GeminiAIOrchestrator');
const { CustomerDataService } = require('./CustomerDataService');
const { EscalationService } = require('./EscalationService');
const { AnalyticsService } = require('./AnalyticsService');

class AdvancedAutomationService {
  constructor() {
    this.aiOrchestrator = new GeminiAIOrchestrator();
    this.customerData = new CustomerDataService();
    this.escalationService = new EscalationService();
    this.analyticsService = new AnalyticsService();
    this.automationRules = new Map();
    this.activeWorkflows = new Map();
    this.scheduledTasks = new Map();
  }

  async initializeAutomationRules(tenantId) {
    try {
      const { data: rules, error } = await supabase
        .from('automation_rules')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('status', 'active');

      if (error) throw error;

      const tenantRules = new Map();
      rules.forEach(rule => {
        tenantRules.set(rule.id, {
          ...rule,
          conditions: JSON.parse(rule.conditions || '[]'),
          actions: JSON.parse(rule.actions || '[]'),
          triggers: JSON.parse(rule.triggers || '[]')
        });
      });

      this.automationRules.set(tenantId, tenantRules);
      return tenantRules;

    } catch (error) {
      console.error('Error initializing automation rules:', error);
      return new Map();
    }
  }

  async processAutomationTrigger(tenantId, triggerType, data) {
    try {
      const tenantRules = this.automationRules.get(tenantId) || await this.initializeAutomationRules(tenantId);
      const matchingRules = [];

      // Find rules that match the trigger
      for (const [ruleId, rule] of tenantRules) {
        if (this.evaluateTrigger(rule, triggerType, data)) {
          matchingRules.push(rule);
        }
      }

      // Execute matching rules in priority order
      matchingRules.sort((a, b) => (b.priority || 0) - (a.priority || 0));

      const results = [];
      for (const rule of matchingRules) {
        const result = await this.executeAutomationRule(tenantId, rule, data);
        results.push(result);

        // Stop if rule has stop_processing flag
        if (rule.stop_processing && result.success) {
          break;
        }
      }

      return {
        success: true,
        triggeredRules: results.length,
        results
      };

    } catch (error) {
      console.error('Error processing automation trigger:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  evaluateTrigger(rule, triggerType, data) {
    const triggers = rule.triggers || [];
    
    // Check if rule has matching trigger type
    const matchingTrigger = triggers.find(trigger => trigger.type === triggerType);
    if (!matchingTrigger) return false;

    // Evaluate trigger conditions
    if (matchingTrigger.conditions) {
      return this.evaluateConditions(matchingTrigger.conditions, data);
    }

    return true;
  }

  evaluateConditions(conditions, data) {
    if (!conditions || conditions.length === 0) return true;

    return conditions.every(condition => {
      const { field, operator, value } = condition;
      const fieldValue = this.getNestedValue(data, field);

      switch (operator) {
        case 'equals':
          return fieldValue === value;
        case 'not_equals':
          return fieldValue !== value;
        case 'contains':
          return String(fieldValue).toLowerCase().includes(String(value).toLowerCase());
        case 'not_contains':
          return !String(fieldValue).toLowerCase().includes(String(value).toLowerCase());
        case 'greater_than':
          return Number(fieldValue) > Number(value);
        case 'less_than':
          return Number(fieldValue) < Number(value);
        case 'starts_with':
          return String(fieldValue).toLowerCase().startsWith(String(value).toLowerCase());
        case 'ends_with':
          return String(fieldValue).toLowerCase().endsWith(String(value).toLowerCase());
        case 'is_empty':
          return !fieldValue || fieldValue === '';
        case 'is_not_empty':
          return fieldValue && fieldValue !== '';
        case 'in_list':
          return Array.isArray(value) && value.includes(fieldValue);
        case 'not_in_list':
          return Array.isArray(value) && !value.includes(fieldValue);
        case 'regex_match':
          return new RegExp(value).test(String(fieldValue));
        default:
          return false;
      }
    });
  }

  getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  async executeAutomationRule(tenantId, rule, triggerData) {
    try {
      const workflowId = `${rule.id}_${Date.now()}`;
      
      // Create workflow execution record
      const workflow = {
        id: workflowId,
        ruleId: rule.id,
        tenantId,
        status: 'running',
        startTime: Date.now(),
        triggerData,
        steps: [],
        context: {}
      };

      this.activeWorkflows.set(workflowId, workflow);

      // Execute actions in sequence
      const results = [];
      for (let i = 0; i < rule.actions.length; i++) {
        const action = rule.actions[i];
        const stepResult = await this.executeAction(tenantId, action, {
          ...triggerData,
          workflow: workflow,
          previousResults: results
        });

        results.push(stepResult);
        workflow.steps.push({
          action: action.type,
          result: stepResult,
          timestamp: new Date().toISOString()
        });

        // Stop execution if action failed and rule requires success
        if (!stepResult.success && rule.stop_on_failure) {
          break;
        }

        // Add delay if specified
        if (action.delay_seconds) {
          await new Promise(resolve => setTimeout(resolve, action.delay_seconds * 1000));
        }
      }

      // Update workflow status
      workflow.status = results.every(r => r.success) ? 'completed' : 'failed';
      workflow.endTime = Date.now();
      workflow.duration = workflow.endTime - workflow.startTime;

      // Log workflow execution
      await this.logWorkflowExecution(workflow);

      // Clean up active workflow
      this.activeWorkflows.delete(workflowId);

      return {
        success: workflow.status === 'completed',
        workflowId,
        ruleId: rule.id,
        duration: workflow.duration,
        stepsExecuted: results.length,
        results
      };

    } catch (error) {
      console.error('Error executing automation rule:', error);
      return {
        success: false,
        error: error.message,
        ruleId: rule.id
      };
    }
  }

  async executeAction(tenantId, action, context) {
    try {
      switch (action.type) {
        case 'send_message':
          return await this.sendMessage(tenantId, action, context);
        
        case 'create_ticket':
          return await this.createTicket(tenantId, action, context);
        
        case 'assign_conversation':
          return await this.assignConversation(tenantId, action, context);
        
        case 'add_tag':
          return await this.addTag(tenantId, action, context);
        
        case 'remove_tag':
          return await this.removeTag(tenantId, action, context);
        
        case 'update_contact':
          return await this.updateContact(tenantId, action, context);
        
        case 'trigger_webhook':
          return await this.triggerWebhook(tenantId, action, context);
        
        case 'send_email':
          return await this.sendEmail(tenantId, action, context);
        
        case 'schedule_followup':
          return await this.scheduleFollowup(tenantId, action, context);
        
        case 'escalate_conversation':
          return await this.escalateConversation(tenantId, action, context);
        
        case 'ai_response':
          return await this.generateAIResponse(tenantId, action, context);
        
        case 'update_crm':
          return await this.updateCRM(tenantId, action, context);
        
        case 'trigger_campaign':
          return await this.triggerCampaign(tenantId, action, context);
        
        case 'conditional_branch':
          return await this.executeConditionalBranch(tenantId, action, context);
        
        case 'wait_for_response':
          return await this.waitForResponse(tenantId, action, context);
        
        case 'sentiment_analysis':
          return await this.performSentimentAnalysis(tenantId, action, context);
        
        case 'knowledge_search':
          return await this.searchKnowledge(tenantId, action, context);
        
        default:
          throw new Error(`Unknown action type: ${action.type}`);
      }
    } catch (error) {
      console.error(`Error executing action ${action.type}:`, error);
      return {
        success: false,
        error: error.message,
        actionType: action.type
      };
    }
  }

  async sendMessage(tenantId, action, context) {
    const message = this.interpolateTemplate(action.message, context);
    const conversationId = context.conversationId || context.triggerData?.conversationId;

    if (!conversationId) {
      throw new Error('No conversation ID available for message sending');
    }

    // Send message via appropriate channel
    await supabase
      .from('messages')
      .insert({
        conversation_id: conversationId,
        content: message,
        message_type: 'outgoing',
        sender_type: 'bot',
        created_at: new Date().toISOString()
      });

    return {
      success: true,
      message: 'Message sent successfully',
      data: { conversationId, message }
    };
  }

  async createTicket(tenantId, action, context) {
    const ticketData = {
      tenant_id: tenantId,
      title: this.interpolateTemplate(action.title, context),
      description: this.interpolateTemplate(action.description, context),
      priority: action.priority || 'medium',
      status: action.status || 'open',
      customer_id: context.customerId || context.triggerData?.customerId,
      conversation_id: context.conversationId || context.triggerData?.conversationId,
      created_at: new Date().toISOString(),
      automated: true
    };

    const { data: ticket, error } = await supabase
      .from('tickets')
      .insert(ticketData)
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      message: 'Ticket created successfully',
      data: { ticketId: ticket.id, ticket }
    };
  }

  async assignConversation(tenantId, action, context) {
    const conversationId = context.conversationId || context.triggerData?.conversationId;
    const agentId = action.agent_id || await this.findAvailableAgent(tenantId, action.criteria);

    if (!agentId) {
      throw new Error('No available agent found for assignment');
    }

    await supabase
      .from('conversations')
      .update({ 
        assigned_to: agentId,
        status: 'assigned',
        updated_at: new Date().toISOString()
      })
      .eq('id', conversationId);

    return {
      success: true,
      message: 'Conversation assigned successfully',
      data: { conversationId, agentId }
    };
  }

  async addTag(tenantId, action, context) {
    const conversationId = context.conversationId || context.triggerData?.conversationId;
    const tagName = this.interpolateTemplate(action.tag, context);

    // Get existing tags
    const { data: conversation } = await supabase
      .from('conversations')
      .select('tags')
      .eq('id', conversationId)
      .single();

    const existingTags = conversation?.tags || [];
    if (!existingTags.includes(tagName)) {
      existingTags.push(tagName);
      
      await supabase
        .from('conversations')
        .update({ tags: existingTags })
        .eq('id', conversationId);
    }

    return {
      success: true,
      message: 'Tag added successfully',
      data: { conversationId, tag: tagName }
    };
  }

  async removeTag(tenantId, action, context) {
    const conversationId = context.conversationId || context.triggerData?.conversationId;
    const tagName = this.interpolateTemplate(action.tag, context);

    const { data: conversation } = await supabase
      .from('conversations')
      .select('tags')
      .eq('id', conversationId)
      .single();

    const existingTags = conversation?.tags || [];
    const updatedTags = existingTags.filter(tag => tag !== tagName);
    
    await supabase
      .from('conversations')
      .update({ tags: updatedTags })
      .eq('id', conversationId);

    return {
      success: true,
      message: 'Tag removed successfully',
      data: { conversationId, tag: tagName }
    };
  }

  async updateContact(tenantId, action, context) {
    const customerId = context.customerId || context.triggerData?.customerId;
    const updates = {};

    // Build update object from action parameters
    Object.keys(action.fields || {}).forEach(field => {
      updates[field] = this.interpolateTemplate(action.fields[field], context);
    });

    await supabase
      .from('contacts')
      .update(updates)
      .eq('id', customerId)
      .eq('tenant_id', tenantId);

    return {
      success: true,
      message: 'Contact updated successfully',
      data: { customerId, updates }
    };
  }

  async triggerWebhook(tenantId, action, context) {
    const url = this.interpolateTemplate(action.url, context);
    const payload = action.payload || {};
    
    // Interpolate payload values
    const interpolatedPayload = {};
    Object.keys(payload).forEach(key => {
      interpolatedPayload[key] = this.interpolateTemplate(payload[key], context);
    });

    const response = await fetch(url, {
      method: action.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(action.headers || {})
      },
      body: JSON.stringify(interpolatedPayload)
    });

    return {
      success: response.ok,
      message: response.ok ? 'Webhook triggered successfully' : 'Webhook failed',
      data: { 
        url, 
        status: response.status, 
        statusText: response.statusText 
      }
    };
  }

  async generateAIResponse(tenantId, action, context) {
    const prompt = this.interpolateTemplate(action.prompt, context);
    const conversationId = context.conversationId || context.triggerData?.conversationId;

    const aiResponse = await this.aiOrchestrator.processCustomerInteraction({
      tenantId,
      customerId: context.customerId,
      message: prompt,
      conversationId,
      context: {
        automationTriggered: true,
        originalTrigger: context.triggerData
      }
    });

    return {
      success: true,
      message: 'AI response generated successfully',
      data: { 
        response: aiResponse.response.text,
        confidence: aiResponse.confidence 
      }
    };
  }

  async scheduleFollowup(tenantId, action, context) {
    const followupTime = new Date();
    followupTime.setSeconds(followupTime.getSeconds() + (action.delay_seconds || 3600));

    const followupTask = {
      id: `followup_${Date.now()}`,
      tenantId,
      type: 'followup',
      scheduledTime: followupTime.getTime(),
      data: {
        conversationId: context.conversationId,
        customerId: context.customerId,
        message: this.interpolateTemplate(action.message, context),
        originalContext: context
      }
    };

    this.scheduledTasks.set(followupTask.id, followupTask);

    // Set timeout for execution
    setTimeout(() => {
      this.executeScheduledTask(followupTask.id);
    }, action.delay_seconds * 1000);

    return {
      success: true,
      message: 'Followup scheduled successfully',
      data: { taskId: followupTask.id, scheduledTime: followupTime }
    };
  }

  async executeConditionalBranch(tenantId, action, context) {
    const condition = action.condition;
    const conditionMet = this.evaluateConditions([condition], context);

    const actionsToExecute = conditionMet ? action.if_true : action.if_false;
    
    if (!actionsToExecute || actionsToExecute.length === 0) {
      return {
        success: true,
        message: 'Conditional branch evaluated, no actions to execute',
        data: { conditionMet }
      };
    }

    const results = [];
    for (const subAction of actionsToExecute) {
      const result = await this.executeAction(tenantId, subAction, context);
      results.push(result);
    }

    return {
      success: results.every(r => r.success),
      message: 'Conditional branch executed',
      data: { conditionMet, results }
    };
  }

  async performSentimentAnalysis(tenantId, action, context) {
    const text = this.interpolateTemplate(action.text, context);
    
    // Use AI orchestrator for sentiment analysis
    const prompt = `Analyze the sentiment of this text and respond with JSON: "${text}"
    
    Respond with:
    {
      "sentiment": "positive|negative|neutral",
      "confidence": 0.95,
      "emotions": ["happy", "satisfied"],
      "urgency": "low|medium|high"
    }`;

    const result = await this.aiOrchestrator.model.generateContent(prompt);
    const analysis = JSON.parse(result.response.text());

    // Store sentiment in context for other actions
    context.sentiment = analysis;

    return {
      success: true,
      message: 'Sentiment analysis completed',
      data: analysis
    };
  }

  async searchKnowledge(tenantId, action, context) {
    const query = this.interpolateTemplate(action.query, context);
    
    const knowledgeBase = await this.aiOrchestrator.knowledgeBaseService;
    const results = await knowledgeBase.searchKnowledge(tenantId, query);

    // Store knowledge results in context
    context.knowledgeResults = results;

    return {
      success: true,
      message: 'Knowledge search completed',
      data: { query, results: results.slice(0, 3) } // Limit to top 3 results
    };
  }

  interpolateTemplate(template, context) {
    if (typeof template !== 'string') return template;

    return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
      const value = this.getNestedValue(context, path.trim());
      return value !== undefined ? String(value) : match;
    });
  }

  async findAvailableAgent(tenantId, criteria = {}) {
    const { data: agents } = await supabase
      .from('agents')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('status', 'available')
      .limit(1);

    return agents?.[0]?.id || null;
  }

  async logWorkflowExecution(workflow) {
    await supabase
      .from('automation_executions')
      .insert({
        workflow_id: workflow.id,
        rule_id: workflow.ruleId,
        tenant_id: workflow.tenantId,
        status: workflow.status,
        duration: workflow.duration,
        steps_executed: workflow.steps.length,
        trigger_data: workflow.triggerData,
        execution_log: workflow.steps,
        created_at: new Date().toISOString()
      });
  }

  async executeScheduledTask(taskId) {
    const task = this.scheduledTasks.get(taskId);
    if (!task) return;

    try {
      switch (task.type) {
        case 'followup':
          await this.sendMessage(task.tenantId, {
            message: task.data.message
          }, {
            conversationId: task.data.conversationId,
            customerId: task.data.customerId
          });
          break;
      }

      this.scheduledTasks.delete(taskId);
    } catch (error) {
      console.error('Error executing scheduled task:', error);
    }
  }

  async getAutomationAnalytics(tenantId, timeRange = '30d') {
    const startDate = this.getTimeRangeStart(timeRange);

    const { data: executions } = await supabase
      .from('automation_executions')
      .select('*')
      .eq('tenant_id', tenantId)
      .gte('created_at', startDate);

    if (!executions || executions.length === 0) {
      return {
        totalExecutions: 0,
        successRate: 0,
        avgDuration: 0,
        topRules: [],
        errorRate: 0
      };
    }

    const totalExecutions = executions.length;
    const successfulExecutions = executions.filter(e => e.status === 'completed').length;
    const avgDuration = executions.reduce((sum, e) => sum + (e.duration || 0), 0) / totalExecutions;

    // Count executions by rule
    const ruleStats = {};
    executions.forEach(execution => {
      const ruleId = execution.rule_id;
      if (!ruleStats[ruleId]) {
        ruleStats[ruleId] = { count: 0, success: 0 };
      }
      ruleStats[ruleId].count++;
      if (execution.status === 'completed') {
        ruleStats[ruleId].success++;
      }
    });

    const topRules = Object.entries(ruleStats)
      .map(([ruleId, stats]) => ({
        ruleId,
        executions: stats.count,
        successRate: (stats.success / stats.count) * 100
      }))
      .sort((a, b) => b.executions - a.executions)
      .slice(0, 10);

    return {
      totalExecutions,
      successRate: (successfulExecutions / totalExecutions) * 100,
      avgDuration: Math.round(avgDuration),
      topRules,
      errorRate: ((totalExecutions - successfulExecutions) / totalExecutions) * 100,
      dailyVolume: this.calculateDailyExecutionVolume(executions)
    };
  }

  calculateDailyExecutionVolume(executions) {
    const dailyVolume = {};
    executions.forEach(execution => {
      const date = execution.created_at.split('T')[0];
      dailyVolume[date] = (dailyVolume[date] || 0) + 1;
    });
    
    return Object.entries(dailyVolume)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => new Date(a.date) - new Date(b.date));
  }

  getTimeRangeStart(range) {
    const now = new Date();
    switch (range) {
      case '7d': return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
      case '30d': return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
      case '90d': return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString();
      default: return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    }
  }

  // Cleanup methods
  async cleanupCompletedWorkflows() {
    const cutoff = Date.now() - (24 * 60 * 60 * 1000); // 24 hours
    
    for (const [workflowId, workflow] of this.activeWorkflows) {
      if (workflow.endTime && workflow.endTime < cutoff) {
        this.activeWorkflows.delete(workflowId);
      }
    }
  }

  async cleanupScheduledTasks() {
    const now = Date.now();
    
    for (const [taskId, task] of this.scheduledTasks) {
      if (task.scheduledTime < now - (60 * 60 * 1000)) { // 1 hour past due
        this.scheduledTasks.delete(taskId);
      }
    }
  }

  getActiveWorkflowsStatus() {
    return {
      totalActive: this.activeWorkflows.size,
      scheduledTasks: this.scheduledTasks.size,
      workflows: Array.from(this.activeWorkflows.values()).map(w => ({
        id: w.id,
        ruleId: w.ruleId,
        status: w.status,
        duration: w.endTime ? w.endTime - w.startTime : Date.now() - w.startTime,
        stepsCompleted: w.steps.length
      }))
    };
  }
}

module.exports = { AdvancedAutomationService };
