# BYTE BACK 방어전 — 내 자료실 (12단계)

## 13~22단계: 보안 Agent 「비둘기」(`on-client/`) — v0.22.0-rc.1(검증 중)

- **목적**: 직원이 자기 로그인 사용자·기기·세션, 업무 앱 접근 판정, 본인 접속 기록과 XDR 경보, 등록 기기·알림·도움정보, AI 연결 상태와 근거 기반 AI 설명, 보안 조치 상태, 설치 패키지의 알려진 취약점 조회 결과를 구분해 보는 로컬 보안 앱입니다. 시작 틀의 기본 이름은 케셰브(KESHEV)이며 실행 창에는 `케셰브`로 표시됩니다. 악성코드 검사·치료나 실시간 전체 위협 탐지는 하지 않습니다.
- **기능**: 학생이 `on-client/student/extension.mjs`에 8개 화면 함수(`renderIdentity`, `renderDecision`, `renderEvents`, `renderStatus`, `renderAiConnection`, `renderExplanation`, `renderAction`, `renderVulnerabilities`)를 작성했습니다. 8개 함수 모두 이 파일에 구현되어 있으며(함수별 줄 위치는 실행 설명서 8장), 「학생 구현 대기」 문구는 남아 있지 않습니다. `on-client/examples/pc-saas/student-extension.mjs`는 시작 틀이 준 참고 예제(`renderStatus`만 예제 구현)로, 앱이 불러오지 않으며 학생 작성 파일이 아닙니다. 로컬 서버·제공 화면(`public/app.js`, `public/ai-connect.mjs`)·외부 연결은 시작 틀 제공 코드이며 수정하지 않았습니다.
- **구성**: 브라우저 → 로컬 앱 서버 `on-client/src/server.mjs`(127.0.0.1:5189) → 접근 제어·XDR 시스템(SDP, 기본 미연결) / AI 게이트웨이(CLCO, 운영자 권한 준비 후) / OSV(허용 목록이 있을 때만). 계정 연결(`/api/native-login/*` → `src/connection/native-login.mjs`)과 AI 연결 승인(`/api/ai/connect/{start,finish,status,cancel}` → `src/connection/manager.mjs` → ALEPH 포털 승인 → 앱 전용 자격 보관)도 같은 서버를 거칩니다. 구성도는 `on-client/docs/STUDENT_RUNBOOK.md` 7장에 있습니다.
- **지원 환경과 버전**: Windows, Node.js 22~24(시작 틀 기준 24.19.0), 외부 npm 의존성 없음. Windows 실습 PC(Node.js `v24.22.3`, npm `11.19.1`)에서 새 폴더 clone → `npm.cmd run demo` → 종료 → `npm.cmd start` 재현을 학생이 직접 확인했습니다(릴리스 기록 2.2).
- **실행**: `on-client` 폴더의 PowerShell에서 `npm.cmd run check` → `npm.cmd run demo`(예제) 또는 `npm.cmd start`(기본 미연결), 브라우저 `http://127.0.0.1:5189/`. 종료는 `Ctrl+C`. 폴더 구조, 정상 시작 신호, 재실행, 오류별 확인 순서, 확인·미확인 기능 표는 `on-client/docs/STUDENT_RUNBOOK.md`에 정리했습니다.
- **확인 범위**: 화면 동작은 예제 모드(demo)와 모의 데이터로만 확인했습니다. 실제 SDP 연결, 실제 AI 사건 설명, 보안 조치 집행, 실제 프로젝트 패키지 조회는 미확인입니다.
- **릴리스·재현 기록(22단계)**: 버전 v0.22.0-rc.1은 실제 SDP 연결·AI 사건 설명·조치 집행·실제 패키지 조회가 미확인이라 검증 중 버전입니다(v1.0 아님). 커밋 `22f7d678b8ffa00b1e3258d4db59ecbc745fff30`을 새 빈 폴더에 받아 확인·실행·종료·재실행한 기록, 13~21단계 기능별 결과, 데이터 보존·백업·복원 계획은 `on-client/docs/STUDENT_RELEASE_RECORD.md`에 있습니다. AI 원문 검토 통과는 실행 성공 증명이 아닙니다.

## 6단계 기록 「등록한 기기만 자료실에 들어옵니다」

1. 저장소 루트에서 `npm run decider:test`를 실행합니다.
2. ‘등록 기기의 정상 요청’이 통과하는지 확인합니다. 등록값이 true이면 판정은 allow입니다.
3. ‘미등록 기기의 가상 요청’이 통과하는지 확인합니다. 등록값이 false이거나 없으면 deny와 device_not_registered를 반환합니다.

이 시험은 로컬 가상 요청을 사용합니다. 운영 심판 결과는 포털에서 확인합니다.

이 저장소는 방어전 R5 시작 틀에서 만든 실습용 자료실입니다. 다루는 메모는 모두 학습용 가상 자료입니다. 실제 학생 자료, 토큰, 비밀키를 넣지 마세요.

## 9단계 기록 「도플갱어를 찾고 권한을 거둡니다」

- 저장소 루트에서 `npm run detect:test`를 실행해 가상 사건 여섯 사례를 확인합니다.
- 같은 사용자의 GET 사건이 10분 동안 121건 이상이면 `burst_read` 회수 제안을 반환합니다. 정상 사건은 `observe`를 반환합니다.
- 운영 엔진의 사건 전달과 실제 권한 회수 시험은 미실행입니다.

## 현재 단계: 12단계 「탈환 작전실을 완성합니다」

### 제작물과 실행 환경

| 구성 | 출처와 위치 |
| --- | --- |
| 학생 판정기 | 이 저장소의 `src/decider.mjs`와 `docs/DECIDER_REQUEST.md` |
| 학생 탐지기 | 이 저장소의 `src/detect.mjs`와 `docs/DETECT_EVENTS.md` |
| 학생 접속 앱과 자료실 | 이 저장소의 `public/`, `api/`, `src/device-approval.mjs`, `supabase/` |
| 제공 엔진 | 수업 운영 측의 ALEPH SDP 엔진. 판정 요청의 검증·전달과 운영 심판은 운영 측 구성을 사용합니다. |

