const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { validateToken } = require('../middleware/auth');
const DataAnalyticsService = require('../services/DataAnalyticsService');
const SecurityAnalyticsService = require('../services/SecurityAnalyticsService');

const router = express.Router();

// Configure multer for CSV file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads/csv');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `${file.fieldname}-${uniqueSuffix}.csv`);
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'), false);
    }
  },
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  }
});

// Initialize services
let dataAnalyticsService;
let securityAnalyticsService;

// Middleware to initialize services
router.use(async (req, res, next) => {
  if (!dataAnalyticsService) {
    const { databaseClient, redisClient } = req.app.locals;
    dataAnalyticsService = new DataAnalyticsService(databaseClient, redisClient);
    securityAnalyticsService = new SecurityAnalyticsService(databaseClient, redisClient);
  }
  next();
});

// CSV Data Processing Routes

// Upload and process CSV file
router.post('/csv/upload', validateToken, upload.single('csvFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No CSV file uploaded' });
    }

    const options = {
      delimiter: req.body.delimiter || ',',
      headers: req.body.headers !== 'false',
      skipEmptyLines: true
    };

    const result = await dataAnalyticsService.processCSVFile(req.file.path, options);
    
    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      fileName: req.file.originalname,
      data: result.data.slice(0, 100), // Return first 100 rows for preview
      stats: result.stats,
      dataFrame: {
        shape: result.dataFrame.shape,
        columns: result.stats.columns,
        summary: result.dataFrame.describe()
      }
    });
  } catch (error) {
    console.error('CSV upload error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Process CSV data with pandas-like operations
router.post('/csv/process', validateToken, async (req, res) => {
  try {
    const { data, operations } = req.body;
    
    if (!data || !Array.isArray(data)) {
      return res.status(400).json({ error: 'Invalid data format' });
    }

    const dataFrame = dataAnalyticsService.createDataFrame(data);
    let result = data;

    // Apply operations sequentially
    if (operations && Array.isArray(operations)) {
      for (const operation of operations) {
        switch (operation.type) {
          case 'select':
            result = dataFrame.select(operation.columns);
            break;
          case 'filter':
            result = dataFrame.filter(eval(operation.predicate));
            break;
          case 'groupBy':
            result = dataFrame.groupBy(operation.column);
            break;
          case 'aggregate':
            result = dataFrame.agg(operation.operations);
            break;
          case 'sort':
            result = dataFrame.sort(operation.column, operation.order);
            break;
          case 'unique':
            result = dataFrame.unique(operation.column);
            break;
        }
      }
    }

    res.json({
      success: true,
      result: result,
      operations: operations
    });
  } catch (error) {
    console.error('CSV processing error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Advanced Analytics Routes

// Get comprehensive analytics dashboard
router.get('/dashboard/:tenantId', validateToken, async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { timeRange = '30d' } = req.query;

    const analytics = await dataAnalyticsService.getAdvancedAnalytics(tenantId, timeRange);
    
    res.json({
      success: true,
      tenantId: tenantId,
      timeRange: timeRange,
      analytics: analytics,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Analytics dashboard error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get customer analytics
router.get('/customers/:tenantId', validateToken, async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { timeRange = '30d' } = req.query;

    const customerAnalytics = await dataAnalyticsService.getCustomerAnalytics(tenantId, timeRange);
    
    res.json({
      success: true,
      customerAnalytics: customerAnalytics
    });
  } catch (error) {
    console.error('Customer analytics error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get performance analytics
router.get('/performance/:tenantId', validateToken, async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { timeRange = '30d' } = req.query;

    const performanceAnalytics = await dataAnalyticsService.getPerformanceAnalytics(tenantId, timeRange);
    
    res.json({
      success: true,
      performanceAnalytics: performanceAnalytics
    });
  } catch (error) {
    console.error('Performance analytics error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get business intelligence
router.get('/business/:tenantId', validateToken, async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { timeRange = '30d' } = req.query;

    const businessIntelligence = await dataAnalyticsService.getBusinessIntelligence(tenantId, timeRange);
    
    res.json({
      success: true,
      businessIntelligence: businessIntelligence
    });
  } catch (error) {
    console.error('Business intelligence error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get predictive analytics
router.get('/predictive/:tenantId', validateToken, async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { timeRange = '30d' } = req.query;

    const predictiveAnalytics = await dataAnalyticsService.getPredictiveAnalytics(tenantId, timeRange);
    
    res.json({
      success: true,
      predictiveAnalytics: predictiveAnalytics
    });
  } catch (error) {
    console.error('Predictive analytics error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get real-time metrics
router.get('/realtime/:tenantId', validateToken, async (req, res) => {
  try {
    const { tenantId } = req.params;

    const realTimeMetrics = await dataAnalyticsService.getRealTimeMetrics(tenantId);
    
    res.json({
      success: true,
      realTimeMetrics: realTimeMetrics
    });
  } catch (error) {
    console.error('Real-time metrics error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Security Analytics Routes (Metasploit-inspired)

// Perform vulnerability scan
router.post('/security/scan/:tenantId', validateToken, async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { target = 'internal' } = req.body;

    const scanResults = await securityAnalyticsService.performVulnerabilityScan(tenantId, target);
    
    res.json({
      success: true,
      scanResults: scanResults
    });
  } catch (error) {
    console.error('Vulnerability scan error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get security metrics
router.get('/security/metrics/:tenantId', validateToken, async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { timeRange = '30d' } = req.query;

    const securityMetrics = await securityAnalyticsService.getSecurityMetrics(tenantId, timeRange);
    
    res.json({
      success: true,
      securityMetrics: securityMetrics
    });
  } catch (error) {
    console.error('Security metrics error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Detect advanced threats
router.get('/security/threats/:tenantId', validateToken, async (req, res) => {
  try {
    const { tenantId } = req.params;

    const threatDetection = await securityAnalyticsService.detectAdvancedThreats(tenantId);
    
    res.json({
      success: true,
      threatDetection: threatDetection
    });
  } catch (error) {
    console.error('Threat detection error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Run penetration test
router.post('/security/pentest/:tenantId', validateToken, async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { scope = 'full' } = req.body;

    // Start penetration test asynchronously
    const penTest = securityAnalyticsService.runPenetrationTest(tenantId, scope);
    
    res.json({
      success: true,
      message: 'Penetration test started',
      testId: penTest.testId
    });
  } catch (error) {
    console.error('Penetration test error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get penetration test results
router.get('/security/pentest/:testId/results', validateToken, async (req, res) => {
  try {
    const { testId } = req.params;

    const results = await securityAnalyticsService.redis.get(`pentest:${testId}`);
    
    if (!results) {
      return res.status(404).json({ error: 'Penetration test not found' });
    }

    res.json({
      success: true,
      results: JSON.parse(results)
    });
  } catch (error) {
    console.error('Penetration test results error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Export Routes

// Export analytics to CSV
router.get('/export/:tenantId/:analyticsType', validateToken, async (req, res) => {
  try {
    const { tenantId, analyticsType } = req.params;
    const { timeRange = '30d' } = req.query;

    const exportResult = await dataAnalyticsService.exportAnalyticsToCSV(tenantId, analyticsType, timeRange);
    
    res.download(exportResult.filePath, exportResult.fileName, (err) => {
      if (err) {
        console.error('File download error:', err);
      }
      // Clean up file after download
      fs.unlinkSync(exportResult.filePath);
    });
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Data Quality Routes

// Get data quality metrics
router.get('/quality/:tenantId', validateToken, async (req, res) => {
  try {
    const { tenantId } = req.params;

    const dataQuality = await dataAnalyticsService.getDataQualityMetrics(tenantId);
    
    res.json({
      success: true,
      dataQuality: dataQuality
    });
  } catch (error) {
    console.error('Data quality error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    services: {
      dataAnalytics: !!dataAnalyticsService,
      securityAnalytics: !!securityAnalyticsService
    },
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
