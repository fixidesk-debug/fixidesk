const fs = require('fs');
const path = require('path');
const csv = require('fast-csv');
const Papa = require('papaparse');
const _ = require('lodash');
const moment = require('moment');
const { v4: uuidv4 } = require('uuid');

class DataAnalyticsService {
  constructor(databaseClient, redisClient) {
    this.db = databaseClient;
    this.redis = redisClient;
    this.dataCache = new Map();
    this.processingQueue = [];
  }

  // CSV Data Processing with Pandas-like functionality
  async processCSVFile(filePath, options = {}) {
    try {
      const data = [];
      const stats = {
        totalRows: 0,
        columns: [],
        dataTypes: {},
        missingValues: {},
        duplicates: 0
      };

      return new Promise((resolve, reject) => {
        fs.createReadStream(filePath)
          .pipe(csv.parse({ headers: true, ...options }))
          .on('data', (row) => {
            data.push(row);
            stats.totalRows++;
            
            // Analyze data types and missing values
            Object.keys(row).forEach(column => {
              if (!stats.columns.includes(column)) {
                stats.columns.push(column);
                stats.dataTypes[column] = this.detectDataType(row[column]);
                stats.missingValues[column] = 0;
              }
              
              if (!row[column] || row[column].trim() === '') {
                stats.missingValues[column]++;
              }
            });
          })
          .on('end', () => {
            // Detect duplicates
            stats.duplicates = data.length - _.uniqBy(data, JSON.stringify).length;
            
            resolve({
              data: data,
              stats: stats,
              dataFrame: this.createDataFrame(data)
            });
          })
          .on('error', reject);
      });
    } catch (error) {
      throw new Error(`CSV processing failed: ${error.message}`);
    }
  }

  // Create pandas-like DataFrame operations
  createDataFrame(data) {
    return {
      data: data,
      shape: [data.length, data.length > 0 ? Object.keys(data[0]).length : 0],
      
      // Select columns
      select: (columns) => {
        return data.map(row => _.pick(row, columns));
      },
      
      // Filter rows
      filter: (predicate) => {
        return data.filter(predicate);
      },
      
      // Group by column
      groupBy: (column) => {
        return _.groupBy(data, column);
      },
      
      // Aggregate functions
      agg: (operations) => {
        const result = {};
        Object.keys(operations).forEach(column => {
          const values = data.map(row => parseFloat(row[column])).filter(v => !isNaN(v));
          const operation = operations[column];
          
          switch (operation) {
            case 'sum':
              result[column] = _.sum(values);
              break;
            case 'mean':
              result[column] = _.mean(values);
              break;
            case 'count':
              result[column] = values.length;
              break;
            case 'min':
              result[column] = _.min(values);
              break;
            case 'max':
              result[column] = _.max(values);
              break;
            default:
              result[column] = values;
          }
        });
        return result;
      },
      
      // Sort data
      sort: (column, order = 'asc') => {
        return _.orderBy(data, [column], [order]);
      },
      
      // Get unique values
      unique: (column) => {
        return _.uniq(data.map(row => row[column]));
      },
      
      // Statistical summary
      describe: () => {
        const numericColumns = this.getNumericColumns(data);
        const summary = {};
        
        numericColumns.forEach(column => {
          const values = data.map(row => parseFloat(row[column])).filter(v => !isNaN(v));
          summary[column] = {
            count: values.length,
            mean: _.mean(values),
            std: this.standardDeviation(values),
            min: _.min(values),
            max: _.max(values),
            median: this.median(values),
            q25: this.percentile(values, 25),
            q75: this.percentile(values, 75)
          };
        });
        
        return summary;
      }
    };
  }

