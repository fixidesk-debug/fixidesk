import { aiOrchestratorService, crmService, marketingService, chatService } from '@/lib/api';

export interface LiveAnalyticsData {
  revenue: {
    current: number;
    previous: number;
    change: number;
    target: number;
  };
  leads: {
    current: number;
    previous: number;
    change: number;
    qualified: number;
  };
  customers: {
    current: number;
    previous: number;
    change: number;
    churn: number;
  };
  conversion: {
    leadToCustomer: number;
    previous: number;
    change: number;
  };
  activities: {
    calls: number;
    emails: number;
    meetings: number;
    tasks: number;
  };
  pipeline: {
    total: number;
    stages: Array<{
      name: string;
      value: number;
      count: number;
    }>;
  };
  performance: {
    avgDealSize: number;
    salesCycle: number;
    winRate: number;
  };
  aiMetrics: {
    totalInteractions: number;
    resolutionRate: number;
    avgConfidence: number;
    avgResponseTime: number;
    escalationRate: number;
    satisfactionScore: number;
  };
  systemHealth: {
    activeConversations: number;
    totalProcessed: number;
    uptime: number;
    errorRate: number;
  };
}

class AnalyticsService {
  private cache = new Map<string, { data: any; timestamp: number }>();
  private cacheTimeout = 2 * 60 * 1000; // 2 minutes

