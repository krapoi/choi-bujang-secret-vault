-- 5단계 제작 2: 학습용 메모 테이블(public.notes)에 대한 직접 접근 권한을 거둡니다.
-- 학생이 검토한 뒤 학습용 Supabase SQL Editor에서 실행합니다.
-- public.notes만 다룹니다. 다른 테이블·스키마·정책은 건드리지 않습니다.
--
-- 왜: 브라우저는 이제 서버 함수(/api/notes)로만 자료를 다룹니다.
--     공개 키(anon)나 로그인 토큰(authenticated)으로 Supabase Data API에
--     직접 붙는 원본 경로(/rest/v1/notes)는 더 이상 열어 둘 이유가 없습니다.
-- 그대로 두는 것: service_role 권한(서버 함수용), RLS와 4단계 정책 네 개.
--     정책은 남지만, 테이블 권한이 없으면 anon·authenticated는 정책까지 가지 못합니다.

-- ===== 1. 적용 전 확인 (따로 실행해 결과를 적어 두세요) =====
-- select grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
--   from information_schema.role_table_grants
--  where table_schema = 'public' and table_name = 'notes'
--    and grantee in ('PUBLIC', 'anon', 'authenticated', 'service_role')
--  group by grantee order by grantee;
--
-- select r.role, p.priv, has_table_privilege(r.role, 'public.notes', p.priv) as allowed
--   from (values ('anon'), ('authenticated'), ('service_role')) as r(role)
--  cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'),
--                     ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) as p(priv)
--  order by r.role, p.priv;

-- ===== 2. 적용 =====
begin;

revoke all on table public.notes from public, anon, authenticated;

commit;

-- ===== 3. 적용 후 확인 (위 두 쿼리를 다시 실행) =====
--   role_table_grants: PUBLIC·anon·authenticated 줄 없음, service_role 줄만 남음
--   has_table_privilege: anon·authenticated는 모두 false,
--                        service_role은 SELECT·INSERT·UPDATE·DELETE true (서버 함수 동작 유지)
--
-- 되돌리기가 필요하면(4단계 상태로): supabase/notes-rls.sql의 grant 줄을 다시 실행합니다.