  // Enhanced Analytics Metrics
  async getAdvancedAnalytics(tenantId, timeRange = '30d') {
    try {
      const cacheKey = `analytics:${tenantId}:${timeRange}`;
      const cached = await this.redis.get(cacheKey);
      
      if (cached) {
        return JSON.parse(cached);
      }

      const analytics = {
        // Customer Analytics
        customerMetrics: await this.getCustomerAnalytics(tenantId, timeRange),
        
        // Performance Analytics
        performanceMetrics: await this.getPerformanceAnalytics(tenantId, timeRange),
        
        // Security Analytics
        securityMetrics: await this.getSecurityAnalytics(tenantId, timeRange),
        
        // Business Intelligence
        businessIntelligence: await this.getBusinessIntelligence(tenantId, timeRange),
        
        // Predictive Analytics
        predictiveAnalytics: await this.getPredictiveAnalytics(tenantId, timeRange),
        
        // Real-time Metrics
        realTimeMetrics: await this.getRealTimeMetrics(tenantId),
        
        // Data Quality Metrics
        dataQuality: await this.getDataQualityMetrics(tenantId)
      };

      // Cache for 5 minutes
      await this.redis.setex(cacheKey, 300, JSON.stringify(analytics));
      
      return analytics;
    } catch (error) {
      console.error('Advanced analytics error:', error);
      throw error;
    }
  }

  // Customer Analytics with CSV data processing
  async getCustomerAnalytics(tenantId, timeRange) {
    const query = `
      SELECT 
        DATE_TRUNC('day', created_at) as date,
        COUNT(*) as new_customers,
        COUNT(CASE WHEN last_login > NOW() - INTERVAL '7 days' THEN 1 END) as active_customers,
        AVG(EXTRACT(EPOCH FROM (last_login - created_at))/86400) as avg_days_to_activation,
        COUNT(CASE WHEN status = 'churned' THEN 1 END) as churned_customers
      FROM customers 
      WHERE tenant_id = $1 AND created_at > NOW() - INTERVAL '${timeRange}'
      GROUP BY DATE_TRUNC('day', created_at)
      ORDER BY date DESC
    `;
    
    const result = await this.db.query(query, [tenantId]);
    
    return {
      timeline: result.rows,
      summary: {
        totalCustomers: _.sumBy(result.rows, 'new_customers'),
        activeCustomers: _.maxBy(result.rows, 'active_customers')?.active_customers || 0,
        churnRate: this.calculateChurnRate(result.rows),
        avgActivationTime: _.meanBy(result.rows, 'avg_days_to_activation'),
        customerLifetimeValue: await this.calculateCLV(tenantId),
        segmentation: await this.getCustomerSegmentation(tenantId)
      }
    };
  }

  // Performance Analytics
  async getPerformanceAnalytics(tenantId, timeRange) {
    const metrics = await Promise.all([
      this.getResponseTimeMetrics(tenantId, timeRange),
      this.getThroughputMetrics(tenantId, timeRange),
      this.getErrorRateMetrics(tenantId, timeRange),
      this.getResourceUtilization(tenantId, timeRange)
    ]);

    return {
      responseTime: metrics[0],
      throughput: metrics[1],
      errorRate: metrics[2],
      resourceUtilization: metrics[3],
      performanceScore: this.calculatePerformanceScore(metrics),
      bottlenecks: await this.identifyBottlenecks(tenantId),
      recommendations: this.generatePerformanceRecommendations(metrics)
    };
  }

  // Security Analytics (Metasploit-inspired)
  async getSecurityAnalytics(tenantId, timeRange) {
    const securityEvents = await this.getSecurityEvents(tenantId, timeRange);
    const vulnerabilities = await this.scanVulnerabilities(tenantId);
    const threatIntelligence = await this.getThreatIntelligence(tenantId);

    return {
      securityScore: this.calculateSecurityScore(securityEvents, vulnerabilities),
      threatLevel: this.assessThreatLevel(threatIntelligence),
      vulnerabilities: {
        critical: vulnerabilities.filter(v => v.severity === 'critical').length,
        high: vulnerabilities.filter(v => v.severity === 'high').length,
        medium: vulnerabilities.filter(v => v.severity === 'medium').length,
        low: vulnerabilities.filter(v => v.severity === 'low').length,
        details: vulnerabilities
      },
      securityEvents: {
        totalEvents: securityEvents.length,
        loginAttempts: securityEvents.filter(e => e.type === 'login_attempt').length,
        failedLogins: securityEvents.filter(e => e.type === 'failed_login').length,
        suspiciousActivity: securityEvents.filter(e => e.risk_level === 'high').length,
        blockedRequests: securityEvents.filter(e => e.type === 'blocked_request').length
      },
      recommendations: this.generateSecurityRecommendations(vulnerabilities, securityEvents),
      complianceStatus: await this.getComplianceStatus(tenantId)
    };
  }

