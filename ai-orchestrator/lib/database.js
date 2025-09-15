// Hybrid Database Service Client for AI Orchestrator
// Supabase Auth + Local PostgreSQL for Data

const { createClient } = require('@supabase/supabase-js');

// Local PostgreSQL connection
let localDB = null;

class DatabaseClient {
  constructor(options = {}) {
    // Supabase client for auth only
    this.supabaseUrl = process.env.SUPABASE_URL;
    this.supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLIC_ANON_KEY;
    this.supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (this.supabaseUrl) {
      this.supabase = createClient(this.supabaseUrl, this.supabaseAnonKey, {
        ...options.supabase,
        auth: {
          ...options.supabase?.auth,
          // Disable auto-refresh to prevent conflicts
          persistSession: false,
          autoRefreshToken: false
        }
      });
    }

    // Local database configuration
    this.localConfig = {
      host: process.env.POSTGRES_HOST || 'localhost',
      port: process.env.POSTGRES_PORT || 5432,
      database: process.env.POSTGRES_DB || 'fixidesk',
      user: process.env.POSTGRES_USER || 'postgres',
      password: process.env.POSTGRES_PASSWORD || '',
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    };

    this.localClient = null;
  }

  // Initialize local database connection
  async initializeLocalDB() {
    if (!this.localClient) {
      try {
        const { Pool } = require('pg');
        this.localClient = new Pool(this.localConfig);

        // Test connection
        await this.localClient.query('SELECT NOW()');
        console.log('✅ Local PostgreSQL database connected');
      } catch (error) {
        console.error('❌ Local database connection error:', error.message);
        throw error;
      }
    }
    return this.localClient;
  }

  // Close local database connection
  async closeLocalDB() {
    if (this.localClient) {
      await this.localClient.end();
      this.localClient = null;
    }
  }

  // Supabase Auth Methods
  async signUp(email, password, userData) {
    if (!this.supabase) throw new Error('Supabase client not initialized');
    return await this.supabase.auth.signUp({
      email,
      password,
      options: {
        data: userData
      }
    });
  }

  async signIn(email, password) {
    if (!this.supabase) throw new Error('Supabase client not initialized');
    return await this.supabase.auth.signInWithPassword({
      email,
      password
    });
  }

  async signOut() {
    if (this.supabase) {
      return await this.supabase.auth.signOut();
    }
  }

  async getCurrentUser() {
    if (!this.supabase) return null;
    const { data: { user } } = await this.supabase.auth.getUser();
    return user;
  }

  async getSession() {
    if (!this.supabase) return null;
    const { data: { session } } = await this.supabase.auth.getSession();
    return session;
  }

  // Local Database Query Methods
  async query(text, params = []) {
    await this.initializeLocalDB();
    try {
      const result = await this.localClient.query(text, params);
      return { data: result.rows, error: null };
    } catch (error) {
      console.error('Database query error:', error.message);
      return { data: null, error: error.message };
    }
  }

  async querySingle(text, params = []) {
    const result = await this.query(text, params);
    if (result.error) return result;
    if (!result.data || result.data.length === 0) {
      return { data: null, error: { message: 'No rows found' } };
    }
    return { data: result.data[0], error: null };
  }

  // User Profile Management
  async getUserProfile(userId) {
    return await this.querySingle(
      'SELECT * FROM external_users WHERE id = $1',
      [userId]
    );
  }

