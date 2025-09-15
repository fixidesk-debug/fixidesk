const { supabase } = require('../lib/database');

class AnalyticsService {
  constructor() {
    this.metricsCache = new Map();
    this.cacheTimeout = 2 * 60 * 1000; // 2 minutes
  }

  async recordInteraction(interactionData) {
    const {
      tenantId,
      customerId,
      channel,
      intent,
      sentiment,
      resolved,
      responseTime,
      aiConfidence
    } = interactionData;

    try {
      // Record interaction metrics
      await supabase
        .from('ai_interaction_metrics')
        .insert({
          tenant_id: tenantId,
          customer_id: customerId,
          channel,
          intent,
          sentiment,
          resolved,
          response_time: responseTime,
          ai_confidence: aiConfidence,
          created_at: new Date().toISOString()
        });

      // Update real-time analytics
      await this.updateRealTimeMetrics(tenantId, {
        channel,
        intent,
        sentiment,
        resolved,
        aiConfidence
      });

    } catch (error) {
      console.error('Error recording interaction:', error);
    }
  }

  async updateRealTimeMetrics(tenantId, metrics) {
    const today = new Date().toISOString().split('T')[0];
    
    // Update daily metrics
    await supabase
      .from('daily_ai_metrics')
      .upsert({
        tenant_id: tenantId,
        date: today,
        total_interactions: supabase.sql`COALESCE(total_interactions, 0) + 1`,
        resolved_interactions: supabase.sql`COALESCE(resolved_interactions, 0) + ${metrics.resolved ? 1 : 0}`,
        avg_confidence: supabase.sql`
          CASE 
            WHEN total_interactions = 0 THEN ${metrics.aiConfidence}
            ELSE (COALESCE(avg_confidence, 0) * COALESCE(total_interactions, 0) + ${metrics.aiConfidence}) / (COALESCE(total_interactions, 0) + 1)
          END
        `,
        sentiment_positive: supabase.sql`COALESCE(sentiment_positive, 0) + ${metrics.sentiment === 'positive' ? 1 : 0}`,
        sentiment_neutral: supabase.sql`COALESCE(sentiment_neutral, 0) + ${metrics.sentiment === 'neutral' ? 1 : 0}`,
        sentiment_negative: supabase.sql`COALESCE(sentiment_negative, 0) + ${metrics.sentiment === 'negative' ? 1 : 0}`,
        updated_at: new Date().toISOString()
      });

    // Update channel metrics
    await supabase
      .from('channel_metrics')
      .upsert({
        tenant_id: tenantId,
        channel: metrics.channel,
        date: today,
        interactions: supabase.sql`COALESCE(interactions, 0) + 1`,
        resolved: supabase.sql`COALESCE(resolved, 0) + ${metrics.resolved ? 1 : 0}`,
        updated_at: new Date().toISOString()
      });

    // Update intent metrics
    await supabase
      .from('intent_metrics')
      .upsert({
        tenant_id: tenantId,
        intent: metrics.intent,
        date: today,
        occurrences: supabase.sql`COALESCE(occurrences, 0) + 1`,
        resolved: supabase.sql`COALESCE(resolved, 0) + ${metrics.resolved ? 1 : 0}`,
        updated_at: new Date().toISOString()
      });
  }

  async getAIPerformanceMetrics(tenantId, timeRange = '30d') {
    const cacheKey = `ai_performance_${tenantId}_${timeRange}`;
    
    if (this.metricsCache.has(cacheKey)) {
      const cached = this.metricsCache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.data;
      }
    }

