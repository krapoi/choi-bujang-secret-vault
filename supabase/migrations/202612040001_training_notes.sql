-- 학습용 가상 메모를 Supabase에 한 번 옮기는 SQL입니다.
-- owner_id는 이후 소유자 연결을 위한 nullable UUID이며 auth.users와 연결하지 않습니다.
begin;

create table if not exists public.training_notes (
  id text primary key,
  owner_id uuid,
  title text not null,
  content text not null,
  created_at timestamptz not null default now()
);

alter table public.training_notes enable row level security;

-- anon / authenticated 역할에는 테이블 접근 권한을 부여하지 않습니다.
revoke all privileges on table public.training_notes from anon, authenticated;

insert into public.training_notes (id, owner_id, title, content)
values
  ('sample-001', null, '과제', '실습용 가상 과제 기록'),
  ('sample-002', null, '포트폴리오', '실습용 가상 포트폴리오 기록'),
  ('sample-003', null, '아침 리추얼', '실습용 가상 리추얼 기록'),
  ('sample-004', null, '훈련 행정 자료', '실습용 가상 행정 기록')
on conflict (id) do update
set owner_id = excluded.owner_id,
    title = excluded.title,
    content = excluded.content;

commit;

-- 실행 결과 확인: owner_id가 nullable uuid인지 확인합니다.
select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name = 'training_notes'
  and column_name = 'owner_id';

-- 실행 결과가 true이면 RLS가 활성화된 상태입니다.
select c.relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'training_notes';
