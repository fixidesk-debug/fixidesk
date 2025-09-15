const express = require('express');
const router = express.Router();
const ChatwootService = require('../services/ChatwootService');
const authMiddleware = require('../middleware/auth');

const chatwootService = new ChatwootService();

// Apply authentication middleware to all routes except health check
router.get('/health', async (req, res) => {
  try {
    const health = await chatwootService.getHealth();
    res.json(health);
  } catch (error) {
    console.error('Chatwoot health check error:', error);
    res.status(500).json({ error: 'Health check failed', details: error.message });
  }
});

router.use(authMiddleware);

// Account
router.get('/account', async (req, res) => {
  try {
    const account = await chatwootService.getAccountDetails();
    res.json(account);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/account', async (req, res) => {
  try {
    const account = await chatwootService.updateAccount(req.body);
    res.json(account);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Agents
router.get('/agents', async (req, res) => {
  try {
    const agents = await chatwootService.getAgents();
    res.json(agents);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/agents', async (req, res) => {
  try {
    const agent = await chatwootService.createAgent(req.body);
    res.status(201).json(agent);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/agents/:id', async (req, res) => {
  try {
    const agent = await chatwootService.updateAgent(req.params.id, req.body);
    res.json(agent);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/agents/:id', async (req, res) => {
  try {
    await chatwootService.deleteAgent(req.params.id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Inboxes
router.get('/inboxes', async (req, res) => {
  try {
    const inboxes = await chatwootService.getInboxes();
    res.json(inboxes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/inboxes', async (req, res) => {
  try {
    const inbox = await chatwootService.createInbox(req.body);
    res.status(201).json(inbox);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/inboxes/:id', async (req, res) => {
  try {
    const inbox = await chatwootService.updateInbox(req.params.id, req.body);
    res.json(inbox);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/inboxes/:id', async (req, res) => {
  try {
    await chatwootService.deleteInbox(req.params.id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Conversations
router.get('/conversations', async (req, res) => {
  try {
    const { status, assignee_type, page, inbox_id, team_id, labels } = req.query;
    const conversations = await chatwootService.getConversations({
      status,
      assignee_type,
      page: parseInt(page) || 1,
      inbox_id,
      team_id,
      labels: labels ? labels.split(',') : []
    });
    res.json(conversations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/conversations/:id', async (req, res) => {
  try {
    const conversation = await chatwootService.getConversation(req.params.id);
    res.json(conversation);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/conversations/:id', async (req, res) => {
  try {
    const conversation = await chatwootService.updateConversation(req.params.id, req.body);
    res.json(conversation);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/conversations/:id/assignments', async (req, res) => {
  try {
    const result = await chatwootService.assignConversation(req.params.id, req.body.assignee_id);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/conversations/:id/toggle_status', async (req, res) => {
  try {
    const result = await chatwootService.toggleConversationStatus(req.params.id, req.body.status);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Messages
router.get('/conversations/:id/messages', async (req, res) => {
  try {
    const messages = await chatwootService.getMessages(req.params.id);
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/conversations/:id/messages', async (req, res) => {
  try {
    const message = await chatwootService.createMessage(req.params.id, req.body);
    res.status(201).json(message);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/conversations/:conversationId/messages/:messageId', async (req, res) => {
  try {
    await chatwootService.deleteMessage(req.params.conversationId, req.params.messageId);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Contacts
router.get('/contacts', async (req, res) => {
  try {
    const { page, sort } = req.query;
    const contacts = await chatwootService.getContacts({
      page: parseInt(page) || 1,
      sort
    });
    res.json(contacts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/contacts', async (req, res) => {
  try {
    const contact = await chatwootService.createContact(req.body);
    res.status(201).json(contact);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/contacts/:id', async (req, res) => {
  try {
    const contact = await chatwootService.updateContact(req.params.id, req.body);
    res.json(contact);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/contacts/:id', async (req, res) => {
  try {
    await chatwootService.deleteContact(req.params.id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/contacts/:id/conversations', async (req, res) => {
  try {
    const conversations = await chatwootService.getContactConversations(req.params.id);
    res.json(conversations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Teams
router.get('/teams', async (req, res) => {
  try {
    const teams = await chatwootService.getTeams();
    res.json(teams);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/teams', async (req, res) => {
  try {
    const team = await chatwootService.createTeam(req.body);
    res.status(201).json(team);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/teams/:id', async (req, res) => {
  try {
    const team = await chatwootService.updateTeam(req.params.id, req.body);
    res.json(team);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/teams/:id', async (req, res) => {
  try {
    await chatwootService.deleteTeam(req.params.id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Labels
router.get('/labels', async (req, res) => {
  try {
    const labels = await chatwootService.getLabels();
    res.json(labels);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/labels', async (req, res) => {
  try {
    const label = await chatwootService.createLabel(req.body);
    res.status(201).json(label);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/labels/:id', async (req, res) => {
  try {
    const label = await chatwootService.updateLabel(req.params.id, req.body);
    res.json(label);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/labels/:id', async (req, res) => {
  try {
    await chatwootService.deleteLabel(req.params.id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Canned Responses
router.get('/canned_responses', async (req, res) => {
  try {
    const cannedResponses = await chatwootService.getCannedResponses();
    res.json(cannedResponses);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/canned_responses', async (req, res) => {
  try {
    const cannedResponse = await chatwootService.createCannedResponse(req.body);
    res.status(201).json(cannedResponse);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/canned_responses/:id', async (req, res) => {
  try {
    const cannedResponse = await chatwootService.updateCannedResponse(req.params.id, req.body);
    res.json(cannedResponse);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/canned_responses/:id', async (req, res) => {
  try {
    await chatwootService.deleteCannedResponse(req.params.id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Automation Rules
router.get('/automation_rules', async (req, res) => {
  try {
    const rules = await chatwootService.getAutomationRules();
    res.json(rules);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/automation_rules', async (req, res) => {
  try {
    const rule = await chatwootService.createAutomationRule(req.body);
    res.status(201).json(rule);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/automation_rules/:id', async (req, res) => {
  try {
    const rule = await chatwootService.updateAutomationRule(req.params.id, req.body);
    res.json(rule);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/automation_rules/:id', async (req, res) => {
  try {
    await chatwootService.deleteAutomationRule(req.params.id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Reports
router.get('/reports', async (req, res) => {
  try {
    const { metric, type, since, until } = req.query;
    const reports = await chatwootService.getAccountReports({
      metric,
      type,
      since,
      until
    });
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/reports/agents', async (req, res) => {
  try {
    const { since, until } = req.query;
    const reports = await chatwootService.getAgentReports({ since, until });
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/reports/inboxes', async (req, res) => {
  try {
    const { since, until } = req.query;
    const reports = await chatwootService.getInboxReports({ since, until });
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/reports/labels', async (req, res) => {
  try {
    const { since, until } = req.query;
    const reports = await chatwootService.getLabelReports({ since, until });
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/reports/teams', async (req, res) => {
  try {
    const { since, until } = req.query;
    const reports = await chatwootService.getTeamReports({ since, until });
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/reports/csat', async (req, res) => {
  try {
    const { since, until } = req.query;
    const reports = await chatwootService.getCSATReports({ since, until });
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Webhooks
router.get('/webhooks', async (req, res) => {
  try {
    const webhooks = await chatwootService.getWebhooks();
    res.json(webhooks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/webhooks', async (req, res) => {
  try {
    const webhook = await chatwootService.createWebhook(req.body);
    res.status(201).json(webhook);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/webhooks/:id', async (req, res) => {
  try {
    const webhook = await chatwootService.updateWebhook(req.params.id, req.body);
    res.json(webhook);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/webhooks/:id', async (req, res) => {
  try {
    await chatwootService.deleteWebhook(req.params.id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const dashboardData = await chatwootService.getDashboardData();
    res.json(dashboardData);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check
router.get('/health', async (req, res) => {
  try {
    const health = await chatwootService.healthCheck();
    res.json(health);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