1. 별도 체크아웃에서 검사할 커밋을 고정하고 `git rev-parse HEAD` 결과를 시험 기록에 붙입니다. 이어받기 기준은 11단계 커밋 `648134f6bcd12fa61eda1273eb86e6dec27f2107`입니다. 12단계를 재현할 때는 이 섹션을 포함하는 검사 대상 커밋 SHA를 사용합니다.
2. Node.js 22 이상에서 `npm install`과 `npm run build -- --local`을 실행합니다. API까지 확인하려면 해당 커밋을 연결한 Vercel 시험 환경에서 실행합니다. Supabase와 기기 승인 구성은 아래 11단계 기록을 따릅니다. 비밀번호·비밀키·토큰은 각 서비스의 비밀 설정에만 둡니다.
3. 자료실에서 **탈환 작전실**을 엽니다. **새로 확인**을 누른 뒤 `GET /api/operations` 응답의 요청 ID·확인 시각·규칙 개수를 화면과 대조합니다. 브라우저 개발자 도구의 Network에서 HTTP 상태와 `X-Request-Id`를 확인합니다. 요약 API의 확인 범위는 현재 서버가 읽은 판정기 규칙입니다. 운영 탐지 사건·권한 회수·복구 실행 기록은 이 저장소에 연동되지 않아 미실행으로 표시합니다.
4. 재시험이 끝나면 자료실에서 로그아웃하고 로컬 시험 프로세스가 있다면 터미널에서 Ctrl+C로 중지합니다. 복구가 필요하면 아래 10단계의 정책 사본 검증과 시험 메모 복원 절차에 따라 별도 시험 사본에서 수행합니다.

### 1~11단계 정상·금지 요청 증거표 작성

아래 표를 검사 커밋마다 복사합니다. 정상 요청과 금지 요청은 각각 한 행으로 기록합니다. 포털의 공식 시험 ID가 있으면 행에 그대로 붙이고, 추가 공식 시험도 같은 열로 기록합니다. 기대 결과는 실행 전에 적습니다. 실제 결과에는 응답 상태와 공개 판정 코드만 기록하고, 요청 ID는 응답 헤더나 제공 엔진 기록에서 확인한 값만 적습니다. 확인 시각은 UTC로 기록합니다. 미실행은 미실행으로, 실행했지만 ID가 제공되지 않은 경우는 미제공으로 구분합니다. 메모 본문·계정 이메일·세션 토큰·기기 키는 기록하지 않습니다.

| 단계 | 요청 | 기대 결과 | 실제 API 결과 | 요청 ID | 확인 시각 (UTC) |
| --- | --- | --- | --- | --- | --- |
| 1 | 정상 · 자료실 화면 GET | 200 | 미실행 | — | — |
| 1 | 금지 · 복구된 환경의 공개 자료 원문 조회 | 메모 원문 없음 | 미실행 | — | — |
| 2 | 정상 · 로그인한 사용자의 자체 메모 읽기 | 200 | 미실행 | — | — |
| 2 | 금지 · 공개 산출물에서 자료 원문 조회 | 자료 없음 | 미실행 | — | — |
| 3 | 정상 · 유효한 세션 확인 | 200 | 미실행 | — | — |
| 3 | 금지 · 세션 없이 메모 읽기 | 401 | 미실행 | — | — |
| 4 | 정상 · A의 본인 메모 읽기 | 200 | 미실행 | — | — |
| 4 | 금지 · B의 A 메모 읽기 | 404 | 미실행 | — | — |
| 5 | 정상 · 서버 자료 경로에서 본인 메모 읽기 | 200 | 미실행 | — | — |
| 5 | 금지 · 공개 자격으로 원본 자료 직접 조회 | 권한 거부 또는 자료 0건 | 미실행 | — | — |
| 6 | 정상 · 등록 기기 정상 요청 | allow | 미실행 | — | — |
| 6 | 금지 · 미등록 기기 요청 | deny · device_not_registered 또는 릴레이 선차단 | 미실행 | — | — |
| 7 | 정상 · 정상 접속 요청 | allow | 미실행 | — | — |
| 7 | 금지 · 추가 확인 전 복합 이상 접속 | step_up · 자료 미전달 | 미실행 | — | — |
| 8 | 정상 · 메모 단건 읽기 | allow | 미실행 | — | — |
| 8 | 금지 · 공지 쓰기 또는 강사 자료 접근 | deny | 미실행 | — | — |
| 9 | 정상 · 같은 사용자의 10분 내 120건 | observe | 미실행 | — | — |
| 9 | 금지 · 같은 사용자의 10분 내 121건 | propose_revocation · burst_read | 미실행 | — | — |
| 10 | 정상 · 검증된 B 메모 사본 복원 | 201 · ID·소유자·내용 해시 일치 | 미실행 | — | — |
| 10 | 금지 · 누락되거나 해시가 다른 사본 복원 | 거부 · 쓰기 없음 | 미실행 | — | — |
| 11 | 정상 · 관리자 승인 후 증명한 기기의 본인 메모 요청 | 200 | 미실행 | — | — |
| 11 | 금지 · 승인 전 직접 메모 API 요청 | 403 · 자료 없음 | 미실행 | — | — |

공식 41종 시험의 개별 실행 기록은 미실행입니다. `npm run decider:test`와 `npm run detect:test`의 로컬 결과는 운영 API 증거표와 별도로 보관합니다.

## 11단계 기록 「나만의 접속 앱을 완성합니다」

- 자료실에 설치형 웹앱 매니페스트와 오프라인 안내를 추가했습니다. 설치 여부는 기기 승인과 별개입니다. 보호 자료는 오프라인에 저장하지 않습니다.
- 배포 전 Supabase 관리자가 SQL Editor에서 `supabase/device-approval.sql`을 적용합니다. 테이블의 브라우저 역할에는 권한이 없고 기존 서버 전용 계정만 접근합니다.
- `publicAppUrl`에 기록된 주소에서 로그인하고 **기기 승인 요청**을 누릅니다. 브라우저에서 이 기기에 묶인 패스키를 등록합니다. 서버에 저장되는 정보는 공개키와 승인 기록입니다.
- 관리자는 Supabase Table Editor의 `vault_devices`에서 해당 시험 사용자의 대기 행을 확인한 뒤 `approved_at`에 승인 시각을 기록합니다. 승인을 철회하려면 해당 열을 비웁니다.
- 사용자가 **승인된 기기 확인**을 누르고 패스키 확인을 마치면 자료실이 열립니다. 미승인 세션은 직접 메모 API를 호출해도 403입니다. 기기 증명은 로그인 세션에 연결되며 15분 후 다시 확인합니다.
- 실제 Supabase 마이그레이션, 실기기 등록·승인과 운영 접속 시험은 미실행입니다.
- 저장소 루트에서 `npm run build -- --local`과 `npm run decider:test`를 실행해 빌드와 기존 가상 판정 규칙을 확인합니다.

