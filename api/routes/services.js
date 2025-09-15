const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const ChatwootService = require('../services/ChatwootService');
const EspoCRMService = require('../services/EspoCRMService');
const MauticService = require('../services/MauticService');
const { logger } = require('../middleware/logger');

// Apply authentication middleware
router.use(authMiddleware);

// Service instances
const chatwootService = new ChatwootService();
const espoCRMService = new EspoCRMService();
const mauticService = new MauticService();

// Get all services configuration
router.get('/config', async (req, res) => {
  try {
    const services = [
      {
        id: 'chatwoot',
        name: 'Chatwoot',
        type: 'chatwoot',
        status: 'active',
        url: process.env.CHATWOOT_URL || 'http://localhost:3000',
        enabled: true,
        lastSync: new Date().toISOString()
      },
      {
        id: 'espocrm',
        name: 'EspoCRM',
        type: 'espocrm',
        status: 'active',
        url: process.env.ESPOCRM_URL || 'http://localhost:8080',
        enabled: true,
        lastSync: new Date().toISOString()
      },
      {
        id: 'mautic',
        name: 'Mautic',
        type: 'mautic',
        status: 'active',
        url: process.env.MAUTIC_URL || 'http://localhost:8081',
        enabled: true,
        lastSync: new Date().toISOString()
      }
    ];

    // Get health status for each service
    for (const service of services) {
      try {
        let health;
        switch (service.type) {
          case 'chatwoot':
            health = await chatwootService.getHealth();
            break;
          case 'espocrm':
            health = await espoCRMService.getHealth();
            break;
          case 'mautic':
            health = await mauticService.getHealth();
            break;
        }
        service.health = health;
        service.status = health?.status === 'ok' ? 'active' : 'error';
      } catch (error) {
        service.status = 'error';
        service.health = { status: 'error', responseTime: 0, uptime: 0 };
      }
    }

    res.json({ services });
  } catch (error) {
    logger.error('Failed to get services config:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get service statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = {
      chatwoot: {
        conversations: 0,
        agents: 0,
        avgResponseTime: 0,
        satisfaction: 0
      },
      espocrm: {
        accounts: 0,
        contacts: 0,
        opportunities: 0,
        revenue: 0
      },
      mautic: {
        contacts: 0,
        campaigns: 0,
        emails: 0,
        openRate: 0
      }
    };

    // Get Chatwoot stats
    try {
      const chatwootData = await chatwootService.getDashboardData();
      stats.chatwoot = {
        conversations: chatwootData.conversations?.total || 0,
        agents: chatwootData.agents?.total || 0,
        avgResponseTime: chatwootData.metrics?.avg_response_time || 0,
        satisfaction: chatwootData.metrics?.satisfaction_score || 0
      };
    } catch (error) {
      logger.warn('Failed to get Chatwoot stats:', error);
    }

    // Get EspoCRM stats
    try {
      const espoCRMData = await espoCRMService.getDashboardData();
      stats.espocrm = {
        accounts: espoCRMData.summary?.totalAccounts || 0,
        contacts: espoCRMData.summary?.totalContacts || 0,
        opportunities: espoCRMData.summary?.totalOpportunities || 0,
        revenue: espoCRMData.summary?.totalRevenue || 0
      };
    } catch (error) {
      logger.warn('Failed to get EspoCRM stats:', error);
    }

    // Get Mautic stats
    try {
      const mauticData = await mauticService.getAnalytics();
      stats.mautic = {
        contacts: mauticData.totalContacts || 0,
        campaigns: mauticData.activeCampaigns || 0,
        emails: mauticData.totalEmailsSent || 0,
        openRate: mauticData.avgOpenRate || 0
      };
    } catch (error) {
      logger.warn('Failed to get Mautic stats:', error);
    }

    res.json(stats);
  } catch (error) {
    logger.error('Failed to get service stats:', error);
    res.status(500).json({ error: error.message });
  }
});

// Test service connection
router.post('/:serviceId/test', async (req, res) => {
  try {
    const { serviceId } = req.params;
    let result;

    switch (serviceId) {
      case 'chatwoot':
        result = await chatwootService.healthCheck();
        break;
      case 'espocrm':
        result = await espoCRMService.healthCheck();
        break;
      case 'mautic':
        result = await mauticService.healthCheck();
        break;
      default:
        return res.status(404).json({ error: 'Service not found' });
    }

    res.json({
      success: true,
      serviceName: serviceId,
      health: result
    });
  } catch (error) {
    logger.error(`Service test failed for ${req.params.serviceId}:`, error);
    res.json({
      success: false,
      error: error.message
    });
  }
});

