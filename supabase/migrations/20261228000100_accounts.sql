-- Separate the temporary private board from profile data and future shared projects.
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(trim(display_name)) between 1 and 60)
);
create table public.private_boards (
 id uuid primary key references auth.users(id) on delete cascade,
 snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
 revision integer not null default 1 check (revision > 0)
);
alter table public.profiles enable row level security;
alter table public.private_boards enable row level security;
revoke all on public.profiles, public.private_boards from anon, authenticated, public;
grant select, insert, update on public.profiles, public.private_boards to authenticated;
create policy own_profile on public.profiles for all to authenticated
 using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy own_board on public.private_boards for all to authenticated
 using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