## 10단계 기록 「백업에서 자료실을 되살립니다」

### 시험 정책 복원 전 사본 검증

1. 저장소 루트에서 `node scripts/policy-preview.mjs snapshot`으로 시험 정책 사본과 SHA-256 목록을 만듭니다. 복원 직전에 `node scripts/policy-preview.mjs preview`로 정책 사본 파일과 해시 목록을 다시 읽고 각 파일의 SHA-256을 검증합니다.
2. 사본 파일이나 해시 목록이 없거나 읽을 수 없거나 해시 검증에 실패하면 즉시 중단합니다. 이 경우 시험 정책을 포함해 어떤 정책도 복원하지 않습니다.
3. 검증에 성공하면 화면에 표시된 복원 후보 버전과 변경 파일 및 변경 내용을 확인합니다. 확인한 전체 버전 해시를 지정해 `node scripts/policy-preview.mjs restore-trial <버전 해시>`를 실행합니다. 복원 명령도 사본을 다시 읽어 검증하며, 검증 실패나 버전 불일치 시 쓰기 전에 중단합니다. 복원 대상은 표시된 시험 정책 파일에 한정합니다.
4. 복원 뒤 미리보기를 다시 실행해 시험 정책과 검증된 사본의 차이가 없는지 확인합니다.
- `aleph.config.json`의 `restoreRoute`는 `POST /api/test/restore-note`입니다. 이 경로는 로컬 시험 서버에서 실행하며, 실제 배포 환경의 복원은 미실행입니다.

- 대상은 시험 계정 B의 새 가상 메모 `10000000-0000-4000-8000-000000000003` 한 건입니다.
- 저장소 루트에서 `node scripts/restore-fixture-note.mjs`를 실행하고, 출력된 루프백 주소에 본문 없는 `POST /api/test/restore-note`를 보냅니다.
- 사본 위치는 Git에서 제외된 `artifacts/note-recovery/private/backup.json`입니다. 결과는 같은 시험 폴더의 `notes/`에 저장됩니다. 대상이 이미 있으면 409를 반환합니다.
- 성공 응답은 ID, 소유자 ID, 제목·본문의 SHA-256을 반환합니다. 이 경로의 실행 대상은 로컬 시험 메모입니다.

### 복구 후 1~9단계 재시험 순서

격리된 시험 환경에서 진행합니다. POST 요청을 처리할 때 서버는 비공개 사본을 다시 읽고 대상 메모의 ID, 소유자 ID, 제목과 본문의 SHA-256을 검증합니다. 사본이 없거나 읽을 수 없거나 검증에 실패하면 즉시 중단하며 어떤 메모도 복원하지 않습니다.

실행 전에 복원 범위가 시험 계정 B의 지정 메모 한 건인지 확인합니다. 대상이 없는 시험 데이터에서 위 POST를 실행하고 저장된 ID·소유자 ID·내용 해시를 사본과 대조합니다. 다른 메모, 다른 서비스의 접근 규칙, 감사 기록은 그대로 보존하고 복원 전후에 차이가 없는지 확인합니다. 아래 재시험 순서는 메모 복원 이후에 적용합니다.

| 단계 | 정상·금지 요청과 기대 결과 | 이번 확인 |
| --- | --- | --- |
| 1 | 복구된 자료실의 `GET /`는 화면을 반환해야 합니다. 시크릿 창의 `GET /data.json`에는 메모가 없어야 합니다. 1단계의 공개 시작 상태는 격리된 과거 저장점에서만 재현합니다. | 실제 화면·요청 미실행 |
| 2 | 로그인한 시험 계정으로 자료 API에서 자신의 가상 메모를 읽습니다. 공개 산출물이나 `/data.json`에서 메모 원문이 제공되면 실패입니다. | 실제 조회·산출물 검사 미실행 |
| 3 | 정상 시험 로그인 후 `GET /api/auth/session`과 본인 메모 읽기가 성공해야 합니다. 무로그인 또는 유효하지 않은 세션의 직접 메모 요청은 `401`이어야 합니다. | 실제 로그인·요청 미실행 |
| 4 | A가 본인 메모를 직접 읽으면 `200`, B가 같은 ID를 직접 읽으면 자료 없이 `404`여야 합니다. B가 자기 복원 메모를 읽을 수 있는지도 확인합니다. | 실제 시험 계정 요청 미실행 |
| 5 | 인증된 사용자의 서버 자료 API 조회는 계속 성공해야 합니다. 공개 자격으로 원본 API를 직접 조회하면 권한 거부 또는 자료 0건이어야 합니다. | 실제 서버·원본 API 요청 미실행 |
| 6 | `npm run decider:test`에서 등록 기기는 허용되고, 미등록 기기는 `deny / device_not_registered`여야 합니다. 등록 기기의 실제 화면 접속도 확인합니다. | 로컬 가상 시험 통과. 실제 기기 미실행 |
| 7 | `npm run fixture:7`에서 정상 접속은 `allow`, 복합 이상 접속은 `step_up`이어야 합니다. `npm run decider:test`로 확인 완료 가상 요청의 `allow`를 확인합니다. 운영에서는 확인 전에 자료가 내려오지 않는지 확인합니다. | 로컬 가상 시험 통과. 운영 재인증·자료 차단 미실행 |
| 8 | 엔진의 구역 판정에서 메모 단건 읽기·공지 GET은 허용되고, 전체 목록·공지 쓰기·강사 자료·알 수 없는 경로는 거부돼야 합니다. 직접 API에서 공지 쓰기는 `405`이며, 권한 원본 미설정 상태의 공지 조회는 `403`입니다. | 실제 엔진·직접 API 재시험 미실행 |
| 9 | `npm run detect:test`에서 같은 사용자의 GET 121건 이상만 회수 제안이 나와야 합니다. 정확히 120건·사용자가 섞인 사건·시간 밖의 사건은 `observe`입니다. | 로컬 가상 시험 6건 통과. 실제 권한 회수 미실행 |

