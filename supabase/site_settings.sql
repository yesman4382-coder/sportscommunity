-- 메인(히어로) 사진 업로드용 설정
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 하세요. 여러 번 실행해도 안전합니다.
-- 맨 아래 '관리자 등록'의 이메일은 반드시 본인 이메일로 바꿔서 실행하세요.

-- 1) 관리자 목록
create table if not exists public.admins(
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz default now());
alter table public.admins enable row level security;
drop policy if exists "본인 관리자 여부 조회" on public.admins;
create policy "본인 관리자 여부 조회" on public.admins for select using (auth.uid()=user_id);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.admins where user_id=auth.uid())
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- 2) 사이트 설정 (key='hero' 에 메인 사진 정보 저장)
create table if not exists public.site_settings(
  key text primary key,
  value jsonb not null,
  updated_at timestamptz default now(),
  updated_by uuid references auth.users on delete set null);
alter table public.site_settings enable row level security;
drop policy if exists "누구나 조회" on public.site_settings;
drop policy if exists "관리자 추가" on public.site_settings;
drop policy if exists "관리자 수정" on public.site_settings;
create policy "누구나 조회" on public.site_settings for select using (true);
create policy "관리자 추가" on public.site_settings for insert with check (public.is_admin());
create policy "관리자 수정" on public.site_settings for update using (public.is_admin()) with check (public.is_admin());

-- 테이블 접근 권한 (새 Supabase 프로젝트는 새 테이블에 자동으로 권한을 주지 않음)
grant select on public.site_settings to anon, authenticated;
grant insert, update on public.site_settings to authenticated;
grant select on public.admins to authenticated;

-- 3) 사진 저장소 (공개 읽기, 관리자만 업로드/삭제, 10MB 이하)
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('site-images','site-images',true,10485760,array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;
drop policy if exists "사이트 이미지 관리자 조회" on storage.objects;
drop policy if exists "사이트 이미지 관리자 업로드" on storage.objects;
drop policy if exists "사이트 이미지 관리자 삭제" on storage.objects;
create policy "사이트 이미지 관리자 조회" on storage.objects for select to authenticated using (bucket_id='site-images' and public.is_admin());
create policy "사이트 이미지 관리자 업로드" on storage.objects for insert to authenticated with check (bucket_id='site-images' and public.is_admin());
create policy "사이트 이미지 관리자 삭제" on storage.objects for delete to authenticated using (bucket_id='site-images' and public.is_admin());

-- 4) 관리자 등록: 아래 이메일을 사이트에 가입한 본인 이메일로 바꾸세요
insert into public.admins(user_id)
select id from auth.users where email='관리자_이메일@example.com'
on conflict do nothing;

-- 확인: 아래 결과에 본인 이메일이 보이면 성공
select u.email from public.admins a join auth.users u on u.id=a.user_id;
