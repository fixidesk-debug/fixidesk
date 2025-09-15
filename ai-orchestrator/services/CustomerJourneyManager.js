const { EventEmitter } = require('events');

class CustomerJourneyManager extends EventEmitter {
    constructor() {
        super();
        this.journeyStages = new Map();
        this.automationRules = new Map();
        this.activeJourneys = new Map();
        this.setupDefaultJourneys();
    }

    setupDefaultJourneys() {
        // Lead Journey
        this.journeyStages.set('lead_journey', {
            stages: [
                {
                    id: 'awareness',
                    name: 'Awareness',
                    triggers: ['website_visit', 'ad_click', 'social_engagement'],
                    actions: ['send_welcome_email', 'add_to_nurture_campaign'],
                    nextStage: 'interest',
                    aiDecisions: {
                        scoreThreshold: 30,
                        engagementRequired: 1
                    }
                },
                {
                    id: 'interest',
                    name: 'Interest',
                    triggers: ['email_open', 'content_download', 'demo_request'],
                    actions: ['schedule_follow_up', 'send_product_info', 'assign_to_sales'],
                    nextStage: 'consideration',
                    aiDecisions: {
                        scoreThreshold: 50,
                        engagementRequired: 3
                    }
                },
                {
                    id: 'consideration',
                    name: 'Consideration',
                    triggers: ['pricing_page_visit', 'demo_attended', 'competitor_research'],
                    actions: ['send_proposal', 'schedule_call', 'provide_case_studies'],
                    nextStage: 'decision',
                    aiDecisions: {
                        scoreThreshold: 70,
                        urgencyFactors: ['budget_timeline', 'decision_maker_engagement']
                    }
                },
                {
                    id: 'decision',
                    name: 'Decision',
                    triggers: ['contract_review', 'final_questions', 'budget_approval'],
                    actions: ['send_final_proposal', 'executive_call', 'negotiate_terms'],
                    nextStage: 'customer',
                    aiDecisions: {
                        escalationRequired: true,
                        humanTouchpoint: true
                    }
                }
            ]
        });

        // Customer Journey
        this.journeyStages.set('customer_journey', {
            stages: [
                {
                    id: 'onboarding',
                    name: 'Onboarding',
                    triggers: ['contract_signed', 'payment_received'],
                    actions: ['send_welcome_kit', 'schedule_onboarding_call', 'create_success_plan'],
                    nextStage: 'adoption',
                    aiDecisions: {
                        timeframe: '30_days',
                        successMetrics: ['login_frequency', 'feature_usage']
                    }
                },
                {
                    id: 'adoption',
                    name: 'Adoption',
                    triggers: ['feature_usage', 'training_completed', 'milestone_reached'],
                    actions: ['provide_advanced_training', 'suggest_optimization', 'check_satisfaction'],
                    nextStage: 'expansion',
                    aiDecisions: {
                        healthScore: 'monitor',
                        riskFactors: ['low_usage', 'support_tickets']
                    }
                },
                {
                    id: 'expansion',
                    name: 'Expansion',
                    triggers: ['usage_growth', 'team_expansion', 'feature_requests'],
                    actions: ['present_upgrade_options', 'schedule_growth_call', 'provide_roi_analysis'],
                    nextStage: 'advocacy',
                    aiDecisions: {
                        opportunityScoring: true,
                        upsellTiming: 'optimal'
                    }
                },
                {
                    id: 'advocacy',
                    name: 'Advocacy',
                    triggers: ['high_satisfaction', 'referral_given', 'case_study_participation'],
                    actions: ['request_testimonial', 'invite_to_events', 'referral_program'],
                    nextStage: 'retention',
                    aiDecisions: {
                        advocacyPotential: 'high',
                        rewardProgram: true
                    }
                }
            ]
        });

        // Support Journey
        this.journeyStages.set('support_journey', {
            stages: [
                {
                    id: 'issue_reported',
                    name: 'Issue Reported',
                    triggers: ['chat_initiated', 'ticket_created', 'call_received'],
                    actions: ['acknowledge_issue', 'gather_information', 'classify_urgency'],
                    nextStage: 'diagnosis',
                    aiDecisions: {
                        autoClassification: true,
                        urgencyAssessment: true,
                        routingLogic: 'ai_first'
                    }
                },
                {
                    id: 'diagnosis',
                    name: 'Diagnosis',
                    triggers: ['information_gathered', 'logs_analyzed', 'reproduction_attempted'],
                    actions: ['identify_root_cause', 'check_knowledge_base', 'escalate_if_needed'],
                    nextStage: 'resolution',
                    aiDecisions: {
                        knowledgeBaseSearch: true,
                        similarIssueMatching: true,
                        escalationCriteria: 'complexity_threshold'
                    }
                },
                {
                    id: 'resolution',
                    name: 'Resolution',
                    triggers: ['solution_identified', 'fix_applied', 'workaround_provided'],
                    actions: ['implement_solution', 'test_fix', 'communicate_resolution'],
                    nextStage: 'follow_up',
                    aiDecisions: {
                        solutionValidation: true,
                        customerCommunication: 'automated',
                        resolutionConfirmation: 'required'
                    }
                },
                {
                    id: 'follow_up',
                    name: 'Follow-up',
                    triggers: ['resolution_confirmed', 'satisfaction_survey', 'no_further_issues'],
                    actions: ['collect_feedback', 'update_knowledge_base', 'close_ticket'],
                    nextStage: 'closed',
                    aiDecisions: {
                        satisfactionThreshold: 4,
                        followUpTiming: '24_hours',
                        knowledgeBaseUpdate: 'automatic'
                    }
                }
            ]
        });
    }