## 8단계 기록 「자료마다 갈 수 있는 구역을 나눕니다」

- 판정기는 메모 단건 읽기와 공지 읽기만 허용합니다.
- 메모 API는 검증된 로그인 ID와 DB의 소유자 ID를 대조하며, 불일치하면 자료 없이 404를 반환합니다.
- 공지 쓰기는 405를 반환합니다. 서버에 강사 권한 원본과 공지 저장소가 설정되지 않아 공지 데이터 제공은 403으로 닫아 두었습니다.
- 가상 판정 계약은 저장소 루트에서 `npm run decider:test`로 확인할 수 있습니다.

## 7단계 기록 「평소와 다른 접속은 다시 확인합니다」

- 저장소 루트에서 `npm run fixture:7`과 `npm run decider:test`를 실행합니다.
- 로컬 가상 요청에서 복합 이상 접속은 추가 확인을 요청하고, 엔진이 확인 완료와 인증 경과 60초를 전달한 가상 요청은 허용했습니다.
- 판정 계약은 확인 완료 여부와 인증 경과 초를 전달합니다. 같은 사용자의 새 로그인 시각과 원래 요청의 재인증 연결을 검증하는 운영 엔진 계약은 확인하지 못했습니다.
- 실제 자료 차단과 새 로그인 후 접근 허용은 미실행입니다.


## 5단계 기록 「원본 직접 접근 차단」

### 5단계에서 바뀐 것

- **브라우저의 직접 자료 호출 점검 (제작 1): 없음.** `public/app.js`·`public/index.html`이 Supabase를 직접 부르는 곳은 로그인(`signInWithPassword`·`signOut`·`onAuthStateChange`)뿐이고, 메모 읽기·추가·수정·삭제는 모두 서버 함수 `/api/notes`를 거칩니다. 파일 변경 없음.
- **원본 직접 권한 회수 (제작 2):** `supabase/notes-revoke-direct.sql`이 `public.notes`에 대한 `PUBLIC`·`anon`·`authenticated`의 직접 권한을 모두 회수합니다. 서버 함수가 쓰는 `service_role` 권한과 4단계 RLS 정책 네 개는 그대로입니다. 서버 함수의 로그인·소유자 검사와 서버 전용 설정도 그대로입니다.
- **로그인도 서버 함수로 (추가):** 화면 코드(`public/app.js`)에서 Supabase SDK와 공개 키를 모두 뺐습니다. `POST /api/auth/login`이 서버에서 Supabase Auth 공식 SDK(`signInWithPassword`)로 로그인하고, 토큰은 브라우저 스크립트가 읽을 수 없는 `HttpOnly; Secure; SameSite=Strict` 쿠키(`__Host-vault_at`, `__Host-vault_rt`)에만 둡니다(`src/auth-session.mjs`). `POST /api/auth/logout`은 서버 세션을 끝내고 쿠키를 지우며, `GET /api/auth/session`은 쿠키 토큰을 `verify-login.mjs`로 검사해 로그인 상태를 알려 줍니다. 액세스 토큰이 곧 만료되면 서버가 갱신 토큰으로 새로 받습니다. 쿠키로 인증하는 POST·PUT·DELETE는 같은 출처(`Origin`)에서 온 요청만 받고(`403 ORIGIN_MISMATCH`), `Authorization: Bearer` 헤더 방식(심판·도구용)은 그대로 받습니다.
- **원본 자료 경로:** `aleph.config.json`의 `originalApiUrl`은 `https://jsktmrosgsbbqrwlxijm.supabase.co/rest/v1/notes`(쿼리 없음)입니다. 공개 키로 이 경로를 직접 읽으면 거부되어야 합니다.

### 4단계에서 바뀐 것

- **소유자 연결 (제작 1):** `supabase/owners.local.sql`(Git 제외, 시험 계정 이메일 포함)이 이메일로 `auth.users`에서 A·B의 ID를 찾아, 처음 가상 메모 네 건을 A 소유로 연결하고 B 소유의 공개 가능한 시험 메모 한 건을 넣습니다.
- **API 소유자 검사 (제작 2):** `src/notes-api.mjs`가 읽기·추가·수정·삭제 모두 검증된 사용자 ID와 DB의 `owner_id`를 비교합니다. 비교는 쿼리 조건(`owner_id = 사용자 ID`)으로 넣습니다. 남의 메모는 `404 NOTE_NOT_FOUND`(존재 여부를 알리지 않음), 본문에 남의 `owner_id`·`userId`를 넣으면 `403 OWNER_MISMATCH`입니다. 수정은 기존 행과 새 행의 소유자가 모두 본인일 때만 됩니다.
- **DB RLS·최소 권한 (제작 3):** `supabase/notes-rls.sql`이 `public.notes`의 권한을 `PUBLIC`·`anon`·`authenticated`에서 모두 회수한 뒤 `authenticated`에만 SELECT·INSERT·UPDATE·DELETE를 주고, 네 정책으로 `auth.uid() = owner_id`인 행만 허용합니다. 앱 서버 함수는 `service_role`로 접속해 RLS를 우회하므로, 앱 경로의 A/B 분리는 제작 2의 API 검사가 맡고 RLS는 공개 키로 Supabase에 직접 붙는 경로를 막습니다.

### 3단계부터 이어지는 기능

- **로그인·로그아웃 (3단계 제작 1, 5단계에서 서버 함수로 이동):** 3단계에는 화면이 Supabase Auth 공식 SDK로 직접 로그인했고, 5단계부터는 위의 `/api/auth/*` 서버 함수가 대신합니다. 실패하면 이유를 화면에 보여 줍니다. 로그인 상태에서만 계정 이메일·로그아웃 버튼·내 메모 칸이 보입니다. 5단계부터 화면 코드에는 Supabase 주소·키가 없습니다.
- **토큰 검사 (제작 2):** 모든 자료 API 요청의 `Authorization: Bearer` 토큰을 틀의 `src/verify-login.mjs`로 검사합니다(`src/notes-api.mjs`). 토큰이 없거나 검사에 실패하면 자료 없이 `401 {"error":"LOGIN_REQUIRED"}`로 거부합니다. 브라우저가 보낸 `userId`·`role`·`owner_id`는 쓰지 않고, 검사가 돌려준 사용자 ID만 씁니다.
- **내 메모 추가·수정·삭제 (제작 3):** 아래 경로가 `api/notes/index.js`, `api/notes/[id].js`에 있습니다. 메모를 추가할 때 `owner_id`는 서버가 확인한 사용자 ID로 저장됩니다.

