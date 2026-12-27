# Impas

Catat hutang di circle pertemanan, lalu "impaskan": saldo bersih tiap orang dihitung dan
diubah menjadi urutan pembayaran minimum (two pointers, paling banyak n−1 transfer).

Circle disimpan di **Supabase** dan dibuka lewat **link rahasia** (tanpa akun). Siapa pun yang
memegang link bisa melihat dan mencatat. Anggota yang sedang membuka circle terlihat (presence),
dan perubahan dari anggota lain muncul hampir seketika (Supabase Realtime).

## Setup

1. Jalankan migrasi `supabase/migrations/0001_init.sql` di project Supabase
   (SQL Editor → tempel isinya → Run, atau `supabase db push`).
2. Salin `.env.example` ke `.env.local`, isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`
   (Project Settings → API).
3. `bun install && bun dev`

Anon key memang publik. Tabel terkunci total (RLS aktif, tanpa policy, hak dicabut); klien hanya
bisa memanggil fungsi RPC yang mewajibkan token circle. Token disimpan sebagai hash di database.

## Perintah

```bash
bun dev        # dev server
bun run test   # vitest (memakai API in-memory, tanpa jaringan)
bun run build  # typecheck + build produksi
bun run lint
```

Tes kontrak terhadap Supabase asli (opsional; membuat circle uji lalu menghapusnya dengan soft delete):

```bash
VITE_RUN_SUPABASE_CONTRACT=1 bunx vitest run src/lib/api/supabaseApi.test.ts
```

## Dokumen desain

- `docs/superpowers/specs/2026-12-27-impas-design.md` — model catatan, alur hitung, UI
- `docs/superpowers/specs/2026-12-27-impas-supabase-design.md` — penyimpanan Supabase, akses link, presence
