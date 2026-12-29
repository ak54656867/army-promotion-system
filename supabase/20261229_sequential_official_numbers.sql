-- 공식 문서번호 및 최종 인가번호 연도별 순차 발급
-- 기존 문서번호는 신청 생성 시각순, 인가번호는 최종 결재 시각순으로 재정렬한다.
-- 재실행 시에도 현재 순번을 보존하고, 신규 발급은 마지막 번호 다음부터 진행한다.

create table if not exists public.promotion_number_sequences (
  number_type text not null check (number_type in ('DOCUMENT', 'APPROVAL')),
  number_year integer not null check (number_year between 2000 and 9999),
  last_number integer not null default 0 check (last_number >= 0),
  updated_at timestamptz not null default now(),
  primary key (number_type, number_year)
);

alter table public.promotion_number_sequences enable row level security;
revoke all on public.promotion_number_sequences from public, anon, authenticated;
grant all on public.promotion_number_sequences to service_role;

-- 기존 문서번호의 유일 제약과 충돌하지 않도록 먼저 임시값으로 이동한다.
update public.promotion_applications
set document_number = 'MIGRATING-DOC-' || id::text
where document_number not like 'MIGRATING-DOC-%';

with ranked as (
  select
    id,
    extract(year from created_at at time zone 'Asia/Seoul')::integer as number_year,
    row_number() over (
      partition by extract(year from created_at at time zone 'Asia/Seoul')::integer
      order by created_at asc, id asc
    ) as sequence_number
  from public.promotion_applications
)
update public.promotion_applications as app
set document_number = 'ROKA-HR-' || ranked.number_year::text || '-' || lpad(ranked.sequence_number::text, 3, '0')
from ranked
where app.id = ranked.id;

-- 기존 인가번호도 승인/결재 시각순으로 재정렬한다.
update public.promotion_applications
set approval_serial = 'MIGRATING-APPROVAL-' || id::text
where approval_serial is not null
  and approval_serial not like 'MIGRATING-APPROVAL-%';

with ranked as (
  select
    id,
    extract(year from coalesce(final_decided_at, created_at) at time zone 'Asia/Seoul')::integer as number_year,
    row_number() over (
      partition by extract(year from coalesce(final_decided_at, created_at) at time zone 'Asia/Seoul')::integer
      order by coalesce(final_decided_at, created_at) asc, id asc
    ) as sequence_number
  from public.promotion_applications
  where approval_serial is not null
)
update public.promotion_applications as app
set approval_serial = '육본인사-' || ranked.number_year::text || '-' || lpad(ranked.sequence_number::text, 4, '0')
from ranked
where app.id = ranked.id;

-- 기존 데이터의 마지막 번호를 시퀀스 테이블에 반영한다.
insert into public.promotion_number_sequences (number_type, number_year, last_number, updated_at)
select 'DOCUMENT',
       extract(year from created_at at time zone 'Asia/Seoul')::integer,
       max(substring(document_number from '-([0-9]+)$')::integer),
       now()
from public.promotion_applications
where document_number ~ '^ROKA-HR-[0-9]{4}-[0-9]+$'
group by extract(year from created_at at time zone 'Asia/Seoul')::integer
on conflict (number_type, number_year) do update
set last_number = greatest(public.promotion_number_sequences.last_number, excluded.last_number),
    updated_at = now();

insert into public.promotion_number_sequences (number_type, number_year, last_number, updated_at)
select 'APPROVAL',
       extract(year from coalesce(final_decided_at, created_at) at time zone 'Asia/Seoul')::integer,
       max(substring(approval_serial from '-([0-9]+)$')::integer),
       now()
from public.promotion_applications
where approval_serial ~ '^육본인사-[0-9]{4}-[0-9]+$'
group by extract(year from coalesce(final_decided_at, created_at) at time zone 'Asia/Seoul')::integer
on conflict (number_type, number_year) do update
set last_number = greatest(public.promotion_number_sequences.last_number, excluded.last_number),
    updated_at = now();

create or replace function public.next_promotion_document_number(p_year integer default extract(year from timezone('Asia/Seoul', now()))::integer)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_number integer;
begin
  if p_year < 2000 or p_year > 9999 then
    raise exception '문서번호 연도가 올바르지 않습니다.';
  end if;

  insert into public.promotion_number_sequences as seq (number_type, number_year, last_number, updated_at)
  values ('DOCUMENT', p_year, 1, now())
  on conflict (number_type, number_year) do update
    set last_number = greatest(
      seq.last_number + 1,
      coalesce((
        select max(substring(app.document_number from '-([0-9]+)$')::integer)
        from public.promotion_applications as app
        where app.document_number ~ ('^ROKA-HR-' || p_year::text || '-[0-9]+$')
      ), 0) + 1
    ),
    updated_at = now()
  returning last_number into v_number;

  return 'ROKA-HR-' || p_year::text || '-' || lpad(v_number::text, 3, '0');
end;
$$;

create or replace function public.next_promotion_approval_serial(p_year integer default extract(year from timezone('Asia/Seoul', now()))::integer)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_number integer;
begin
  if p_year < 2000 or p_year > 9999 then
    raise exception '인가번호 연도가 올바르지 않습니다.';
  end if;

  insert into public.promotion_number_sequences as seq (number_type, number_year, last_number, updated_at)
  values ('APPROVAL', p_year, 1, now())
  on conflict (number_type, number_year) do update
    set last_number = greatest(
      seq.last_number + 1,
      coalesce((
        select max(substring(app.approval_serial from '-([0-9]+)$')::integer)
        from public.promotion_applications as app
        where app.approval_serial ~ ('^육본인사-' || p_year::text || '-[0-9]+$')
      ), 0) + 1
    ),
    updated_at = now()
  returning last_number into v_number;

  return '육본인사-' || p_year::text || '-' || lpad(v_number::text, 4, '0');
end;
$$;

revoke all on function public.next_promotion_document_number(integer) from public, anon, authenticated;
revoke all on function public.next_promotion_approval_serial(integer) from public, anon, authenticated;
grant execute on function public.next_promotion_document_number(integer) to service_role;
grant execute on function public.next_promotion_approval_serial(integer) to service_role;

-- 문서번호와 인가번호 중복 발급을 DB 차원에서도 차단한다.
create unique index if not exists uq_promotion_approval_serial
on public.promotion_applications (approval_serial)
where approval_serial is not null;
