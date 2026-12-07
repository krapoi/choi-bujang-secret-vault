-- 4단계 제작 3: public.notes 테이블의 RLS와 최소 권한.
-- 학습용 Supabase SQL Editor에서 학생이 검토한 뒤 직접 실행합니다.
-- 이 파일은 public.notes만 다룹니다. 다른 테이블·스키마는 건드리지 않습니다.
--
-- 결과:
--   anon          → 권한 없음
--   authenticated → SELECT·INSERT·UPDATE·DELETE만, 그리고 auth.uid() = owner_id인 행만
--   service_role  → 그대로 (앱 서버 함수용, RLS를 우회하므로 API의 소유자 검사가 따로 필요)

-- ===== 1. 적용 전 확인 (먼저 따로 실행해 결과를 적어 두세요) =====
-- select grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
--   from information_schema.role_table_grants
--  where table_schema = 'public' and table_name = 'notes'
--    and grantee in ('anon', 'authenticated')
--  group by grantee order by grantee;
--
-- select r.role, p.priv, has_table_privilege(r.role, 'public.notes', p.priv) as allowed
--   from (values ('anon'), ('authenticated')) as r(role)
--  cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'),
--                     ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) as p(priv)
--  order by r.role, p.priv;

-- ===== 2. 적용 =====
begin;

-- 기존 권한부터 모두 회수합니다.
revoke all on table public.notes from public, anon, authenticated;

-- 로그인 사용자에게 필요한 네 가지만 다시 줍니다. anon에는 아무것도 주지 않습니다.
grant select, insert, update, delete on table public.notes to authenticated;

-- RLS를 켭니다(이미 켜져 있어도 그대로 유지됩니다).
alter table public.notes enable row level security;

-- 같은 이름의 정책이 있으면 바꿔 끼울 수 있게 지우고 다시 만듭니다.
drop policy if exists notes_select_own on public.notes;
drop policy if exists notes_insert_own on public.notes;
drop policy if exists notes_update_own on public.notes;
drop policy if exists notes_delete_own on public.notes;

-- SELECT: 기존 행이 본인 것일 때만
create policy notes_select_own on public.notes
  for select to authenticated
  using ((select auth.uid()) = owner_id);

-- INSERT: 새 행의 소유자가 본인일 때만
create policy notes_insert_own on public.notes
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

-- UPDATE: 기존 행도 본인 것이고, 바뀐 새 행의 소유자도 본인일 때만
create policy notes_update_own on public.notes
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

-- DELETE: 기존 행이 본인 것일 때만
create policy notes_delete_own on public.notes
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

commit;

-- ===== 3. 적용 후 확인 (따로 실행) =====
-- 위 "적용 전 확인" 두 쿼리를 다시 실행합니다.
--   role_table_grants: anon 줄 없음, authenticated는 DELETE, INSERT, SELECT, UPDATE만
--   has_table_privilege: anon은 모두 false, authenticated는 SELECT·INSERT·UPDATE·DELETE만 true
--
-- 정책 네 개 확인:
-- select policyname, cmd, roles, qual, with_check
--   from pg_policies
--  where schemaname = 'public' and tablename = 'notes'
--  order by policyname;
