/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string
  readonly VITE_CRM_URL: string
  readonly VITE_MARKETING_URL: string
  readonly VITE_CHAT_URL: string
  readonly VITE_AI_ORCHESTRATOR_URL: string
  readonly VITE_AUTOMATION_URL: string
  readonly VITE_WEBSOCKET_URL: string
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
