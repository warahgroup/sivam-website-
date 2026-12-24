-- Sivam bills: paste all of this into Supabase > SQL Editor and press Run. Safe to run again.
-- Each signed-in person can reach only their own rows. Visitors who are not signed in can reach nothing.

create table if not exists public.bills (
  user_id    uuid    not null default auth.uid() references auth.users (id) on delete restrict,
  id         text    not null,
  data       jsonb   not null,
  updated_at bigint  not null,
  bill_no    text generated always as (data ->> 'no') stored,
  customer   text generated always as (data ->> 'to') stored,
  primary key (user_id, id)
);

alter table public.bills enable row level security;
alter table public.bills force row level security;

revoke all on table public.bills from public, anon, authenticated;
grant select, insert, update on table public.bills to authenticated; -- no delete: a deleted bill is only marked

drop policy if exists "own bills: read" on public.bills;
drop policy if exists "own bills: add" on public.bills;
drop policy if exists "own bills: change" on public.bills;
create policy "own bills: read" on public.bills for select to authenticated using ((select auth.uid()) = user_id);
create policy "own bills: add" on public.bills for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own bills: change" on public.bills for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';