    async startCustomerJourney(customerId, tenantId, journeyType, initialData = {}) {
        const journey = this.journeyStages.get(journeyType);
        if (!journey) {
            throw new Error(`Journey type ${journeyType} not found`);
        }

        const journeyInstance = {
            id: `${customerId}_${journeyType}_${Date.now()}`,
            customerId,
            tenantId,
            journeyType,
            currentStage: journey.stages[0],
            stageIndex: 0,
            startedAt: new Date(),
            data: initialData,
            history: [],
            aiDecisions: [],
            status: 'active'
        };

        this.activeJourneys.set(journeyInstance.id, journeyInstance);
        
        // Execute initial stage actions
        await this.executeStageActions(journeyInstance);
        
        this.emit('journey.started', journeyInstance);
        return journeyInstance;
    }

    async progressJourney(customerId, tenantId, trigger, data = {}) {
        const activeJourneys = Array.from(this.activeJourneys.values())
            .filter(j => j.customerId === customerId && j.tenantId === tenantId && j.status === 'active');

        for (const journey of activeJourneys) {
            if (journey.currentStage.triggers.includes(trigger)) {
                await this.advanceJourneyStage(journey, trigger, data);
            }
        }
    }

    async advanceJourneyStage(journey, trigger, data) {
        const currentStage = journey.currentStage;
        const aiDecision = await this.makeAIStageDecision(journey, trigger, data);
        
        journey.aiDecisions.push({
            stage: currentStage.id,
            trigger,
            decision: aiDecision,
            timestamp: new Date()
        });

        // Check if conditions are met to advance
        if (aiDecision.shouldAdvance) {
            const nextStageIndex = journey.stageIndex + 1;
            const journeyConfig = this.journeyStages.get(journey.journeyType);
            
            if (nextStageIndex < journeyConfig.stages.length) {
                // Record stage completion
                journey.history.push({
                    stage: currentStage.id,
                    completedAt: new Date(),
                    trigger,
                    aiDecision,
                    data
                });

                // Advance to next stage
                journey.stageIndex = nextStageIndex;
                journey.currentStage = journeyConfig.stages[nextStageIndex];
                journey.updatedAt = new Date();

                // Execute new stage actions
                await this.executeStageActions(journey);
                
                this.emit('journey.stage_advanced', {
                    journey,
                    previousStage: currentStage.id,
                    newStage: journey.currentStage.id,
                    trigger,
                    aiDecision
                });
            } else {
                // Journey completed
                journey.status = 'completed';
                journey.completedAt = new Date();
                
                this.emit('journey.completed', journey);
            }
        } else {
            // Execute current stage actions based on trigger
            await this.executeStageActions(journey, trigger, data);
        }
    }

