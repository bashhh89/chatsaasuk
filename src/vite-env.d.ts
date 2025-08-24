/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  readonly VITE_LITELLM_BASE_URL?: string
  readonly VITE_LITELLM_MASTER_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}