const { Pool } = require('pg');
const { logger } = require('../middleware/logger');

// Optimized PostgreSQL connection pool
class DatabasePool {
  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_SERVICE_URL,
      max: 20, // Maximum number of clients in the pool
      min: 2,  // Minimum number of clients in the pool
      idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
      connectionTimeoutMillis: 5000, // Return error after 5 seconds if connection could not be established
      acquireTimeoutMillis: 60000, // Return error after 60 seconds if a client could not be acquired
      statement_timeout: 30000, // Abort any statement that takes more than 30 seconds
      query_timeout: 30000, // Abort any query that takes more than 30 seconds
      application_name: 'fixidesk-api',
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
    });

    // Pool event handlers
    this.pool.on('connect', (client) => {
      logger.debug('New database client connected', {
        totalCount: this.pool.totalCount,
        idleCount: this.pool.idleCount,
        waitingCount: this.pool.waitingCount
      });
    });

    this.pool.on('error', (err, client) => {
      logger.error('Database pool error', {
        error: err.message,
        stack: err.stack
      });
    });

    this.pool.on('remove', (client) => {
      logger.debug('Database client removed from pool', {
        totalCount: this.pool.totalCount,
        idleCount: this.pool.idleCount
      });
    });
  }

  // Execute a query with automatic retry logic
  async query(text, params = [], retries = 3) {
    const start = Date.now();
    let attempt = 0;

    while (attempt < retries) {
      try {
        const result = await this.pool.query(text, params);
        const duration = Date.now() - start;

        // Log slow queries
        if (duration > 1000) {
          logger.warn('Slow database query detected', {
            query: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
            duration: `${duration}ms`,
            rowCount: result.rowCount
          });
        }

        return result;
      } catch (error) {
        attempt++;
        
        // Check if error is retryable
        const isRetryable = this.isRetryableError(error);
        
        if (attempt >= retries || !isRetryable) {
          logger.error('Database query failed', {
            query: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
            error: error.message,
            attempt,
            retries,
            isRetryable
          });
          throw error;
        }

        // Wait before retry with exponential backoff
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
        await new Promise(resolve => setTimeout(resolve, delay));
        
        logger.warn('Retrying database query', {
          attempt,
          delay: `${delay}ms`,
          error: error.message
        });
      }
    }
  }

  // Check if database error is retryable
  isRetryableError(error) {
    const retryableCodes = [
      'ECONNRESET',
      'ECONNREFUSED', 
      'ETIMEDOUT',
      'ENOTFOUND',
      '53300', // too_many_connections
      '53400', // configuration_limit_exceeded
      '08006', // connection_failure
      '08001', // sqlclient_unable_to_establish_sqlconnection
      '08004'  // sqlserver_rejected_establishment_of_sqlconnection
    ];

    return retryableCodes.some(code => 
      error.code === code || error.message.includes(code)
    );
  }

  // Execute a transaction with automatic rollback on error
  async transaction(callback) {
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Database transaction rolled back', {
        error: error.message,
        stack: error.stack
      });
      throw error;
    } finally {
      client.release();
    }
  }

  // Get pool statistics
  getStats() {
    return {
      totalCount: this.pool.totalCount,
      idleCount: this.pool.idleCount,
      waitingCount: this.pool.waitingCount
    };
  }

  // Graceful shutdown
  async close() {
    logger.info('Closing database pool');
    await this.pool.end();
  }
}

// Singleton instance
const dbPool = new DatabasePool();

// Query builder for common operations
class QueryBuilder {
  constructor(tableName) {
    this.tableName = tableName;
    this.selectFields = ['*'];
    this.whereConditions = [];
    this.orderByFields = [];
    this.limitValue = null;
    this.offsetValue = null;
    this.joinClauses = [];
  }

  select(fields) {
    this.selectFields = Array.isArray(fields) ? fields : [fields];
    return this;
  }

  where(field, operator, value) {
    this.whereConditions.push({ field, operator, value });
    return this;
  }

