create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.app_group_config (
  id int primary key default 1,
  group_code text not null default 'CHANGE_ME_GROUP_CODE',
  constraint single_row check (id = 1)
);

insert into private.app_group_config (id, group_code)
values (1, 'CHANGE_ME_GROUP_CODE')
on conflict (id) do nothing;

create or replace function private.enforce_group_invite_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected_code text;
  supplied_code text;
begin
  select group_code into expected_code from private.app_group_config where id = 1;
  supplied_code := coalesce(new.raw_user_meta_data->>'group_code', '');
  if expected_code is not null and expected_code <> '' and supplied_code <> expected_code then
    raise exception 'MA_NHOM_KHONG_HOP_LE: Ma nhom noi bo khong dung.';
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_group_invite_code() from public, anon, authenticated;

drop trigger if exists check_group_code_before_signup on auth.users;
create trigger check_group_code_before_signup
  before insert on auth.users
  for each row execute function private.enforce_group_invite_code();

create table if not exists public.user_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_snapshots enable row level security;

revoke all on public.user_snapshots from anon;
grant select, insert, update on public.user_snapshots to authenticated;

drop policy if exists "Users read own snapshot" on public.user_snapshots;
create policy "Users read own snapshot"
  on public.user_snapshots for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users insert own snapshot" on public.user_snapshots;
create policy "Users insert own snapshot"
  on public.user_snapshots for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own snapshot" on public.user_snapshots;
create policy "Users update own snapshot"
  on public.user_snapshots for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
