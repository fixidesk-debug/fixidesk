import Redis from 'ioredis';
import { createClient } from '@supabase/supabase-js';
import axios from 'axios';

const REDIS_URL = process.env.REDIS_URL || 'redis://redis:6379';
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || 'text-embedding-3-small';

const redis = new Redis(REDIS_URL);
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

async function embed(text) {
  if (!OPENAI_API_KEY) throw new Error('OPENAI_API_KEY not set');
  const resp = await axios.post('https://api.openai.com/v1/embeddings', { input: text, model: EMBEDDING_MODEL }, { headers: { Authorization: `Bearer ${OPENAI_API_KEY}` } });
  return resp.data.data[0].embedding;
}

function* chunkText(text, size = 800) {
  let i = 0;
  while (i < text.length) {
    yield text.slice(i, i + size);
    i += size;
  }
}

async function processIngest(job) {
  const { document_id, org_id, text } = job;
  for (const chunk of chunkText(text)) {
    try {
      const vec = await embed(chunk);
      const { error } = await supabase.from('document_chunks').insert({ document_id, org_id, content: chunk, embedding: vec });
      if (error) throw error;
    } catch (e) {
      console.error(JSON.stringify({ level: 'error', msg: 'ingest_failed', error: String(e) }));
      break;
    }
  }
  await supabase.from('documents').update({ ingested_at: new Date().toISOString() }).eq('id', document_id);
}

async function processSuggest(job) {
  // Placeholder for background AI workflows if needed in future
  return job;
}

async function main() {
  console.log(JSON.stringify({ level: 'info', msg: 'worker_started' }));
  while (true) {
    // BRPOP blocks until a job arrives
    // ioredis BRPOP signature: brpop(key [key ...] timeout)
    const res = await redis.brpop('jobs:ingest', 'jobs:ai_suggest_reply', 0);
    if (!res) continue;
    const [queue, payload] = res;
    try {
      const job = JSON.parse(payload);
      if (queue === 'jobs:ingest') await processIngest(job);
      if (queue === 'jobs:ai_suggest_reply') await processSuggest(job);
    } catch (e) {
      console.error(JSON.stringify({ level: 'error', msg: 'job_error', queue, error: String(e) }));
    }
  }
}

main().catch((e) => {
  console.error(JSON.stringify({ level: 'fatal', msg: 'worker_crashed', error: String(e) }));
  process.exit(1);
});
