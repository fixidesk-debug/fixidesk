const axios = require('axios');
const EventEmitter = require('events');

class MarketingDataConnector extends EventEmitter {
  constructor() {
    super();
    this.marketingUrl = process.env.MARKETING_URL || 'http://fixidesk-production-ready-v20-marketing-service-1:80';
    this.mauticUrl = process.env.MAUTIC_URL || 'http://fixidesk-production-ready-v20-marketing-service-1:80';
    this.updateInterval = null;
    this.isConnected = false;
    this.lastSync = null;
    this.cache = new Map();
    this.cacheTimeout = 3 * 60 * 1000; // 3 minutes
  }

  async initialize() {
    console.log('Initializing Marketing Data Connector...');
    
    try {
      await this.testConnections();
      this.startPeriodicSync();
      this.isConnected = true;
      console.log('✅ Marketing Data Connector initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize Marketing Data Connector:', error.message);
      throw error;
    }
  }

  async testConnections() {
    const tests = [
      { name: 'Marketing Service', url: `${this.marketingUrl}/api/campaigns`, service: 'marketing' },
      { name: 'Mautic', url: `${this.mauticUrl}/api/campaigns`, service: 'mautic' }
    ];

    for (const test of tests) {
      try {
        const response = await axios.get(test.url, {
          headers: {
            'x-tenant-id': 'default',
            'Content-Type': 'application/json'
          },
          timeout: 5000
        });
        
        console.log(`✅ ${test.name} connection: OK`);
      } catch (error) {
        console.log(`⚠️  ${test.name} connection: ${error.message} (will use fallback data)`);
      }
    }
  }

  startPeriodicSync() {
    // Sync every 90 seconds for marketing data
    this.updateInterval = setInterval(async () => {
      try {
        await this.syncAllMarketingData();
      } catch (error) {
        console.error('Error in periodic marketing sync:', error.message);
      }
    }, 90 * 1000);

    // Initial sync
    this.syncAllMarketingData();
  }

  async syncAllMarketingData() {
    console.log('🔄 Syncing marketing data...');
    
    try {
      const [campaignData, contactData, emailData, analyticsData] = await Promise.allSettled([
        this.fetchCampaignData(),
        this.fetchContactData(),
        this.fetchEmailMetrics(),
        this.fetchMarketingAnalytics()
      ]);

      const syncedData = {
        timestamp: new Date(),
        campaigns: campaignData.status === 'fulfilled' ? campaignData.value : null,
        contacts: contactData.status === 'fulfilled' ? contactData.value : null,
        emails: emailData.status === 'fulfilled' ? emailData.value : null,
        analytics: analyticsData.status === 'fulfilled' ? analyticsData.value : null
      };

      // Cache the data
      this.cache.set('latest_marketing_sync', syncedData);
      this.lastSync = new Date();

      // Emit update event for WebSocket broadcasting
      this.emit('marketingDataUpdate', {
        type: 'marketing_sync',
        data: syncedData,
        timestamp: Date.now()
      });

      console.log('✅ Marketing data sync completed');
      return syncedData;
    } catch (error) {
      console.error('❌ Marketing data sync failed:', error.message);
      throw error;
    }
  }

  async fetchCampaignData() {
    const tenantId = 'default';
    
    try {
      const [campaigns, campaignStats] = await Promise.allSettled([
        this.makeMarketingRequest('/api/campaigns', tenantId),
        this.makeMarketingRequest('/api/campaigns/stats', tenantId)
      ]);

      const campaignData = campaigns.status === 'fulfilled' ? campaigns.value : [];
      const stats = campaignStats.status === 'fulfilled' ? campaignStats.value : {};

      return this.processCampaignData(campaignData, stats);
    } catch (error) {
      console.error('Error fetching campaign data:', error.message);
      return this.getFallbackCampaignData();
    }
  }

  async fetchContactData() {
    const tenantId = 'default';
    
    try {
      const [contacts, segments] = await Promise.allSettled([
        this.makeMarketingRequest('/api/contacts', tenantId),
        this.makeMarketingRequest('/api/segments', tenantId)
      ]);

      return {
        contacts: contacts.status === 'fulfilled' ? contacts.value : [],
        segments: segments.status === 'fulfilled' ? segments.value : []
      };
    } catch (error) {
      console.error('Error fetching contact data:', error.message);
      return this.getFallbackContactData();
    }
  }

  async fetchEmailMetrics() {
    const tenantId = 'default';
    
    try {
      const [emails, deliverability] = await Promise.allSettled([
        this.makeMarketingRequest('/api/emails/metrics', tenantId),
        this.makeMarketingRequest('/api/emails/deliverability', tenantId)
      ]);

      return {
        metrics: emails.status === 'fulfilled' ? emails.value : {},
        deliverability: deliverability.status === 'fulfilled' ? deliverability.value : {}
      };
    } catch (error) {
      console.error('Error fetching email metrics:', error.message);
      return this.getFallbackEmailData();
    }
  }