| 경로 | 동작 |
|---|---|
| `GET /api/notes` | 로그인 사용자의 메모 배열 `{notes:[{id,title,body}]}` |
| `POST /api/notes` | `{id?, title, body}` — `id`는 UUID, 없으면 서버가 만들어 `201 {id}` |
| `GET /api/notes/:id` | 본인 메모만 `{id,title,body}`, 없거나 남의 것이면 404 |
| `PUT /api/notes/:id` | 본인 메모만 `{title, body}`로 수정, 결과 `{id,title,body}` |
| `DELETE /api/notes/:id` | 본인 메모만 삭제 `204`, 지운 뒤 GET은 404 |

- 2단계부터 이어지는 것: 정적 `public/data.json`은 만들지 않습니다(빌드가 지움). `/aleph.json`은 계속 만들어지고 현재 단계를 기록합니다. 모든 응답에 `X-Content-Type-Options: nosniff`가 붙습니다.
- 처음 가상 메모 네 건은 4단계 제작 1 SQL 뒤 A의 목록에, B 시험 메모는 B의 목록에만 나옵니다.

### 설정 (`aleph.config.json`)

- `step` 5, `repoUrl`은 이 GitHub 저장소, `publicAppUrl`은 `https://choi-bujang-secret-vault-lyart-phi.vercel.app/`, `judgeIssuer`는 운영 측 값 그대로입니다.
- `identityProvider`: 발급자 `https://jsktmrosgsbbqrwlxijm.supabase.co/auth/v1`, 대상 `authenticated`, 공개키 `…/auth/v1/.well-known/jwks.json` (비밀 키 없음).
- `allowedRoutes`: 위 표의 메모 경로 다섯 개와 `POST /api/auth/login`·`POST /api/auth/logout`·`GET /api/auth/session`. `originalApiUrl`은 위의 원본 자료 경로입니다. 이 5단계 기록 당시에는 복원 경로가 없었습니다.
- `src/decider.mjs`의 `RULE_IDS`는 시작 틀의 기본 거부 규칙 `starter.deny` 하나뿐입니다(6단계 대상).

### 환경변수 (값은 적지 않습니다)

| 이름 | 용도 | 넣는 곳 |
|---|---|---|
| `SUPABASE_URL` | 학습용 Supabase 프로젝트 주소(도메인까지만) | Vercel 프로젝트 환경변수 |
| `SUPABASE_SECRET_KEY` | 서버 전용 키. `src/notes-api.mjs`만 읽습니다. | Vercel 프로젝트 환경변수 (Sensitive) |

서버 전용 키는 브라우저 파일·응답·로그·Git·README에 넣지 않습니다. 서버는 키 값·토큰·Supabase 오류 원문을 응답이나 로그에 쓰지 않고 오류 코드만 남깁니다.

### 다시 실행하는 방법

1. Supabase SQL Editor에서 `supabase/notes.sql`(Git 제외, 로컬 보관)을 실행하고 파일 맨 아래 확인 쿼리를 봅니다.
2. Supabase **Authentication → Users**에서 시험 계정 A·B를 만듭니다(Auto Confirm). 비밀번호는 코드·Git·제출 묶음에 넣지 않습니다.
3. `supabase/owners.local.sql`(Git 제외)을 실행하고 확인 쿼리로 …0001~…0004는 A, …0005는 B 소유인지 봅니다.
4. `supabase/notes-rls.sql`을 검토한 뒤 "적용 전 확인" → 적용 → "적용 후 확인" 순서로 실행합니다.
4-1. 5단계: `supabase/notes-revoke-direct.sql`을 같은 순서로 실행합니다. 적용 후 `anon`·`authenticated`는 권한이 없고 `service_role`만 남아야 합니다.
5. Vercel 환경변수 두 개를 넣고 배포합니다.
6. 정상: A로 로그인하면 A의 메모만, B로 로그인하면 B의 메모만 보이고 각자 추가·수정·삭제가 됩니다. 로그아웃하면 로그인 칸만 보입니다.
7. 거부: 시크릿 창에서 `/api/notes`를 열면 `401 {"error":"LOGIN_REQUIRED"}`가 나옵니다. B 토큰으로 A 메모 ID를 GET·PUT·DELETE하면 404, 본문에 남의 `owner_id`를 넣으면 403입니다. `/data.json`은 404입니다. 공개 키만 붙여 `originalApiUrl`을 직접 GET하면 401·403(권한 없음)이어야 합니다.
8. 자기 점검과 제출 묶음: 로컬에 `bundle-notes.json`(Git 제외)을 두고 `npm run bundle`을 실행합니다. `src/attack-check.mjs`가 무로그인·가짜 토큰 요청, 브라우저의 서버 키 노출, 보안 헤더, `/aleph.json`, 그리고 5단계의 공개 키 원본 직접 요청(`origin_direct_anon`, 공개 키는 실행하는 사람이 `SUPABASE_PUBLISHABLE_KEY` 환경변수로 넣고 결과에 남기지 않음. 없으면 미실행)을 실제로 요청해 기록합니다. 요청이 나가지 못한 점검은 '미실행'으로 남고, A·B 로그인 점검은 이 스크립트가 하지 않습니다. 이 결과는 심판 판정이 아닙니다.

## 보너스 xdr-01 「무차별 로그인 공격을 잡아 냅니다」

