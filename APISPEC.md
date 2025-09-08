FixiDesk Backend API Spec (Summary)

Auth: Supabase JWT via Authorization: Bearer <token>

Endpoints:
- GET /health -> { ok: true }
- GET /metrics -> Prometheus metrics

Tickets
- GET /api/tickets -> List tickets for authenticated user's org
- GET /api/tickets/:id -> Get ticket and messages
- POST /api/tickets/:id/message -> Body: { content } -> Adds message and enqueues AI workflow

Orchestrator
- POST /api/orchestrator/suggest-reply -> Body: { message, context? } -> { reply, sources, confidence }

Documents
- POST /api/documents/ingest -> Body: { title, text, source_url? } -> Creates document row and enqueues ingest job

Webhooks
- POST /webhooks/twilio/voice -> Returns TwiML to connect media stream to orchestrator

Notes
- All endpoints require Authorization header except /health, /metrics, /webhooks/twilio/voice
- Rate limiting and audit logging recommended via API gateway or proxy
