const { supabase } = require('../lib/database');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const fs = require('fs').promises;
const path = require('path');
const pdf = require('pdf-parse');
const mammoth = require('mammoth');

class KnowledgeBaseService {
  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
    this.embeddingCache = new Map();
  }

  async uploadCompanyData(tenantId, files, metadata = {}) {
    const results = [];
    
    for (const file of files) {
      try {
        const processedData = await this.processFile(file);
        const chunks = await this.chunkContent(processedData.content);
        
        for (let i = 0; i < chunks.length; i++) {
          const chunk = chunks[i];
          const embedding = await this.generateEmbedding(chunk);
          
          const { data: entry, error } = await supabase
            .from('knowledge_base_entries')
            .insert({
              tenant_id: tenantId,
              title: `${processedData.title} - Part ${i + 1}`,
              content: chunk,
              content_type: processedData.type,
              source_file: file.originalname,
              file_size: file.size,
              embedding: embedding,
              metadata: {
                ...metadata,
                chunk_index: i,
                total_chunks: chunks.length,
                file_type: file.mimetype
              },
              created_at: new Date().toISOString()
            })
            .select()
            .single();

          if (error) throw error;
          results.push(entry);
        }
      } catch (error) {
        console.error(`Error processing file ${file.originalname}:`, error);
        results.push({ error: error.message, file: file.originalname });
      }
    }

    // Update tenant knowledge base stats
    await this.updateKnowledgeBaseStats(tenantId);
    
    return results;
  }

  async processFile(file) {
    const fileExtension = path.extname(file.originalname).toLowerCase();
    let content = '';
    let title = path.basename(file.originalname, fileExtension);
    let type = 'text';

    switch (fileExtension) {
      case '.pdf':
        const pdfData = await pdf(file.buffer);
        content = pdfData.text;
        type = 'pdf';
        break;
        
      case '.docx':
        const docxResult = await mammoth.extractRawText({ buffer: file.buffer });
        content = docxResult.value;
        type = 'document';
        break;
        
      case '.txt':
        content = file.buffer.toString('utf-8');
        type = 'text';
        break;
        
      case '.json':
        const jsonData = JSON.parse(file.buffer.toString('utf-8'));
        content = this.formatJsonForKnowledgeBase(jsonData);
        type = 'structured_data';
        break;
        
      case '.csv':
        content = await this.processCsvFile(file.buffer);
        type = 'structured_data';
        break;
        
      default:
        throw new Error(`Unsupported file type: ${fileExtension}`);
    }

    // Clean and normalize content
    content = this.cleanContent(content);
    
    return { content, title, type };
  }

  cleanContent(content) {
    return content
      .replace(/\s+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  formatJsonForKnowledgeBase(jsonData) {
    if (Array.isArray(jsonData)) {
      return jsonData.map(item => JSON.stringify(item, null, 2)).join('\n\n');
    }
    return JSON.stringify(jsonData, null, 2);
  }

  async processCsvFile(buffer) {
    const csvText = buffer.toString('utf-8');
    const lines = csvText.split('\n');
    const headers = lines[0].split(',');
    
    let formattedContent = `CSV Data with columns: ${headers.join(', ')}\n\n`;
    
    for (let i = 1; i < Math.min(lines.length, 100); i++) { // Limit to first 100 rows
      const values = lines[i].split(',');
      const rowData = headers.map((header, index) => `${header}: ${values[index]}`).join(', ');
      formattedContent += `Row ${i}: ${rowData}\n`;
    }
    
    return formattedContent;
  }

  async chunkContent(content, maxChunkSize = 1000) {
    const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const chunks = [];
    let currentChunk = '';

    for (const sentence of sentences) {
      if (currentChunk.length + sentence.length > maxChunkSize && currentChunk.length > 0) {
        chunks.push(currentChunk.trim());
        currentChunk = sentence;
      } else {
        currentChunk += (currentChunk ? '. ' : '') + sentence;
      }
    }

    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }

    return chunks.length > 0 ? chunks : [content];
  }

  async generateEmbedding(text) {
    // Use Gemini for embedding generation (simplified approach)
    // In production, you might want to use a dedicated embedding model
    const hash = this.hashString(text);
    
    if (this.embeddingCache.has(hash)) {
      return this.embeddingCache.get(hash);
    }

    try {
      // Generate a simple embedding using text analysis
      const embedding = await this.createTextEmbedding(text);
      this.embeddingCache.set(hash, embedding);
      return embedding;
    } catch (error) {
      console.error('Error generating embedding:', error);
      return this.createFallbackEmbedding(text);
    }
  }

  async createTextEmbedding(text) {
    // Simplified embedding creation using text characteristics
    const words = text.toLowerCase().split(/\s+/);
    const wordFreq = {};
    
    words.forEach(word => {
      wordFreq[word] = (wordFreq[word] || 0) + 1;
    });

    // Create a 384-dimensional embedding (simplified)
    const embedding = new Array(384).fill(0);
    
    Object.entries(wordFreq).forEach(([word, freq], index) => {
      const hash = this.hashString(word) % 384;
      embedding[hash] += freq / words.length;
    });

    return embedding;
  }

  createFallbackEmbedding(text) {
    const embedding = new Array(384).fill(0);
    const hash = this.hashString(text);
    
    for (let i = 0; i < 384; i++) {
      embedding[i] = ((hash + i) % 100) / 100;
    }
    
    return embedding;
  }

  hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  async searchRelevantContent(query, tenantId, limit = 5) {
    try {
      // Generate query embedding
      const queryEmbedding = await this.generateEmbedding(query);
      
      // Search using semantic similarity
      const { data: entries } = await supabase
        .from('knowledge_base_entries')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false });

      if (!entries || entries.length === 0) {
        return [];
      }

      // Calculate similarity scores
      const scoredEntries = entries.map(entry => ({
        ...entry,
        similarity: this.calculateCosineSimilarity(queryEmbedding, entry.embedding)
      }));

      // Sort by similarity and return top results
      return scoredEntries
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, limit)
        .filter(entry => entry.similarity > 0.3); // Minimum similarity threshold

    } catch (error) {
      console.error('Error searching knowledge base:', error);
      
      // Fallback to text-based search
      return await this.fallbackTextSearch(query, tenantId, limit);
    }
  }

  async fallbackTextSearch(query, tenantId, limit = 5) {
    const searchTerms = query.toLowerCase().split(/\s+/);
    
    const { data: entries } = await supabase
      .from('knowledge_base_entries')
      .select('*')
      .eq('tenant_id', tenantId)
      .ilike('content', `%${searchTerms[0]}%`);

    if (!entries) return [];

    // Score entries based on term matches
    const scoredEntries = entries.map(entry => {
      const content = entry.content.toLowerCase();
      let score = 0;
      
      searchTerms.forEach(term => {
        const matches = (content.match(new RegExp(term, 'g')) || []).length;
        score += matches;
      });
      
      return { ...entry, score };
    });

    return scoredEntries
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  calculateCosineSimilarity(vecA, vecB) {
    if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
    
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    
    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    
    const magnitude = Math.sqrt(normA) * Math.sqrt(normB);
    return magnitude === 0 ? 0 : dotProduct / magnitude;
  }

  async updateKnowledgeBaseStats(tenantId) {
    const { data: stats } = await supabase
      .from('knowledge_base_entries')
      .select('content_type, file_size')
      .eq('tenant_id', tenantId);

    if (!stats) return;

    const summary = {
      total_entries: stats.length,
      total_size: stats.reduce((sum, entry) => sum + (entry.file_size || 0), 0),
      content_types: {},
      last_updated: new Date().toISOString()
    };

    stats.forEach(entry => {
      summary.content_types[entry.content_type] = 
        (summary.content_types[entry.content_type] || 0) + 1;
    });

    await supabase
      .from('tenant_knowledge_stats')
      .upsert({
        tenant_id: tenantId,
        stats: summary,
        updated_at: new Date().toISOString()
      });
  }

  async getKnowledgeBaseStats(tenantId) {
    const { data: stats } = await supabase
      .from('tenant_knowledge_stats')
      .select('*')
      .eq('tenant_id', tenantId)
      .single();

    return stats?.stats || {
      total_entries: 0,
      total_size: 0,
      content_types: {},
      last_updated: null
    };
  }

  async deleteKnowledgeBaseEntry(entryId, tenantId) {
    const { error } = await supabase
      .from('knowledge_base_entries')
      .delete()
      .eq('id', entryId)
      .eq('tenant_id', tenantId);

    if (error) throw error;

    await this.updateKnowledgeBaseStats(tenantId);
    return true;
  }

  async updateKnowledgeBaseEntry(entryId, tenantId, updates) {
    const { data: entry, error } = await supabase
      .from('knowledge_base_entries')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', entryId)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (error) throw error;
    return entry;
  }

  async createCustomPrompt(tenantId, promptData) {
    const { data: prompt, error } = await supabase
      .from('custom_prompts')
      .insert({
        tenant_id: tenantId,
        name: promptData.name,
        content: promptData.content,
        category: promptData.category || 'general',
        active: true,
        created_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) throw error;
    return prompt;
  }

  async getCustomPrompts(tenantId) {
    const { data: prompts } = await supabase
      .from('custom_prompts')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('active', true)
      .order('created_at', { ascending: false });

    return prompts || [];
  }

  async trainOnConversations(tenantId, limit = 1000) {
    const { data: conversations } = await supabase
      .from('conversations')
      .select(`
        *,
        messages:messages(*)
      `)
      .eq('tenant_id', tenantId)
      .eq('status', 'resolved')
      .order('created_at', { ascending: false })
      .limit(limit);

    const trainingData = [];

    for (const conversation of conversations || []) {
      const messages = conversation.messages || [];
      const customerMessages = messages.filter(m => m.sender_type === 'user');
      const agentMessages = messages.filter(m => m.sender_type === 'agent');

      if (customerMessages.length > 0 && agentMessages.length > 0) {
        trainingData.push({
          customer_input: customerMessages.map(m => m.content).join(' '),
          agent_response: agentMessages.map(m => m.content).join(' '),
          resolution_time: conversation.resolved_at ? 
            new Date(conversation.resolved_at) - new Date(conversation.created_at) : null,
          satisfaction_score: conversation.satisfaction_score
        });
      }
    }

    // Store training data for future model fine-tuning
    await supabase
      .from('ai_training_data')
      .insert({
        tenant_id: tenantId,
        training_set: trainingData,
        created_at: new Date().toISOString(),
        conversation_count: trainingData.length
      });

    return {
      conversations_processed: trainingData.length,
      training_data_created: true
    };
  }

  async optimizeKnowledgeBase(tenantId) {
    // Remove duplicate content
    const { data: entries } = await supabase
      .from('knowledge_base_entries')
      .select('*')
      .eq('tenant_id', tenantId);

    const duplicates = [];
    const seen = new Set();

    for (const entry of entries || []) {
      const contentHash = this.hashString(entry.content);
      if (seen.has(contentHash)) {
        duplicates.push(entry.id);
      } else {
        seen.add(contentHash);
      }
    }

    if (duplicates.length > 0) {
      await supabase
        .from('knowledge_base_entries')
        .delete()
        .in('id', duplicates);
    }

    await this.updateKnowledgeBaseStats(tenantId);

    return {
      duplicates_removed: duplicates.length,
      total_entries: entries.length - duplicates.length
    };
  }
}

module.exports = { KnowledgeBaseService };
