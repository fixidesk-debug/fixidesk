const socialMedia = require('./social-media');

class AutomationEngine {
  constructor() {
    this.workflows = new Map();
    this.triggers = new Map();
    this.activeAutomations = new Map();
    
    // Initialize default workflows
    this.initializeDefaultWorkflows();
    
    console.log('🤖 Automation Engine initialized');
  }

  // Initialize default automation workflows
  initializeDefaultWorkflows() {
    // Customer greeting workflow
    this.addWorkflow('customer_greeting', {
      name: 'Customer Greeting',
      description: 'Automatically greet new customers',
      trigger: 'new_conversation',
      conditions: [
        { type: 'first_message', value: true },
        { type: 'platform', value: ['facebook', 'instagram', 'twitter'] }
      ],
      actions: [
        {
          type: 'send_message',
          template: 'greeting',
          delay: 2000 // 2 second delay
        },
        {
          type: 'log_event',
          event: 'customer_greeted'
        }
      ]
    });

    // Complaint escalation workflow
    this.addWorkflow('complaint_escalation', {
      name: 'Complaint Escalation',
      description: 'Escalate complaints to human agents',
      trigger: 'complaint_detected',
      conditions: [
        { type: 'complaint_confidence', operator: '>', value: 0.8 },
        { type: 'business_hours', value: true }
      ],
      actions: [
        {
          type: 'create_ticket',
          priority: 'high',
          department: 'customer_service'
        },
        {
          type: 'notify_agents',
          channel: 'slack',
          message: 'New complaint requires immediate attention'
        },
        {
          type: 'send_message',
          template: 'complaint_acknowledgment'
        }
      ]
    });

    // Follow-up workflow
    this.addWorkflow('follow_up', {
      name: 'Customer Follow-up',
      description: 'Follow up with customers after 24 hours',
      trigger: 'time_based',
      conditions: [
        { type: 'time_since_last_message', operator: '>', value: 86400000 }, // 24 hours
        { type: 'conversation_status', value: 'open' }
      ],
      actions: [
        {
          type: 'send_message',
          template: 'follow_up'
        },
        {
          type: 'update_conversation_status',
          status: 'following_up'
        }
      ]
    });

    // Business hours auto-response
    this.addWorkflow('after_hours_response', {
      name: 'After Hours Response',
      description: 'Respond when outside business hours',
      trigger: 'new_message',
      conditions: [
        { type: 'business_hours', value: false }
      ],
      actions: [
        {
          type: 'send_message',
          template: 'after_hours'
        },
        {
          type: 'log_event',
          event: 'after_hours_contact'
        }
      ]
    });
  }

  // Add a new workflow
  addWorkflow(id, workflow) {
    this.workflows.set(id, {
      ...workflow,
      id,
      created: new Date().toISOString(),
      active: true
    });
  }

