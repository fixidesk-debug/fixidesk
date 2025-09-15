const { EventEmitter } = require('events');

class AIWorkflowEngine extends EventEmitter {
    constructor() {
        super();
        this.workflows = new Map();
        this.activeExecutions = new Map();
        this.workflowTemplates = new Map();
        this.conditionEvaluators = new Map();
        this.actionExecutors = new Map();
        this.setupDefaultWorkflows();
        this.setupConditionEvaluators();
        this.setupActionExecutors();
    }

    setupDefaultWorkflows() {
        // Lead Nurturing Workflow
        this.workflows.set('lead_nurturing', {
            id: 'lead_nurturing',
            name: 'AI-Powered Lead Nurturing',
            description: 'Autonomous lead nurturing with AI decision points',
            triggers: ['lead_created', 'lead_score_updated', 'engagement_detected'],
            steps: [
                {
                    id: 'initial_assessment',
                    type: 'ai_decision',
                    name: 'Initial Lead Assessment',
                    aiPrompt: 'Analyze this lead data and determine the best nurturing approach',
                    conditions: [
                        {
                            if: 'lead_score > 70',
                            then: 'high_value_path',
                            else: 'standard_nurture'
                        }
                    ],
                    actions: [
                        {
                            type: 'update_crm_field',
                            field: 'nurture_track',
                            value: '{{ai_decision.track}}'
                        }
                    ]
                },
                {
                    id: 'high_value_path',
                    type: 'parallel',
                    name: 'High Value Lead Actions',
                    branches: [
                        {
                            actions: [
                                {
                                    type: 'send_personalized_email',
                                    template: 'high_value_welcome',
                                    delay: '0'
                                },
                                {
                                    type: 'assign_to_sales_rep',
                                    criteria: 'territory_match'
                                },
                                {
                                    type: 'schedule_call',
                                    delay: '2_hours',
                                    priority: 'high'
                                }
                            ]
                        }
                    ]
                },
                {
                    id: 'standard_nurture',
                    type: 'sequence',
                    name: 'Standard Nurture Sequence',
                    actions: [
                        {
                            type: 'send_welcome_email',
                            template: 'standard_welcome',
                            delay: '0'
                        },
                        {
                            type: 'wait',
                            duration: '2_days'
                        },
                        {
                            type: 'ai_decision',
                            prompt: 'Check if lead has engaged with welcome email',
                            conditions: [
                                {
                                    if: 'email_opened AND email_clicked',
                                    then: 'send_product_info',
                                    else: 'send_reminder'
                                }
                            ]
                        },
                        {
                            type: 'conditional_action',
                            condition: 'ai_decision == send_product_info',
                            actions: [
                                {
                                    type: 'send_email',
                                    template: 'product_information'
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        // Customer Support Workflow
        this.workflows.set('support_automation', {
            id: 'support_automation',
            name: 'AI Customer Support Automation',
            description: 'Autonomous customer support with intelligent escalation',
            triggers: ['chat_message_received', 'ticket_created', 'call_received'],
            steps: [
                {
                    id: 'initial_triage',
                    type: 'ai_analysis',
                    name: 'AI Triage and Classification',
                    aiPrompt: 'Analyze this customer inquiry and classify urgency, category, and complexity',
                    actions: [
                        {
                            type: 'classify_inquiry',
                            fields: ['urgency', 'category', 'complexity', 'sentiment']
                        },
                        {
                            type: 'update_ticket',
                            fields: {
                                priority: '{{ai_analysis.urgency}}',
                                category: '{{ai_analysis.category}}'
                            }
                        }
                    ]
                },
                {
                    id: 'knowledge_base_search',
                    type: 'ai_search',
                    name: 'Knowledge Base Search',
                    conditions: [
                        {
                            if: 'complexity < 0.7 AND category != "billing"',
                            then: 'search_kb',
                            else: 'escalate_to_human'
                        }
                    ],
                    actions: [
                        {
                            type: 'search_knowledge_base',
                            query: '{{customer_inquiry}}',
                            confidence_threshold: 0.8
                        }
                    ]
                },
                {
                    id: 'auto_response',
                    type: 'conditional',
                    name: 'Automated Response',
                    conditions: [
                        {
                            if: 'kb_result.confidence > 0.8',
                            then: 'send_ai_response',
                            else: 'escalate_to_human'
                        }
                    ],
                    actions: [
                        {
                            type: 'send_chat_response',
                            message: '{{kb_result.solution}}',
                            personalized: true
                        },
                        {
                            type: 'schedule_follow_up',
                            delay: '24_hours',
                            message: 'How did our solution work for you?'
                        }
                    ]
                },
                {
                    id: 'escalate_to_human',
                    type: 'escalation',
                    name: 'Human Agent Escalation',
                    actions: [
                        {
                            type: 'assign_to_agent',
                            criteria: 'skill_match',
                            priority: '{{ai_analysis.urgency}}'
                        },
                        {
                            type: 'send_escalation_summary',
                            include: ['ai_analysis', 'customer_context', 'attempted_solutions']
                        }
                    ]
                }
            ]
        });

        // Customer Onboarding Workflow
        this.workflows.set('customer_onboarding', {
            id: 'customer_onboarding',
            name: 'AI-Driven Customer Onboarding',
            description: 'Personalized onboarding experience with AI optimization',
            triggers: ['contract_signed', 'payment_received', 'account_created'],
            steps: [
                {
                    id: 'welcome_sequence',
                    type: 'sequence',
                    name: 'Welcome and Setup',
                    actions: [
                        {
                            type: 'send_welcome_email',
                            template: 'onboarding_welcome',
                            personalization: 'full'
                        },
                        {
                            type: 'create_onboarding_tasks',
                            based_on: 'customer_profile'
                        },
                        {
                            type: 'schedule_kickoff_call',
                            delay: '24_hours'
                        }
                    ]
                },
                {
                    id: 'progress_monitoring',
                    type: 'monitoring',
                    name: 'Onboarding Progress Tracking',
                    duration: '30_days',
                    checkpoints: [
                        {
                            day: 3,
                            check: 'first_login',
                            action_if_not_met: 'send_reminder_email'
                        },
                        {
                            day: 7,
                            check: 'basic_setup_completed',
                            action_if_not_met: 'schedule_support_call'
                        },
                        {
                            day: 14,
                            check: 'feature_adoption > 50%',
                            action_if_not_met: 'trigger_training_sequence'
                        },
                        {
                            day: 30,
                            check: 'onboarding_complete',
                            action_if_met: 'transition_to_success_program'
                        }
                    ]
                }
            ]
        });

        // Churn Prevention Workflow
        this.workflows.set('churn_prevention', {
            id: 'churn_prevention',
            name: 'AI Churn Prevention',
            description: 'Proactive churn prevention with AI risk assessment',
            triggers: ['usage_decline', 'support_ticket_spike', 'low_engagement'],
            steps: [
                {
                    id: 'risk_assessment',
                    type: 'ai_analysis',
                    name: 'Churn Risk Analysis',
                    aiPrompt: 'Analyze customer data to assess churn risk and identify intervention strategies',
                    actions: [
                        {
                            type: 'calculate_churn_score',
                            factors: ['usage_trend', 'support_history', 'engagement_score', 'payment_history']
                        },
                        {
                            type: 'identify_risk_factors',
                            output: 'risk_analysis'
                        }
                    ]
                },
                {
                    id: 'intervention_strategy',
                    type: 'ai_decision',
                    name: 'Intervention Strategy Selection',
                    conditions: [
                        {
                            if: 'churn_score > 0.8',
                            then: 'immediate_intervention',
                            else_if: 'churn_score > 0.5',
                            then: 'proactive_engagement',
                            else: 'monitor_closely'
                        }
                    ]
                },
                {
                    id: 'immediate_intervention',
                    type: 'parallel',
                    name: 'Immediate Churn Prevention',
                    branches: [
                        {
                            actions: [
                                {
                                    type: 'assign_success_manager',
                                    priority: 'urgent'
                                },
                                {
                                    type: 'schedule_retention_call',
                                    delay: '2_hours'
                                },
                                {
                                    type: 'prepare_retention_offer',
                                    based_on: 'customer_value'
                                }
                            ]
                        }
                    ]
                },
                {
                    id: 'proactive_engagement',
                    type: 'sequence',
                    name: 'Proactive Customer Engagement',
                    actions: [
                        {
                            type: 'send_check_in_email',
                            template: 'proactive_support'
                        },
                        {
                            type: 'offer_training_session',
                            personalized: true
                        },
                        {
                            type: 'provide_usage_insights',
                            show_value_delivered: true
                        }
                    ]
                }
            ]
        });
    }

    setupConditionEvaluators() {
        this.conditionEvaluators.set('lead_score', (value, operator, threshold) => {
            switch (operator) {
                case '>': return value > threshold;
                case '<': return value < threshold;
                case '>=': return value >= threshold;
                case '<=': return value <= threshold;
                case '==': return value == threshold;
                default: return false;
            }
        });

        this.conditionEvaluators.set('email_opened', (data) => {
            return data.emailEvents?.some(event => event.type === 'opened');
        });

        this.conditionEvaluators.set('email_clicked', (data) => {
            return data.emailEvents?.some(event => event.type === 'clicked');
        });

        this.conditionEvaluators.set('usage_decline', (data) => {
            const currentUsage = data.currentMonthUsage || 0;
            const previousUsage = data.previousMonthUsage || 0;
            return currentUsage < previousUsage * 0.7; // 30% decline
        });

        this.conditionEvaluators.set('complexity', (value, operator, threshold) => {
            return this.conditionEvaluators.get('lead_score')(value, operator, threshold);
        });
    }

    setupActionExecutors() {
        this.actionExecutors.set('send_email', async (action, context) => {
            const emailData = {
                to: context.customer.email,
                template: action.template,
                personalization: await this.getPersonalizationData(context),
                tenantId: context.tenantId
            };
            
            return await this.sendEmail(emailData);
        });

        this.actionExecutors.set('send_chat_response', async (action, context) => {
            const message = this.interpolateTemplate(action.message, context);
            
            return await this.sendChatMessage({
                conversationId: context.conversationId,
                message,
                automated: true
            });
        });

        this.actionExecutors.set('assign_to_agent', async (action, context) => {
            const agent = await this.findBestAgent(action.criteria, context);
            
            return await this.assignToAgent({
                customerId: context.customerId,
                agentId: agent.id,
                priority: action.priority || 'medium',
                context: context.summary
            });
        });

        this.actionExecutors.set('schedule_call', async (action, context) => {
            const delay = this.parseDelay(action.delay);
            const scheduledTime = new Date(Date.now() + delay);
            
            return await this.scheduleCall({
                customerId: context.customerId,
                scheduledTime,
                priority: action.priority || 'medium',
                type: 'outbound',
                purpose: action.purpose || 'follow_up'
            });
        });

        this.actionExecutors.set('update_crm_field', async (action, context) => {
            const value = this.interpolateTemplate(action.value, context);
            
            return await this.updateCRMField({
                customerId: context.customerId,
                tenantId: context.tenantId,
                field: action.field,
                value
            });
        });

        this.actionExecutors.set('search_knowledge_base', async (action, context) => {
            const query = this.interpolateTemplate(action.query, context);
            
            return await this.searchKnowledgeBase({
                query,
                tenantId: context.tenantId,
                confidenceThreshold: action.confidence_threshold || 0.7
            });
        });

        this.actionExecutors.set('ai_analysis', async (action, context) => {
            return await this.performAIAnalysis({
                prompt: action.aiPrompt || action.prompt,
                data: context,
                analysisType: action.analysisType || 'general'
            });
        });
    }

    async executeWorkflow(workflowId, triggerData, context = {}) {
        const workflow = this.workflows.get(workflowId);
        if (!workflow) {
            throw new Error(`Workflow ${workflowId} not found`);
        }

        const executionId = this.generateExecutionId();
        const execution = {
            id: executionId,
            workflowId,
            startedAt: new Date(),
            status: 'running',
            context: { ...context, ...triggerData },
            currentStep: 0,
            stepResults: [],
            variables: new Map()
        };

        this.activeExecutions.set(executionId, execution);

        try {
            await this.executeWorkflowSteps(execution, workflow.steps);
            execution.status = 'completed';
            execution.completedAt = new Date();
        } catch (error) {
            execution.status = 'failed';
            execution.error = error.message;
            execution.failedAt = new Date();
            console.error(`Workflow execution ${executionId} failed:`, error);
        }

        this.emit('workflow.completed', execution);
        return execution;
    }

    async executeWorkflowSteps(execution, steps) {
        for (let i = 0; i < steps.length; i++) {
            const step = steps[i];
            execution.currentStep = i;

            try {
                const result = await this.executeStep(step, execution);
                execution.stepResults.push({
                    stepId: step.id,
                    result,
                    executedAt: new Date()
                });

                // Check if step result affects flow control
                if (result.nextStep) {
                    const nextStepIndex = steps.findIndex(s => s.id === result.nextStep);
                    if (nextStepIndex !== -1) {
                        i = nextStepIndex - 1; // -1 because loop will increment
                    }
                }

                if (result.skipRemaining) {
                    break;
                }

            } catch (error) {
                console.error(`Step ${step.id} failed:`, error);
                if (step.continueOnError !== true) {
                    throw error;
                }
            }
        }
    }

    async executeStep(step, execution) {
        const context = execution.context;
        
        switch (step.type) {
            case 'ai_decision':
                return await this.executeAIDecisionStep(step, context);
            
            case 'ai_analysis':
                return await this.executeAIAnalysisStep(step, context);
            
            case 'sequence':
                return await this.executeSequenceStep(step, execution);
            
            case 'parallel':
                return await this.executeParallelStep(step, execution);
            
            case 'conditional':
                return await this.executeConditionalStep(step, context);
            
            case 'wait':
                return await this.executeWaitStep(step);
            
            case 'monitoring':
                return await this.executeMonitoringStep(step, execution);
            
            default:
                // Execute as action
                return await this.executeAction(step, context);
        }
    }

    async executeAIDecisionStep(step, context) {
        const aiAnalysis = await this.performAIAnalysis({
            prompt: step.aiPrompt,
            data: context,
            analysisType: 'decision'
        });

        // Evaluate conditions based on AI analysis
        for (const condition of step.conditions || []) {
            if (await this.evaluateCondition(condition.if, { ...context, ai_decision: aiAnalysis })) {
                return { 
                    nextStep: condition.then,
                    aiDecision: aiAnalysis,
                    conditionMet: condition.if
                };
            }
        }

        // Execute default actions
        if (step.actions) {
            for (const action of step.actions) {
                await this.executeAction(action, { ...context, ai_decision: aiAnalysis });
            }
        }

        return { aiDecision: aiAnalysis };
    }

    async executeAIAnalysisStep(step, context) {
        const analysis = await this.performAIAnalysis({
            prompt: step.aiPrompt,
            data: context,
            analysisType: step.analysisType || 'general'
        });

        // Execute actions with analysis results
        if (step.actions) {
            for (const action of step.actions) {
                await this.executeAction(action, { ...context, ai_analysis: analysis });
            }
        }

        return { analysis };
    }

    async executeSequenceStep(step, execution) {
        const results = [];
        
        for (const action of step.actions || []) {
            const result = await this.executeAction(action, execution.context);
            results.push(result);
            
            // Update context with result
            if (result.updateContext) {
                Object.assign(execution.context, result.updateContext);
            }
        }
        
        return { sequenceResults: results };
    }

    async executeParallelStep(step, execution) {
        const promises = [];
        
        for (const branch of step.branches || []) {
            const branchPromise = this.executeBranch(branch, execution.context);
            promises.push(branchPromise);
        }
        
        const results = await Promise.all(promises);
        return { parallelResults: results };
    }

    async executeBranch(branch, context) {
        const results = [];
        
        for (const action of branch.actions || []) {
            const result = await this.executeAction(action, context);
            results.push(result);
        }
        
        return results;
    }

    async executeConditionalStep(step, context) {
        for (const condition of step.conditions || []) {
            if (await this.evaluateCondition(condition.if, context)) {
                if (condition.then) {
                    return { nextStep: condition.then };
                }
                
                if (condition.actions) {
                    for (const action of condition.actions) {
                        await this.executeAction(action, context);
                    }
                }
                
                return { conditionMet: condition.if };
            }
        }
        
        return { conditionMet: false };
    }

    async executeWaitStep(step) {
        const delay = this.parseDelay(step.duration);
        
        return new Promise(resolve => {
            setTimeout(() => {
                resolve({ waited: step.duration });
            }, delay);
        });
    }

    async executeMonitoringStep(step, execution) {
        // Set up monitoring checkpoints
        const checkpoints = step.checkpoints || [];
        
        for (const checkpoint of checkpoints) {
            setTimeout(async () => {
                const checkResult = await this.evaluateCheckpoint(checkpoint, execution.context);
                
                if (!checkResult.met && checkpoint.action_if_not_met) {
                    await this.executeAction({
                        type: checkpoint.action_if_not_met
                    }, execution.context);
                } else if (checkResult.met && checkpoint.action_if_met) {
                    await this.executeAction({
                        type: checkpoint.action_if_met
                    }, execution.context);
                }
            }, checkpoint.day * 24 * 60 * 60 * 1000);
        }
        
        return { monitoringSetup: true, checkpoints: checkpoints.length };
    }

    async executeAction(action, context) {
        const executor = this.actionExecutors.get(action.type);
        
        if (executor) {
            return await executor(action, context);
        } else {
            console.warn(`No executor found for action type: ${action.type}`);
            return { executed: false, reason: 'no_executor' };
        }
    }

    async evaluateCondition(conditionString, context) {
        // Parse and evaluate condition string
        // This is a simplified implementation - in production, use a proper expression parser
        
        if (conditionString.includes('AND')) {
            const parts = conditionString.split(' AND ');
            return parts.every(part => this.evaluateSingleCondition(part.trim(), context));
        }
        
        if (conditionString.includes('OR')) {
            const parts = conditionString.split(' OR ');
            return parts.some(part => this.evaluateSingleCondition(part.trim(), context));
        }
        
        return this.evaluateSingleCondition(conditionString, context);
    }

    evaluateSingleCondition(condition, context) {
        // Parse condition like "lead_score > 70" or "email_opened"
        const operators = ['>=', '<=', '>', '<', '==', '!='];
        let operator = operators.find(op => condition.includes(op));
        
        if (operator) {
            const [left, right] = condition.split(operator).map(s => s.trim());
            const leftValue = this.getContextValue(left, context);
            const rightValue = this.parseValue(right, context);
            
            switch (operator) {
                case '>': return leftValue > rightValue;
                case '<': return leftValue < rightValue;
                case '>=': return leftValue >= rightValue;
                case '<=': return leftValue <= rightValue;
                case '==': return leftValue == rightValue;
                case '!=': return leftValue != rightValue;
                default: return false;
            }
        } else {
            // Boolean condition
            return !!this.getContextValue(condition, context);
        }
    }

    getContextValue(path, context) {
        const parts = path.split('.');
        let value = context;
        
        for (const part of parts) {
            value = value?.[part];
        }
        
        return value;
    }

    parseValue(value, context) {
        if (value.startsWith('{{') && value.endsWith('}}')) {
            const path = value.slice(2, -2);
            return this.getContextValue(path, context);
        }
        
        if (!isNaN(value)) {
            return parseFloat(value);
        }
        
        if (value === 'true') return true;
        if (value === 'false') return false;
        
        return value;
    }

    interpolateTemplate(template, context) {
        return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
            return this.getContextValue(path.trim(), context) || match;
        });
    }

    parseDelay(delayString) {
        const timeUnits = {
            'minutes': 60 * 1000,
            'hours': 60 * 60 * 1000,
            'days': 24 * 60 * 60 * 1000
        };
        
        const match = delayString.match(/(\d+)_(\w+)/);
        if (match) {
            const [, amount, unit] = match;
            return parseInt(amount) * (timeUnits[unit] || timeUnits.minutes);
        }
        
        return 0;
    }

    generateExecutionId() {
        return `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    // Placeholder methods for external service calls
    async performAIAnalysis(params) {
        // This would integrate with Gemini AI
        return {
            decision: 'standard_nurture',
            confidence: 0.85,
            reasoning: 'Lead score below threshold for high-value track'
        };
    }

    async sendEmail(emailData) {
        // Integration with marketing service
        return { sent: true, messageId: 'msg_123' };
    }

    async sendChatMessage(messageData) {
        // Integration with chat service
        return { sent: true, messageId: 'chat_123' };
    }

    async searchKnowledgeBase(params) {
        // Integration with knowledge base
        return {
            confidence: 0.9,
            solution: 'Here is the solution...',
            articleId: 'kb_123'
        };
    }

    getActiveExecutions() {
        return Array.from(this.activeExecutions.values());
    }

    getWorkflowById(workflowId) {
        return this.workflows.get(workflowId);
    }

    getAllWorkflows() {
        return Array.from(this.workflows.values());
    }
}

module.exports = AIWorkflowEngine;