  async getLiveAnalyticsData(tenantId: string = 'default', timeRange: string = 'month'): Promise<LiveAnalyticsData> {
    const cacheKey = `analytics_${tenantId}_${timeRange}`;
    
    // Check cache first
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey)!;
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.data;
      }
    }

    try {
      // Fetch data from multiple sources in parallel
      const [
        systemAnalytics,
        aiPerformance,
        crmData,
        marketingData,
        chatData
      ] = await Promise.all([
        this.getSystemAnalytics(),
        this.getAIPerformanceMetrics(tenantId, timeRange),
        this.getCRMAnalytics(tenantId),
        this.getMarketingAnalytics(tenantId),
        this.getChatAnalytics()
      ]);

      const analyticsData = this.combineAnalyticsData(
        systemAnalytics,
        aiPerformance,
        crmData,
        marketingData,
        chatData,
        timeRange
      );

      // Cache the result
      this.cache.set(cacheKey, {
        data: analyticsData,
        timestamp: Date.now()
      });

      return analyticsData;
    } catch (error) {
      console.error('Error fetching live analytics data:', error);
      return this.getFallbackData();
    }
  }

  private async getSystemAnalytics() {
    try {
      const response = await aiOrchestratorService.analytics.getSystemAnalytics();
      return response.data;
    } catch (error) {
      console.error('Error fetching system analytics:', error);
      return {
        activeConversations: 0,
        totalProcessed: 0,
        escalationRate: 0,
        avgResponseTime: 0,
        satisfactionScore: 0,
        twilioConfigured: false
      };
    }
  }

  private async getAIPerformanceMetrics(tenantId: string, timeRange: string) {
    try {
      const response = await aiOrchestratorService.analytics.getAIPerformance(tenantId, timeRange);
      return response.data;
    } catch (error) {
      console.error('Error fetching AI performance metrics:', error);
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
        confidence: { high: 0, medium: 0, low: 0 }
      };
    }
  }

  private async getCRMAnalytics(tenantId: string) {
    try {
      // Fetch CRM data
      const [contactsResponse, leadsResponse, opportunitiesResponse] = await Promise.all([
        crmService.contacts.list(),
        crmService.leads.list(),
        crmService.opportunities.list()
      ]);

      const contacts = contactsResponse.data?.data || [];
      const leads = leadsResponse.data?.data || [];
      const opportunities = opportunitiesResponse.data?.data || [];

      return {
        totalCustomers: contacts.length,
        totalLeads: leads.length,
        totalOpportunities: opportunities.length,
        pipelineValue: opportunities.reduce((sum: number, opp: any) => sum + (opp.amount || 0), 0),
        wonDeals: opportunities.filter((opp: any) => opp.stage === 'Closed Won').length,
        lostDeals: opportunities.filter((opp: any) => opp.stage === 'Closed Lost').length,
        avgDealSize: opportunities.length > 0 ? 
          opportunities.reduce((sum: number, opp: any) => sum + (opp.amount || 0), 0) / opportunities.length : 0
      };
    } catch (error) {
      console.error('Error fetching CRM analytics:', error);
      return {
        totalCustomers: 0,
        totalLeads: 0,
        totalOpportunities: 0,
        pipelineValue: 0,
        wonDeals: 0,
        lostDeals: 0,
        avgDealSize: 0
      };
    }
  }

  private async getMarketingAnalytics(tenantId: string) {
    try {
      const [campaignsResponse, contactsResponse, emailsResponse] = await Promise.all([
        marketingService.campaigns.list(),
        marketingService.contacts.list(),
        marketingService.emails.list()
      ]);

      const campaigns = campaignsResponse.data?.data || [];
      const contacts = contactsResponse.data?.data || [];
      const emails = emailsResponse.data?.data || [];

      return {
        totalCampaigns: campaigns.length,
        activeCampaigns: campaigns.filter((c: any) => c.status === 'active').length,
        totalContacts: contacts.length,
        emailsSent: emails.length,
        avgOpenRate: campaigns.length > 0 ? 
          campaigns.reduce((sum: number, c: any) => sum + (c.open_rate || 0), 0) / campaigns.length : 0,
        avgClickRate: campaigns.length > 0 ? 
          campaigns.reduce((sum: number, c: any) => sum + (c.click_rate || 0), 0) / campaigns.length : 0
      };
    } catch (error) {
      console.error('Error fetching marketing analytics:', error);
      return {
        totalCampaigns: 0,
        activeCampaigns: 0,
        totalContacts: 0,
        emailsSent: 0,
        avgOpenRate: 0,
        avgClickRate: 0
      };
    }
  }

  private async getChatAnalytics() {
    try {
      const [conversationsResponse, statsResponse] = await Promise.all([
        chatService.conversations.list(),
        chatService.getStats()
      ]);

      const conversations = conversationsResponse.data?.data || [];
      const stats = statsResponse.data || {};

      return {
        totalConversations: conversations.length,
        activeConversations: conversations.filter((c: any) => c.status === 'open').length,
        resolvedConversations: conversations.filter((c: any) => c.status === 'resolved').length,
        avgResponseTime: stats.avg_response_time || 0,
        satisfactionScore: stats.satisfaction_score || 0
      };
    } catch (error) {
      console.error('Error fetching chat analytics:', error);
      return {
        totalConversations: 0,
        activeConversations: 0,
        resolvedConversations: 0,
        avgResponseTime: 0,
        satisfactionScore: 0
      };
    }
  }

  private combineAnalyticsData(
    systemAnalytics: any,
    aiPerformance: any,
    crmData: any,
    marketingData: any,
    chatData: any,
    timeRange: string
  ): LiveAnalyticsData {
    // Calculate revenue from CRM opportunities
    const currentRevenue = crmData.pipelineValue || 0;
    const previousRevenue = this.calculatePreviousPeriodValue(currentRevenue, timeRange);
    const revenueChange = previousRevenue > 0 ? ((currentRevenue - previousRevenue) / previousRevenue) * 100 : 0;

    // Calculate leads data
    const currentLeads = crmData.totalLeads || 0;
    const previousLeads = this.calculatePreviousPeriodValue(currentLeads, timeRange);
    const leadsChange = previousLeads > 0 ? ((currentLeads - previousLeads) / previousLeads) * 100 : 0;
    const qualifiedLeads = Math.floor(currentLeads * 0.45); // Estimate 45% qualification rate

    // Calculate customers data
    const currentCustomers = crmData.totalCustomers || 0;
    const previousCustomers = this.calculatePreviousPeriodValue(currentCustomers, timeRange);
    const customersChange = previousCustomers > 0 ? ((currentCustomers - previousCustomers) / previousCustomers) * 100 : 0;
    const churnedCustomers = Math.floor(currentCustomers * 0.05); // Estimate 5% churn rate

    // Calculate conversion rate
    const conversionRate = currentLeads > 0 ? (currentCustomers / currentLeads) * 100 : 0;
    const previousConversionRate = this.calculatePreviousPeriodValue(conversionRate, timeRange);
    const conversionChange = conversionRate - previousConversionRate;

    // Calculate activities from various sources
    const activities = {
      calls: systemAnalytics.totalProcessed || 0,
      emails: marketingData.emailsSent || 0,
      meetings: Math.floor((chatData.totalConversations || 0) * 0.1), // Estimate 10% lead to meetings
      tasks: Math.floor((systemAnalytics.activeConversations || 0) * 1.5) // Estimate tasks per conversation
    };

    // Calculate pipeline stages
    const totalPipeline = crmData.pipelineValue || 0;
    const pipeline = {
      total: totalPipeline,
      stages: [
        { name: 'Prospecting', value: Math.floor(totalPipeline * 0.25), count: Math.floor(currentLeads * 0.4) },
        { name: 'Qualification', value: Math.floor(totalPipeline * 0.30), count: Math.floor(currentLeads * 0.25) },
        { name: 'Proposal', value: Math.floor(totalPipeline * 0.20), count: Math.floor(currentLeads * 0.15) },
        { name: 'Negotiation', value: Math.floor(totalPipeline * 0.15), count: Math.floor(currentLeads * 0.10) },
        { name: 'Closed Won', value: Math.floor(totalPipeline * 0.10), count: crmData.wonDeals || 0 }
      ]
    };

    // Calculate performance metrics
    const performance = {
      avgDealSize: crmData.avgDealSize || 0,
      salesCycle: 45, // Default estimate
      winRate: crmData.totalOpportunities > 0 ? 
        (crmData.wonDeals / crmData.totalOpportunities) * 100 : 0
    };

    // AI metrics from performance data
    const aiMetrics = {
      totalInteractions: aiPerformance.overall?.totalInteractions || 0,
      resolutionRate: aiPerformance.overall?.resolutionRate || 0,
      avgConfidence: aiPerformance.overall?.avgConfidence || 0,
      avgResponseTime: aiPerformance.overall?.avgResponseTime || 0,
      escalationRate: aiPerformance.overall?.escalationRate || 0,
      satisfactionScore: systemAnalytics.satisfactionScore || chatData.satisfactionScore || 0
    };

    // System health metrics
    const systemHealth = {
      activeConversations: systemAnalytics.activeConversations || 0,
      totalProcessed: systemAnalytics.totalProcessed || 0,
      uptime: 99.5, // Default estimate
      errorRate: Math.max(0, aiMetrics.escalationRate - 10) // Estimate error rate from escalations
    };

    return {
      revenue: {
        current: currentRevenue,
        previous: previousRevenue,
        change: revenueChange,
        target: currentRevenue * 1.2 // 20% growth target
      },
      leads: {
        current: currentLeads,
        previous: previousLeads,
        change: leadsChange,
        qualified: qualifiedLeads
      },
      customers: {
        current: currentCustomers,
        previous: previousCustomers,
        change: customersChange,
        churn: churnedCustomers
      },
      conversion: {
        leadToCustomer: conversionRate,
        previous: previousConversionRate,
        change: conversionChange
      },
      activities,
      pipeline,
      performance,
      aiMetrics,
      systemHealth
    };
  }

  private calculatePreviousPeriodValue(currentValue: number, timeRange: string): number {
    // Simple estimation for previous period (in real implementation, you'd fetch historical data)
    const growthRates = {
      week: 0.02,   // 2% weekly growth
      month: 0.08,  // 8% monthly growth
      quarter: 0.25, // 25% quarterly growth
      year: 1.0     // 100% yearly growth
    };
    
    const growthRate = growthRates[timeRange as keyof typeof growthRates] || growthRates.month;
    return Math.floor(currentValue / (1 + growthRate));
  }

  private getFallbackData(): LiveAnalyticsData {
    return {
      revenue: {
        current: 0,
        previous: 0,
        change: 0,
        target: 0
      },
      leads: {
        current: 0,
        previous: 0,
        change: 0,
        qualified: 0
      },
      customers: {
        current: 0,
        previous: 0,
        change: 0,
        churn: 0
      },
      conversion: {
        leadToCustomer: 0,
        previous: 0,
        change: 0
      },
      activities: {
        calls: 0,
        emails: 0,
        meetings: 0,
        tasks: 0
      },
      pipeline: {
        total: 0,
        stages: []
      },
      performance: {
        avgDealSize: 0,
        salesCycle: 0,
        winRate: 0
      },
      aiMetrics: {
        totalInteractions: 0,
        resolutionRate: 0,
        avgConfidence: 0,
        avgResponseTime: 0,
        escalationRate: 0,
        satisfactionScore: 0
      },
      systemHealth: {
        activeConversations: 0,
        totalProcessed: 0,
        uptime: 0,
        errorRate: 0
      }
    };
  }

  clearCache() {
    this.cache.clear();
  }
}

export const analyticsService = new AnalyticsService();
