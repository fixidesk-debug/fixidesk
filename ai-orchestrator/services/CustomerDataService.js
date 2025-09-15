const { supabase } = require('../lib/database');
const { MarketingAPI } = require('../integrations/marketing');

class CustomerDataService {
  constructor() {
    this.customerCache = new Map();
    this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
  }

  async getCustomerProfile(customerId, tenantId, phoneNumber = null, email = null) {
    const cacheKey = `${tenantId}-${customerId || phoneNumber || email}`;
    
    // Check cache first
    if (this.customerCache.has(cacheKey)) {
      const cached = this.customerCache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.data;
      }
    }

    try {
      let customer = null;

      // Try to find customer by ID first
      if (customerId) {
        const { data } = await supabase
          .from('contacts')
          .select(`
            *,
            conversations:conversations(*),
            tickets:tickets(*),
            orders:orders(*),
            interactions:customer_interactions(*)
          `)
          .eq('id', customerId)
          .eq('tenant_id', tenantId)
          .single();
        
        customer = data;
      }

      // If not found by ID, try phone or email
      if (!customer && (phoneNumber || email)) {
        const query = supabase
          .from('contacts')
          .select(`
            *,
            conversations:conversations(*),
            tickets:tickets(*),
            orders:orders(*),
            interactions:customer_interactions(*)
          `)
          .eq('tenant_id', tenantId);

        if (phoneNumber) {
          query.eq('phone', phoneNumber);
        } else if (email) {
          query.eq('email', email);
        }

        const { data } = await query.single();
        customer = data;
      }

      if (!customer) {
        return this.createGuestProfile(phoneNumber, email, tenantId);
      }

      // Enrich with marketing data
      const marketingData = await this.getMarketingData(customer.email, tenantId);
      
      // Calculate customer metrics
      const profile = await this.enrichCustomerProfile(customer, marketingData, tenantId);
      
      // Cache the result
      this.customerCache.set(cacheKey, {
        data: profile,
        timestamp: Date.now()
      });

      return profile;

    } catch (error) {
      console.error('Error getting customer profile:', error);
      return this.createGuestProfile(phoneNumber, email, tenantId);
    }
  }

  async getCustomerByPhone(phoneNumber, tenantId) {
    return await this.getCustomerProfile(null, tenantId, phoneNumber);
  }

  async enrichCustomerProfile(customer, marketingData, tenantId) {
    const conversations = customer.conversations || [];
    const tickets = customer.tickets || [];
    const orders = customer.orders || [];
    const interactions = customer.interactions || [];

    // Calculate customer metrics
    const totalSpent = orders.reduce((sum, order) => sum + (order.amount || 0), 0);
    const avgOrderValue = orders.length > 0 ? totalSpent / orders.length : 0;
    const lastOrderDate = orders.length > 0 ? 
      Math.max(...orders.map(o => new Date(o.created_at).getTime())) : null;
    
    const openTickets = tickets.filter(t => t.status === 'open').length;
    const resolvedTickets = tickets.filter(t => t.status === 'resolved').length;
    const avgResolutionTime = this.calculateAvgResolutionTime(tickets);
    
    const recentConversations = conversations.filter(c => 
      new Date(c.created_at) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    ).length;

    const satisfactionScores = conversations
      .filter(c => c.satisfaction_score)
      .map(c => c.satisfaction_score);
    const avgSatisfaction = satisfactionScores.length > 0 ?
      satisfactionScores.reduce((sum, score) => sum + score, 0) / satisfactionScores.length : null;

    // Determine customer tier
    const tier = this.calculateCustomerTier(totalSpent, orders.length, customer.lead_score || 0);
    
    // Calculate risk and opportunity scores
    const riskScore = this.calculateRiskScore(customer, conversations, tickets);
    const opportunityScore = this.calculateOpportunityScore(customer, orders, marketingData);

    // Get recent activity
    const recentActivity = await this.getRecentActivity(customer.id, tenantId);

    return {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      company: customer.company,
      tier,
      leadScore: customer.lead_score || 0,
      satisfactionScore: avgSatisfaction,
      riskScore,
      opportunityScore,
      
      // Financial metrics
      totalSpent,
      avgOrderValue,
      lastOrderDate: lastOrderDate ? new Date(lastOrderDate).toISOString() : null,
      
      // Support metrics
      totalTickets: tickets.length,
      openTickets,
      resolvedTickets,
      avgResolutionTime,
      escalationCount: tickets.filter(t => t.escalated).length,
      
      // Engagement metrics
      totalConversations: conversations.length,
      recentConversations,
      lastActivity: customer.last_activity,
      
      // Purchase history
      purchaseHistory: orders.map(order => ({
        id: order.id,
        amount: order.amount,
        date: order.created_at,
        products: order.products || []
      })),
      
      // Previous issues
      previousIssues: tickets.map(ticket => ({
        id: ticket.id,
        title: ticket.title,
        status: ticket.status,
        created: ticket.created_at,
        resolved: ticket.resolved_at
      })),
      
      // Marketing data
      marketingData: {
        campaigns: marketingData?.campaigns || [],
        emailEngagement: marketingData?.emailEngagement || {},
        preferences: marketingData?.preferences || {}
      },
      
      // Recent activity
      recentActivity,
      
      // Profile summary for AI
      summary: {
        customerType: tier,
        primaryConcerns: this.identifyPrimaryConcerns(tickets, conversations),
        preferredChannels: this.identifyPreferredChannels(conversations, interactions),
        communicationStyle: this.identifyCommuncationStyle(conversations),
        productInterests: this.identifyProductInterests(orders, marketingData)
      }
    };
  }

  createGuestProfile(phoneNumber, email, tenantId) {
    return {
      id: null,
      name: 'Guest Customer',
      email: email || null,
      phone: phoneNumber || null,
      tier: 'guest',
      leadScore: 0,
      satisfactionScore: null,
      riskScore: 0,
      opportunityScore: 20, // New customers have opportunity
      
      totalSpent: 0,
      avgOrderValue: 0,
      lastOrderDate: null,
      
      totalTickets: 0,
      openTickets: 0,
      resolvedTickets: 0,
      avgResolutionTime: null,
      escalationCount: 0,
      
      totalConversations: 0,
      recentConversations: 0,
      lastActivity: null,
      
      purchaseHistory: [],
      previousIssues: [],
      marketingData: { campaigns: [], emailEngagement: {}, preferences: {} },
      recentActivity: [],
      
      summary: {
        customerType: 'new',
        primaryConcerns: [],
        preferredChannels: ['chat'],
        communicationStyle: 'unknown',
        productInterests: []
      }
    };
  }

  async getMarketingData(email, tenantId) {
    if (!email) return null;

    try {
      // Get marketing data from external API
      const marketingProfile = await MarketingAPI.getContactByEmail(email);
      
      return {
        campaigns: marketingProfile?.campaigns || [],
        emailEngagement: {
          openRate: marketingProfile?.email_open_rate || 0,
          clickRate: marketingProfile?.email_click_rate || 0,
          lastEmailOpened: marketingProfile?.last_email_opened
        },
        preferences: marketingProfile?.preferences || {}
      };
    } catch (error) {
      console.error('Error fetching marketing data:', error);
      return null;
    }
  }

  calculateCustomerTier(totalSpent, orderCount, leadScore) {
    if (totalSpent > 10000 || orderCount > 20) return 'premium';
    if (totalSpent > 5000 || orderCount > 10) return 'gold';
    if (totalSpent > 1000 || orderCount > 3) return 'silver';
    if (totalSpent > 0 || orderCount > 0) return 'bronze';
    if (leadScore > 70) return 'prospect';
    return 'guest';
  }

  calculateRiskScore(customer, conversations, tickets) {
    let riskScore = 0;
    
    // Recent negative interactions
    const recentNegative = conversations.filter(c => 
      c.sentiment === 'negative' && 
      new Date(c.created_at) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    ).length;
    riskScore += recentNegative * 15;
    
    // Open tickets
    const openTickets = tickets.filter(t => t.status === 'open').length;
    riskScore += openTickets * 10;
    
    // Escalated tickets
    const escalatedTickets = tickets.filter(t => t.escalated).length;
    riskScore += escalatedTickets * 20;
    
    // Low satisfaction scores
    const lowSatisfaction = conversations.filter(c => 
      c.satisfaction_score && c.satisfaction_score < 6
    ).length;
    riskScore += lowSatisfaction * 12;
    
    // No recent activity (for existing customers)
    if (customer.last_activity) {
      const daysSinceActivity = (Date.now() - new Date(customer.last_activity).getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceActivity > 90) riskScore += 25;
    }
    
    return Math.min(100, riskScore);
  }

  calculateOpportunityScore(customer, orders, marketingData) {
    let opportunityScore = 0;
    
    // Recent engagement
    if (customer.last_activity) {
      const daysSinceActivity = (Date.now() - new Date(customer.last_activity).getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceActivity < 7) opportunityScore += 30;
      else if (daysSinceActivity < 30) opportunityScore += 15;
    }
    
    // Purchase frequency
    if (orders.length > 5) opportunityScore += 25;
    else if (orders.length > 2) opportunityScore += 15;
    
    // Marketing engagement
    if (marketingData?.emailEngagement?.openRate > 0.3) opportunityScore += 20;
    if (marketingData?.emailEngagement?.clickRate > 0.1) opportunityScore += 15;
    
    // Lead score
    if (customer.lead_score > 70) opportunityScore += 30;
    else if (customer.lead_score > 50) opportunityScore += 20;
    
    return Math.min(100, opportunityScore);
  }

  calculateAvgResolutionTime(tickets) {
    const resolvedTickets = tickets.filter(t => t.status === 'resolved' && t.resolved_at);
    
    if (resolvedTickets.length === 0) return null;
    
    const totalTime = resolvedTickets.reduce((sum, ticket) => {
      const created = new Date(ticket.created_at).getTime();
      const resolved = new Date(ticket.resolved_at).getTime();
      return sum + (resolved - created);
    }, 0);
    
    return totalTime / resolvedTickets.length; // Average in milliseconds
  }

  async getRecentActivity(customerId, tenantId, limit = 10) {
    if (!customerId) return [];

    const { data: activities } = await supabase
      .from('customer_interactions')
      .select('*')
      .eq('customer_id', customerId)
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .limit(limit);

    return activities || [];
  }

  identifyPrimaryConcerns(tickets, conversations) {
    const concerns = [];
    
    // Analyze ticket categories
    const ticketCategories = tickets.map(t => t.category).filter(Boolean);
    const categoryCount = {};
    ticketCategories.forEach(cat => {
      categoryCount[cat] = (categoryCount[cat] || 0) + 1;
    });
    
    // Get top concerns
    const topConcerns = Object.entries(categoryCount)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([category]) => category);
    
    return topConcerns;
  }

  identifyPreferredChannels(conversations, interactions) {
    const channels = {};
    
    conversations.forEach(conv => {
      channels[conv.channel] = (channels[conv.channel] || 0) + 1;
    });
    
    interactions.forEach(interaction => {
      channels[interaction.channel] = (channels[interaction.channel] || 0) + 1;
    });
    
    return Object.entries(channels)
      .sort(([,a], [,b]) => b - a)
      .map(([channel]) => channel);
  }

  identifyCommuncationStyle(conversations) {
    // Analyze message patterns to determine communication style
    const totalMessages = conversations.reduce((sum, conv) => sum + (conv.messages_count || 0), 0);
    const avgMessagesPerConv = conversations.length > 0 ? totalMessages / conversations.length : 0;
    
    if (avgMessagesPerConv > 10) return 'detailed';
    if (avgMessagesPerConv > 5) return 'moderate';
    return 'concise';
  }

  identifyProductInterests(orders, marketingData) {
    const interests = [];
    
    // From purchase history
    orders.forEach(order => {
      if (order.products) {
        order.products.forEach(product => {
          if (product.category && !interests.includes(product.category)) {
            interests.push(product.category);
          }
        });
      }
    });
    
    // From marketing data
    if (marketingData?.preferences?.interests) {
      marketingData.preferences.interests.forEach(interest => {
        if (!interests.includes(interest)) {
          interests.push(interest);
        }
      });
    }
    
    return interests.slice(0, 5); // Top 5 interests
  }

  async updateCustomerProfile(customerId, tenantId, updates) {
    const { data: customer, error } = await supabase
      .from('contacts')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', customerId)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (error) throw error;

    // Clear cache
    const cacheKey = `${tenantId}-${customerId}`;
    this.customerCache.delete(cacheKey);

    return customer;
  }

  async logCustomerInteraction(customerId, tenantId, interactionData) {
    const { data: interaction, error } = await supabase
      .from('customer_interactions')
      .insert({
        customer_id: customerId,
        tenant_id: tenantId,
        channel: interactionData.channel,
        type: interactionData.type,
        content: interactionData.content,
        outcome: interactionData.outcome,
        agent_id: interactionData.agentId,
        created_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) throw error;

    // Update customer's last activity
    await supabase
      .from('contacts')
      .update({ last_activity: new Date().toISOString() })
      .eq('id', customerId);

    return interaction;
  }

  async getCustomerInsights(tenantId, timeRange = '30d') {
    const startDate = this.getTimeRangeStart(timeRange);
    
    const { data: insights } = await supabase
      .from('contacts')
      .select(`
        *,
        conversations:conversations!inner(created_at),
        tickets:tickets!inner(created_at)
      `)
      .eq('tenant_id', tenantId)
      .gte('conversations.created_at', startDate);

    if (!insights) return {};

    return {
      totalCustomers: insights.length,
      newCustomers: insights.filter(c => 
        new Date(c.created_at) >= new Date(startDate)
      ).length,
      activeCustomers: insights.filter(c => 
        c.conversations && c.conversations.length > 0
      ).length,
      atRiskCustomers: insights.filter(c => {
        const profile = this.calculateRiskScore(c, c.conversations || [], c.tickets || []);
        return profile > 60;
      }).length,
      tierDistribution: this.calculateTierDistribution(insights)
    };
  }

  calculateTierDistribution(customers) {
    const distribution = {};
    
    customers.forEach(customer => {
      const tier = this.calculateCustomerTier(
        customer.total_spent || 0,
        customer.order_count || 0,
        customer.lead_score || 0
      );
      distribution[tier] = (distribution[tier] || 0) + 1;
    });
    
    return distribution;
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

  clearCache() {
    this.customerCache.clear();
  }
}

module.exports = { CustomerDataService };
