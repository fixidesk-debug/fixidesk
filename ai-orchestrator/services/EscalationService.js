const { supabase } = require('../lib/database');
const { NotificationService } = require('./NotificationService');

class EscalationService {
  constructor() {
    this.notificationService = new NotificationService();
    this.escalationRules = new Map();
  }

  async createEscalation(escalationData) {
    const {
      tenantId,
      customerId,
      conversationId,
      reason,
      priority,
      context
    } = escalationData;

    try {
      // Get tenant escalation settings
      const escalationSettings = await this.getEscalationSettings(tenantId);
      
      // Determine assigned agent based on priority and availability
      const assignedAgent = await this.findAvailableAgent(tenantId, priority, escalationSettings);
      
      // Create escalation record
      const { data: escalation, error } = await supabase
        .from('escalations')
        .insert({
          tenant_id: tenantId,
          customer_id: customerId,
          conversation_id: conversationId,
          reason,
          priority,
          status: 'pending',
          assigned_to: assignedAgent?.id,
          context: context,
          created_at: new Date().toISOString(),
          escalation_level: this.determineEscalationLevel(reason, priority),
          estimated_response_time: this.calculateResponseTime(priority, escalationSettings)
        })
        .select()
        .single();

      if (error) throw error;

      // Update conversation status
      await supabase
        .from('conversations')
        .update({
          status: 'escalated',
          assigned_to: assignedAgent?.id,
          priority: priority,
          escalated_at: new Date().toISOString()
        })
        .eq('id', conversationId);

      // Send notifications
      await this.sendEscalationNotifications(escalation, assignedAgent, escalationSettings);

      // Log escalation for analytics
      await this.logEscalationMetrics(escalation);

      return escalation;

    } catch (error) {
      console.error('Error creating escalation:', error);
      throw error;
    }
  }

  async getEscalationSettings(tenantId) {
    const { data: settings } = await supabase
      .from('tenant_escalation_settings')
      .select('*')
      .eq('tenant_id', tenantId)
      .single();

    return settings || this.getDefaultEscalationSettings();
  }

  getDefaultEscalationSettings() {
    return {
      response_times: {
        critical: 5, // 5 minutes
        high: 15,    // 15 minutes
        medium: 60,  // 1 hour
        low: 240     // 4 hours
      },
      escalation_levels: {
        level_1: 'support_agent',
        level_2: 'senior_agent',
        level_3: 'supervisor',
        level_4: 'manager'
      },
      auto_escalation: {
        enabled: true,
        timeout_multiplier: 2 // Escalate if no response in 2x response time
      },
      notification_channels: ['email', 'slack', 'sms'],
      business_hours: {
        start: '09:00',
        end: '17:00',
        timezone: 'UTC',
        weekdays_only: true
      }
    };
  }

  async findAvailableAgent(tenantId, priority, escalationSettings) {
    const currentHour = new Date().getHours();
    const isBusinessHours = this.isBusinessHours(currentHour, escalationSettings.business_hours);
    
    // Get available agents based on priority and business hours
    let agentQuery = supabase
      .from('agents')
      .select(`
        *,
        current_workload:escalations!assigned_to(count)
      `)
      .eq('tenant_id', tenantId)
      .eq('active', true);

    // Filter by availability and skills
    if (priority === 'critical') {
      agentQuery = agentQuery.contains('skills', ['critical_support']);
    }

    if (!isBusinessHours) {
      agentQuery = agentQuery.eq('after_hours_available', true);
    }

    const { data: agents } = await agentQuery;

    if (!agents || agents.length === 0) {
      return null; // No agents available
    }

    // Sort by workload and priority handling capability
    const sortedAgents = agents.sort((a, b) => {
      const workloadA = a.current_workload?.[0]?.count || 0;
      const workloadB = b.current_workload?.[0]?.count || 0;
      
      // Prefer agents with lower workload
      if (workloadA !== workloadB) {
        return workloadA - workloadB;
      }
      
      // Then by experience level for high priority
      if (priority === 'critical' || priority === 'high') {
        return b.experience_level - a.experience_level;
      }
      
      return 0;
    });

    return sortedAgents[0];
  }

  determineEscalationLevel(reason, priority) {
    const levelMapping = {
      'Critical urgency detected': 3,
      'Negative sentiment from premium customer': 2,
      'Low AI confidence in response': 1,
      'Human intervention required by intent analysis': 1,
      'Multiple recent escalations': 2,
      'Customer request for human agent': 1,
      'Complex technical issue': 2,
      'Billing dispute': 2,
      'Legal or compliance issue': 3
    };

    let level = levelMapping[reason] || 1;
    
    // Adjust based on priority
    if (priority === 'critical') level = Math.max(level, 3);
    else if (priority === 'high') level = Math.max(level, 2);
    
    return Math.min(level, 4); // Max level 4
  }

  calculateResponseTime(priority, escalationSettings) {
    const responseTime = escalationSettings.response_times[priority] || 60;
    return new Date(Date.now() + responseTime * 60 * 1000).toISOString();
  }

