# Impas — Penyimpanan Supabase, Akses Link, dan Presence

Melengkapi dan, untuk bagian penyimpanan, **menggantikan** [spec awal](./2026-12-27-impas-design.md) ("lokal saja, tanpa backend"). Logika hitung (saldo, two pointers, pelunasan), model catatan, dan sebagian besar UI tidak berubah.

## Tujuan

Circle bisa diakses dari jarak jauh oleh semua anggota, tanpa akun. Siapa pun yang memegang link circle bisa melihat dan mencatat. Anggota yang sedang membuka circle terlihat (presence), dan perubahan dari anggota lain muncul hampir seketika.

## Keputusan

- **Akses**: link rahasia, tanpa akun dan tanpa login. Memegang link = baca dan tulis.
- **Penghapusan circle**: hanya pembuat, lewat token admin yang tersimpan di perangkatnya.
- **Soft delete** untuk semua penghapusan (circle, anggota, catatan): baris diberi `deleted_at`, semua query hanya membaca `deleted_at IS NULL`. Tidak ada layar pulihkan di v1 (pemulihan manual lewat SQL).
- **Kontrol akses di server**: tabel terkunci total; semua akses lewat fungsi RPC `security definer` yang mewajibkan token.
- **Pembaruan data**: sinyal "ada perubahan" lewat Supabase Realtime Broadcast, dengan polling 30 detik dan refetch saat tab difokuskan sebagai cadangan. Mutasi tidak optimistis.
- **Presence**: Supabase Realtime Presence dengan nama acak per perangkat.
- **Data lokal lama** (`impas:v1:circle:*`): diabaikan, tanpa migrasi.
- **Tanpa identitas pencatat**: riwayat tidak menampilkan siapa pencatatnya.
- Supabase project sudah ada; URL dan anon key diberikan pengguna.

## Model data (`supabase/migrations/0001_init.sql`)

Semua tabel punya `deleted_at timestamptz`.

- `circles`: `id uuid pk`, `name`, `access_token_hash`, `admin_token_hash`, `created_at`.
- `members`: `id uuid pk`, `circle_id`, `name`, `created_at`. Unik `(circle_id, lower(name))` hanya untuk baris yang `deleted_at IS NULL`.
- `entries`: `id uuid pk`, `circle_id`, `type` (`debt` | `split`), `from_member`, `to_member`, `amount bigint`, `payer`, `total bigint`, `participants uuid[]`, `is_payment boolean`, `note`, `entry_date date`, `created_at`, `updated_at`.
  - Constraint: jumlah > 0; `from_member <> to_member`; peserta tidak kosong untuk `split`; kolom yang tidak relevan untuk tipenya harus null.
  - Integritas di fungsi: semua member yang direferensikan harus anggota circle yang sama dan belum dihapus.

**Token**: dibuat di server (`gen_random_bytes(32)`, base64url ≈ 256 bit), dikirim ke klien sekali saat `create_circle`. Database hanya menyimpan hash SHA-256, sehingga kebocoran database tidak membocorkan link.

**Hak akses**: seluruh hak tabel untuk `anon` dan `authenticated` dicabut, RLS aktif tanpa policy. `EXECUTE` fungsi di bawah diberikan ke `anon`. Semua fungsi `security definer` dengan `search_path` dikunci.

## Fungsi RPC

Semuanya mengembalikan snapshot circle terbaru (`jsonb`) kecuali dinyatakan lain. Token salah atau circle terhapus → error `not_found`.

| Fungsi | Token | Keterangan |
|---|---|---|
| `create_circle(p_name)` | – | Mengembalikan `id`, `access_token`, `admin_token` |
| `get_circle(p_token)` | akses | Circle + anggota + catatan yang belum dihapus |
| `list_circles(p_tokens text[])` | akses | Ringkasan: nama dan jumlah anggota per token yang valid |
| `rename_circle` (migrasi `0003`) | akses | Siapa pun yang punya link; nama 1–80 karakter; dihitung dalam batas tulis per circle |
| `add_member`, `rename_member`, `remove_member` | akses | `remove_member` ditolak jika masih dipakai catatan |
| `add_entry`, `update_entry`, `remove_entry` | akses | Validasi server mengulang aturan klien |
| `delete_circle(p_admin_token)` | admin | Soft delete; mengembalikan `void` |