  // Process automation triggers
  async processTrigger(triggerType, data) {
    try {
      console.log(`Processing trigger: ${triggerType}`, data);

      // Find matching workflows
      const matchingWorkflows = Array.from(this.workflows.values())
        .filter(workflow => 
          workflow.active && 
          workflow.trigger === triggerType &&
          this.evaluateConditions(workflow.conditions, data)
        );

      // Execute matching workflows
      const results = [];
      for (const workflow of matchingWorkflows) {
        const result = await this.executeWorkflow(workflow, data);
        results.push(result);
      }

      return {
        success: true,
        triggersProcessed: matchingWorkflows.length,
        results
      };
    } catch (error) {
      console.error('Trigger processing error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Evaluate workflow conditions
  evaluateConditions(conditions, data) {
    return conditions.every(condition => {
      switch (condition.type) {
        case 'first_message':
          return data.isFirstMessage === condition.value;
        
        case 'platform':
          return condition.value.includes(data.platform);
        
        case 'complaint_confidence':
          const confidence = data.confidence || 0;
          switch (condition.operator) {
            case '>': return confidence > condition.value;
            case '<': return confidence < condition.value;
            case '>=': return confidence >= condition.value;
            case '<=': return confidence <= condition.value;
            case '==': return confidence === condition.value;
            default: return false;
          }
        
        case 'business_hours':
          return this.isBusinessHours() === condition.value;
        
        case 'time_since_last_message':
          const timeDiff = Date.now() - new Date(data.lastMessageTime).getTime();
          switch (condition.operator) {
            case '>': return timeDiff > condition.value;
            case '<': return timeDiff < condition.value;
            default: return false;
          }
        
        case 'conversation_status':
          return data.conversationStatus === condition.value;
        
        default:
          return true;
      }
    });
  }

  // Execute a workflow
  async executeWorkflow(workflow, data) {
    try {
      console.log(`Executing workflow: ${workflow.name}`);

      const results = [];
      for (const action of workflow.actions) {
        if (action.delay) {
          await this.delay(action.delay);
        }

        const result = await this.executeAction(action, data, workflow);
        results.push(result);
      }

      return {
        success: true,
        workflowId: workflow.id,
        workflowName: workflow.name,
        actionsExecuted: results.length,
        results
      };
    } catch (error) {
      console.error(`Workflow execution error (${workflow.name}):`, error);
      return {
        success: false,
        workflowId: workflow.id,
        error: error.message
      };
    }
  }

  // Execute individual actions
  async executeAction(action, data, workflow) {
    try {
      switch (action.type) {
        case 'send_message':
          const message = this.getMessageTemplate(action.template, data);
          return await socialMedia.processIncomingMessage(
            data.platform,
            data.senderId,
            message,
            { automated: true, workflowId: workflow.id }
          );

        case 'create_ticket':
          return await this.createSupportTicket({
            ...action,
            platform: data.platform,
            senderId: data.senderId,
            originalMessage: data.message,
            workflowId: workflow.id
          });

        case 'notify_agents':
          return await this.notifyAgents(action, data);

        case 'log_event':
          return this.logAutomationEvent(action.event, data, workflow);

        case 'update_conversation_status':
          return this.updateConversationStatus(data.conversationId, action.status);

        default:
          console.warn(`Unknown action type: ${action.type}`);
          return { success: false, error: 'Unknown action type' };
      }
    } catch (error) {
      console.error(`Action execution error (${action.type}):`, error);
      return { success: false, error: error.message };
    }
  }

  // Get message templates
  getMessageTemplate(template, data) {
    const templates = {
      greeting: `Hello! 👋 Welcome to FixiDesk support. I'm here to help you with any questions or issues you might have. How can I assist you today?`,
      
      complaint_acknowledgment: `Thank you for reaching out to us. I understand your concern and I want to make sure we address this properly. I've escalated your issue to our support team, and someone will get back to you shortly. Is there anything specific you'd like me to note about your concern?`,
      
      follow_up: `Hi there! I wanted to follow up on our previous conversation. Is there anything else I can help you with today? If your issue has been resolved, please let me know. Otherwise, I'm here to assist further! 😊`,
      
      after_hours: `Thank you for contacting FixiDesk! Our support team is currently offline (business hours: 9 AM - 6 PM EST), but I'm here to help. I'll do my best to assist you, and if needed, our team will follow up during business hours. What can I help you with?`
    };

    return templates[template] || `Hello! How can I help you today?`;
  }

  // Create support ticket
  async createSupportTicket(ticketData) {
    try {
      const ticket = {
        id: `TICKET_${Date.now()}`,
        platform: ticketData.platform,
        senderId: ticketData.senderId,
        priority: ticketData.priority || 'medium',
        department: ticketData.department || 'general',
        originalMessage: ticketData.originalMessage,
        status: 'open',
        createdAt: new Date().toISOString(),
        workflowId: ticketData.workflowId
      };

      console.log('🎫 Support ticket created:', ticket);
      
      // In a real implementation, save to database
      return { success: true, ticket };
    } catch (error) {
      console.error('Ticket creation error:', error);
      return { success: false, error: error.message };
    }
  }

  // Notify agents
  async notifyAgents(action, data) {
    try {
      const notification = {
        channel: action.channel,
        message: action.message,
        data: {
          platform: data.platform,
          senderId: data.senderId,
          originalMessage: data.message,
          timestamp: new Date().toISOString()
        }
      };

      console.log('🔔 Agent notification:', notification);
      
      // In a real implementation, send to Slack/Teams/etc.
      return { success: true, notification };
    } catch (error) {
      console.error('Agent notification error:', error);
      return { success: false, error: error.message };
    }
  }

  // Log automation events
  logAutomationEvent(event, data, workflow) {
    const logEntry = {
      event,
      workflowId: workflow.id,
      workflowName: workflow.name,
      platform: data.platform,
      senderId: data.senderId,
      timestamp: new Date().toISOString(),
      data
    };

    console.log('📊 Automation event logged:', logEntry);
    return { success: true, logEntry };
  }

  // Update conversation status
  updateConversationStatus(conversationId, status) {
    console.log(`Updating conversation ${conversationId} status to: ${status}`);
    // In a real implementation, update database
    return { success: true, conversationId, status };
  }

  // Check if current time is within business hours
  isBusinessHours() {
    const now = new Date();
    const hour = now.getHours();
    const day = now.getDay(); // 0 = Sunday, 6 = Saturday
    
    // Business hours: Monday-Friday, 9 AM - 6 PM
    return day >= 1 && day <= 5 && hour >= 9 && hour < 18;
  }

  // Utility function for delays
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Get workflow statistics
  getWorkflowStats() {
    const workflows = Array.from(this.workflows.values());
    return {
      total: workflows.length,
      active: workflows.filter(w => w.active).length,
      inactive: workflows.filter(w => !w.active).length,
      workflows: workflows.map(w => ({
        id: w.id,
        name: w.name,
        trigger: w.trigger,
        active: w.active,
        created: w.created
      }))
    };
  }

  // Enable/disable workflow
  toggleWorkflow(workflowId, active) {
    const workflow = this.workflows.get(workflowId);
    if (workflow) {
      workflow.active = active;
      console.log(`Workflow ${workflowId} ${active ? 'enabled' : 'disabled'}`);
      return { success: true, workflowId, active };
    }
    return { success: false, error: 'Workflow not found' };
  }
}

module.exports = new AutomationEngine();