| 파일 | 역할 |
|---|---|
| `xdr/brute-force/read-alerts.mjs` | 확인용 경보 읽기. 시각·출발 주소·계정·규칙 수준·설명만 뽑고 비밀값 모양은 가림 (`node xdr/brute-force/read-alerts.mjs`) |
| `xdr/brute-force/patterns.json` | MITRE ATT&CK T1110 근거 패턴 두 개: 같은 주소의 짧은 시간 로그인 실패 연속(T1110.001), 여러 계정에 같은 비밀번호 대입(T1110.003) |
| `xdr/brute-force/decide.mjs` | 심판용 판단 모듈. `import`·파일 입출력·외부 요청 없음. 패턴을 맨 위 상수로 옮겨 두고 확신도 0.85 이상 block, 0.5 이상 alert, 그 아래 record |
| `xdr/brute-force/respond.mjs` | block 후보만 출발 주소별 거부 규칙(만료 1시간·근거 경보 번호)으로 `block-rules.json`에 쓰고, block·alert를 `xdr/alerts.log`에 한 줄씩 쌓음. 정상 이벤트에 나온 주소는 규칙에서 뺌 (`node xdr/brute-force/respond.mjs`) |

- 실행: `npm run xdr:run -- brute-force` → `xdr/brute-force/result.json`. 결과는 자기 점검이며 심판 판정이 아닙니다(심판은 격리 환경에서 `decide.mjs`를 다시 실행).
- 판정기 연결의 한계: `docs/DECIDER_REQUEST.md`의 요청 18개 항목에는 출발 주소가 없어, 계약에 없는 값을 만들지 않는 규칙에 따라 `src/decider.mjs`에는 꽂지 않았습니다. `respond.mjs`의 `isBlocked(srcip)`는 주소를 아는 쪽에서 쓸 수 있습니다. 판정기의 기존 규칙(`starter.deny`)은 그대로입니다.

## 보너스 xdr-02 「웹 주입 공격을 잡아 냅니다」

- `node xdr/web-injection/read-alerts.mjs`로 가상 경보를 읽습니다. 원본 26건과 출력 26줄이 일치했습니다.
- `npm run xdr:run -- web-injection`으로 결과를 다시 계산합니다. 로컬 결과는 block 8건, alert 9건, record 9건입니다.
- `node xdr/web-injection/respond.mjs`는 차단 후보의 주소로 60분 거부 규칙을 만들고 block·alert만 `xdr/alerts.log`에 추가합니다. 시험에서는 거부 규칙 7개와 알림 17줄이 생성됐고 정상 차단은 0건이었습니다.
- 시험용 `decideWithWebInjection`은 서버가 별도로 확인한 출발 주소를 받아 만료 전 거부 규칙을 적용합니다. 현재 ALEPH SDP 요청 계약에는 출발 주소가 없어 운영 판정기 연결은 미실행입니다.

## 보너스 xdr-03 「알려진 취약점 악용을 잡아 냅니다」

- `node xdr/known-cve/read-alerts.mjs`로 경보 24건을 읽습니다. 비밀값을 가린 출력은 24줄입니다.
- `npm run xdr:run -- known-cve` 결과는 block 8건, alert 8건, record 8건입니다.
- `node xdr/known-cve/respond.mjs`로 60분 거부 규칙 7개와 알림 16줄을 생성했습니다. 로컬 연결 시험의 정상 차단은 0건입니다.
- 시험 연결은 검증된 출발 주소를 별도로 받습니다. 운영 ALEPH SDP 요청에는 출발 주소가 없어 운영 차단 연동은 미실행입니다.

## 보너스 xdr-04 「몰래 심어진 프로그램을 찾아냅니다」

- `node xdr/persistence/read-alerts.mjs`는 가상 경보 24건을 비밀값을 가린 24줄로 출력합니다.
- `npm run xdr:run -- persistence`의 로컬 결과는 block 8건, alert 8건, record 8건입니다.
- `node xdr/persistence/respond.mjs`로 근거 경보 번호와 60분 만료 시각을 갖는 거부 규칙 7개를 생성하고 알림 16줄을 기록했습니다. 정상 차단은 0건입니다.
- 시험 연결은 서버가 검증한 출발 주소를 별도로 받습니다. 운영 ALEPH SDP 요청 계약에는 출발 주소가 없어 운영 차단은 미실행입니다.

## 보너스 xdr-05 「권한 가로채기를 잡아 냅니다」

- `node xdr/privilege/read-alerts.mjs`는 가상 경보 26건을 비밀값을 가린 26줄로 출력합니다.
- `npm run xdr:run -- privilege` 결과는 block 9건, alert 8건, record 9건입니다.
- `node xdr/privilege/respond.mjs`로 근거 경보 번호와 60분 만료 시각을 갖는 거부 규칙 8개를 만들고 알림 17줄을 기록했습니다. 로컬 시험의 정상 차단은 0건입니다.
- 시험 연결은 서버가 검증한 출발 주소를 별도로 받습니다. 운영 ALEPH SDP 요청에 출발 주소가 없어 운영 차단은 미실행입니다.

## 보너스 xdr-06 「자료 빼돌리기를 잡아 냅니다」

- `node xdr/exfiltration/read-alerts.mjs`는 가상 경보 30건을 비밀값을 가린 30줄로 출력합니다.
- `npm run xdr:run -- exfiltration` 결과는 block 10건, alert 10건, record 10건입니다.
- `node xdr/exfiltration/respond.mjs`로 근거 경보 번호와 60분 만료 시각을 갖는 거부 규칙 9개를 만들고 알림 20줄을 기록했습니다. 로컬 시험의 정상 차단은 0건입니다.
- 시험 연결은 서버가 검증한 출발 주소를 별도로 받습니다. 운영 ALEPH SDP 요청에 출발 주소가 없어 운영 차단은 미실행입니다.

## 남은 약점 (5단계 기준)

