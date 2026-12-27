# Impas — Desain

> **Diperbarui:** bagian penyimpanan ("lokal saja") digantikan oleh [spec Supabase](./2026-12-27-impas-supabase-design.md). Model catatan, alur hitung, dan UI di bawah tetap berlaku.

Aplikasi web untuk mencatat dan menyederhanakan (debt simplification) hutang dalam sebuah circle pertemanan. Hasil akhirnya adalah urutan pembayaran minimum: "siapa bayar siapa, berapa".

## Keputusan

- **Nama**: Impas.
- **Pencatat**: semua anggota bebas mencatat, tanpa konfirmasi. Keterangan wajib.
- **Penyimpanan**: lokal (`localStorage`), tanpa backend dan login. Tidak ada ekspor/impor.
- **Jenis catatan**: hutang langsung (A → B) dan patungan.
- **Patungan**: dibagi rata, untuk seluruh atau sebagian anggota. Pembayar boleh ikut atau tidak.
- **Uang**: integer Rupiah, tanpa desimal. Sisa pembagian dibebankan ke pembayar.
- **Visualisasi**: Neraca Bar (diverging bar) untuk saldo bersih.
- **Output utama**: tabel "Permutasi Bayar Hutang" (Dari, Ke, Nominal) hasil two pointers.
- **Rencana tidak dikunci**: selalu dihitung ulang dari catatan.

## Istilah

| Konsep | Istilah |
|---|---|
| Kelompok | Circle |
| Orang | Anggota |
| Satu entri | Catatan (hutang / patungan / pelunasan) |
| Saldo bersih | Saldo (+ dipiutangi, − berhutang) |
| Hasil perhitungan | Permutasi Bayar Hutang |

## Model data

- **Circle**: `id`, `nama`, `anggota[]` (`id`, `nama`).
- **Catatan**:
  - Hutang: `dari`, `ke`, `jumlah`, `keterangan`, `tanggal`.
  - Patungan: `pembayar`, `total`, `peserta[]`, `keterangan`, `tanggal`.
- Patungan disimpan apa adanya; pembagian dihitung saat saldo dihitung, jadi edit catatan otomatis mengubah hasil.
- Pelunasan = catatan hutang berarah sebaliknya dengan keterangan "Pelunasan". Tidak ada status lunas terpisah.
- Penyimpanan per circle di `localStorage`, dengan nomor versi skema.

## Alur hitung (`src/lib/ledger.ts`, fungsi murni)

1. `computeBalances(catatan)`: hutang `dari` −jumlah, `ke` +jumlah; patungan pembayar +total, tiap peserta −bagian. Total saldo selalu 0.
2. `settle(balances)`: pisahkan debitur dan kreditur, masing-masing diurutkan menurut besar saldo (seri diurutkan menurut nama, agar deterministik). Two pointers `i` (debitur terbesar) dan `j` (kreditur terbesar): bayar `min(|saldo i|, saldo j)`, catat satu baris, geser pointer yang saldonya habis.
3. Hasil: daftar `{dari, ke, nominal}`, paling banyak n−1 baris. (Jumlah transfer yang benar-benar minimum bersifat NP-hard; greedy dinilai cukup.)

`src/lib/money.ts`: format Rupiah, pembagian rata dengan sisa ke pembayar.

## Membayar hutang

Tiap baris Permutasi punya tombol **Bayar**. Dialog terisi nominal penuh baris, boleh diubah (cicilan), dengan keterangan. Menyimpan membuat catatan hutang berarah sebaliknya. Pelunasan yang salah dibatalkan dengan menghapus catatannya. Karena rencana dihitung ulang, baris lain bisa berubah urutan setelah cicilan sebagian; ini diterima.

## Layar

1. **Daftar circle**: buat dan pilih circle.
2. **Detail circle** (satu halaman): Neraca Bar (urut saldo terendah → tertinggi), tabel Permutasi Bayar Hutang, Riwayat catatan (edit/hapus), tombol Tambah catatan (tab Hutang dan Patungan).
3. **Anggota**: tambah/ubah nama; anggota yang sudah punya catatan tidak bisa dihapus.

## Struktur kode

- `src/lib/ledger.ts`, `src/lib/money.ts`, `src/lib/storage.ts`
- `src/store/`: state circle (React context/hook, tanpa library tambahan)
- `src/components/`: `BalanceBars`, `SettlementTable`, `PayDialog`, `EntryForm`, `EntryList`, `MemberManager`
- Tailwind v4, font Plus Jakarta Sans.

## Validasi dan error

- Jumlah bilangan bulat > 0; `dari` ≠ `ke`; patungan minimal 1 peserta; keterangan wajib.
- `localStorage` rusak atau penuh: tampilkan pesan, jangan menimpa data lama.

## Pengujian

- Vitest untuk `ledger.ts` dan `money.ts`: total saldo 0; kasus bintang (semua → satu kreditur); siklus A→B→C→A menjadi impas; patungan sebagian peserta; sisa pembagian Rupiah; jumlah transfer ≤ n−1; membayar sesuai baris rencana mengurangi saldo yang benar.
- Uji komponen hanya untuk alur utama (tambah catatan → tabel berubah).

## Di luar cakupan v1

Backend/akun, konfirmasi catatan, sinkronisasi multi-perangkat, ekspor/impor, nominal custom atau bobot pada patungan, penguncian rencana.