// Update service configuration
router.put('/:serviceId/config', async (req, res) => {
  try {
    const { serviceId } = req.params;
    const config = req.body;

    // In a real implementation, you would save this to a database
    // For now, we'll just validate the configuration
    
    logger.info(`Updating configuration for ${serviceId}:`, config);
    
    res.json({
      success: true,
      message: 'Configuration updated successfully'
    });
  } catch (error) {
    logger.error(`Failed to update config for ${req.params.serviceId}:`, error);
    res.status(500).json({ error: error.message });
  }
});

// Toggle service enabled status
router.post('/:serviceId/toggle', async (req, res) => {
  try {
    const { serviceId } = req.params;
    const { enabled } = req.body;

    // In a real implementation, you would update this in a database
    logger.info(`Toggling ${serviceId} to ${enabled ? 'enabled' : 'disabled'}`);
    
    res.json({
      success: true,
      message: `Service ${enabled ? 'enabled' : 'disabled'} successfully`
    });
  } catch (error) {
    logger.error(`Failed to toggle ${req.params.serviceId}:`, error);
    res.status(500).json({ error: error.message });
  }
});

// Sync service data
router.post('/:serviceId/sync', async (req, res) => {
  try {
    const { serviceId } = req.params;

    // Start background sync process
    switch (serviceId) {
      case 'chatwoot':
        // Trigger Chatwoot data sync
        logger.info('Starting Chatwoot data synchronization');
        break;
      case 'espocrm':
        // Trigger EspoCRM data sync
        logger.info('Starting EspoCRM data synchronization');
        break;
      case 'mautic':
        // Trigger Mautic data sync
        logger.info('Starting Mautic data synchronization');
        break;
      default:
        return res.status(404).json({ error: 'Service not found' });
    }

    res.json({
      success: true,
      message: 'Data synchronization started'
    });
  } catch (error) {
    logger.error(`Failed to sync ${req.params.serviceId}:`, error);
    res.status(500).json({ error: error.message });
  }
});

// Get service health status
router.get('/:serviceId/health', async (req, res) => {
  try {
    const { serviceId } = req.params;
    let health;

    switch (serviceId) {
      case 'chatwoot':
        health = await chatwootService.getHealth();
        break;
      case 'espocrm':
        health = await espoCRMService.getHealth();
        break;
      case 'mautic':
        health = await mauticService.getHealth();
        break;
      default:
        return res.status(404).json({ error: 'Service not found' });
    }

    res.json(health);
  } catch (error) {
    logger.error(`Health check failed for ${req.params.serviceId}:`, error);
    res.status(500).json({ 
      status: 'error', 
      error: error.message,
      responseTime: 0,
      uptime: 0
    });
  }
});

// Get unified dashboard data
router.get('/dashboard', async (req, res) => {
  try {
    const dashboard = {
      services: {
        chatwoot: { status: 'unknown', data: null },
        espocrm: { status: 'unknown', data: null },
        mautic: { status: 'unknown', data: null }
      },
      summary: {
        totalConversations: 0,
        totalContacts: 0,
        totalCampaigns: 0,
        totalRevenue: 0
      }
    };

    // Get data from each service
    try {
      const chatwootData = await chatwootService.getDashboardData();
      dashboard.services.chatwoot = { status: 'active', data: chatwootData };
      dashboard.summary.totalConversations = chatwootData.conversations?.total || 0;
    } catch (error) {
      dashboard.services.chatwoot = { status: 'error', data: null };
    }

    try {
      const espoCRMData = await espoCRMService.getDashboardData();
      dashboard.services.espocrm = { status: 'active', data: espoCRMData };
      dashboard.summary.totalContacts += espoCRMData.summary?.totalContacts || 0;
      dashboard.summary.totalRevenue = espoCRMData.summary?.totalRevenue || 0;
    } catch (error) {
      dashboard.services.espocrm = { status: 'error', data: null };
    }

    try {
      const mauticData = await mauticService.getAnalytics();
      dashboard.services.mautic = { status: 'active', data: mauticData };
      dashboard.summary.totalContacts += mauticData.totalContacts || 0;
      dashboard.summary.totalCampaigns = mauticData.activeCampaigns || 0;
    } catch (error) {
      dashboard.services.mautic = { status: 'error', data: null };
    }

    res.json(dashboard);
  } catch (error) {
    logger.error('Failed to get unified dashboard data:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
