-- Impas: rate limiting dan kuota, dihitung di dalam fungsi RPC (tanpa infrastruktur tambahan).
--
-- Batas (ubah angkanya di fungsi terkait, dan samakan dengan DEFAULT_LIMITS di src/lib/api/memoryApi.ts):
--   pembuatan circle : 30 per jam per IP, 100 per hari per IP, 500 per jam untuk seluruh project
--   penulisan        : 120 per menit per circle
--   kuota per circle : 50 anggota, 5000 catatan aktif
-- Pembacaan (get_circle/list_circles) sengaja TIDAK dibatasi di database: itu berarti menulis
-- penghitung di setiap pembacaan. Batas platform Supabase yang melindungi sisi baca.
--
-- Catatan desain: penghitung di-increment di dalam transaksi RPC. Jika RPC melempar error
-- (validasi gagal atau rate_limited), transaksi di-rollback sehingga hit itu tidak dihitung.
-- Akibatnya yang dihitung hanya operasi yang benar-benar menulis data.

-- Diagnostik dari langkah sebelumnya tidak diperlukan lagi.
drop function if exists public.impas_debug_headers();

-- ---------------------------------------------------------------------------
-- Penghitung
-- ---------------------------------------------------------------------------

create table impas_private.rate_hits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null,
  primary key (bucket, window_start)
);
alter table impas_private.rate_hits enable row level security;
revoke all on impas_private.rate_hits from public, anon, authenticated;

-- Kunci pemanggil (di-hash) dari header yang tidak bisa dipalsukan klien:
--   cf-connecting-ip  : diisi Cloudflare; permintaan yang membawanya dari klien ditolak (403)
--   sb-forwarded-for  : ditimpa Supabase
--   elemen TERAKHIR x-forwarded-for : elemen pertama bisa dipalsukan klien, yang terakhir tidak
create function impas_private.client_key()
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_headers jsonb;
  v_ip text;
