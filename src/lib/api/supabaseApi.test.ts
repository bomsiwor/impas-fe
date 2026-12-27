import { createClient } from '@supabase/supabase-js'
import { runContract } from './contract'
import { createSupabaseApi } from './supabaseApi'

// Opsional: hanya berjalan jika env Supabase tersedia DAN VITE_RUN_SUPABASE_CONTRACT=1.
//   VITE_RUN_SUPABASE_CONTRACT=1 bunx vitest run src/lib/api/supabaseApi.test.ts
// Menulis circle uji ke project, lalu menghapusnya (soft delete) di akhir.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const enabled = Boolean(url && key && import.meta.env.VITE_RUN_SUPABASE_CONTRACT === '1')

runContract(
  'Supabase (asli)',
  () => createSupabaseApi(createClient(url ?? 'http://localhost', key ?? 'x')),
  { skip: !enabled },
)
