-- Impas: ubah nama circle. Boleh dilakukan siapa pun yang punya link (sama seperti anggota dan catatan);
-- dihitung dalam batas penulisan per circle dari 0002.

create or replace function public.rename_circle(p_token text, p_name text)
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
    raise exception 'invalid: Nama circle wajib diisi';
  end if;
  if char_length(v_name) > 80 then
    raise exception 'invalid: Nama circle terlalu panjang';
  end if;
  update public.circles set name = v_name where id = v_circle;
  return impas_private.snapshot(v_circle);
end
$$;

grant execute on function public.rename_circle(text, text) to anon, authenticated;