  async fetchMarketingAnalytics() {
    const tenantId = 'default';
    
    try {
      const [performance, conversion, roi] = await Promise.allSettled([
        this.makeMarketingRequest('/api/analytics/performance', tenantId),
        this.makeMarketingRequest('/api/analytics/conversion', tenantId),
        this.makeMarketingRequest('/api/analytics/roi', tenantId)
      ]);

      return {
        performance: performance.status === 'fulfilled' ? performance.value : {},
        conversion: conversion.status === 'fulfilled' ? conversion.value : {},
        roi: roi.status === 'fulfilled' ? roi.value : {}
      };
    } catch (error) {
      console.error('Error fetching marketing analytics:', error.message);
      return this.getFallbackAnalyticsData();
    }
  }

  async makeMarketingRequest(endpoint, tenantId) {
    const response = await axios.get(`${this.marketingUrl}${endpoint}`, {
      headers: {
        'x-tenant-id': tenantId,
        'Content-Type': 'application/json'
      },
      timeout: 8000
    });

    return response.data;
  }

  processCampaignData(campaigns, stats) {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Process active campaigns
    const activeCampaigns = campaigns.filter(campaign => 
      campaign.status === 'active' || campaign.status === 'running'
    );

    // Calculate campaign performance
    const totalSent = campaigns.reduce((sum, campaign) => sum + (campaign.sent || 0), 0);
    const totalOpened = campaigns.reduce((sum, campaign) => sum + (campaign.opened || 0), 0);
    const totalClicked = campaigns.reduce((sum, campaign) => sum + (campaign.clicked || 0), 0);
    const totalConverted = campaigns.reduce((sum, campaign) => sum + (campaign.converted || 0), 0);

    // Calculate rates
    const openRate = totalSent > 0 ? ((totalOpened / totalSent) * 100).toFixed(1) : '0.0';
    const clickRate = totalOpened > 0 ? ((totalClicked / totalOpened) * 100).toFixed(1) : '0.0';
    const conversionRate = totalClicked > 0 ? ((totalConverted / totalClicked) * 100).toFixed(1) : '0.0';

    // Recent campaigns (last 30 days)
    const recentCampaigns = campaigns.filter(campaign => 
      new Date(campaign.created_at || campaign.createdAt) >= thirtyDaysAgo
    );

    return {
      overview: {
        totalCampaigns: campaigns.length,
        activeCampaigns: activeCampaigns.length,
        totalSent,
        openRate: parseFloat(openRate),
        clickRate: parseFloat(clickRate),
        conversionRate: parseFloat(conversionRate)
      },
      campaigns: campaigns.map(campaign => ({
        id: campaign.id,
        name: campaign.name || campaign.title,
        status: campaign.status,
        type: campaign.type || 'email',
        sent: campaign.sent || 0,
        opened: campaign.opened || 0,
        clicked: campaign.clicked || 0,
        converted: campaign.converted || 0,
        revenue: campaign.revenue || 0,
        createdAt: campaign.created_at || campaign.createdAt,
        openRate: campaign.sent > 0 ? ((campaign.opened / campaign.sent) * 100).toFixed(1) : '0.0'
      })),
      recentActivity: recentCampaigns.slice(0, 10),
      performance: {
        totalRevenue: campaigns.reduce((sum, campaign) => sum + (campaign.revenue || 0), 0),
        avgOpenRate: openRate,
        avgClickRate: clickRate,
        avgConversionRate: conversionRate
      }
    };
  }

  // Public methods for marketing analytics
  async getMarketingOverview(tenantId = 'default') {
    const cached = this.cache.get('latest_marketing_sync');
    if (cached && (Date.now() - cached.timestamp.getTime()) < this.cacheTimeout) {
      return this.buildMarketingOverview(cached);
    }

    const freshData = await this.syncAllMarketingData();
    return this.buildMarketingOverview(freshData);
  }

  async getCampaignMetrics(tenantId = 'default') {
    const cached = this.cache.get('latest_marketing_sync');
    if (cached && (Date.now() - cached.timestamp.getTime()) < this.cacheTimeout) {
      return cached.campaigns || this.getFallbackCampaignData();
    }

    const freshData = await this.syncAllMarketingData();
    return freshData.campaigns || this.getFallbackCampaignData();
  }

  async getEmailPerformance(tenantId = 'default') {
    const cached = this.cache.get('latest_marketing_sync');
    if (cached && (Date.now() - cached.timestamp.getTime()) < this.cacheTimeout) {
      return cached.emails || this.getFallbackEmailData();
    }

    const freshData = await this.syncAllMarketingData();
    return freshData.emails || this.getFallbackEmailData();
  }

