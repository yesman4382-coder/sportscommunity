create table public.profiles(id uuid primary key references auth.users on delete cascade,
 nickname text not null, created_at timestamptz default now());
alter table public.profiles enable row level security;
create policy "누구나 조회" on public.profiles for select using (true);
create policy "본인만 수정" on public.profiles for update using (auth.uid()=id);
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.profiles(id,nickname) values(new.id,coalesce(new.raw_user_meta_data->>'nickname','팬'));return new;end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
