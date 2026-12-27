import { createClient } from '@supabase/supabase-js'
import { createSupabaseApi } from './lib/api/supabaseApi'
import { createSupabaseRealtime } from './lib/realtime/supabaseRealtime'
import { loadViewer } from './lib/viewer'
import type { Services } from './store/servicesContext'

/** Membangun layanan nyata dari env. Mengembalikan null jika konfigurasi belum diisi. */
export function createServices(): Services | null {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (!url || !key) return null

  // Tanpa akun: tidak ada sesi auth yang perlu disimpan. Akses dijaga token circle + RPC.
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  return { api: createSupabaseApi(client), realtime: createSupabaseRealtime(client), viewer: loadViewer() }
}