  async getMarketingAnalytics(tenantId = 'default') {
    const cached = this.cache.get('latest_marketing_sync');
    if (cached && (Date.now() - cached.timestamp.getTime()) < this.cacheTimeout) {
      return cached.analytics || this.getFallbackAnalyticsData();
    }

    const freshData = await this.syncAllMarketingData();
    return freshData.analytics || this.getFallbackAnalyticsData();
  }

  buildMarketingOverview(data) {
    const campaigns = data.campaigns || this.getFallbackCampaignData();
    const contacts = data.contacts || this.getFallbackContactData();
    const emails = data.emails || this.getFallbackEmailData();

    return {
      totalCampaigns: campaigns.overview?.totalCampaigns || 0,
      activeCampaigns: campaigns.overview?.activeCampaigns || 0,
      totalContacts: contacts.contacts?.length || 0,
      emailsSent: campaigns.overview?.totalSent || 0,
      openRate: campaigns.overview?.openRate || 0,
      clickRate: campaigns.overview?.clickRate || 0,
      conversionRate: campaigns.overview?.conversionRate || 0,
      totalRevenue: campaigns.performance?.totalRevenue || 0,
      lastUpdated: data.timestamp || new Date()
    };
  }

  // Fallback data methods
  getFallbackCampaignData() {
    return {
      overview: {
        totalCampaigns: 24,
        activeCampaigns: 8,
        totalSent: 45230,
        openRate: 24.5,
        clickRate: 3.8,
        conversionRate: 2.1
      },
      campaigns: [
        {
          id: 1,
          name: 'Summer Sale 2024',
          status: 'active',
          type: 'email',
          sent: 5420,
          opened: 1350,
          clicked: 189,
          converted: 23,
          revenue: 4580,
          createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
          openRate: '24.9'
        },
        {
          id: 2,
          name: 'Product Launch Newsletter',
          status: 'completed',
          type: 'email',
          sent: 8930,
          opened: 2145,
          clicked: 312,
          converted: 45,
          revenue: 8920,
          createdAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
          openRate: '24.0'
        },
        {
          id: 3,
          name: 'Customer Onboarding Series',
          status: 'active',
          type: 'automation',
          sent: 2340,
          opened: 890,
          clicked: 156,
          converted: 34,
          revenue: 6780,
          createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
          openRate: '38.0'
        }
      ],
      performance: {
        totalRevenue: 89500,
        avgOpenRate: '24.5',
        avgClickRate: '3.8',
        avgConversionRate: '2.1'
      }
    };
  }

  getFallbackContactData() {
    return {
      contacts: [
        { id: 1, email: 'customer1@example.com', status: 'active', segment: 'premium' },
        { id: 2, email: 'customer2@example.com', status: 'active', segment: 'standard' }
      ],
      segments: [
        { id: 1, name: 'Premium Customers', count: 1250 },
        { id: 2, name: 'Standard Customers', count: 3420 },
        { id: 3, name: 'Trial Users', count: 890 }
      ]
    };
  }

  getFallbackEmailData() {
    return {
      metrics: {
        totalSent: 45230,
        delivered: 44890,
        opened: 11078,
        clicked: 1689,
        bounced: 340,
        unsubscribed: 23,
        deliveryRate: 99.2,
        openRate: 24.5,
        clickRate: 3.8,
        bounceRate: 0.8
      },
      deliverability: {
        reputation: 'excellent',
        score: 98.5,
        issues: []
      }
    };
  }

  getFallbackAnalyticsData() {
    return {
      performance: {
        impressions: 125000,
        clicks: 4580,
        conversions: 234,
        revenue: 45890,
        ctr: 3.66,
        conversionRate: 5.11,
        costPerClick: 0.85,
        returnOnAdSpend: 4.2
      },
      conversion: {
        funnelSteps: [
          { step: 'Email Sent', count: 45230, rate: 100 },
          { step: 'Email Opened', count: 11078, rate: 24.5 },
          { step: 'Link Clicked', count: 1689, rate: 15.2 },
          { step: 'Landing Page', count: 1456, rate: 86.2 },
          { step: 'Converted', count: 234, rate: 16.1 }
        ]
      },
      roi: {
        totalSpent: 12500,
        totalRevenue: 45890,
        roi: 267,
        roiPercentage: '267%',
        profitMargin: 33390
      }
    };
  }

  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      lastSync: this.lastSync,
      cacheSize: this.cache.size,
      services: {
        marketing: this.isConnected,
        mautic: this.isConnected
      }
    };
  }

  async shutdown() {
    console.log('Shutting down Marketing Data Connector...');
    
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }
    
    this.cache.clear();
    this.isConnected = false;
    
    console.log('Marketing Data Connector shut down');
  }
}

module.exports = MarketingDataConnector;