## Klien

**Lapisan data** (`src/lib/api/`):
- `types.ts`: interface `CircleApi`, satu method async per RPC.
- `supabaseApi.ts`: implementasi nyata (`@supabase/supabase-js`, hanya `rpc`).
- `memoryApi.ts`: implementasi di memori dengan perilaku sama, dipakai tes.
- Tipe domain, `ledger.ts`, `money.ts`, `validate.ts` tidak berubah. `validateDraft` tetap jadi validasi klien sebelum request.

**Penyimpanan perangkat** (`src/lib/devices.ts`, menggantikan `storage.ts`):
- `impas:v2:circles`: daftar `{ token, adminToken? }`. Tidak berisi data circle.
- `impas:viewer`: `{ id, name, color }` identitas presence acak, dibuat sekali.
- Kunci tema tidak berubah.

**State**:
- `CirclesProvider`: daftar circle perangkat dan ringkasannya (`list_circles`).
- `useCircle(token)`: `get_circle` dengan status `loading | ready | error | notFound`. Polling 30 detik selama tab terlihat, refetch saat tab difokuskan dan saat sinyal broadcast masuk. Jika refetch gagal, data terakhir tetap tampil dengan penanda "gagal memperbarui".
- Aksi mutasi async mengembalikan pesan error atau `null`; snapshot dari server menggantikan state. Tombol nonaktif ("Menyimpan…") selama request.
- Konkurensi: tiap catatan adalah baris sendiri; penambahan bersamaan tidak bertabrakan. Edit catatan yang sama bersamaan: yang terakhir menang.

**Konfigurasi**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` di `.env.local` (sudah di-ignore); `.env.example` di-commit. Anon key bersifat publik; keamanan ada pada token dan RPC.

## Realtime (kanal `circle:<circle_id>`)

`circle_id` hanya diketahui pemegang link, jadi nama kanal tidak bisa ditebak. Kanal publik; tanpa tabel atau trigger tambahan.

- **Presence**: setiap klien yang membuka circle melakukan `track({ name, color })` dengan *presence key* = ID perangkat. Dua tab di perangkat yang sama dihitung satu orang. Peserta yang menutup tab atau terputus otomatis hilang.
- **Broadcast**: setelah mutasi sukses, klien mengirim event `changed`. Klien lain langsung `get_circle`. Event palsu hanya menyebabkan refetch (tidak berbahaya).
- Jika koneksi Realtime putus, polling tetap menjaga data segar.
- **Nama acak**: gabungan hewan + sifat dalam bahasa Indonesia (mis. "Kucing Ceria"), warna avatar tetap per perangkat. Tidak ada pengaturan ganti nama.

## UI

- **Daftar circle**: tombol **Buat circle** (modal nama → `create_circle` → simpan token → buka) dan tombol sekunder **Gabung lewat link** (modal tempel link/token). Empty state tetap di tengah.
- **Routing hash**: `#/` daftar, `#/c/<token>` detail. Membuka link menambahkannya ke daftar perangkat hanya setelah server memvalidasi token.
- **Menu tiga titik di daftar**: semua orang punya **Keluarkan dari daftar** (hanya lokal). Perangkat pembuat juga punya **Hapus circle untuk semua orang** (`delete_circle`, dengan konfirmasi yang menjelaskan bedanya).
- **Detail circle**: tombol **Bagikan link** (share sheet bila ada, kalau tidak salin ke clipboard + toast) dengan peringatan "siapa pun yang punya link bisa melihat dan mengubah circle ini"; tombol refresh dengan keterangan "Diperbarui HH:mm"; **avatar presence** (tumpukan avatar berinisial + "N orang melihat", daftar nama saat di-hover/ketuk, nama sendiri bertanda "(Kamu)").
- **Status**: memuat (spinner); tidak ditemukan ("Circle tidak ditemukan atau sudah dihapus" + keluarkan dari daftar); gagal memuat (+ coba lagi); data usang.
- Dark mode, toast, animasi, tab geser tidak berubah.

