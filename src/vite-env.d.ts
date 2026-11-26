/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional shared backend. Without both values the app works only locally. */
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
