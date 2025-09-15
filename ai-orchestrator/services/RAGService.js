const axios = require('axios');

class RAGService {
  constructor(options = {}) {
    this.databaseUrl = options.databaseUrl || process.env.DATABASE_SERVICE_URL || process.env.SUPABASE_URL || '';
    this.serviceKey = options.serviceKey || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || '';
    this.embedModel = options.embedModel || 'openai';
    this.openai = null;
    if (this.embedModel === 'openai' && process.env.OPENAI_API_KEY) {
      try {
        const OpenAI = require('openai');
        this.openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      } catch {}
    }
  }

  async embedText(text) {
    try {
      if (this.openai) {
        const resp = await this.openai.embeddings.create({
          model: 'text-embedding-3-small',
          input: text.slice(0, 8000)
        });
        return resp.data[0].embedding;
      }
    } catch (e) {
      console.warn('Embedding failed, falling back:', e.message);
    }
    // Fallback: simple hashing to vector of fixed size
    const dim = 128;
    const vec = new Array(dim).fill(0);
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      vec[i % dim] += code / 255;
    }
    return vec;
  }

  cosineSim(a, b) {
    if (!a || !b || a.length !== b.length) return 0;
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
    if (na === 0 || nb === 0) return 0;
    return dot / (Math.sqrt(na) * Math.sqrt(nb));
  }

  async search(orgId, query, topK = 5) {
    const headers = this.serviceKey ? { apikey: this.serviceKey, Authorization: `Bearer ${this.serviceKey}` } : {};
    // Fetch recent documents with meta (embedding/summary may be stored in meta)
    const url = `${this.databaseUrl}/rest/v1/documents?select=id,title,source_url,token_count,org_id,meta&org_id=eq.${encodeURIComponent(orgId)}&order=created_at.desc&limit=200`;
    const { data: docs } = await axios.get(url, { headers });
    const qVec = await this.embedText(query);
    const scored = (docs || []).map((d) => {
      const embedding = d?.meta?.embedding || null;
      const score = embedding ? this.cosineSim(embedding, qVec) : 0;
      return { ...d, score };
    }).sort((a, b) => b.score - a.score).slice(0, topK);
    return scored;
  }

  async buildContext(orgId, query, topK = 5) {
    try {
      const matches = await this.search(orgId, query, topK);
      const context = matches.map((m, i) => `Source ${i + 1} (${m.title || 'Untitled'}): ${m?.meta?.summary || ''}`).join('\n');
      return { context, sources: matches };
    } catch (e) {
      return { context: '', sources: [] };
    }
  }
}

module.exports = { RAGService };