## Rate limit dan kuota (`supabase/migrations/0002_rate_limits.sql`)

Karena akses hanya lewat RPC dengan anon key publik, penyalahgunaan dibatasi di dalam fungsi, tanpa infrastruktur tambahan.

- **Penghitung**: tabel `impas_private.rate_hits(bucket, window_start, hits)` (RLS aktif, tanpa hak untuk anon) dan fungsi `impas_private.hit(bucket, window, limit)` berjendela tetap. Bila terlampaui, melempar `rate_limited: Terlalu banyak permintaan, coba lagi sebentar`. Karena error me-rollback transaksi, panggilan yang ditolak atau tidak valid tidak menambah hitungan. Baris lama (>2 hari) dibersihkan secara acak (sekitar 1% panggilan), tanpa pg_cron.
- **`create_circle`** (satu-satunya fungsi tanpa token): 30/jam dan 100/hari per IP, serta pemutus global 500 circle baru/jam.
- **Penulisan**: `impas_private.circle_for_write(token)` memvalidasi token lalu menghitung 120 penulisan/menit per circle; dipakai semua fungsi yang mengubah data.
- **Kuota per circle**: 50 anggota, 5000 catatan aktif (pesan `invalid: Circle sudah mencapai batas ...`). Panjang nama dibatasi (circle 80, anggota 40 karakter).
- **Pembacaan** (`get_circle`, `list_circles`, polling) sengaja tidak dibatasi di database, karena itu menuntut tulis penghitung di setiap baca; batas platform Supabase yang melindungi sisi baca.
- **Identitas IP** (`impas_private.client_key()`), hasil uji header pada project: `cf-connecting-ip` tidak bisa dipalsukan (permintaan klien yang membawanya ditolak 403), `sb-forwarded-for` ditimpa, sedangkan `x-forwarded-for` memuat nilai klien di **depan** dan IP asli di **belakang**. Urutan pakai: `cf-connecting-ip`, `sb-forwarded-for`, elemen terakhir `x-forwarded-for`; tidak pernah elemen pertama. IP di-hash sebelum menjadi nama bucket.
- **Error**: "tidak ditemukan" kini memakai errcode `PT404` (HTTP 404). Klien memetakan `rate_limited:` ke `ApiError` berkode `rate_limited`.
- **Keterbatasan**: pengguna di balik satu NAT berbagi jatah IP (batas dibuat longgar). Penghitung jendela tetap mengizinkan lonjakan di batas jendela. Batas per IP dan global belum diuji pada Supabase asli (butuh puluhan pembuatan circle); logikanya diuji di `memoryApi`.

## Pengujian

- **Tes kontrak** `CircleApi`: buat/ambil circle, token salah, anggota, catatan, validasi, soft delete (item hilang dari hasil), token admin. Dijalankan selalu terhadap `memoryApi`, dan opsional terhadap Supabase asli (aktif hanya bila env tersedia; membuat circle uji lalu menghapusnya dengan soft delete). Menjalankannya pada project pengguna butuh persetujuan.
- **Tes komponen** memakai `memoryApi` dan kanal Realtime palsu yang disuntikkan lewat provider.
- **Polling dan sinyal**: fake timers untuk interval 30 detik, refetch saat fokus, refetch saat broadcast, dan data lama dipertahankan saat gagal.
- **Presence**: jumlah orang, dedup dua tab per perangkat, penandaan "(Kamu)".
- Tes unit untuk `devices.ts`, parsing route, dan pembuat nama acak. Tes `storage.ts` lama dihapus.

## Di luar cakupan v1

Akun atau identitas pencatat, layar pulihkan, Realtime berbasis perubahan tabel (Postgres Changes), antrean tulis saat offline, migrasi data lokal lama, ganti nama presence.
