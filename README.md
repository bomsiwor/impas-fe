# Impas

Catat hutang di circle pertemanan, lalu "impaskan": saldo bersih tiap orang dihitung dan
diubah menjadi urutan pembayaran minimum (two pointers, paling banyak n−1 transfer).

Data disimpan lokal di `localStorage` (tanpa backend/login).

## Perintah

```bash
bun install
bun dev        # jalankan dev server
bun run test   # vitest
bun run build  # typecheck + build produksi
bun run lint
```

Desain lengkap: `docs/superpowers/specs/2026-12-27-impas-design.md`.