begin
  begin
    v_headers := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  exception when others then
    v_headers := '{}'::jsonb;
  end;
  v_ip := nullif(btrim(v_headers ->> 'cf-connecting-ip'), '');
  if v_ip is null then
    v_ip := nullif(btrim(v_headers ->> 'sb-forwarded-for'), '');
  end if;
  if v_ip is null then
    v_ip := nullif(btrim(split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', -1)), '');
  end if;
  return impas_private.hash_token(coalesce(v_ip, 'unknown'));
end
$$;

-- Jendela tetap. Melempar rate_limited bila `p_limit` terlampaui.
create function impas_private.hit(p_bucket text, p_window_seconds integer, p_limit integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_start timestamptz;
  v_hits integer;
begin
  v_start := to_timestamp((floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds)::double precision);

  insert into impas_private.rate_hits as r (bucket, window_start, hits)
  values (p_bucket, v_start, 1)
  on conflict (bucket, window_start) do update set hits = r.hits + 1
  returning r.hits into v_hits;

  if v_hits > p_limit then
    raise exception 'rate_limited: Terlalu banyak permintaan, coba lagi sebentar';
  end if;

  -- Pembersihan oportunistik (tanpa pg_cron): sesekali buang jendela lama.
  if random() < 0.01 then
    delete from impas_private.rate_hits where window_start < now() - interval '2 days';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Pengecekan token: "tidak ditemukan" kini HTTP 404 (kode kustom PostgREST PT404)
-- ---------------------------------------------------------------------------

create or replace function impas_private.circle_by_token(p_token text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select id into v_id
  from public.circles
  where access_token_hash = impas_private.hash_token(p_token)
    and deleted_at is null;
  if v_id is null then
    raise exception 'not_found' using errcode = 'PT404';
  end if;
  return v_id;
end
$$;

-- Token valid + batas penulisan per circle. Dipakai semua fungsi yang mengubah data circle.
create function impas_private.circle_for_write(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle uuid := impas_private.circle_by_token(p_token);
begin
  perform impas_private.hit('w:' || v_circle::text, 60, 120);
  return v_circle;
end
$$;

-- ---------------------------------------------------------------------------
-- write_entry: sama seperti 0001, ditambah kuota 5000 catatan aktif per circle
-- ---------------------------------------------------------------------------

create or replace function impas_private.write_entry(p_circle uuid, p_entry_id uuid, p_draft jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text := p_draft ->> 'type';
  v_note text := btrim(coalesce(p_draft ->> 'note', ''));
  v_date date;
  v_pay boolean := coalesce((p_draft ->> 'isPayment')::boolean, false);
  v_num numeric;
  v_from uuid;
  v_to uuid;
  v_payer uuid;
  v_parts uuid[];
  v_ids uuid[];
begin
  if v_note = '' then
    raise exception 'invalid: Keterangan wajib diisi';
  end if;
  if coalesce(p_draft ->> 'date', '') = '' then
    raise exception 'invalid: Tanggal wajib diisi';
  end if;
  v_date := (p_draft ->> 'date')::date;

  select coalesce(array_agg(id), '{}') into v_ids
  from public.members
  where circle_id = p_circle and deleted_at is null;

  if v_type = 'debt' then
    v_num := (p_draft ->> 'amount')::numeric;
    if v_num is null or v_num <= 0 or v_num <> trunc(v_num) then
      raise exception 'invalid: Jumlah harus bilangan bulat lebih dari 0';
    end if;
    v_from := (p_draft ->> 'from')::uuid;
    v_to := (p_draft ->> 'to')::uuid;
    if v_from is null or v_to is null or not (v_from = any (v_ids)) or not (v_to = any (v_ids)) then
      raise exception 'invalid: Pilih peminjam dan pemberi pinjaman';
    end if;
    if v_from = v_to then
      raise exception 'invalid: Peminjam dan pemberi pinjaman harus berbeda';
    end if;

    if p_entry_id is null then
      if (select count(*) from public.entries where circle_id = p_circle and deleted_at is null) >= 5000 then
        raise exception 'invalid: Circle sudah mencapai batas 5000 catatan';
      end if;
      insert into public.entries (circle_id, type, from_member, to_member, amount, is_payment, note, entry_date)
      values (p_circle, 'debt', v_from, v_to, v_num::bigint, v_pay, v_note, v_date);
    else
      update public.entries
      set type = 'debt', from_member = v_from, to_member = v_to, amount = v_num::bigint,
          is_payment = v_pay, payer = null, total = null, participants = null,
          note = v_note, entry_date = v_date, updated_at = now()
      where id = p_entry_id and circle_id = p_circle and deleted_at is null;
    end if;

  elsif v_type = 'split' then
    v_num := (p_draft ->> 'total')::numeric;
    if v_num is null or v_num <= 0 or v_num <> trunc(v_num) then
      raise exception 'invalid: Total harus bilangan bulat lebih dari 0';
    end if;
    v_payer := (p_draft ->> 'payer')::uuid;
    if v_payer is null or not (v_payer = any (v_ids)) then
      raise exception 'invalid: Pilih siapa yang membayar';
    end if;
    select coalesce(array_agg(value::uuid), '{}') into v_parts
    from jsonb_array_elements_text(coalesce(p_draft -> 'participants', '[]'::jsonb));
    if cardinality(v_parts) < 1 then
      raise exception 'invalid: Pilih minimal 1 peserta';
    end if;
    if (select count(distinct p) from unnest(v_parts) p) <> cardinality(v_parts) then
      raise exception 'invalid: Peserta tidak boleh duplikat';
    end if;
    if exists (select 1 from unnest(v_parts) p where not (p = any (v_ids))) then
      raise exception 'invalid: Ada peserta yang bukan anggota circle';
    end if;

    if p_entry_id is null then
      if (select count(*) from public.entries where circle_id = p_circle and deleted_at is null) >= 5000 then
        raise exception 'invalid: Circle sudah mencapai batas 5000 catatan';
      end if;
      insert into public.entries (circle_id, type, payer, total, participants, note, entry_date)
      values (p_circle, 'split', v_payer, v_num::bigint, v_parts, v_note, v_date);
    else
      update public.entries
      set type = 'split', payer = v_payer, total = v_num::bigint, participants = v_parts,
          from_member = null, to_member = null, amount = null, is_payment = false,
          note = v_note, entry_date = v_date, updated_at = now()
      where id = p_entry_id and circle_id = p_circle and deleted_at is null;
    end if;

  else
    raise exception 'invalid: Jenis catatan tidak dikenal';
  end if;

exception
  when invalid_text_representation or invalid_datetime_format or datetime_field_overflow
       or numeric_value_out_of_range then
    raise exception 'invalid: Data tidak valid';
end
$$;

-- ---------------------------------------------------------------------------
-- Fungsi publik yang diperbarui (tanda tangan sama, hak eksekusi tetap)
-- ---------------------------------------------------------------------------

create or replace function public.create_circle(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_access text := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
  v_admin text := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
  v_key text := impas_private.client_key();
  v_id uuid;
begin
  if v_name = '' then
    raise exception 'invalid: Nama circle wajib diisi';
  end if;
  if char_length(v_name) > 80 then
    raise exception 'invalid: Nama circle terlalu panjang';
  end if;

  -- Satu-satunya fungsi tanpa token: sasaran spam utama.
  perform impas_private.hit('c:ip:h:' || v_key, 3600, 30);
  perform impas_private.hit('c:ip:d:' || v_key, 86400, 100);
  perform impas_private.hit('c:all:h', 3600, 500); -- pemutus global bila serangan datang dari banyak IP

  insert into public.circles (name, access_token_hash, admin_token_hash)
  values (v_name, impas_private.hash_token(v_access), impas_private.hash_token(v_admin))
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'accessToken', v_access, 'adminToken', v_admin);
end
$$;

create or replace function public.add_member(p_token text, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle uuid := impas_private.circle_for_write(p_token);
  v_name text := btrim(coalesce(p_name, ''));
begin
  if v_name = '' then
    raise exception 'invalid: Nama anggota wajib diisi';
  end if;
  if char_length(v_name) > 40 then
    raise exception 'invalid: Nama anggota terlalu panjang';
  end if;
  if (select count(*) from public.members where circle_id = v_circle and deleted_at is null) >= 50 then
    raise exception 'invalid: Circle sudah mencapai batas 50 anggota';
  end if;
  insert into public.members (circle_id, name) values (v_circle, v_name);
  return impas_private.snapshot(v_circle);
exception
  when unique_violation then
    raise exception 'invalid: Nama anggota sudah ada';
end
$$;

create or replace function public.rename_member(p_token text, p_member_id uuid, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle uuid := impas_private.circle_for_write(p_token);
  v_name text := btrim(coalesce(p_name, ''));
begin
  if v_name = '' then
    raise exception 'invalid: Nama anggota wajib diisi';
  end if;
  if char_length(v_name) > 40 then
    raise exception 'invalid: Nama anggota terlalu panjang';
  end if;
  update public.members set name = v_name
  where id = p_member_id and circle_id = v_circle and deleted_at is null;
  if not found then
    raise exception 'invalid: Anggota tidak ditemukan';
  end if;
  return impas_private.snapshot(v_circle);
exception
  when unique_violation then
    raise exception 'invalid: Nama anggota sudah ada';
end
$$;

create or replace function public.remove_member(p_token text, p_member_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle uuid := impas_private.circle_for_write(p_token);
begin
  if not exists (
    select 1 from public.members where id = p_member_id and circle_id = v_circle and deleted_at is null
  ) then
    raise exception 'invalid: Anggota tidak ditemukan';
  end if;
  if exists (
    select 1 from public.entries e
    where e.circle_id = v_circle and e.deleted_at is null
      and (e.from_member = p_member_id or e.to_member = p_member_id or e.payer = p_member_id
           or p_member_id = any (e.participants))
  ) then
    raise exception 'invalid: Anggota sudah punya catatan, tidak bisa dihapus';
  end if;
  update public.members set deleted_at = now() where id = p_member_id;
  return impas_private.snapshot(v_circle);
end
$$;

create or replace function public.add_entry(p_token text, p_draft jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle uuid := impas_private.circle_for_write(p_token);
begin
  perform impas_private.write_entry(v_circle, null, p_draft);
  return impas_private.snapshot(v_circle);
end
$$;

create or replace function public.update_entry(p_token text, p_entry_id uuid, p_draft jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle uuid := impas_private.circle_for_write(p_token);
begin
  if not exists (
    select 1 from public.entries where id = p_entry_id and circle_id = v_circle and deleted_at is null
  ) then
    raise exception 'invalid: Catatan tidak ditemukan';
  end if;
  perform impas_private.write_entry(v_circle, p_entry_id, p_draft);
  return impas_private.snapshot(v_circle);
end
$$;

create or replace function public.remove_entry(p_token text, p_entry_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle uuid := impas_private.circle_for_write(p_token);
begin
  update public.entries set deleted_at = now(), updated_at = now()
  where id = p_entry_id and circle_id = v_circle and deleted_at is null;
  if not found then
    raise exception 'invalid: Catatan tidak ditemukan';
  end if;
  return impas_private.snapshot(v_circle);
end
$$;

create or replace function public.delete_circle(p_admin_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.circles set deleted_at = now()
  where admin_token_hash = impas_private.hash_token(p_admin_token) and deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'PT404';
  end if;
end
$$;