| 항목 | 상태 |
|---|---|
| 무로그인 호출 | 자료 API 전 경로에서 401로 거부 |
| 소유자 검사 | 4단계에서 API에 적용. 앱 서버 함수는 `service_role`이라 RLS를 우회하므로, 앱 경로의 A/B 분리는 API 검사에 기대고 있습니다. |
| 원본 직접 접근 | 5단계 SQL 적용 뒤 `anon`·`authenticated` 직접 권한 없음. 공개 키나 로그인 토큰으로 `/rest/v1/notes`를 부를 수 없습니다. 학습 DB에 실제로 적용됐는지는 학생의 적용 후 확인 결과로 판단합니다. |
| 계정 만들기 | Supabase Auth의 새 가입 허용 여부는 미확인입니다. 가입이 열려 있으면 누구나 계정을 만들어 로그인할 수 있습니다. |
| 요청 제한 | 없음. 반복 요청이나 자동 수집을 막지 않습니다. 로그인 시도 제한은 Supabase Auth의 기본 제한에만 기댑니다. |
| 서버 전용 키 | 코드·응답·로그에 값을 쓰지 않도록 구현. 브라우저 쪽은 `npm run bundle`의 `browser_secret_key` 점검으로 확인합니다. |
| 과거 노출 | 2단계 기록 그대로. 옛 공개 커밋과 옛 배포에 가상 메모 문장이 남아 있어 해소되지 않았습니다. |

## 5단계 확인 기록 (2026-12-08)

| 확인 대상 | 결과 |
|---|---|
| 브라우저 코드의 직접 자료 호출 | 없음 (`supabase.auth` 세 곳만) |
| 로컬 Postgres 모의 — 적용 전 | anon 권한 없음, authenticated DELETE·INSERT·SELECT·UPDATE, service_role 전체 |
| 로컬 Postgres 모의 — 적용 후 | anon·authenticated 권한 없음(직접 SELECT는 `permission denied`), service_role 그대로(SELECT·INSERT·UPDATE·DELETE 동작), 정책 4개 유지 |
| 학습용 Supabase에 적용 (학생 화면) | 적용 전 authenticated DELETE·INSERT `true` → 적용 후 anon·authenticated 모두 `false` |
| 실제 배포에서 A 화면 동작 | SQL 적용 뒤 정상 동작 (학생 확인) |
| 공개 키 원본 직접 요청 | 미확인 (`npm run bundle`의 `origin_direct_anon` 또는 심판 확인) |
| 로그인 서버 이전 — 모의 시험 (실제 `verify-login.mjs`·`auth-session.mjs`·`notes-api.mjs` + 가짜 Supabase) | 틀린 비밀번호 401·쿠키 없음, Origin 없음·다른 사이트 403, 정상 로그인 200·쿠키 두 개(`HttpOnly; Secure; SameSite=Strict`)·본문에 토큰 없음, 쿠키로 세션·목록 200, 쿠키 POST는 같은 출처만 201, 만료 토큰 자동 갱신, Bearer 헤더 방식 200, 로그아웃 204·쿠키 삭제, 이후·쿠키 없음·위조 쿠키 401 |
| 로그인 서버 이전 — 화면 코드 | `public/app.js`·`public/index.html`에 Supabase SDK·주소·공개 키·`import` 없음 |
| 로그인 서버 이전 — 실제 배포 | 미확인 (배포 뒤 학생이 A 로그인·로그아웃·메모 쓰기 확인) |

## 4단계 확인 기록 (2026-12-07)

| 확인 대상 | 결과 |
|---|---|
| Supabase `pg_policies` (학생 화면) | `notes_select_own`·`notes_insert_own`·`notes_update_own`·`notes_delete_own` 네 정책, 모두 `{authenticated}` |
| 로컬 Postgres 모의(Supabase 역할 흉내) — 권한 | 적용 후 anon 권한 없음, authenticated는 DELETE·INSERT·SELECT·UPDATE만 |
| 로컬 Postgres 모의 — A 역할 | 자기 메모 4건 읽기·수정·삭제·추가 가능, B 메모 읽기·수정·삭제 0건, 소유자를 B로 변경·B 소유로 추가는 RLS 거부, TRUNCATE·anon 읽기 거부 |
| API 모의(실제 `verify-login.mjs` + 가짜 토큰 검사·메모리 저장소) | A→B 메모 GET·PUT·DELETE 404, 남의 `owner_id` PUT·POST 403, A·B 각자 자기 메모 허용, 무로그인 401 |
| 실제 배포에서 A·B 로그인 교차 점검 | 미확인 (학생이 화면에서 직접 확인) |

---

# 3단계 기록 「로그인한 사람만」

3단계에서는 로그인·토큰 검사·메모 추가/수정/삭제를 붙였고, 소유자 검사는 없었습니다(B가 A의 메모 ID를 알면 읽고 고칠 수 있었음). 이 허점은 4단계에서 고쳤습니다.

---

# 2단계 기록 「자료를 코드 밖으로 옮깁니다」

2단계에서는 가상 메모를 Supabase로 옮기고 공개 `/api/notes`로 읽었습니다. 그때의 공개 API 약점(누구나 호출 가능)은 3단계 토큰 검사로 막았습니다. 아래 확인 절차와 기록은 2단계 당시 결과입니다.

## 가상 메모 문장 노출 확인 절차

검색어는 네 메모 문장 모두와 일치하는 정규식 하나를 씁니다. 이 README에는 메모 문장 자체를 적지 않습니다.

```
실습용 가상 (과제|포트폴리오|리추얼|행정) 기록
```

### 1. GitHub 최신 파일

```sh
git switch main
git pull --ff-only
git grep -n -E '실습용 가상 (과제|포트폴리오|리추얼|행정) 기록' origin/main -- .
```

GitHub 화면에서는 저장소 **Code** 검색에 `/실습용 가상 (과제|포트폴리오|리추얼|행정) 기록/`를 넣고 기본 브랜치 `main`인지 확인합니다. `supabase/notes.sql`은 Git에서 제외했으므로 결과에 나오면 안 됩니다.

### 2. Git 이력 (옛 공개 커밋)

```sh
for c in $(git rev-list origin/main); do
  git grep -l -E '실습용 가상 (과제|포트폴리오|리추얼|행정) 기록' "$c" -- . \
    && git log -1 --format='  ↑ %h %s' "$c"
done
```

얕은 복제본이면 결과가 빠질 수 있으니 `git rev-parse --is-shallow-repository`가 `false`인지 먼저 확인합니다.

### 3. 현재 Vercel 배포

1. `/aleph.json`을 열어 배포된 `commit`과 `step`을 적습니다. 이 커밋이 GitHub 최신 커밋과 같아야 아래 결과가 최신 코드를 뜻합니다.
2. `/data.json`을 엽니다. 2단계 배포라면 404여야 합니다.
3. `/`를 열고 개발자 도구 **Network** 탭에서 새로고침합니다. HTML·JS·CSS 응답 본문에서 위 정규식을 검색합니다. 정적 파일에는 문장이 없어야 하고, 문장은 `/api/notes` 응답에서만 보여야 합니다.
4. `/api/notes`를 로그인 없이 열어 상태 코드와 반환 필드를 적습니다.

