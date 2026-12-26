-- 부대별 진급 신청자 관리번호 자동 발급
-- 예: 제2보병사단-0001, 제2보병사단-0002, 1기갑여단-0001

create table if not exists public.promotion_unit_sequences (
  unit_name text primary key,
  last_number integer not null default 0 check (last_number >= 0),
  updated_at timestamptz not null default now()
);

alter table public.promotion_unit_sequences enable row level security;
revoke all on public.promotion_unit_sequences from anon, authenticated, public;
grant all on public.promotion_unit_sequences to service_role;

create or replace function public.next_whitelist_cycle_name(p_unit_name text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_number integer;
begin
  if p_unit_name is null or length(trim(p_unit_name)) = 0 then
    raise exception '소속 부대가 지정되지 않았습니다.';
  end if;

  insert into public.promotion_unit_sequences as seq (unit_name, last_number, updated_at)
  select
    p_unit_name,
    coalesce(max((regexp_match(cycle_name, '-([0-9]+)$'))[1]::integer), 0) + 1,
    now()
  from public.promotion_whitelists
  where unit_name = p_unit_name
  on conflict (unit_name) do update
    set last_number = greatest(
      seq.last_number + 1,
      coalesce((
        select max((regexp_match(w.cycle_name, '-([0-9]+)$'))[1]::integer)
        from public.promotion_whitelists as w
        where w.unit_name = p_unit_name
      ), 0) + 1
    ),
    updated_at = now()
  returning last_number into v_number;

  return p_unit_name || '-' || lpad(v_number::text, 4, '0');
end;
$$;

revoke all on function public.next_whitelist_cycle_name(text) from public, anon, authenticated;
grant execute on function public.next_whitelist_cycle_name(text) to service_role;
