-- Single-owner installation. Abort unless the only account matches its profile.
-- Rollback before use: drop the monthly table, then the two private objects
-- and their schema. After use preserve all records and revoke client grants first.
create schema oikos_private;
revoke all on schema oikos_private from public, anon, authenticated;
grant usage on schema oikos_private to authenticated;
create table oikos_private.owner_account (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete restrict
);
revoke all on oikos_private.owner_account from public, anon, authenticated;
do $$
begin
  insert into oikos_private.owner_account(user_id)
    select u.id from auth.users u join public.profiles p on u.id=p.user_id
    where (select count(*) from auth.users)=1 and u.email_confirmed_at is not null
      and not u.is_anonymous and u.deleted_at is null;
  if not found then raise exception 'Unique verified owner required'; end if;
end $$;
alter table oikos_private.owner_account enable row level security;
grant select(user_id) on oikos_private.owner_account to authenticated;
create policy own_identity on oikos_private.owner_account for select to authenticated
  using(user_id=(select auth.uid()));

create table public.oikos_monthly (
  user_id uuid not null default auth.uid() references oikos_private.owner_account(user_id),
  period date not null check (extract(day from period)=1 and period between date '1900-01-01' and date '9999-12-01'),
  reserve bigint not null check(reserve between 0 and 1000000000000),
  other bigint not null check(other between 0 and 1000000000000),
  debt bigint not null check(debt between 0 and 1000000000000),
  income bigint not null check(income between 0 and 1000000000000),
  expenses bigint not null check(expenses between 0 and 1000000000000),
  goal bigint check(goal between 1 and 1000000000000),
  revision uuid not null default gen_random_uuid(),
  primary key(user_id,period)
);
alter table public.oikos_monthly enable row level security;
revoke all on public.oikos_monthly from public, anon, authenticated;
grant select,insert(period,reserve,other,debt,income,expenses,goal),
  update(reserve,other,debt,income,expenses,goal) on public.oikos_monthly to authenticated;
create policy personal_months on public.oikos_monthly for all to authenticated
  using(user_id=(select auth.uid()) and user_id in (select user_id from oikos_private.owner_account))
  with check(user_id=(select auth.uid()) and user_id in (select user_id from oikos_private.owner_account));
create function oikos_private.bump_revision() returns trigger language plpgsql set search_path='' as $$
begin
  new.revision := gen_random_uuid();
  return new;
end $$;
revoke all on function oikos_private.bump_revision() from public, anon, authenticated;
create trigger monthly_revision before update on public.oikos_monthly
  for each row execute function oikos_private.bump_revision();