    try {
      const startDate = this.getTimeRangeStart(timeRange);
      
      const [
        overallMetrics,
        channelMetrics,
        intentMetrics,
        sentimentTrends,
        confidenceDistribution
      ] = await Promise.all([
        this.getOverallMetrics(tenantId, startDate),
        this.getChannelMetrics(tenantId, startDate),
        this.getIntentMetrics(tenantId, startDate),
        this.getSentimentTrends(tenantId, startDate),
        this.getConfidenceDistribution(tenantId, startDate)
      ]);

      const metrics = {
        overall: overallMetrics,
        channels: channelMetrics,
        intents: intentMetrics,
        sentiment: sentimentTrends,
        confidence: confidenceDistribution,
        generatedAt: new Date().toISOString()
      };

      this.metricsCache.set(cacheKey, {
        data: metrics,
        timestamp: Date.now()
      });

      return metrics;

    } catch (error) {
      console.error('Error getting AI performance metrics:', error);
      return this.getEmptyMetrics();
    }
  }

  async getOverallMetrics(tenantId, startDate) {
    const { data: metrics } = await supabase
      .from('ai_interaction_metrics')
      .select('*')
      .eq('tenant_id', tenantId)
      .gte('created_at', startDate);

    if (!metrics || metrics.length === 0) {
      return {
        totalInteractions: 0,
        resolutionRate: 0,
        avgConfidence: 0,
        avgResponseTime: 0,
        escalationRate: 0
      };
    }

    const totalInteractions = metrics.length;
    const resolvedInteractions = metrics.filter(m => m.resolved).length;
    const escalatedInteractions = metrics.filter(m => !m.resolved).length;
    
    const avgConfidence = metrics.reduce((sum, m) => sum + (m.ai_confidence || 0), 0) / totalInteractions;
    const avgResponseTime = metrics.reduce((sum, m) => sum + (m.response_time || 0), 0) / totalInteractions;
    
    return {
      totalInteractions,
      resolutionRate: (resolvedInteractions / totalInteractions) * 100,
      avgConfidence: avgConfidence * 100,
      avgResponseTime: avgResponseTime / 1000, // Convert to seconds
      escalationRate: (escalatedInteractions / totalInteractions) * 100
    };
  }

  async getChannelMetrics(tenantId, startDate) {
    const { data: metrics } = await supabase
      .from('ai_interaction_metrics')
      .select('channel, resolved, ai_confidence')
      .eq('tenant_id', tenantId)
      .gte('created_at', startDate);

    if (!metrics || metrics.length === 0) return {};

    const channelStats = {};
    
    metrics.forEach(metric => {
      const channel = metric.channel;
      if (!channelStats[channel]) {
        channelStats[channel] = {
          total: 0,
          resolved: 0,
          totalConfidence: 0
        };
      }
      
      channelStats[channel].total++;
      if (metric.resolved) channelStats[channel].resolved++;
      channelStats[channel].totalConfidence += metric.ai_confidence || 0;
    });

    // Calculate rates
    Object.keys(channelStats).forEach(channel => {
      const stats = channelStats[channel];
      stats.resolutionRate = (stats.resolved / stats.total) * 100;
      stats.avgConfidence = (stats.totalConfidence / stats.total) * 100;
      delete stats.totalConfidence;
    });

    return channelStats;
  }

  async getIntentMetrics(tenantId, startDate) {
    const { data: metrics } = await supabase
      .from('ai_interaction_metrics')
      .select('intent, resolved')
      .eq('tenant_id', tenantId)
      .gte('created_at', startDate);

    if (!metrics || metrics.length === 0) return {};

    const intentStats = {};
    
    metrics.forEach(metric => {
      const intent = metric.intent;
      if (!intentStats[intent]) {
        intentStats[intent] = { total: 0, resolved: 0 };
      }
      
      intentStats[intent].total++;
      if (metric.resolved) intentStats[intent].resolved++;
    });

    // Calculate resolution rates and sort by frequency
    const sortedIntents = Object.entries(intentStats)
      .map(([intent, stats]) => ({
        intent,
        total: stats.total,
        resolved: stats.resolved,
        resolutionRate: (stats.resolved / stats.total) * 100
      }))
      .sort((a, b) => b.total - a.total);

    return sortedIntents;
  }

  async getSentimentTrends(tenantId, startDate) {
    const { data: metrics } = await supabase
      .from('ai_interaction_metrics')
      .select('sentiment, created_at')
      .eq('tenant_id', tenantId)
      .gte('created_at', startDate)
      .order('created_at', { ascending: true });

    if (!metrics || metrics.length === 0) {
      return {
        positive: 0,
        neutral: 0,
        negative: 0,
        trend: []
      };
    }

    const sentimentCounts = {
      positive: metrics.filter(m => m.sentiment === 'positive').length,
      neutral: metrics.filter(m => m.sentiment === 'neutral').length,
      negative: metrics.filter(m => m.sentiment === 'negative').length
    };

    // Calculate daily trends
    const dailyTrends = this.calculateDailyTrends(metrics, 'sentiment');

    return {
      ...sentimentCounts,
      trend: dailyTrends
    };
  }

  async getConfidenceDistribution(tenantId, startDate) {
    const { data: metrics } = await supabase
      .from('ai_interaction_metrics')
      .select('ai_confidence')
      .eq('tenant_id', tenantId)
      .gte('created_at', startDate);

    if (!metrics || metrics.length === 0) {
      return {
        high: 0,    // >80%
        medium: 0,  // 60-80%
        low: 0      // <60%
      };
    }

    const distribution = {
      high: 0,
      medium: 0,
      low: 0
    };

    metrics.forEach(metric => {
      const confidence = (metric.ai_confidence || 0) * 100;
      if (confidence >= 80) distribution.high++;
      else if (confidence >= 60) distribution.medium++;
      else distribution.low++;
    });

    return distribution;
  }

  calculateDailyTrends(metrics, field) {
    const dailyData = {};
    
    metrics.forEach(metric => {
      const date = metric.created_at.split('T')[0];
      if (!dailyData[date]) {
        dailyData[date] = {};
      }
      
      const value = metric[field];
      dailyData[date][value] = (dailyData[date][value] || 0) + 1;
    });

    return Object.entries(dailyData)
      .map(([date, data]) => ({
        date,
        ...data
      }))
      .sort((a, b) => new Date(a.date) - new Date(b.date));
  }

  async getCustomerSatisfactionMetrics(tenantId, timeRange = '30d') {
    const startDate = this.getTimeRangeStart(timeRange);
    
    const { data: conversations } = await supabase
      .from('conversations')
      .select('satisfaction_score, resolved_at, channel')
      .eq('tenant_id', tenantId)
      .gte('created_at', startDate)
      .not('satisfaction_score', 'is', null);

    if (!conversations || conversations.length === 0) {
      return {
        avgSatisfaction: 0,
        totalResponses: 0,
        distribution: {},
        byChannel: {}
      };
    }

    const scores = conversations.map(c => c.satisfaction_score);
    const avgSatisfaction = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    
    // Calculate distribution
    const distribution = {};
    scores.forEach(score => {
      distribution[score] = (distribution[score] || 0) + 1;
    });

    // Calculate by channel
    const byChannel = {};
    conversations.forEach(conv => {
      const channel = conv.channel;
      if (!byChannel[channel]) {
        byChannel[channel] = { total: 0, sum: 0 };
      }
      byChannel[channel].total++;
      byChannel[channel].sum += conv.satisfaction_score;
    });

    Object.keys(byChannel).forEach(channel => {
      const data = byChannel[channel];
      byChannel[channel] = {
        avgSatisfaction: data.sum / data.total,
        responses: data.total
      };
    });

    return {
      avgSatisfaction,
      totalResponses: conversations.length,
      distribution,
      byChannel
    };
  }

  async getConversationAnalytics(tenantId, timeRange = '30d') {
    const startDate = this.getTimeRangeStart(timeRange);
    
    const { data: conversations } = await supabase
      .from('conversations')
      .select(`
        *,
        messages:messages(count)
      `)
      .eq('tenant_id', tenantId)
      .gte('created_at', startDate);

    if (!conversations || conversations.length === 0) {
      return this.getEmptyConversationAnalytics();
    }

    const totalConversations = conversations.length;
    const resolvedConversations = conversations.filter(c => c.status === 'resolved').length;
    const escalatedConversations = conversations.filter(c => c.status === 'escalated').length;
    
    // Calculate average conversation length
    const conversationLengths = conversations.map(c => c.messages?.[0]?.count || 0);
    const avgConversationLength = conversationLengths.reduce((sum, len) => sum + len, 0) / totalConversations;
    
    // Calculate resolution times
    const resolvedWithTimes = conversations.filter(c => c.resolved_at && c.created_at);
    const resolutionTimes = resolvedWithTimes.map(c => 
      new Date(c.resolved_at) - new Date(c.created_at)
    );
    const avgResolutionTime = resolutionTimes.length > 0 ?
      resolutionTimes.reduce((sum, time) => sum + time, 0) / resolutionTimes.length : 0;

    return {
      totalConversations,
      resolutionRate: (resolvedConversations / totalConversations) * 100,
      escalationRate: (escalatedConversations / totalConversations) * 100,
      avgConversationLength,
      avgResolutionTime: avgResolutionTime / (1000 * 60), // Convert to minutes
      channelDistribution: this.calculateChannelDistribution(conversations),
      dailyVolume: this.calculateDailyVolume(conversations)
    };
  }

  calculateChannelDistribution(conversations) {
    const distribution = {};
    conversations.forEach(conv => {
      distribution[conv.channel] = (distribution[conv.channel] || 0) + 1;
    });
    return distribution;
  }

  calculateDailyVolume(conversations) {
    const dailyVolume = {};
    conversations.forEach(conv => {
      const date = conv.created_at.split('T')[0];
      dailyVolume[date] = (dailyVolume[date] || 0) + 1;
    });
    
    return Object.entries(dailyVolume)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => new Date(a.date) - new Date(b.date));
  }

  async getAgentPerformanceMetrics(tenantId, timeRange = '30d') {
    const startDate = this.getTimeRangeStart(timeRange);
    
    const { data: conversations } = await supabase
      .from('conversations')
      .select(`
        assigned_to,
        status,
        created_at,
        resolved_at,
        satisfaction_score,
        agents:agents(name)
      `)
      .eq('tenant_id', tenantId)
      .gte('created_at', startDate)
      .not('assigned_to', 'is', null);

    if (!conversations || conversations.length === 0) return {};

    const agentStats = {};
    
    conversations.forEach(conv => {
      const agentId = conv.assigned_to;
      const agentName = conv.agents?.name || 'Unknown';
      
      if (!agentStats[agentId]) {
        agentStats[agentId] = {
          name: agentName,
          totalConversations: 0,
          resolvedConversations: 0,
          totalSatisfactionScore: 0,
          satisfactionResponses: 0,
          totalResolutionTime: 0,
          resolvedWithTime: 0
        };
      }
      
      const stats = agentStats[agentId];
      stats.totalConversations++;
      
      if (conv.status === 'resolved') {
        stats.resolvedConversations++;
        
        if (conv.resolved_at && conv.created_at) {
          const resolutionTime = new Date(conv.resolved_at) - new Date(conv.created_at);
          stats.totalResolutionTime += resolutionTime;
          stats.resolvedWithTime++;
        }
      }
      
      if (conv.satisfaction_score) {
        stats.totalSatisfactionScore += conv.satisfaction_score;
        stats.satisfactionResponses++;
      }
    });

    // Calculate final metrics
    Object.keys(agentStats).forEach(agentId => {
      const stats = agentStats[agentId];
      stats.resolutionRate = (stats.resolvedConversations / stats.totalConversations) * 100;
      stats.avgSatisfaction = stats.satisfactionResponses > 0 ?
        stats.totalSatisfactionScore / stats.satisfactionResponses : 0;
      stats.avgResolutionTime = stats.resolvedWithTime > 0 ?
        (stats.totalResolutionTime / stats.resolvedWithTime) / (1000 * 60) : 0; // Minutes
      
      // Clean up intermediate values
      delete stats.totalSatisfactionScore;
      delete stats.satisfactionResponses;
      delete stats.totalResolutionTime;
      delete stats.resolvedWithTime;
    });

    return agentStats;
  }

  async generateInsights(tenantId, timeRange = '30d') {
    const [
      aiMetrics,
      satisfactionMetrics,
      conversationAnalytics
    ] = await Promise.all([
      this.getAIPerformanceMetrics(tenantId, timeRange),
      this.getCustomerSatisfactionMetrics(tenantId, timeRange),
      this.getConversationAnalytics(tenantId, timeRange)
    ]);

    const insights = [];

    // AI Performance insights
    if (aiMetrics.overall.resolutionRate < 70) {
      insights.push({
        type: 'warning',
        category: 'ai_performance',
        message: `AI resolution rate is ${aiMetrics.overall.resolutionRate.toFixed(1)}%, consider improving knowledge base`,
        priority: 'high'
      });
    }

    if (aiMetrics.overall.avgConfidence < 60) {
      insights.push({
        type: 'warning',
        category: 'ai_confidence',
        message: `Average AI confidence is ${aiMetrics.overall.avgConfidence.toFixed(1)}%, review training data`,
        priority: 'medium'
      });
    }

    // Satisfaction insights
    if (satisfactionMetrics.avgSatisfaction < 7) {
      insights.push({
        type: 'alert',
        category: 'satisfaction',
        message: `Customer satisfaction is ${satisfactionMetrics.avgSatisfaction.toFixed(1)}/10, immediate attention needed`,
        priority: 'critical'
      });
    }

    // Volume insights
    if (conversationAnalytics.escalationRate > 20) {
      insights.push({
        type: 'warning',
        category: 'escalation',
        message: `Escalation rate is ${conversationAnalytics.escalationRate.toFixed(1)}%, review AI training`,
        priority: 'high'
      });
    }

    // Positive insights
    if (aiMetrics.overall.resolutionRate > 85) {
      insights.push({
        type: 'success',
        category: 'ai_performance',
        message: `Excellent AI resolution rate of ${aiMetrics.overall.resolutionRate.toFixed(1)}%`,
        priority: 'info'
      });
    }

    return insights;
  }

  getTimeRangeStart(range) {
    const now = new Date();
    switch (range) {
      case '1h': return new Date(now.getTime() - 60 * 60 * 1000).toISOString();
      case '24h': return new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
      case '7d': return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
      case '30d': return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
      case '90d': return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString();
      default: return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    }
  }

  getEmptyMetrics() {
    return {
      overall: {
        totalInteractions: 0,
        resolutionRate: 0,
        avgConfidence: 0,
        avgResponseTime: 0,
        escalationRate: 0
      },
      channels: {},
      intents: [],
      sentiment: { positive: 0, neutral: 0, negative: 0, trend: [] },
      confidence: { high: 0, medium: 0, low: 0 },
      generatedAt: new Date().toISOString()
    };
  }

  getEmptyConversationAnalytics() {
    return {
      totalConversations: 0,
      resolutionRate: 0,
      escalationRate: 0,
      avgConversationLength: 0,
      avgResolutionTime: 0,
      channelDistribution: {},
      dailyVolume: []
    };
  }

  clearCache() {
    this.metricsCache.clear();
  }
}

module.exports = { AnalyticsService };