  isBusinessHours(currentHour, businessHours) {
    const startHour = parseInt(businessHours.start.split(':')[0]);
    const endHour = parseInt(businessHours.end.split(':')[0]);
    
    if (businessHours.weekdays_only) {
      const today = new Date().getDay();
      if (today === 0 || today === 6) return false; // Weekend
    }
    
    return currentHour >= startHour && currentHour < endHour;
  }

  async sendEscalationNotifications(escalation, assignedAgent, escalationSettings) {
    const notifications = [];

    // Notify assigned agent
    if (assignedAgent) {
      notifications.push(
        this.notificationService.sendNotification({
          recipient: assignedAgent.email,
          type: 'escalation_assigned',
          channel: 'email',
          data: {
            escalationId: escalation.id,
            priority: escalation.priority,
            reason: escalation.reason,
            customerName: escalation.context?.customerData?.name,
            estimatedResponseTime: escalation.estimated_response_time
          }
        })
      );

      // Send SMS for critical escalations
      if (escalation.priority === 'critical' && assignedAgent.phone) {
        notifications.push(
          this.notificationService.sendNotification({
            recipient: assignedAgent.phone,
            type: 'critical_escalation',
            channel: 'sms',
            data: {
              escalationId: escalation.id,
              customerName: escalation.context?.customerData?.name
            }
          })
        );
      }
    }

    // Notify supervisors for high-level escalations
    if (escalation.escalation_level >= 3) {
      const { data: supervisors } = await supabase
        .from('agents')
        .select('email')
        .eq('tenant_id', escalation.tenant_id)
        .eq('role', 'supervisor');

      supervisors?.forEach(supervisor => {
        notifications.push(
          this.notificationService.sendNotification({
            recipient: supervisor.email,
            type: 'high_level_escalation',
            channel: 'email',
            data: {
              escalationId: escalation.id,
              priority: escalation.priority,
              assignedAgent: assignedAgent?.name
            }
          })
        );
      });
    }

    // Send Slack notification if configured
    if (escalationSettings.notification_channels?.includes('slack')) {
      notifications.push(
        this.notificationService.sendSlackNotification({
          escalation,
          assignedAgent
        })
      );
    }

    await Promise.allSettled(notifications);
  }

  async logEscalationMetrics(escalation) {
    await supabase
      .from('escalation_metrics')
      .insert({
        tenant_id: escalation.tenant_id,
        escalation_id: escalation.id,
        priority: escalation.priority,
        reason: escalation.reason,
        escalation_level: escalation.escalation_level,
        created_at: escalation.created_at,
        response_time_target: escalation.estimated_response_time
      });
  }

  async updateEscalationStatus(escalationId, status, agentId, resolution = null) {
    const updateData = {
      status,
      updated_at: new Date().toISOString()
    };

    if (status === 'resolved') {
      updateData.resolved_at = new Date().toISOString();
      updateData.resolved_by = agentId;
      updateData.resolution = resolution;
    } else if (status === 'in_progress') {
      updateData.started_at = new Date().toISOString();
    }

    const { data: escalation, error } = await supabase
      .from('escalations')
      .update(updateData)
      .eq('id', escalationId)
      .select()
      .single();

    if (error) throw error;

    // Update conversation status
    if (status === 'resolved') {
      await supabase
        .from('conversations')
        .update({
          status: 'resolved',
          resolved_at: new Date().toISOString(),
          resolved_by: agentId
        })
        .eq('id', escalation.conversation_id);
    }

    // Calculate resolution metrics
    if (status === 'resolved') {
      await this.calculateResolutionMetrics(escalation);
    }

    return escalation;
  }

  async calculateResolutionMetrics(escalation) {
    const createdTime = new Date(escalation.created_at).getTime();
    const resolvedTime = new Date(escalation.resolved_at).getTime();
    const resolutionTime = resolvedTime - createdTime;
    
    const targetTime = new Date(escalation.estimated_response_time).getTime();
    const metTarget = resolvedTime <= targetTime;

    await supabase
      .from('escalation_metrics')
      .update({
        resolved_at: escalation.resolved_at,
        resolution_time: resolutionTime,
        met_target: metTarget,
        resolved_by: escalation.resolved_by
      })
      .eq('escalation_id', escalation.id);
  }

  async getEscalationQueue(tenantId, agentId = null, status = 'pending') {
    let query = supabase
      .from('escalations')
      .select(`
        *,
        customer:contacts(*),
        conversation:conversations(*),
        assigned_agent:agents(*)
      `)
      .eq('tenant_id', tenantId)
      .eq('status', status)
      .order('priority', { ascending: false })
      .order('created_at', { ascending: true });

    if (agentId) {
      query = query.eq('assigned_to', agentId);
    }

    const { data: escalations } = await query;
    return escalations || [];
  }

