const express = require('express');
const router = express.Router();
const MauticService = require('../services/MauticService');
const authMiddleware = require('../middleware/auth');

const mauticService = new MauticService();

// Apply authentication middleware to all routes except health check
router.get('/health', async (req, res) => {
  try {
    const health = await mauticService.getHealth();
    res.json(health);
  } catch (error) {
    console.error('Mautic health check error:', error);
    res.status(500).json({ error: 'Health check failed', details: error.message });
  }
});

router.use(authMiddleware);

// Contacts
router.get('/contacts', async (req, res) => {
  try {
    const { page = 1, limit = 50, search, orderBy, orderByDir } = req.query;
    const contacts = await mauticService.getContacts({
      start: (page - 1) * limit,
      limit: parseInt(limit),
      search,
      orderBy,
      orderByDir
    });
    res.json(contacts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/contacts', async (req, res) => {
  try {
    const contact = await mauticService.createContact(req.body);
    res.status(201).json(contact);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/contacts/:id', async (req, res) => {
  try {
    const contact = await mauticService.updateContact(req.params.id, req.body);
    res.json(contact);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/contacts/:id', async (req, res) => {
  try {
    await mauticService.deleteContact(req.params.id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Campaigns
router.get('/campaigns', async (req, res) => {
  try {
    const { page = 1, limit = 50, search, orderBy, orderByDir } = req.query;
    const campaigns = await mauticService.getCampaigns({
      start: (page - 1) * limit,
      limit: parseInt(limit),
      search,
      orderBy,
      orderByDir
    });
    res.json(campaigns);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/campaigns', async (req, res) => {
  try {
    const campaign = await mauticService.createCampaign(req.body);
    res.status(201).json(campaign);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/campaigns/:id', async (req, res) => {
  try {
    const campaign = await mauticService.updateCampaign(req.params.id, req.body);
    res.json(campaign);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/campaigns/:id/send', async (req, res) => {
  try {
    const result = await mauticService.triggerCampaign(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Emails
router.get('/emails', async (req, res) => {
  try {
    const { page = 1, limit = 50, search, orderBy, orderByDir } = req.query;
    const emails = await mauticService.getEmails({
      start: (page - 1) * limit,
      limit: parseInt(limit),
      search,
      orderBy,
      orderByDir
    });
    res.json(emails);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/emails', async (req, res) => {
  try {
    const email = await mauticService.createEmail(req.body);
    res.status(201).json(email);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/emails/:id', async (req, res) => {
  try {
    const email = await mauticService.updateEmail(req.params.id, req.body);
    res.json(email);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/emails/:id/send', async (req, res) => {
  try {
    const result = await mauticService.sendEmail(req.params.id, req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Segments
router.get('/segments', async (req, res) => {
  try {
    const { page = 1, limit = 50, search, orderBy, orderByDir } = req.query;
    const segments = await mauticService.getSegments({
      start: (page - 1) * limit,
      limit: parseInt(limit),
      search,
      orderBy,
      orderByDir
    });
    res.json(segments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/segments', async (req, res) => {
  try {
    const segment = await mauticService.createSegment(req.body);
    res.status(201).json(segment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/segments/:id', async (req, res) => {
  try {
    const segment = await mauticService.updateSegment(req.params.id, req.body);
    res.json(segment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Forms
router.get('/forms', async (req, res) => {
  try {
    const { page = 1, limit = 50, search, orderBy, orderByDir } = req.query;
    const forms = await mauticService.getForms({
      start: (page - 1) * limit,
      limit: parseInt(limit),
      search,
      orderBy,
      orderByDir
    });
    res.json(forms);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/forms', async (req, res) => {
  try {
    const form = await mauticService.createForm(req.body);
    res.status(201).json(form);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/forms/:id', async (req, res) => {
  try {
    const form = await mauticService.updateForm(req.params.id, req.body);
    res.json(form);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Analytics
router.get('/analytics', async (req, res) => {
  try {
    const analytics = await mauticService.getAnalytics();
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/analytics/contacts', async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;
    const analytics = await mauticService.getContactAnalytics({ dateFrom, dateTo });
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/analytics/campaigns', async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;
    const analytics = await mauticService.getCampaignAnalytics({ dateFrom, dateTo });
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/analytics/emails', async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;
    const analytics = await mauticService.getEmailAnalytics({ dateFrom, dateTo });
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Webhooks
router.get('/webhooks', async (req, res) => {
  try {
    const webhooks = await mauticService.getWebhooks();
    res.json(webhooks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/webhooks', async (req, res) => {
  try {
    const webhook = await mauticService.createWebhook(req.body);
    res.status(201).json(webhook);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/webhooks/:id', async (req, res) => {
  try {
    const webhook = await mauticService.updateWebhook(req.params.id, req.body);
    res.json(webhook);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/webhooks/:id', async (req, res) => {
  try {
    await mauticService.deleteWebhook(req.params.id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check
router.get('/health', async (req, res) => {
  try {
    const health = await mauticService.healthCheck();
    res.json(health);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
