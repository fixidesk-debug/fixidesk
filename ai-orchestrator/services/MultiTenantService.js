const { supabase } = require('../lib/database');
const { GeminiAIOrchestrator } = require('./GeminiAIOrchestrator');
const { KnowledgeBaseService } = require('./KnowledgeBaseService');
const { CustomerDataService } = require('./CustomerDataService');
const { CallHandlingService } = require('./CallHandlingService');

class MultiTenantService {
  constructor() {
    this.tenantInstances = new Map();
    this.tenantConfigs = new Map();
    this.aiOrchestrators = new Map();
    this.knowledgeBases = new Map();
    this.customerServices = new Map();
    this.callHandlers = new Map();
    this.resourceLimits = new Map();
    this.usageMetrics = new Map();
  }

  async initializeTenant(tenantId) {
    try {
      // Get tenant configuration
      const { data: tenant, error } = await supabase
        .from('tenants')
        .select(`
          *,
          ai_settings,
          subscription_plan,
          resource_limits,
          feature_flags
        `)
        .eq('id', tenantId)
        .single();

      if (error) throw error;

      // Initialize tenant-specific services
      const aiOrchestrator = new GeminiAIOrchestrator();
      const knowledgeBase = new KnowledgeBaseService();
      const customerService = new CustomerDataService();
      const callHandler = new CallHandlingService();

      // Configure services for tenant
      await this.configureTenantServices(tenantId, tenant, {
        aiOrchestrator,
        knowledgeBase,
        customerService,
        callHandler
      });

      // Store tenant instances
      this.tenantConfigs.set(tenantId, tenant);
      this.aiOrchestrators.set(tenantId, aiOrchestrator);
      this.knowledgeBases.set(tenantId, knowledgeBase);
      this.customerServices.set(tenantId, customerService);
      this.callHandlers.set(tenantId, callHandler);

      // Initialize resource tracking
      this.initializeResourceTracking(tenantId, tenant);

      // Set up real-time configuration updates
      await this.setupTenantSubscriptions(tenantId);

      console.log(`Tenant ${tenantId} initialized successfully`);
      return {
        success: true,
        tenantId,
        services: ['ai', 'knowledge', 'customer', 'calls'],
        features: this.getTenantFeatures(tenant)
      };

    } catch (error) {
      console.error(`Error initializing tenant ${tenantId}:`, error);
      return {
        success: false,
        error: error.message,
        tenantId
      };
    }
  }

  async configureTenantServices(tenantId, tenant, services) {
    const { aiOrchestrator, knowledgeBase, customerService, callHandler } = services;

    // Configure AI Orchestrator
    if (tenant.ai_settings) {
      aiOrchestrator.updateTenantConfig(tenantId, {
        model: tenant.ai_settings.model || 'gemini-pro',
        temperature: tenant.ai_settings.temperature || 0.7,
        maxTokens: tenant.ai_settings.max_tokens || 2048,
        systemPrompt: tenant.ai_settings.system_prompt,
        escalationThreshold: tenant.ai_settings.escalation_threshold || 0.3,
        confidenceThreshold: tenant.ai_settings.confidence_threshold || 0.7,
        enabledFeatures: tenant.feature_flags || {}
      });
    }

    // Configure Knowledge Base
    await knowledgeBase.initializeTenantKnowledgeBase(tenantId, {
      maxDocuments: tenant.resource_limits?.max_documents || 1000,
      maxFileSize: tenant.resource_limits?.max_file_size || 10485760, // 10MB
      allowedFileTypes: tenant.ai_settings?.allowed_file_types || ['pdf', 'docx', 'txt'],
      embeddingModel: tenant.ai_settings?.embedding_model || 'text-embedding-004'
    });

    // Configure Customer Service
    customerService.configureTenant(tenantId, {
      crmIntegration: tenant.integrations?.crm,
      marketingIntegration: tenant.integrations?.marketing,
      cacheTTL: tenant.performance_settings?.cache_ttl || 300000, // 5 minutes
      enableRiskScoring: tenant.feature_flags?.risk_scoring !== false
    });

    // Configure Call Handler
    callHandler.configureTenant(tenantId, {
      voiceSettings: tenant.ai_settings?.voice || {},
      maxCallDuration: tenant.resource_limits?.max_call_duration || 1800000, // 30 minutes
      enableVoiceAnalytics: tenant.feature_flags?.voice_analytics !== false,
      escalationRules: tenant.ai_settings?.escalation_rules || {}
    });
  }

