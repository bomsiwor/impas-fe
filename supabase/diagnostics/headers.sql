-- DIAGNOSTIK SEMENTARA: melihat header yang diterima database dari PostgREST.
-- Dipakai satu kali untuk memilih header IP yang benar bagi rate limiter, lalu dihapus
-- oleh migrasi 0002 (drop function public.impas_debug_headers).
-- Fungsi ini hanya mengembalikan header dari permintaan si pemanggil sendiri.

create or replace function public.impas_debug_headers()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb
$$;

grant execute on function public.impas_debug_headers() to anon, authenticated;