  async autoEscalateOverdue(tenantId) {
    const escalationSettings = await this.getEscalationSettings(tenantId);
    
    if (!escalationSettings.auto_escalation?.enabled) {
      return { processed: 0, escalated: 0 };
    }

    const { data: overdueEscalations } = await supabase
      .from('escalations')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('status', 'pending')
      .lt('estimated_response_time', new Date().toISOString());

    let escalatedCount = 0;

    for (const escalation of overdueEscalations || []) {
      if (escalation.escalation_level < 4) {
        // Escalate to next level
        const newLevel = escalation.escalation_level + 1;
        const newAgent = await this.findAvailableAgent(tenantId, 'high', escalationSettings);
        
        await supabase
          .from('escalations')
          .update({
            escalation_level: newLevel,
            assigned_to: newAgent?.id,
            escalated_at: new Date().toISOString(),
            estimated_response_time: this.calculateResponseTime('high', escalationSettings)
          })
          .eq('id', escalation.id);

        // Send escalation notifications
        if (newAgent) {
          await this.notificationService.sendNotification({
            recipient: newAgent.email,
            type: 'escalation_reassigned',
            channel: 'email',
            data: {
              escalationId: escalation.id,
              previousLevel: escalation.escalation_level,
              newLevel: newLevel
            }
          });
        }

        escalatedCount++;
      }
    }

    return {
      processed: overdueEscalations?.length || 0,
      escalated: escalatedCount
    };
  }

  async getEscalationAnalytics(tenantId, timeRange = '30d') {
    const startDate = this.getTimeRangeStart(timeRange);
    
    const { data: metrics } = await supabase
      .from('escalation_metrics')
      .select('*')
      .eq('tenant_id', tenantId)
      .gte('created_at', startDate);

    if (!metrics || metrics.length === 0) {
      return this.getEmptyAnalytics();
    }

    const totalEscalations = metrics.length;
    const resolvedEscalations = metrics.filter(m => m.resolved_at).length;
    const metTargets = metrics.filter(m => m.met_target).length;
    
    const avgResolutionTime = this.calculateAverageResolutionTime(metrics);
    const escalationsByPriority = this.groupByPriority(metrics);
    const escalationsByReason = this.groupByReason(metrics);
    const resolutionRate = totalEscalations > 0 ? (resolvedEscalations / totalEscalations) * 100 : 0;
    const targetMetRate = totalEscalations > 0 ? (metTargets / totalEscalations) * 100 : 0;

    return {
      totalEscalations,
      resolvedEscalations,
      resolutionRate,
      targetMetRate,
      avgResolutionTime,
      escalationsByPriority,
      escalationsByReason,
      trends: await this.calculateTrends(tenantId, timeRange)
    };
  }

  calculateAverageResolutionTime(metrics) {
    const resolved = metrics.filter(m => m.resolution_time);
    if (resolved.length === 0) return 0;
    
    const totalTime = resolved.reduce((sum, m) => sum + m.resolution_time, 0);
    return totalTime / resolved.length;
  }

  groupByPriority(metrics) {
    const groups = {};
    metrics.forEach(m => {
      groups[m.priority] = (groups[m.priority] || 0) + 1;
    });
    return groups;
  }

  groupByReason(metrics) {
    const groups = {};
    metrics.forEach(m => {
      groups[m.reason] = (groups[m.reason] || 0) + 1;
    });
    return groups;
  }

  async calculateTrends(tenantId, timeRange) {
    // Get previous period data for comparison
    const currentStart = this.getTimeRangeStart(timeRange);
    const previousStart = this.getPreviousPeriodStart(timeRange);
    
    const [currentData, previousData] = await Promise.all([
      this.getEscalationCount(tenantId, currentStart),
      this.getEscalationCount(tenantId, previousStart, currentStart)
    ]);

    const currentCount = currentData?.count || 0;
    const previousCount = previousData?.count || 0;
    
    const trend = previousCount > 0 ? 
      ((currentCount - previousCount) / previousCount) * 100 : 0;

    return {
      current: currentCount,
      previous: previousCount,
      trend: Math.round(trend * 100) / 100
    };
  }

  async getEscalationCount(tenantId, startDate, endDate = null) {
    let query = supabase
      .from('escalation_metrics')
      .select('*', { count: 'exact' })
      .eq('tenant_id', tenantId)
      .gte('created_at', startDate);

    if (endDate) {
      query = query.lt('created_at', endDate);
    }

    const { count } = await query;
    return { count };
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

  getPreviousPeriodStart(range) {
    const now = new Date();
    switch (range) {
      case '7d': return new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
      case '30d': return new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000).toISOString();
      case '90d': return new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000).toISOString();
      default: return new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000).toISOString();
    }
  }

  getEmptyAnalytics() {
    return {
      totalEscalations: 0,
      resolvedEscalations: 0,
      resolutionRate: 0,
      targetMetRate: 0,
      avgResolutionTime: 0,
      escalationsByPriority: {},
      escalationsByReason: {},
      trends: { current: 0, previous: 0, trend: 0 }
    };
  }
}

module.exports = { EscalationService };
