const express = require('express');
const router = express.Router();

// Basic automation routes
router.get('/', (req, res) => {
  res.json({ message: 'Automation service ready', status: 'ok' });
});

router.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'automation' });
});

module.exports = router;