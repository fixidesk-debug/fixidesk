const express = require('express');
const router = express.Router();

// Mock tickets data for development
const mockTickets = [
  {
    id: '1',
    title: 'Login Issue',
    description: 'User cannot log into the system',
    status: 'open',
    priority: 'high',
    created_at: new Date().toISOString(),
    customer_email: 'user@example.com'
  },
  {
    id: '2', 
    title: 'Feature Request',
    description: 'Add dark mode support',
    status: 'in_progress',
    priority: 'medium',
    created_at: new Date().toISOString(),
    customer_email: 'feature@example.com'
  }
];

// Get all tickets
router.get('/', (req, res) => {
  res.json({ tickets: mockTickets, total: mockTickets.length });
});

// Get single ticket
router.get('/:id', (req, res) => {
  const ticket = mockTickets.find(t => t.id === req.params.id);
  if (!ticket) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  res.json(ticket);
});

// Create new ticket
router.post('/', (req, res) => {
  const newTicket = {
    id: String(mockTickets.length + 1),
    ...req.body,
    created_at: new Date().toISOString(),
    status: 'open'
  };
  mockTickets.push(newTicket);
  res.status(201).json(newTicket);
});

// Add message to ticket
router.post('/:id/message', (req, res) => {
  const { content } = req.body;
  const ticket = mockTickets.find(t => t.id === req.params.id);
  
  if (!ticket) {
    return res.status(404).json({ error: 'Ticket not found' });
  }

  // Mock adding a message
  res.json({ 
    message: 'Message added successfully',
    content: content,
    ticket_id: req.params.id,
    timestamp: new Date().toISOString()
  });
});

module.exports = router;