    async makeAIStageDecision(journey, trigger, data) {
        const stage = journey.currentStage;
        const aiCriteria = stage.aiDecisions || {};
        
        let decision = {
            shouldAdvance: false,
            confidence: 0.5,
            reasoning: [],
            actions: []
        };

        // AI decision logic based on stage criteria
        if (aiCriteria.scoreThreshold) {
            const customerScore = await this.getCustomerScore(journey.customerId, journey.tenantId);
            if (customerScore >= aiCriteria.scoreThreshold) {
                decision.shouldAdvance = true;
                decision.confidence += 0.3;
                decision.reasoning.push(`Customer score ${customerScore} meets threshold ${aiCriteria.scoreThreshold}`);
            }
        }

        if (aiCriteria.engagementRequired) {
            const engagementCount = await this.getEngagementCount(journey.customerId, journey.tenantId);
            if (engagementCount >= aiCriteria.engagementRequired) {
                decision.shouldAdvance = true;
                decision.confidence += 0.2;
                decision.reasoning.push(`Engagement count ${engagementCount} meets requirement ${aiCriteria.engagementRequired}`);
            }
        }

        if (aiCriteria.timeframe) {
            const stageStartTime = journey.history.length > 0 ? 
                journey.history[journey.history.length - 1].completedAt : 
                journey.startedAt;
            
            const timeInStage = Date.now() - stageStartTime.getTime();
            const timeframeDays = this.parseTimeframe(aiCriteria.timeframe);
            
            if (timeInStage >= timeframeDays * 24 * 60 * 60 * 1000) {
                decision.shouldAdvance = true;
                decision.confidence += 0.2;
                decision.reasoning.push(`Time in stage exceeds timeframe ${aiCriteria.timeframe}`);
            }
        }

        // Specific journey type logic
        if (journey.journeyType === 'support_journey') {
            decision = await this.makeSupportJourneyDecision(journey, trigger, data, decision);
        } else if (journey.journeyType === 'lead_journey') {
            decision = await this.makeLeadJourneyDecision(journey, trigger, data, decision);
        } else if (journey.journeyType === 'customer_journey') {
            decision = await this.makeCustomerJourneyDecision(journey, trigger, data, decision);
        }

        return decision;
    }

    async makeSupportJourneyDecision(journey, trigger, data, baseDecision) {
        const stage = journey.currentStage;
        
        if (stage.id === 'issue_reported') {
            // AI classification and routing
            const classification = await this.classifyIssue(data.content || data.description);
            baseDecision.actions.push({
                type: 'classify_issue',
                classification,
                urgency: classification.urgency,
                category: classification.category
            });

            if (classification.canAutoResolve) {
                baseDecision.actions.push({
                    type: 'auto_resolve',
                    solution: classification.suggestedSolution
                });
                baseDecision.shouldAdvance = true;
            } else if (classification.urgency === 'high') {
                baseDecision.actions.push({
                    type: 'escalate_immediately',
                    reason: 'high_urgency'
                });
            }
        }

        if (stage.id === 'diagnosis') {
            const knowledgeBaseResult = await this.searchKnowledgeBase(data.issue);
            if (knowledgeBaseResult.confidence > 0.8) {
                baseDecision.shouldAdvance = true;
                baseDecision.actions.push({
                    type: 'apply_knowledge_base_solution',
                    solution: knowledgeBaseResult.solution
                });
            }
        }

        return baseDecision;
    }

    async makeLeadJourneyDecision(journey, trigger, data, baseDecision) {
        const stage = journey.currentStage;
        
        if (stage.id === 'interest') {
            const leadScore = await this.getLeadScore(journey.customerId, journey.tenantId);
            if (leadScore > 70) {
                baseDecision.actions.push({
                    type: 'fast_track_to_sales',
                    reason: 'high_lead_score'
                });
                baseDecision.shouldAdvance = true;
            }
        }

        if (stage.id === 'consideration') {
            const competitorResearch = await this.detectCompetitorResearch(data);
            if (competitorResearch.detected) {
                baseDecision.actions.push({
                    type: 'send_competitive_analysis',
                    competitors: competitorResearch.competitors
                });
            }
        }

        return baseDecision;
    }