  // Business Intelligence
  async getBusinessIntelligence(tenantId, timeRange) {
    const revenueData = await this.getRevenueAnalytics(tenantId, timeRange);
    const conversionFunnel = await this.getConversionFunnel(tenantId, timeRange);
    const cohortAnalysis = await this.getCohortAnalysis(tenantId);

    return {
      revenue: revenueData,
      conversionFunnel: conversionFunnel,
      cohortAnalysis: cohortAnalysis,
      marketingROI: await this.getMarketingROI(tenantId, timeRange),
      customerAcquisitionCost: await this.getCAC(tenantId, timeRange),
      productAnalytics: await this.getProductAnalytics(tenantId, timeRange),
      geographicAnalysis: await this.getGeographicAnalysis(tenantId)
    };
  }

  // Predictive Analytics
  async getPredictiveAnalytics(tenantId, timeRange) {
    const historicalData = await this.getHistoricalData(tenantId, timeRange);
    
    return {
      churnPrediction: this.predictChurn(historicalData.customers),
      revenueForecast: this.forecastRevenue(historicalData.revenue),
      demandForecast: this.forecastDemand(historicalData.usage),
      anomalyDetection: this.detectAnomalies(historicalData),
      trendAnalysis: this.analyzeTrends(historicalData),
      seasonalityAnalysis: this.analyzeSeasonality(historicalData)
    };
  }

  // Real-time Metrics
  async getRealTimeMetrics(tenantId) {
    const now = moment();
    
    return {
      activeUsers: await this.getActiveUsers(tenantId),
      currentLoad: await this.getCurrentSystemLoad(tenantId),
      liveTransactions: await this.getLiveTransactions(tenantId),
      alertsCount: await this.getActiveAlerts(tenantId),
      systemHealth: await this.getSystemHealth(tenantId),
      networkMetrics: await this.getNetworkMetrics(tenantId),
      lastUpdated: now.toISOString()
    };
  }

  // Data Quality Metrics
  async getDataQualityMetrics(tenantId) {
    const tables = ['customers', 'orders', 'tickets', 'interactions'];
    const qualityMetrics = {};

    for (const table of tables) {
      const data = await this.getTableData(tenantId, table);
      qualityMetrics[table] = {
        completeness: this.calculateCompleteness(data),
        accuracy: this.calculateAccuracy(data),
        consistency: this.calculateConsistency(data),
        validity: this.calculateValidity(data),
        uniqueness: this.calculateUniqueness(data),
        timeliness: this.calculateTimeliness(data)
      };
    }

    return {
      overallScore: this.calculateOverallDataQuality(qualityMetrics),
      tableMetrics: qualityMetrics,
      recommendations: this.generateDataQualityRecommendations(qualityMetrics)
    };
  }

  // Export analytics to CSV
  async exportAnalyticsToCSV(tenantId, analyticsType, timeRange) {
    const data = await this.getAdvancedAnalytics(tenantId, timeRange);
    const exportData = data[analyticsType] || data;
    
    const fileName = `${analyticsType}_${tenantId}_${moment().format('YYYY-MM-DD')}.csv`;
    const filePath = path.join(__dirname, '../exports', fileName);
    
    // Ensure exports directory exists
    const exportsDir = path.dirname(filePath);
    if (!fs.existsSync(exportsDir)) {
      fs.mkdirSync(exportsDir, { recursive: true });
    }

    return new Promise((resolve, reject) => {
      const csvStream = csv.format({ headers: true });
      const writableStream = fs.createWriteStream(filePath);
      
      csvStream.pipe(writableStream);
      
      // Flatten data for CSV export
      const flattenedData = this.flattenObjectForCSV(exportData);
      flattenedData.forEach(row => csvStream.write(row));
      
      csvStream.end();
      
      writableStream.on('finish', () => {
        resolve({
          fileName: fileName,
          filePath: filePath,
          recordCount: flattenedData.length
        });
      });
      
      writableStream.on('error', reject);
    });
  }