  join(table, condition) {
    this.joinClauses.push(`JOIN ${table} ON ${condition}`);
    return this;
  }

  leftJoin(table, condition) {
    this.joinClauses.push(`LEFT JOIN ${table} ON ${condition}`);
    return this;
  }

  orderBy(field, direction = 'ASC') {
    this.orderByFields.push(`${field} ${direction}`);
    return this;
  }

  limit(count) {
    this.limitValue = count;
    return this;
  }

  offset(count) {
    this.offsetValue = count;
    return this;
  }

  buildQuery() {
    let query = `SELECT ${this.selectFields.join(', ')} FROM ${this.tableName}`;
    const params = [];
    let paramIndex = 1;

    // Add JOINs
    if (this.joinClauses.length > 0) {
      query += ` ${this.joinClauses.join(' ')}`;
    }

    // Add WHERE conditions
    if (this.whereConditions.length > 0) {
      const conditions = this.whereConditions.map(condition => {
        params.push(condition.value);
        return `${condition.field} ${condition.operator} $${paramIndex++}`;
      });
      query += ` WHERE ${conditions.join(' AND ')}`;
    }

    // Add ORDER BY
    if (this.orderByFields.length > 0) {
      query += ` ORDER BY ${this.orderByFields.join(', ')}`;
    }

    // Add LIMIT
    if (this.limitValue !== null) {
      query += ` LIMIT $${paramIndex++}`;
      params.push(this.limitValue);
    }

    // Add OFFSET
    if (this.offsetValue !== null) {
      query += ` OFFSET $${paramIndex++}`;
      params.push(this.offsetValue);
    }

    return { query, params };
  }

  async execute() {
    const { query, params } = this.buildQuery();
    return await dbPool.query(query, params);
  }
}

// Helper functions for common database operations
const dbHelpers = {
  // Find records with pagination
  async findWithPagination(tableName, options = {}) {
    const {
      where = {},
      orderBy = 'created_at DESC',
      limit = 50,
      offset = 0,
      select = '*'
    } = options;

    const builder = new QueryBuilder(tableName)
      .select(select)
      .limit(limit)
      .offset(offset);

    // Add where conditions
    Object.entries(where).forEach(([field, value]) => {
      builder.where(field, '=', value);
    });

    // Add order by
    if (orderBy) {
      const [field, direction] = orderBy.split(' ');
      builder.orderBy(field, direction || 'ASC');
    }

    return await builder.execute();
  },

  // Insert record with conflict handling
  async insertWithConflict(tableName, data, conflictField = 'id', action = 'UPDATE') {
    const fields = Object.keys(data);
    const values = Object.values(data);
    const placeholders = values.map((_, index) => `$${index + 1}`);

    let query = `INSERT INTO ${tableName} (${fields.join(', ')}) VALUES (${placeholders.join(', ')})`;
    
    if (action === 'UPDATE') {
      const updateFields = fields
        .filter(field => field !== conflictField)
        .map(field => `${field} = EXCLUDED.${field}`)
        .join(', ');
      
      query += ` ON CONFLICT (${conflictField}) DO UPDATE SET ${updateFields}`;
    } else if (action === 'IGNORE') {
      query += ` ON CONFLICT (${conflictField}) DO NOTHING`;
    }

    query += ' RETURNING *';

    return await dbPool.query(query, values);
  },

  // Batch insert with transaction
  async batchInsert(tableName, records, batchSize = 1000) {
    if (!records.length) return [];

    const results = [];
    
    for (let i = 0; i < records.length; i += batchSize) {
      const batch = records.slice(i, i + batchSize);
      
      await dbPool.transaction(async (client) => {
        for (const record of batch) {
          const fields = Object.keys(record);
          const values = Object.values(record);
          const placeholders = values.map((_, index) => `$${index + 1}`);
          
          const query = `INSERT INTO ${tableName} (${fields.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *`;
          const result = await client.query(query, values);
          results.push(result.rows[0]);
        }
      });
    }

    return results;
  }
};

module.exports = {
  dbPool,
  QueryBuilder,
  dbHelpers
};