    async makeCustomerJourneyDecision(journey, trigger, data, baseDecision) {
        const stage = journey.currentStage;
        
        if (stage.id === 'onboarding') {
            const usageMetrics = await this.getUsageMetrics(journey.customerId, journey.tenantId);
            if (usageMetrics.loginFrequency > 5 && usageMetrics.featureAdoption > 0.6) {
                baseDecision.shouldAdvance = true;
                baseDecision.reasoning.push('Strong early adoption indicators');
            }
        }

        if (stage.id === 'adoption') {
            const healthScore = await this.getCustomerHealthScore(journey.customerId, journey.tenantId);
            if (healthScore < 60) {
                baseDecision.actions.push({
                    type: 'intervention_required',
                    reason: 'low_health_score',
                    healthScore
                });
            }
        }

        return baseDecision;
    }

    async executeStageActions(journey, trigger = null, data = {}) {
        const actions = journey.currentStage.actions || [];
        
        for (const actionType of actions) {
            try {
                await this.executeAction(journey, actionType, trigger, data);
            } catch (error) {
                console.error(`Error executing action ${actionType}:`, error);
            }
        }
    }

    async executeAction(journey, actionType, trigger, data) {
        const actionHandlers = {
            'send_welcome_email': () => this.sendWelcomeEmail(journey),
            'add_to_nurture_campaign': () => this.addToNurtureCampaign(journey),
            'schedule_follow_up': () => this.scheduleFollowUp(journey),
            'assign_to_sales': () => this.assignToSales(journey),
            'acknowledge_issue': () => this.acknowledgeIssue(journey, data),
            'gather_information': () => this.gatherInformation(journey, data),
            'classify_urgency': () => this.classifyUrgency(journey, data),
            'escalate_if_needed': () => this.escalateIfNeeded(journey, data),
            'implement_solution': () => this.implementSolution(journey, data),
            'collect_feedback': () => this.collectFeedback(journey),
            'update_knowledge_base': () => this.updateKnowledgeBase(journey, data)
        };

        const handler = actionHandlers[actionType];
        if (handler) {
            await handler();
        } else {
            console.warn(`No handler found for action: ${actionType}`);
        }
    }

    // Action implementations
    async sendWelcomeEmail(journey) {
        const emailData = {
            customerId: journey.customerId,
            tenantId: journey.tenantId,
            template: 'welcome_email',
            personalization: await this.getPersonalizationData(journey.customerId, journey.tenantId)
        };
        
        // Send via marketing service
        await this.sendEmail(emailData);
    }

    async addToNurtureCampaign(journey) {
        const campaignData = {
            customerId: journey.customerId,
            tenantId: journey.tenantId,
            campaignType: 'lead_nurture',
            stage: journey.currentStage.id
        };
        
        await this.addToCampaign(campaignData);
    }

    async acknowledgeIssue(journey, data) {
        const response = {
            conversationId: data.conversationId,
            message: "Thank you for contacting us. I've received your request and I'm here to help you resolve this issue.",
            automated: true
        };
        
        await this.sendChatResponse(response);
    }

    // Utility methods
    async getCustomerScore(customerId, tenantId) {
        // Get unified customer score from CRM
        return 75; // Placeholder
    }

    async getEngagementCount(customerId, tenantId) {
        // Get engagement metrics from marketing
        return 5; // Placeholder
    }

    async classifyIssue(content) {
        // AI-powered issue classification
        return {
            category: 'technical',
            urgency: 'medium',
            canAutoResolve: false,
            confidence: 0.8
        };
    }

    parseTimeframe(timeframe) {
        const timeframeMap = {
            '24_hours': 1,
            '3_days': 3,
            '7_days': 7,
            '30_days': 30
        };
        return timeframeMap[timeframe] || 7;
    }

    getActiveJourneys(customerId, tenantId) {
        return Array.from(this.activeJourneys.values())
            .filter(j => j.customerId === customerId && j.tenantId === tenantId && j.status === 'active');
    }

    getJourneyHistory(customerId, tenantId) {
        return Array.from(this.activeJourneys.values())
            .filter(j => j.customerId === customerId && j.tenantId === tenantId);
    }
}

module.exports = CustomerJourneyManager;
