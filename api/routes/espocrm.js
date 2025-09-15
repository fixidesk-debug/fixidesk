const express = require('express');
const router = express.Router();
const EspoCRMService = require('../services/EspoCRMService');
const authMiddleware = require('../middleware/auth');

const espoCRMService = new EspoCRMService();

// Apply authentication middleware to all routes except health check
router.get('/health', async (req, res) => {
  try {
    const health = await espoCRMService.getHealth();
    res.json(health);
  } catch (error) {
    console.error('EspoCRM health check error:', error);
    res.status(500).json({ error: 'Health check failed', details: error.message });
  }
});

router.use(authMiddleware);

// Accounts
router.get('/accounts', async (req, res) => {
  try {
    const { limit = 50, offset = 0, where, orderBy, order } = req.query;
    const accounts = await espoCRMService.getAccounts({
      limit: parseInt(limit),
      offset: parseInt(offset),
      where: where ? JSON.parse(where) : [],
      orderBy,
      order
    });
    res.json(accounts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/accounts', async (req, res) => {
  try {
    const account = await espoCRMService.createAccount(req.body);
    res.status(201).json(account);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/accounts/:id', async (req, res) => {
  try {
    const account = await espoCRMService.updateAccount(req.params.id, req.body);
    res.json(account);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/accounts/:id', async (req, res) => {
  try {
    await espoCRMService.deleteAccount(req.params.id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Contacts
router.get('/contacts', async (req, res) => {
  try {
    const { limit = 50, offset = 0, where, orderBy, order } = req.query;
    const contacts = await espoCRMService.getContacts({
      limit: parseInt(limit),
      offset: parseInt(offset),
      where: where ? JSON.parse(where) : [],
      orderBy,
      order
    });
    res.json(contacts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/contacts', async (req, res) => {
  try {
    const contact = await espoCRMService.createContact(req.body);
    res.status(201).json(contact);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/contacts/:id', async (req, res) => {
  try {
    const contact = await espoCRMService.updateContact(req.params.id, req.body);
    res.json(contact);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Leads
router.get('/leads', async (req, res) => {
  try {
    const { limit = 50, offset = 0, where, orderBy, order } = req.query;
    const leads = await espoCRMService.getLeads({
      limit: parseInt(limit),
      offset: parseInt(offset),
      where: where ? JSON.parse(where) : [],
      orderBy,
      order
    });
    res.json(leads);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/leads', async (req, res) => {
  try {
    const lead = await espoCRMService.createLead(req.body);
    res.status(201).json(lead);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/leads/:id/convert', async (req, res) => {
  try {
    const result = await espoCRMService.convertLead(req.params.id, req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Opportunities
router.get('/opportunities', async (req, res) => {
  try {
    const { limit = 50, offset = 0, where, orderBy, order } = req.query;
    const opportunities = await espoCRMService.getOpportunities({
      limit: parseInt(limit),
      offset: parseInt(offset),
      where: where ? JSON.parse(where) : [],
      orderBy,
      order
    });
    res.json(opportunities);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/opportunities', async (req, res) => {
  try {
    const opportunity = await espoCRMService.createOpportunity(req.body);
    res.status(201).json(opportunity);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/opportunities/:id', async (req, res) => {
  try {
    const opportunity = await espoCRMService.updateOpportunity(req.params.id, req.body);
    res.json(opportunity);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Tasks
router.get('/tasks', async (req, res) => {
  try {
    const { limit = 50, offset = 0, where, orderBy, order } = req.query;
    const tasks = await espoCRMService.getTasks({
      limit: parseInt(limit),
      offset: parseInt(offset),
      where: where ? JSON.parse(where) : [],
      orderBy,
      order
    });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/tasks', async (req, res) => {
  try {
    const task = await espoCRMService.createTask(req.body);
    res.status(201).json(task);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/tasks/:id', async (req, res) => {
  try {
    const task = await espoCRMService.updateTask(req.params.id, req.body);
    res.json(task);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Meetings
router.get('/meetings', async (req, res) => {
  try {
    const { limit = 50, offset = 0, where, orderBy, order } = req.query;
    const meetings = await espoCRMService.getMeetings({
      limit: parseInt(limit),
      offset: parseInt(offset),
      where: where ? JSON.parse(where) : [],
      orderBy,
      order
    });
    res.json(meetings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/meetings', async (req, res) => {
  try {
    const meeting = await espoCRMService.createMeeting(req.body);
    res.status(201).json(meeting);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Emails
router.get('/emails', async (req, res) => {
  try {
    const { limit = 50, offset = 0, where, orderBy, order } = req.query;
    const emails = await espoCRMService.getEmails({
      limit: parseInt(limit),
      offset: parseInt(offset),
      where: where ? JSON.parse(where) : [],
      orderBy,
      order
    });
    res.json(emails);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/emails', async (req, res) => {
  try {
    const email = await espoCRMService.sendEmail(req.body);
    res.status(201).json(email);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Documents
router.get('/documents', async (req, res) => {
  try {
    const { limit = 50, offset = 0, where, orderBy, order } = req.query;
    const documents = await espoCRMService.getDocuments({
      limit: parseInt(limit),
      offset: parseInt(offset),
      where: where ? JSON.parse(where) : [],
      orderBy,
      order
    });
    res.json(documents);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/documents', async (req, res) => {
  try {
    const document = await espoCRMService.uploadDocument(req.body, req.file?.buffer);
    res.status(201).json(document);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Campaigns
router.get('/campaigns', async (req, res) => {
  try {
    const { limit = 50, offset = 0, where, orderBy, order } = req.query;
    const campaigns = await espoCRMService.getCampaigns({
      limit: parseInt(limit),
      offset: parseInt(offset),
      where: where ? JSON.parse(where) : [],
      orderBy,
      order
    });
    res.json(campaigns);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/campaigns', async (req, res) => {
  try {
    const campaign = await espoCRMService.createCampaign(req.body);
    res.status(201).json(campaign);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Target Lists
router.get('/target-lists', async (req, res) => {
  try {
    const { limit = 50, offset = 0, where, orderBy, order } = req.query;
    const targetLists = await espoCRMService.getTargetLists({
      limit: parseInt(limit),
      offset: parseInt(offset),
      where: where ? JSON.parse(where) : [],
      orderBy,
      order
    });
    res.json(targetLists);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/target-lists', async (req, res) => {
  try {
    const targetList = await espoCRMService.createTargetList(req.body);
    res.status(201).json(targetList);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Cases
router.get('/cases', async (req, res) => {
  try {
    const { limit = 50, offset = 0, where, orderBy, order } = req.query;
    const cases = await espoCRMService.getCases({
      limit: parseInt(limit),
      offset: parseInt(offset),
      where: where ? JSON.parse(where) : [],
      orderBy,
      order
    });
    res.json(cases);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/cases', async (req, res) => {
  try {
    const caseRecord = await espoCRMService.createCase(req.body);
    res.status(201).json(caseRecord);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Knowledge Base
router.get('/knowledge-base', async (req, res) => {
  try {
    const { limit = 50, offset = 0, where, orderBy, order } = req.query;
    const articles = await espoCRMService.getKnowledgeBaseArticles({
      limit: parseInt(limit),
      offset: parseInt(offset),
      where: where ? JSON.parse(where) : [],
      orderBy,
      order
    });
    res.json(articles);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/knowledge-base', async (req, res) => {
  try {
    const article = await espoCRMService.createKnowledgeBaseArticle(req.body);
    res.status(201).json(article);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Reports
router.get('/reports', async (req, res) => {
  try {
    const reports = await espoCRMService.getReports();
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/reports/:id/run', async (req, res) => {
  try {
    const result = await espoCRMService.runReport(req.params.id, req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const dashboardData = await espoCRMService.getDashboardData();
    res.json(dashboardData);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Metadata
router.get('/metadata/:entityType', async (req, res) => {
  try {
    const metadata = await espoCRMService.getMetadata(req.params.entityType);
    res.json(metadata);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check
router.get('/health', async (req, res) => {
  try {
    const health = await espoCRMService.healthCheck();
    res.json(health);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
