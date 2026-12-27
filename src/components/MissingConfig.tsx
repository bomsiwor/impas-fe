export function MissingConfig() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-2xl font-bold text-slate-900">Impas belum dikonfigurasi</h1>
      <p className="mt-2 text-sm text-slate-600">
        Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di <code>.env.local</code> (lihat{' '}
        <code>.env.example</code>), lalu jalankan ulang <code>bun dev</code>.
      </p>
    </main>
  )
}
