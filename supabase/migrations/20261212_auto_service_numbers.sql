-- Automatic 4-digit promotion service numbers and separate reviewer discipline notes.
create sequence if not exists public.promotion_service_number_seq
  as bigint start with 1 increment by 1 minvalue 1 maxvalue 9999 no cycle;

do $$
declare max_existing bigint;
begin
  select coalesce(max(service_number::bigint), 0) into max_existing
  from public.promotion_applications
  where service_number ~ '^[0-9]{4}$';
  if max_existing > 0 then
    perform setval('public.promotion_service_number_seq', max_existing, true);
  end if;
end $$;

create unique index if not exists uq_promotion_applications_service_number
  on public.promotion_applications(service_number)
  where service_number ~ '^[0-9]{4}$';

alter table public.promotion_applications
  add column if not exists discipline_review_notes text not null default '';

-- Old commander-entered values are not valid personnel-review scores for active cases.
update public.promotion_applications
set commander_opinion_score = null
where status in ('STAGE1_SUBMITTED', 'STAGE1_REVIEWING');

create or replace function public.next_promotion_service_number()
returns text language plpgsql security definer set search_path = public
as $$
declare next_number bigint;
begin
  next_number := nextval('public.promotion_service_number_seq');
  return lpad(next_number::text, 4, '0');
end;
$$;

revoke all on function public.next_promotion_service_number() from public, anon, authenticated;
grant execute on function public.next_promotion_service_number() to service_role;