  // Utility Methods
  detectDataType(value) {
    if (!value || value.trim() === '') return 'null';
    if (!isNaN(value) && !isNaN(parseFloat(value))) return 'number';
    if (moment(value, moment.ISO_8601, true).isValid()) return 'date';
    if (value.toLowerCase() === 'true' || value.toLowerCase() === 'false') return 'boolean';
    return 'string';
  }

  getNumericColumns(data) {
    if (data.length === 0) return [];
    const firstRow = data[0];
    return Object.keys(firstRow).filter(column => {
      return data.some(row => !isNaN(parseFloat(row[column])));
    });
  }

  standardDeviation(values) {
    const mean = _.mean(values);
    const squaredDiffs = values.map(value => Math.pow(value - mean, 2));
    return Math.sqrt(_.mean(squaredDiffs));
  }

  median(values) {
    const sorted = values.sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 
      ? (sorted[middle - 1] + sorted[middle]) / 2 
      : sorted[middle];
  }

  percentile(values, percentile) {
    const sorted = values.sort((a, b) => a - b);
    const index = (percentile / 100) * (sorted.length - 1);
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    const weight = index % 1;
    
    return sorted[lower] * (1 - weight) + sorted[upper] * weight;
  }

  flattenObjectForCSV(obj, prefix = '') {
    const flattened = [];
    
    const flatten = (current, prop) => {
      if (Object(current) !== current) {
        flattened.push({ [prop]: current });
      } else if (Array.isArray(current)) {
        current.forEach((item, index) => {
          flatten(item, `${prop}[${index}]`);
        });
      } else {
        Object.keys(current).forEach(key => {
          flatten(current[key], prop ? `${prop}.${key}` : key);
        });
      }
    };
    
    flatten(obj, prefix);
    return flattened;
  }

  // Security scanning methods (Metasploit-inspired)
  async scanVulnerabilities(tenantId) {
    // Simulate vulnerability scanning
    const vulnerabilities = [
      {
        id: uuidv4(),
        type: 'SQL Injection',
        severity: 'high',
        endpoint: '/api/users',
        description: 'Potential SQL injection vulnerability detected',
        cve: 'CVE-2023-1234',
        remediation: 'Use parameterized queries'
      },
      {
        id: uuidv4(),
        type: 'XSS',
        severity: 'medium',
        endpoint: '/dashboard',
        description: 'Cross-site scripting vulnerability',
        cve: 'CVE-2023-5678',
        remediation: 'Implement input sanitization'
      }
    ];

    return vulnerabilities;
  }

  async getThreatIntelligence(tenantId) {
    // Mock threat intelligence data
    return {
      threatLevel: 'medium',
      activeThreat: false,
      lastScan: moment().toISOString(),
      knownAttackers: [],
      suspiciousIPs: [],
      malwareSignatures: 0
    };
  }

  calculateSecurityScore(events, vulnerabilities) {
    let score = 100;
    
    // Deduct points for vulnerabilities
    vulnerabilities.forEach(vuln => {
      switch (vuln.severity) {
        case 'critical': score -= 20; break;
        case 'high': score -= 10; break;
        case 'medium': score -= 5; break;
        case 'low': score -= 2; break;
      }
    });
    
    // Deduct points for security events
    const highRiskEvents = events.filter(e => e.risk_level === 'high').length;
    score -= highRiskEvents * 2;
    
    return Math.max(0, score);
  }

  generateSecurityRecommendations(vulnerabilities, events) {
    const recommendations = [];
    
    if (vulnerabilities.some(v => v.severity === 'critical')) {
      recommendations.push('Immediately patch critical vulnerabilities');
    }
    
    if (events.filter(e => e.type === 'failed_login').length > 10) {
      recommendations.push('Implement account lockout policies');
    }
    
    recommendations.push('Enable two-factor authentication');
    recommendations.push('Regular security audits');
    
    return recommendations;
  }
}

module.exports = DataAnalyticsService;