  async updateUserProfile(userId, updates) {
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields.map((field, index) => `${field} = $${index + 2}`).join(', ');

    return await this.querySingle(
      `UPDATE external_users SET ${setClause}, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [userId, ...values]
    );
  }

  async createUserProfile(userId, userData) {
    const { email, name, ...otherData } = userData;

    return await this.querySingle(
      `INSERT INTO external_users (id, email, name, role, active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         email = EXCLUDED.email,
         name = EXCLUDED.name,
         updated_at = EXCLUDED.updated_at
       RETURNING *`,
      [userId, email, name || email, 'agent', true, new Date(), new Date()]
    );
  }

  // Ticket Management
  async createTicket(ticketData) {
    const {
      title, description, customer_id, assigned_to,
      priority = 'medium', category, tags = []
    } = ticketData;

    // Generate ticket number
    const { data: ticketNumber } = await this.querySingle(
      'SELECT COALESCE(MAX(ticket_number), 0) + 1 as next_number FROM tickets'
    );

    return await this.querySingle(
      `INSERT INTO tickets (
        title, description, customer_id, assigned_to, priority, category, tags,
        created_at, updated_at, ticket_number
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [
        title, description, customer_id, assigned_to,
        priority, category, tags,
        new Date(), new Date(), ticketNumber.next_number
      ]
    );
  }

  async getTickets(filters = {}) {
    let query = `SELECT * FROM ticket_summary WHERE 1=1`;
    const params = [];
    let paramIndex = 1;

    if (filters.status) {
      query += ` AND status = $${paramIndex}`;
      params.push(filters.status);
      paramIndex++;
    }

    if (filters.assigned_to) {
      query += ` AND assigned_to = $${paramIndex}`;
      params.push(filters.assigned_to);
      paramIndex++;
    }

    if (filters.customer_id) {
      query += ` AND customer_id = $${paramIndex}`;
      params.push(filters.customer_id);
      paramIndex++;
    }

    query += ` ORDER BY created_at DESC`;

    if (filters.limit) {
      query += ` LIMIT $${paramIndex}`;
      params.push(filters.limit);
      paramIndex++;
    }

    if (filters.offset) {
      query += ` OFFSET $${paramIndex}`;
      params.push(filters.offset);
    }

    return await this.query(query, params);
  }

  async getTicket(ticketId) {
    return await this.querySingle(
      'SELECT * FROM ticket_summary WHERE id = $1',
      [ticketId]
    );
  }

  async updateTicket(ticketId, updates) {
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields.map((field, index) => `${field} = $${index + 2}`).join(', ');

    const result = await this.querySingle(
      `UPDATE tickets SET ${setClause}, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [ticketId, ...values]
    );

    if (result.data) {
      // Log activity
      await this.createTicketActivity(ticketId, 'UPDATE', updates);
    }

    return result;
  }

  async createTicketActivity(ticketId, action, details) {
    return await this.query(
      `INSERT INTO ticket_activities (
        ticket_id, action, details, created_at
      ) VALUES ($1, $2, $3, $4)`,
      [ticketId, action, JSON.stringify(details), new Date()]
    );
  }

  // Customer Management
  async createCustomer(customerData) {
    const { name, email, phone, company, address } = customerData;

    return await this.querySingle(
      `INSERT INTO customers (
        name, email, phone, company, address, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [name, email, phone, company, JSON.stringify(address || {}), new Date(), new Date()]
    );
  }

  async getCustomer(customerId) {
    return await this.querySingle(
      'SELECT * FROM customers WHERE id = $1',
      [customerId]
    );
  }

  async updateCustomer(customerId, updates) {
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields.map((field, index) => `${field} = $${index + 2}`).join(', ');

    return await this.querySingle(
      `UPDATE customers SET ${setClause}, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [customerId, ...values]
    );
  }

  // Knowledge Base
  async searchKnowledgeBase(query, limit = 10) {
    return await this.query(
      `SELECT id, title, content, category, created_at
       FROM knowledge_articles
       WHERE search_vector @@ plainto_tsquery('english', $1)
       ORDER BY ts_rank(search_vector, plainto_tsquery('english', $1)) DESC
       LIMIT $2`,
      [query, limit]
    );
  }

  async createKnowledgeArticle(articleData) {
    const { title, content, author_id, category, tags = [] } = articleData;

    return await this.querySingle(
      `INSERT INTO knowledge_articles (
        title, content, author_id, category, tags, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [title, content, author_id, category, tags, new Date(), new Date()]
    );
  }

  // AI Insights and Analytics
  async saveAIInsight(insight) {
    const { type, entity_type, entity_id, confidence_score, prediction } = insight;

    return await this.query(
      `INSERT INTO ai_insights (
        type, entity_type, entity_id, confidence_score, prediction,
        created_at, expires_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        type, entity_type, entity_id, confidence_score,
        JSON.stringify(prediction), new Date(),
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
      ]
    );
  }

  async getAIInsights(entityType, entityId = null) {
    const query = entityId
      ? 'SELECT * FROM ai_insights WHERE entity_type = $1 AND entity_id = $2 AND expires_at > NOW() ORDER BY created_at DESC'
      : 'SELECT * FROM ai_insights WHERE entity_type = $1 AND expires_at > NOW() ORDER BY created_at DESC';

    const params = entityId ? [entityType, entityId] : [entityType];
    return await this.query(query, params);
  }

  // System Health and Monitoring
  async savePerformanceMetric(metric) {
    const { metric_name, metric_value, dimensions = {} } = metric;

    return await this.query(
      `INSERT INTO performance_metrics (
        metric_name, metric_value, dimensions, timestamp, created_at
      ) VALUES ($1, $2, $3, $4, $5)`,
      [metric_name, metric_value, JSON.stringify(dimensions), new Date(), new Date()]
    );
  }

  async getSystemHealth() {
    // Get recent performance metrics
    const metrics = await this.query(
      `SELECT metric_name, AVG(metric_value) as avg_value, MAX(metric_value) as max_value
       FROM performance_metrics
       WHERE timestamp > NOW() - INTERVAL '1 hour'
       GROUP BY metric_name`
    );

    return { data: metrics.data, error: metrics.error };
  }

  // Advanced Query Builder
  from(table) {
    return new LocalQueryBuilder(this, table);
  }
}

class LocalQueryBuilder {
  constructor(client, table) {
    this.client = client;
    this.table = table;
    this.conditions = [];
    this.selectFields = '*';
    this.orderBy = '';
    this.limitCount = null;
    this.offsetCount = null;
    this.groupBy = null;
  }

  select(fields = '*') {
    this.selectFields = fields;
    return this;
  }

  where(condition, params = []) {
    this.conditions.push({ condition, params });
    return this;
  }

  eq(column, value) {
    return this.where(`${column} = $1`, [value]);
  }

  neq(column, value) {
    return this.where(`${column} <> $1`, [value]);
  }

  gt(column, value) {
    return this.where(`${column} > $1`, [value]);
  }

  gte(column, value) {
    return this.where(`${column} >= $1`, [value]);
  }

  lt(column, value) {
    return this.where(`${column} < $1`, [value]);
  }

  lte(column, value) {
    return this.where(`${column} <= $1`, [value]);
  }

  like(column, pattern) {
    return this.where(`${column} LIKE $1`, [pattern]);
  }

  ilike(column, pattern) {
    return this.where(`${column} ILIKE $1`, [pattern]);
  }

  in(column, values) {
    const placeholders = values.map((_, index) => `$${index + 1}`).join(',');
    return this.where(`${column} IN (${placeholders})`, values);
  }

  is(column, value) {
    return this.where(`${column} IS ${value}`, []);
  }

  order(column, direction = 'ASC') {
    this.orderBy = `ORDER BY ${column} ${direction.toUpperCase()}`;
    return this;
  }

  limit(count) {
    this.limitCount = count;
    return this;
  }

  offset(count) {
    this.offsetCount = count;
    return this;
  }

  groupBy(column) {
    this.groupBy = `GROUP BY ${column}`;
    return this;
  }

  buildQuery() {
    let query = `SELECT ${this.selectFields} FROM ${this.table}`;
    const allParams = [];
    let paramIndex = 1;

    if (this.conditions.length > 0) {
      query += ' WHERE ';
      query += this.conditions.map(cond => {
        // Replace placeholder numbers in condition
        const updatedCondition = cond.condition.replace(/\$(\d+)/g, (_, num) => `$${parseInt(num) + paramIndex - 1}`);
        paramIndex += cond.params.length;
        allParams.push(...cond.params);
        return updatedCondition;
      }).join(' AND ');
    }

    if (this.groupBy) {
      query += ` ${this.groupBy}`;
    }

    if (this.orderBy) {
      query += ` ${this.orderBy}`;
    }

    if (this.limitCount) {
      query += ` LIMIT $${paramIndex}`;
      allParams.push(this.limitCount);
      paramIndex++;
    }

    if (this.offsetCount) {
      query += ` OFFSET $${paramIndex}`;
      allParams.push(this.offsetCount);
    }

    return { query, params: allParams };
  }

  async execute() {
    const { query, params } = this.buildQuery();

    try {
      const result = await this.client.localClient.query(query, params);
      return { data: result.rows, error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }

  async single() {
    this.limit(1);
    const result = await this.execute();

    if (result.error) return result;

    if (!result.data || result.data.length === 0) {
      return { data: null, error: { message: 'No rows found' } };
    }

    return { data: result.data[0], error: null };
  }

  // Insert methods
  async insert(data) {
    const columns = Object.keys(data);
    const values = Object.values(data);
    const placeholders = values.map((_, index) => `$${index + 1}`).join(',');

    const query = `INSERT INTO ${this.table} (${columns.join(',')}) VALUES (${placeholders}) RETURNING *`;

    try {
      const result = await this.client.localClient.query(query, values);
      return { data: result.rows[0], error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }

  // Update methods
  async update(updates) {
    const columns = Object.keys(updates);
    const values = Object.values(updates);
    let query = `UPDATE ${this.table} SET `;
    const allParams = [...values];
    let paramIndex = values.length + 1;

    query += columns.map((col, index) => `${col} = $${index + 1}`).join(', ');
    query += `, updated_at = NOW()`;

    if (this.conditions.length > 0) {
      query += ' WHERE ';
      query += this.conditions.map(cond => {
        const updatedCondition = cond.condition.replace(/\$(\d+)/g, (_, num) => `$${parseInt(num) + paramIndex - 1}`);
        paramIndex += cond.params.length;
        allParams.push(...cond.params);
        return updatedCondition;
      }).join(' AND ');
    }

    query += ' RETURNING *';

    try {
      const result = await this.client.localClient.query(query, allParams);
      return { data: result.rows, error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }
}

// Environment variable validation
function validateEnvironment() {
  const required = ['SUPABASE_URL', 'SUPABASE_ANON_KEY'];
  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0) {
    console.warn(`⚠️  Missing Supabase environment variables: ${missing.join(', ')}`);
  }

  const localRequired = ['POSTGRES_HOST', 'POSTGRES_DB', 'POSTGRES_USER'];
  const localMissing = localRequired.filter(key => !process.env[key]);

  if (localMissing.length > 0) {
    console.warn(`⚠️  Missing local PostgreSQL environment variables: ${localMissing.join(', ')}`);
  }
}

validateEnvironment();

module.exports = { DatabaseClient };
