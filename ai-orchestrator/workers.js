const Redis = require('ioredis');
const axios = require('axios');
const { RAGService } = require('./services/RAGService');

const REDIS_URL = process.env.REDIS_URL || 'redis://redis:6379';
const AUTOMATION_SERVICE_URL = process.env.AUTOMATION_SERVICE_URL || 'http://automation-service:3001';
const DATABASE_SERVICE_URL = process.env.DATABASE_SERVICE_URL || process.env.SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || '';

function startWorkers() {
  const redis = new Redis(REDIS_URL, { retryStrategy: (t) => Math.min(t * 50, 2000) });
  const rag = new RAGService();

  // AI suggestion worker: consume jobs:ai_suggest_reply and write placeholder assistant message
  async function processAISuggestJob(jobStr) {
    try {
      const job = JSON.parse(jobStr);
      const { ticket_id, org_id, message_id, content } = job;
      if (!ticket_id || !content) return;

      // Placeholder suggestion; in Phase 2, call orchestrator/model here
      const suggestion = `Thanks for reaching out! We received your message: "${content}". Could you share more details so I can help you faster?`;
      const confidence = 0.72;

      // Insert assistant message into ticket_messages
      if (DATABASE_SERVICE_URL && SERVICE_KEY) {
        await axios.post(
          `${DATABASE_SERVICE_URL}/rest/v1/ticket_messages`,
          {
            ticket_id,
            org_id: org_id || null,
            user_id: null,
            role: 'assistant',
            content: suggestion,
            meta: { suggestion: true, source: 'worker', confidence }
          },
          { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' } }
        );
      }
    } catch (e) {
      console.error('AI suggest worker error:', e.message);
    }
  }

  // Document ingestion worker: consume jobs:ingest and mark document as processed
  async function processIngestJob(jobStr) {
    try {
      const job = JSON.parse(jobStr);
      const { document_id, org_id, text, title } = job;
      if (!document_id) return;
      if (!(DATABASE_SERVICE_URL && SERVICE_KEY)) return;

      // Compute embedding and naive summary
      const embedding = await rag.embedText(text || '');
      const summary = (text || '').slice(0, 500);

      await axios.patch(
        `${DATABASE_SERVICE_URL}/rest/v1/documents?id=eq.${encodeURIComponent(document_id)}`,
        { status: 'processed', meta: { embedding, summary, title: title || null } },
        { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' } }
      );
    } catch (e) {
      console.error('Ingest worker error:', e.message);
    }
  }

  // Poll lists periodically (simple worker loop)
  async function loop() {
    try {
      const aiJob = await redis.rpop('jobs:ai_suggest_reply');
      if (aiJob) await processAISuggestJob(aiJob);

      const ingestJob = await redis.rpop('jobs:ingest');
      if (ingestJob) await processIngestJob(ingestJob);
    } catch (e) {
      // swallow
    } finally {
      setTimeout(loop, 500);
    }
  }

  loop();
  console.log('Background workers started');
}

module.exports = { startWorkers };


