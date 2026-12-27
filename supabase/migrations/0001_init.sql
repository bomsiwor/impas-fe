-- Impas: circle pertemanan diakses lewat link rahasia (tanpa akun).
-- Tabel terkunci total; klien hanya boleh memanggil fungsi RPC di bawah, yang mewajibkan token.
-- Semua penghapusan adalah soft delete (kolom deleted_at).

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------------

create table public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  access_token_hash text not null unique,
  admin_token_hash text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Nama unik per circle (tanpa membedakan huruf besar-kecil), hanya untuk yang belum dihapus.
create unique index members_unique_name
  on public.members (circle_id, lower(name))
  where deleted_at is null;

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id),
  type text not null check (type in ('debt', 'split')),
  from_member uuid references public.members (id),
  to_member uuid references public.members (id),
  amount bigint,
  is_payment boolean not null default false,
  payer uuid references public.members (id),
  total bigint,
  participants uuid[],
  note text not null check (char_length(btrim(note)) between 1 and 200),
  entry_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint entries_shape check (
    (
      type = 'debt'
      and from_member is not null and to_member is not null and from_member <> to_member
      and amount > 0
      and payer is null and total is null and participants is null
    ) or (
      type = 'split'
      and payer is not null and total > 0
      and participants is not null and cardinality(participants) >= 1
      and from_member is null and to_member is null and amount is null
      and is_payment = false
    )
  )
);

create index entries_circle_idx on public.entries (circle_id) where deleted_at is null;
create index members_circle_idx on public.members (circle_id) where deleted_at is null;

-- RLS aktif tanpa policy + semua hak dicabut: tidak ada akses langsung dari klien.
alter table public.circles enable row level security;
alter table public.members enable row level security;
alter table public.entries enable row level security;
revoke all on public.circles, public.members, public.entries from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Fungsi internal (schema tidak diekspos ke API)
-- ---------------------------------------------------------------------------

create schema if not exists impas_private;
revoke all on schema impas_private from public;

create function impas_private.hash_token(p_token text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
$$;

-- Mengembalikan id circle untuk token akses yang valid, atau melempar not_found.
create function impas_private.circle_by_token(p_token text)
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
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return v_id;
end
$$;

-- Bentuk JSON sama persis dengan tipe Circle di klien.
create function impas_private.snapshot(p_circle uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', c.id,
    'name', c.name,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name) order by m.created_at, m.id)
      from public.members m
      where m.circle_id = c.id and m.deleted_at is null
    ), '[]'::jsonb),
    'entries', coalesce((
      select jsonb_agg(
        case when e.type = 'debt' then
          jsonb_strip_nulls(jsonb_build_object(
            'id', e.id, 'type', 'debt', 'from', e.from_member, 'to', e.to_member,
            'amount', e.amount,
            'isPayment', case when e.is_payment then true else null end,
            'note', e.note, 'date', e.entry_date
          ))
        else
          jsonb_build_object(
            'id', e.id, 'type', 'split', 'payer', e.payer, 'total', e.total,
            'participants', to_jsonb(e.participants),
            'note', e.note, 'date', e.entry_date
          )
        end
        order by e.created_at, e.id)
      from public.entries e
      where e.circle_id = c.id and e.deleted_at is null
    ), '[]'::jsonb)
  )
  from public.circles c
  where c.id = p_circle
$$;

-- Menyisipkan (p_entry_id null) atau mengubah catatan. Aturan sama dengan validateDraft di klien.
create function impas_private.write_entry(p_circle uuid, p_entry_id uuid, p_draft jsonb)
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
-- Fungsi publik (RPC)
-- ---------------------------------------------------------------------------

create function public.create_circle(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_access text := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
  v_admin text := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
  v_id uuid;
begin
  if v_name = '' then
    raise exception 'invalid: Nama circle wajib diisi';
  end if;
  if char_length(v_name) > 80 then
    raise exception 'invalid: Nama circle terlalu panjang';
  end if;
  insert into public.circles (name, access_token_hash, admin_token_hash)
  values (v_name, impas_private.hash_token(v_access), impas_private.hash_token(v_admin))
  returning id into v_id;
  -- Token hanya dikembalikan sekali di sini; yang disimpan hanya hash-nya.
  return jsonb_build_object('id', v_id, 'accessToken', v_access, 'adminToken', v_admin);
end
$$;

create function public.get_circle(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return impas_private.snapshot(impas_private.circle_by_token(p_token));
end
$$;

create function public.list_circles(p_tokens text[])
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(cardinality(p_tokens), 0) > 100 then
    raise exception 'invalid: Terlalu banyak circle';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'token', t.token,
      'id', c.id,
      'name', c.name,
      'memberCount', (select count(*) from public.members m where m.circle_id = c.id and m.deleted_at is null)
    ) order by t.ord)
    from unnest(coalesce(p_tokens, '{}')) with ordinality as t (token, ord)
    join public.circles c
      on c.access_token_hash = impas_private.hash_token(t.token) and c.deleted_at is null
  ), '[]'::jsonb);
end
$$;

create function public.add_member(p_token text, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle uuid := impas_private.circle_by_token(p_token);
  v_name text := btrim(coalesce(p_name, ''));
begin
  if v_name = '' then
    raise exception 'invalid: Nama anggota wajib diisi';
  end if;
  if char_length(v_name) > 40 then
    raise exception 'invalid: Nama anggota terlalu panjang';
  end if;
  insert into public.members (circle_id, name) values (v_circle, v_name);
  return impas_private.snapshot(v_circle);
exception
  when unique_violation then
    raise exception 'invalid: Nama anggota sudah ada';
end
$$;

create function public.rename_member(p_token text, p_member_id uuid, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle uuid := impas_private.circle_by_token(p_token);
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

create function public.remove_member(p_token text, p_member_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle uuid := impas_private.circle_by_token(p_token);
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

create function public.add_entry(p_token text, p_draft jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle uuid := impas_private.circle_by_token(p_token);
begin
  perform impas_private.write_entry(v_circle, null, p_draft);
  return impas_private.snapshot(v_circle);
end
$$;

create function public.update_entry(p_token text, p_entry_id uuid, p_draft jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle uuid := impas_private.circle_by_token(p_token);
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

create function public.remove_entry(p_token text, p_entry_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle uuid := impas_private.circle_by_token(p_token);
begin
  update public.entries set deleted_at = now(), updated_at = now()
  where id = p_entry_id and circle_id = v_circle and deleted_at is null;
  if not found then
    raise exception 'invalid: Catatan tidak ditemukan';
  end if;
  return impas_private.snapshot(v_circle);
end
$$;

create function public.delete_circle(p_admin_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.circles set deleted_at = now()
  where admin_token_hash = impas_private.hash_token(p_admin_token) and deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Hak eksekusi: hanya fungsi publik, hanya untuk anon/authenticated
-- ---------------------------------------------------------------------------

revoke all on function
  public.create_circle(text), public.get_circle(text), public.list_circles(text[]),
  public.add_member(text, text), public.rename_member(text, uuid, text), public.remove_member(text, uuid),
  public.add_entry(text, jsonb), public.update_entry(text, uuid, jsonb), public.remove_entry(text, uuid),
  public.delete_circle(text)
from public;

grant execute on function
  public.create_circle(text), public.get_circle(text), public.list_circles(text[]),
  public.add_member(text, text), public.rename_member(text, uuid, text), public.remove_member(text, uuid),
  public.add_entry(text, jsonb), public.update_entry(text, uuid, jsonb), public.remove_entry(text, uuid),
  public.delete_circle(text)
to anon, authenticated;
