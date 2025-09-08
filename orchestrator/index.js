import express from 'express';
import http from 'http';
import { WebSocketServer } from 'ws';
import axios from 'axios';
import Redis from 'ioredis';
import client from 'prom-client';

const PORT = process.env.ORCHESTRATOR_PORT ? Number(process.env.ORCHESTRATOR_PORT) : 8787;
const REDIS_URL = process.env.REDIS_URL || 'redis://redis:6379';
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const LLM_MODEL = process.env.LLM_MODEL || 'gpt-4o-mini';

const app = express();
app.use(express.json({ limit: '2mb' }));

// Metrics
const collectDefaultMetrics = client.collectDefaultMetrics;
collectDefaultMetrics();
const histogramLLM = new client.Histogram({
  name: 'orchestrator_llm_latency_ms',
  help: 'LLM request latency in ms',
  buckets: [50, 100, 200, 500, 1000, 2000, 5000]
});

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

// Simple LLM call via OpenAI REST if key is present
async function callLLM(prompt) {
  const start = Date.now();
  try {
    if (!OPENAI_API_KEY) {
      // Lightweight rule-based fallback
      const text = `Based on your message, here is a helpful reply: ${prompt.slice(0, 400)}`;
      histogramLLM.observe(Date.now() - start);
      return { reply: text, sources: [], confidence: 0.5 };
    }
    const resp = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: LLM_MODEL,
        messages: [
          { role: 'system', content: 'You are a helpful support assistant.' },
          { role: 'user', content: prompt }
        ]
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      }
    );
    const reply = resp.data.choices?.[0]?.message?.content || '';
    const usage = resp.data.usage || {};
    histogramLLM.observe(Date.now() - start);
    return { reply, sources: [], confidence: 0.8, usage };
  } catch (err) {
    histogramLLM.observe(Date.now() - start);
    return { reply: 'Unable to generate reply at this time.', sources: [], confidence: 0.0, error: String(err) };
  }
}

app.post('/suggest-reply', async (req, res) => {
  const { message, context } = req.body || {};
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'message is required' });
  }
  const prompt = context ? `${context}\n\nUser: ${message}` : message;
  const result = await callLLM(prompt);
  res.json(result);
});

const server = http.createServer(app);

// WebSocket for voice streams (Twilio/Gemini orchestration placeholder)
const wss = new WebSocketServer({ server, path: '/voice' });
const redis = new Redis(REDIS_URL);

wss.on('connection', (ws) => {
  const id = Math.random().toString(36).slice(2);
  ws.send(JSON.stringify({ type: 'welcome', id }));
  ws.on('message', async (data) => {
    // Expect JSON frames for simplicity; Twilio will send base64 audio frames in production
    try {
      const msg = JSON.parse(data.toString());
      if (msg.type === 'media' && msg.audio) {
        // In a real implementation, stream audio to a real-time LLM/ASR here
        // Echo back acknowledgement
        ws.send(JSON.stringify({ type: 'ack', ts: Date.now() }));
      }
    } catch {
      // Ignore non-JSON frames
    }
  });
  ws.on('close', () => {});
});

server.listen(PORT, () => {
  console.log(JSON.stringify({ level: 'info', msg: `Orchestrator listening on ${PORT}` }));
});