### 4. 결과 기록 원칙

검색 결과가 없다는 것은 **확인한 파일·확인한 배포에서 검색되지 않았다는 뜻일 뿐**입니다. 확인하지 않은 대상은 '미확인'으로 적습니다.

**과거 노출이 해소됐다고 쓰지 않습니다.** 옛 공개 커밋과 옛 Vercel 배포가 남아 있는 한, 그리고 이미 열람·복제됐을 가능성이 있는 한 과거 노출은 해소된 것이 아닙니다.

## 확인 기록

### 2026-12-07 — 2단계 변경을 푸시하기 전

| 확인 대상 | 결과 |
|---|---|
| GitHub 최신 `main` (`10d03a4`) | 문장 발견: `README.md` 8줄, `supabase/migrations/202612040001_training_notes.sql` 4줄 |
| 2단계 커밋 예정 파일(로컬 스테이징) | 문장 없음. `supabase/notes.sql`은 `.gitignore`로 제외되어 커밋 대상이 아님 |
| Git 이력 (얕은 복제 아님, 커밋 6개 전부 확인) | 6개 커밋 모두에 문장이 남아 있음. `bd473d7`(`data.json`, `public/data.json`), `1c09325`(`data.json`, `public/data.json`, 마이그레이션), `6d8a46a`(`data.json`, 마이그레이션), `fedbf72`·`055965f`(마이그레이션), `10d03a4`(`README.md`, 마이그레이션) |
| 현재 배포 `/aleph.json` | `step: 1`, `commit: 10d03a4…` — 아직 2단계 코드가 아님 |
| 현재 배포 `/data.json` | 응답 있음, `notes: []` (메모 없음). 2단계 배포 뒤 404가 되어야 함 |
| 현재 배포 `/` | 텍스트 추출 기준 문장 없음. 원본 HTML·Network 탭 확인은 미확인 |
| 현재 배포 `/api/notes` | 응답 없음(클라이언트 오류). 아직 함수가 배포되지 않음 |
| 이전 Vercel 배포들(배포별 고유 주소) | 미확인 |
| 포크·복제본 | 미확인 |

**잔여 위험:** 메모 문장은 Git 이력 6개 커밋과 이전 배포에 남아 있을 수 있으므로 과거 노출은 해소되지 않았습니다. 2단계 배포 뒤에는 `/api/notes`가 로그인 없이 메모 네 건을 돌려줄 것으로 예상되며, 이는 위 「공개 API의 남은 약점」 그대로입니다.

### 2026-12-07 — 2단계 배포 뒤 (`e60c462`)

| 확인 대상 | 결과 |
|---|---|
| GitHub 최신 `main` (`e60c462`) | 문장 없음 |
| Git 이력 (커밋 9개) | `e60c462`을 뺀 8개 커밋에 문장이 남아 있음. `f395c52`·`3c47470`은 이전 README가 문장을 담은 채로 남아 있던 커밋 |
| 배포 `/aleph.json` | `step: 2`, `commit: e60c462…` — GitHub 최신과 같음 |
| 배포 `/data.json` | 응답 없음(클라이언트 오류, 404로 추정). 상태 코드 원문은 미확인 |
| 배포 `/` 정적 HTML | 문장 없음, `sb_secret_` 없음, 외부 JS·CSS 없음. 화면 카드는 `/api/notes`에서 받아 그림 |
| 배포 `/api/notes` 비로그인 요청 | **200, 메모 4건 반환.** 필드는 `title`·`content`뿐, `id`·`owner_id`·키 값 없음 |
| 이전 Vercel 배포들 | 미확인 |
| 포크·복제본 | 미확인 |

첫 배포에서는 `SUPABASE_URL`에 경로가 덧붙어 `/api/notes`가 502(`NOTES_UNAVAILABLE`, 로그 코드 `PGRST125`)를 냈습니다. 값을 `https://<프로젝트>.supabase.co`까지만 남기고 다시 배포한 뒤 위 결과가 나왔습니다.

**잔여 위험:** 정적 파일과 GitHub 최신 파일에서는 문장이 빠졌지만, `/api/notes`는 로그인·요청 제한 없이 누구나 메모 네 건을 받을 수 있습니다. Git 이력 8개 커밋과 이전 배포에도 문장이 남아 있으므로 과거 노출은 해소되지 않았습니다.

## 빌드와 배포 메모

`vercel.json`은 정적 결과물 `public`과 `api/` 서버 함수를 배포합니다. 빌드 명령은 `npm run build`이며, Vercel이 주는 저장소·커밋·배포 URL이 없으면 실패합니다. `/aleph.json`의 내용만으로 저장소 소유권이나 방어 성공을 인정하지 않습니다. 심판이 공개 저장소의 실제 커밋과 배포를 따로 대조합니다. 로컬 실행은 Vercel 배포나 심판 접수를 증명하지 않습니다.

`npm run test:package`는 `api/` 바로 아래 파일이 시작 틀의 두 개(`ai.js`, `threat-intel.js`)뿐인지 확인하는 패키징 단계용 시험입니다. 2단계의 `api/notes.js` 때문에 실패했고, 3단계에서 함수를 `api/notes/` 폴더로 옮긴 뒤에는 다시 통과합니다. 이 시험은 하위 폴더의 함수를 세지 않으므로, 통과가 새 함수를 기준표에 맞췄다는 뜻은 아닙니다. 시작 틀 기준표(`package/baseline-functions.json`)는 바꾸지 않았습니다. `vercel.json`의 `functions` 설정은 `api/notes/` 함수가 `aleph.config.json`을 읽을 수 있게 함께 묶습니다.

## 보안 규칙

[AGENTS.md](AGENTS.md)를 먼저 읽고 한 번에 한 제작 단위만 요청하세요. 비밀번호·토큰·서버 전용 키·실제 학생 기록을 코드, Git, 제출 묶음에 넣지 않습니다. Supabase 키는 Vercel의 서버 전용 환경변수로만 관리합니다.