  async setupTenantSubscriptions(tenantId) {
    // Subscribe to tenant configuration changes
    const subscription = supabase
      .channel(`tenant_${tenantId}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'tenants',
        filter: `id=eq.${tenantId}`
      }, async (payload) => {
        await this.handleTenantConfigUpdate(tenantId, payload.new);
      })
      .subscribe();

    return subscription;
  }

  async handleTenantConfigUpdate(tenantId, newConfig) {
    try {
      console.log(`Updating configuration for tenant ${tenantId}`);
      
      // Update cached config
      this.tenantConfigs.set(tenantId, newConfig);

      // Update AI orchestrator if settings changed
      if (newConfig.ai_settings) {
        const aiOrchestrator = this.aiOrchestrators.get(tenantId);
        if (aiOrchestrator) {
          aiOrchestrator.updateTenantConfig(tenantId, newConfig.ai_settings);
        }
      }

      // Update resource limits
      if (newConfig.resource_limits) {
        this.updateResourceLimits(tenantId, newConfig.resource_limits);
      }

      // Update feature flags
      if (newConfig.feature_flags) {
        await this.updateTenantFeatures(tenantId, newConfig.feature_flags);
      }

    } catch (error) {
      console.error(`Error updating tenant ${tenantId} configuration:`, error);
    }
  }

  initializeResourceTracking(tenantId, tenant) {
    const limits = tenant.resource_limits || {};
    
    this.resourceLimits.set(tenantId, {
      maxApiCalls: limits.max_api_calls || 10000,
      maxTokens: limits.max_tokens || 1000000,
      maxStorageGB: limits.max_storage_gb || 5,
      maxConcurrentCalls: limits.max_concurrent_calls || 10,
      maxUsers: limits.max_users || 100,
      resetPeriod: limits.reset_period || 'monthly'
    });

    this.usageMetrics.set(tenantId, {
      apiCalls: 0,
      tokensUsed: 0,
      storageUsed: 0,
      concurrentCalls: 0,
      activeUsers: new Set(),
      lastReset: new Date().toISOString(),
      dailyUsage: new Map()
    });
  }

  async checkResourceLimits(tenantId, resourceType, amount = 1) {
    const limits = this.resourceLimits.get(tenantId);
    const usage = this.usageMetrics.get(tenantId);

    if (!limits || !usage) {
      throw new Error(`Tenant ${tenantId} not initialized`);
    }

    switch (resourceType) {
      case 'api_calls':
        if (usage.apiCalls + amount > limits.maxApiCalls) {
          throw new Error('API call limit exceeded');
        }
        break;

      case 'tokens':
        if (usage.tokensUsed + amount > limits.maxTokens) {
          throw new Error('Token limit exceeded');
        }
        break;

      case 'concurrent_calls':
        if (usage.concurrentCalls + amount > limits.maxConcurrentCalls) {
          throw new Error('Concurrent call limit exceeded');
        }
        break;

      case 'storage':
        if (usage.storageUsed + amount > limits.maxStorageGB * 1024 * 1024 * 1024) {
          throw new Error('Storage limit exceeded');
        }
        break;

      case 'users':
        if (usage.activeUsers.size + amount > limits.maxUsers) {
          throw new Error('User limit exceeded');
        }
        break;
    }

    return true;
  }

  async trackResourceUsage(tenantId, resourceType, amount, metadata = {}) {
    const usage = this.usageMetrics.get(tenantId);
    if (!usage) return;

    const today = new Date().toISOString().split('T')[0];
    
    // Update usage metrics
    switch (resourceType) {
      case 'api_calls':
        usage.apiCalls += amount;
        break;
      case 'tokens':
        usage.tokensUsed += amount;
        break;
      case 'storage':
        usage.storageUsed += amount;
        break;
      case 'concurrent_calls':
        usage.concurrentCalls += amount;
        break;
    }

    // Track daily usage
    if (!usage.dailyUsage.has(today)) {
      usage.dailyUsage.set(today, {});
    }
    const dailyUsage = usage.dailyUsage.get(today);
    dailyUsage[resourceType] = (dailyUsage[resourceType] || 0) + amount;

    // Store usage in database for billing/analytics
    await supabase
      .from('tenant_usage')
      .insert({
        tenant_id: tenantId,
        resource_type: resourceType,
        amount: amount,
        metadata: metadata,
        recorded_at: new Date().toISOString()
      });

    // Check if approaching limits
    await this.checkUsageAlerts(tenantId, resourceType);
  }

  async checkUsageAlerts(tenantId, resourceType) {
    const limits = this.resourceLimits.get(tenantId);
    const usage = this.usageMetrics.get(tenantId);

    if (!limits || !usage) return;

    const thresholds = [0.8, 0.9, 0.95]; // 80%, 90%, 95%
    let currentUsage = 0;
    let limit = 0;

    switch (resourceType) {
      case 'api_calls':
        currentUsage = usage.apiCalls;
        limit = limits.maxApiCalls;
        break;
      case 'tokens':
        currentUsage = usage.tokensUsed;
        limit = limits.maxTokens;
        break;
      case 'storage':
        currentUsage = usage.storageUsed;
        limit = limits.maxStorageGB * 1024 * 1024 * 1024;
        break;
    }

    const usagePercentage = currentUsage / limit;

    for (const threshold of thresholds) {
      if (usagePercentage >= threshold) {
        await this.sendUsageAlert(tenantId, resourceType, usagePercentage, threshold);
        break;
      }
    }
  }

  async sendUsageAlert(tenantId, resourceType, usagePercentage, threshold) {
    const { data: tenant } = await supabase
      .from('tenants')
      .select('company_name, admin_email')
      .eq('id', tenantId)
      .single();

    // Create usage alert notification
    await supabase
      .from('tenant_notifications')
      .insert({
        tenant_id: tenantId,
        type: 'usage_alert',
        title: `${resourceType.replace('_', ' ').toUpperCase()} Usage Alert`,
        message: `Your ${resourceType.replace('_', ' ')} usage has reached ${Math.round(usagePercentage * 100)}% of your plan limit.`,
        priority: threshold >= 0.95 ? 'high' : 'medium',
        metadata: {
          resourceType,
          usagePercentage,
          threshold
        },
        created_at: new Date().toISOString()
      });
  }

  async getTenantAIOrchestrator(tenantId) {
    let orchestrator = this.aiOrchestrators.get(tenantId);
    
    if (!orchestrator) {
      await this.initializeTenant(tenantId);
      orchestrator = this.aiOrchestrators.get(tenantId);
    }

    return orchestrator;
  }

  async getTenantKnowledgeBase(tenantId) {
    let knowledgeBase = this.knowledgeBases.get(tenantId);
    
    if (!knowledgeBase) {
      await this.initializeTenant(tenantId);
      knowledgeBase = this.knowledgeBases.get(tenantId);
    }

    return knowledgeBase;
  }

  async getTenantCallHandler(tenantId) {
    let callHandler = this.callHandlers.get(tenantId);
    
    if (!callHandler) {
      await this.initializeTenant(tenantId);
      callHandler = this.callHandlers.get(tenantId);
    }

    return callHandler;
  }

  async processMultiTenantRequest(request) {
    const { tenantId, type, data } = request;

    try {
      // Check tenant status
      await this.validateTenantAccess(tenantId);

      // Route request to appropriate service
      switch (type) {
        case 'ai_interaction':
          await this.checkResourceLimits(tenantId, 'api_calls');
          const orchestrator = await this.getTenantAIOrchestrator(tenantId);
          const response = await orchestrator.processCustomerInteraction(data);
          await this.trackResourceUsage(tenantId, 'api_calls', 1);
          await this.trackResourceUsage(tenantId, 'tokens', response.tokensUsed || 0);
          return response;

        case 'knowledge_query':
          await this.checkResourceLimits(tenantId, 'api_calls');
          const knowledgeBase = await this.getTenantKnowledgeBase(tenantId);
          const knowledge = await knowledgeBase.searchKnowledge(tenantId, data.query);
          await this.trackResourceUsage(tenantId, 'api_calls', 1);
          return knowledge;

        case 'call_handling':
          await this.checkResourceLimits(tenantId, 'concurrent_calls');
          const callHandler = await this.getTenantCallHandler(tenantId);
          const callResponse = await callHandler.handleInboundCall(data);
          if (callResponse.success) {
            await this.trackResourceUsage(tenantId, 'concurrent_calls', 1);
          }
          return callResponse;

        case 'file_upload':
          await this.checkResourceLimits(tenantId, 'storage', data.fileSize);
          const kb = await this.getTenantKnowledgeBase(tenantId);
          const uploadResult = await kb.uploadDocument(tenantId, data);
          if (uploadResult.success) {
            await this.trackResourceUsage(tenantId, 'storage', data.fileSize);
          }
          return uploadResult;

        default:
          throw new Error(`Unknown request type: ${type}`);
      }

    } catch (error) {
      console.error(`Error processing multi-tenant request for ${tenantId}:`, error);
      return {
        success: false,
        error: error.message,
        tenantId
      };
    }
  }

  async validateTenantAccess(tenantId) {
    const config = this.tenantConfigs.get(tenantId);
    
    if (!config) {
      await this.initializeTenant(tenantId);
      return;
    }

    // Check subscription status
    if (config.subscription_status !== 'active') {
      throw new Error('Tenant subscription is not active');
    }

    // Check if tenant is suspended
    if (config.status === 'suspended') {
      throw new Error('Tenant account is suspended');
    }

    return true;
  }

  getTenantFeatures(tenant) {
    const plan = tenant.subscription_plan || 'basic';
    const features = tenant.feature_flags || {};

    const planFeatures = {
      basic: ['ai_chat', 'knowledge_base'],
      professional: ['ai_chat', 'knowledge_base', 'call_handling', 'analytics'],
      enterprise: ['ai_chat', 'knowledge_base', 'call_handling', 'analytics', 'custom_models', 'api_access']
    };

    return {
      plan,
      included: planFeatures[plan] || planFeatures.basic,
      enabled: Object.keys(features).filter(key => features[key] === true),
      disabled: Object.keys(features).filter(key => features[key] === false)
    };
  }

  async updateResourceLimits(tenantId, newLimits) {
    const currentLimits = this.resourceLimits.get(tenantId) || {};
    const updatedLimits = { ...currentLimits, ...newLimits };
    this.resourceLimits.set(tenantId, updatedLimits);
  }

  async updateTenantFeatures(tenantId, featureFlags) {
    // Update services based on feature flags
    const orchestrator = this.aiOrchestrators.get(tenantId);
    const knowledgeBase = this.knowledgeBases.get(tenantId);
    const callHandler = this.callHandlers.get(tenantId);

    if (orchestrator) {
      orchestrator.updateFeatureFlags(tenantId, featureFlags);
    }

    if (knowledgeBase && featureFlags.knowledge_base === false) {
      // Disable knowledge base features
      knowledgeBase.disableTenantFeatures(tenantId);
    }

    if (callHandler && featureFlags.call_handling === false) {
      // Disable call handling features
      callHandler.disableTenantFeatures(tenantId);
    }
  }

  async getTenantAnalytics(tenantId, timeRange = '30d') {
    const usage = this.usageMetrics.get(tenantId);
    const limits = this.resourceLimits.get(tenantId);

    if (!usage || !limits) {
      return { error: 'Tenant not found' };
    }

    // Get historical data from database
    const startDate = this.getTimeRangeStart(timeRange);
    const { data: historicalUsage } = await supabase
      .from('tenant_usage')
      .select('*')
      .eq('tenant_id', tenantId)
      .gte('recorded_at', startDate);

    return {
      current: {
        apiCalls: usage.apiCalls,
        tokensUsed: usage.tokensUsed,
        storageUsed: usage.storageUsed,
        activeUsers: usage.activeUsers.size,
        concurrentCalls: usage.concurrentCalls
      },
      limits: limits,
      utilization: {
        apiCalls: (usage.apiCalls / limits.maxApiCalls) * 100,
        tokens: (usage.tokensUsed / limits.maxTokens) * 100,
        storage: (usage.storageUsed / (limits.maxStorageGB * 1024 * 1024 * 1024)) * 100,
        users: (usage.activeUsers.size / limits.maxUsers) * 100
      },
      historical: this.aggregateHistoricalUsage(historicalUsage),
      trends: this.calculateUsageTrends(usage.dailyUsage)
    };
  }

  aggregateHistoricalUsage(historicalData) {
    const aggregated = {};
    
    historicalData.forEach(record => {
      const date = record.recorded_at.split('T')[0];
      if (!aggregated[date]) {
        aggregated[date] = {};
      }
      aggregated[date][record.resource_type] = (aggregated[date][record.resource_type] || 0) + record.amount;
    });

    return aggregated;
  }

  calculateUsageTrends(dailyUsage) {
    const dates = Array.from(dailyUsage.keys()).sort();
    const trends = {};

    ['api_calls', 'tokens', 'storage'].forEach(resource => {
      const values = dates.map(date => dailyUsage.get(date)?.[resource] || 0);
      trends[resource] = this.calculateTrend(values);
    });

    return trends;
  }

  calculateTrend(values) {
    if (values.length < 2) return 0;
    
    const recent = values.slice(-7).reduce((a, b) => a + b, 0) / 7;
    const previous = values.slice(-14, -7).reduce((a, b) => a + b, 0) / 7;
    
    return previous === 0 ? 0 : ((recent - previous) / previous) * 100;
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

  async resetUsageMetrics(tenantId) {
    const usage = this.usageMetrics.get(tenantId);
    if (usage) {
      usage.apiCalls = 0;
      usage.tokensUsed = 0;
      usage.concurrentCalls = 0;
      usage.activeUsers.clear();
      usage.lastReset = new Date().toISOString();
      usage.dailyUsage.clear();
    }
  }

  async shutdownTenant(tenantId) {
    // Clean up tenant resources
    this.tenantConfigs.delete(tenantId);
    this.aiOrchestrators.delete(tenantId);
    this.knowledgeBases.delete(tenantId);
    this.customerServices.delete(tenantId);
    this.callHandlers.delete(tenantId);
    this.resourceLimits.delete(tenantId);
    this.usageMetrics.delete(tenantId);

    console.log(`Tenant ${tenantId} shutdown completed`);
  }

  getSystemStatus() {
    return {
      activeTenants: this.tenantConfigs.size,
      totalMemoryUsage: process.memoryUsage(),
      uptime: process.uptime(),
      services: {
        aiOrchestrators: this.aiOrchestrators.size,
        knowledgeBases: this.knowledgeBases.size,
        callHandlers: this.callHandlers.size
      }
    };
  }
}

module.exports = { MultiTenantService };
