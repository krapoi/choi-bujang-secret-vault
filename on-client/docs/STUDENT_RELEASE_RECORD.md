# 비둘기(케셰브) 릴리스·재현 기록

이 문서는 22단계 「최종 커밋의 새 환경 재현과 릴리스 기록」의 학생 문서입니다. 실행 방법은 `docs/STUDENT_RUNBOOK.md`(21단계)를 따르며, 이 문서는 그 설명서대로 **새 빈 폴더에서 같은 커밋을 다시 실행한 기록**, 버전·지원 범위, 데이터 보존 계획을 남깁니다.

## 0. 기록의 성격 구분

| 구분 | 뜻 | 이 문서에서의 표시 |
|---|---|---|
| 실제 실행 검증 | 명령을 실제로 실행하고 출력·응답·화면을 관찰한 것 | **실행** (환경을 함께 적음) |
| 시연(demo) | `npm run demo`의 예제 자료로 화면을 본 것. 실제 회사 시스템 연결이 아님 | **demo** |
| 원문 확인 | 코드·설정 파일을 읽고 대조한 것. 실행 결과가 아님 | **원문** |
| 학생 진술 | 학생이 자기 PC에서 했다고 적은 내용. 서버가 확인한 것이 아님 | **학생 진술** |
| 미확인 | 실행하지 않았거나 결과를 기록하지 못한 것 | **미확인** + 원인 |

ALEPH 서버의 AI 원문 검토 통과는 코드·문서를 읽은 결과이며, 이 앱이 실제 환경에서 동작한다는 실행 증명이 아닙니다. 22단계 통과는 원문 검토 기준의 수료이며 실제 운영 인증이나 v1.0 인증이 아닙니다.

## 1. 제출 정보와 버전

| 항목 | 값 |
|---|---|
| 저장소 | `https://github.com/krapoi/choi-bujang-secret-vault` (공개 저장소) |
| 재현 대상 브랜치 | `step-21` |
| 재현 대상 커밋(40자리) | `22f7d678b8ffa00b1e3258d4db59ecbc745fff30` |
| 22단계 제출 브랜치 | `step-22` (재현 대상 커밋 위에 문서만 추가·수정: 이 기록, README, 설명서) |
| 릴리스 이름 | **비둘기 v0.22.0-rc.1 (검증 중 버전)**. 실제 집행 연결 등 미완료 항목이 있어 v1.0이 아닙니다 |
| 시작 틀 | `alekov-client-starter` 0.2.21 (`on-client/package.json`) |
| 런타임 요구 | Node.js 22~24, 시작 틀 기준 24.19.0. 외부 npm 의존성 0개 |

22단계 제출 커밋과 재현 대상 커밋의 차이는 문서 파일(`on-client/docs/STUDENT_RELEASE_RECORD.md` 추가, `README.md`·`on-client/docs/STUDENT_RUNBOOK.md`의 링크·버전·재현 결과 문장과 재현 중 발견한 실행 위치 오류 안내)뿐이며, 코드·설정 견본·실행 진입점(`package.json` 스크립트, `src/server.mjs`, `student/extension.mjs`, `tools/start-alekov.ps1`)은 같습니다. 대조 명령: `git diff --stat 22f7d678b8ffa00b1e3258d4db59ecbc745fff30 step-22`.

### 단계별 커밋 이력(커밋 기록 기준)

| 단계 | 커밋 | 내용 |
|---|---|---|
| 13 시작 틀 | `44203d6` | 시작 틀 0.2.21 `on-client` 원본 추가 |
| 13 | `02abc0a` | `renderIdentity` |
| 14 | `d14a942` | `renderDecision` |
| 15 | `1bfd4e1` | `renderEvents` |
| 16 | `6c6692d` | `renderStatus`, 상세의 미지원 조치 |
| 17 | `a4679da` | `renderAiConnection`, `renderExplanation` 기초 |
| 18 | `256b31f` | `renderExplanation` 완성 |
| 19 | `7c15345` | `renderAction` |
| 20 | `7b825eb` | `renderVulnerabilities` |
| 21 | `b6683ce`, `22f7d67` | 학생 실행 설명서·구성도, 보완 |

각 단계의 포털 판정은 그 단계 커밋에 대한 것입니다. 서로 다른 커밋의 판정을 합쳐 최종 버전 전체 성공으로 보지 않으며, 아래 2장의 재현 결과만 재현 대상 커밋 하나에 대한 기록입니다.

## 2. 새 환경 재현 기록

### 2.1 재현 A — 리눅스 작업 환경, 실제 실행 (2026-12-22 15:36~15:37 KST)

수업용 AI 작업 환경(리눅스 컨테이너)에서 실행했습니다. Windows가 아니므로 `tools/start-alekov.ps1`은 실행하지 않았고, 설명서 4장의 `npm run …` 명령으로 확인했습니다.

| 순서 | 절차(설명서 기준) | 관찰 결과 | 구분 |
|---|---|---|---|
| 1 | 원래 작업 폴더 보존 | 원래 작업 폴더는 그대로 두고 `git status` 변경 0건 확인. 재현은 별도 빈 폴더에서 진행 | 실행 |
| 2 | 새 빈 폴더 준비 | 빈 폴더(항목 0개) 생성 | 실행 |
| 3 | `git clone https://github.com/krapoi/choi-bujang-secret-vault.git` → `git checkout 22f7d67…` | `git rev-parse HEAD` = `22f7d678b8ffa00b1e3258d4db59ecbc745fff30`, 작업 트리 변경 0건 | 실행 |
| 4 | 런타임 확인 | `node -v` = `v22.23.5`, `npm --version` = `10.9.9` (지원 범위 22~24 안, 기준 24.19.0과는 다름) | 실행 |
| 5 | 설정 확인 | `on-client/.env.example` 있음. `.env`·인증·자격 파일은 복사하지 않음(새 폴더에 없음) | 실행 |
| 6 | 설치 | 외부 의존성이 없어 `npm install` 불필요(`package.json`에 `dependencies` 없음) | 원문 |
| 7 | 제공 코드 무결성 | 시작 틀 목록 파일(`.on-starter-manifest.json`) 75개 해시와 대조: 바뀐 파일은 `student/extension.mjs` 하나, 추가 파일은 `docs/STUDENT_RUNBOOK.md` 하나, 빠진 파일 0개 | 실행 |
| 8 | `npm run check` | `node --check student/extension.mjs` 오류 없이 종료(15:36:20) | 실행 |
| 9 | `npm run demo` | `케셰브 예제: http://127.0.0.1:5189` 출력(15:36:34). `ExperimentalWarning: SQLite …` 경고 함께 출력, 서버는 계속 실행 | 실행 |
| 10 | HTTP 확인 | `/`, `/api/me`, `/api/apps`, `/api/events`, `/api/devices`, `/api/sessions`, `/api/diagnostics`, `/student/extension.mjs` 모두 200. `/api/me`의 `meta.mode` = `demo` | 실행·demo |
| 11 | 브라우저 확인(헤드리스 Chrome, 1280px) | 3장 표의 학생 칸 결과. 페이지 스크립트 오류 0건(15:36:51~15:37:04) | 실행·demo |
| 12 | 종료 | 서버 프로세스에 SIGINT(Ctrl+C와 같은 신호) → 15:37:13에 `http://127.0.0.1:5189/` 연결 불가 확인 | 실행 |
| 13 | 재실행(`npm start`, 기본 미연결) | `케셰브 연결 확인: http://127.0.0.1:5189`(15:37:17). `/` 200, `/api/me`·`/api/events`는 503 `ENGINE_NOT_CONNECTED`(`meta.mode` = `disconnected`), `/api/diagnostics` 200(`engine.code` = `ENGINE_NOT_CONNECTED`) | 실행 |
| 14 | 재실행 화면 | 학생 칸 13: 「연결 없음」「연결 실패: 기존 서버·에이전트의 연결을 확인할 수 없습니다…」, 15: 「기록을 불러오지 못했습니다: …」 | 실행 |
| 15 | 다시 종료 | 15:37:33 연결 불가 확인. 재현 폴더 작업 트리 변경 0건(실행이 파일을 바꾸지 않음) | 실행 |

### 2.2 재현 B — Windows 실습 PC, 학생 진술 (2026-12-22 15:44~15:54 KST)

학생이 Windows 실습 PC에서 직접 실행하고, PowerShell 창과 브라우저(Microsoft Edge) 화면을 수업용 AI에 보여 주며 확인한 기록입니다. 서버가 확인한 결과가 아닙니다.

| 순서 | 절차(설명서 기준) | 관찰 결과 | 구분 |
|---|---|---|---|
| 1 | 사전 준비 | 처음에는 `git`·`node`가 인식되지 않아 winget으로 Git과 Node.js 24를 설치. `npm`(npm.ps1)은 실행 정책으로 차단되어 `npm.cmd` 사용 | 학생 진술 |
| 2 | 기존 작업 폴더 보존 확인 | 기존 clone 폴더에서 `git status` → `On branch step-17`, `nothing to commit, working tree clean`, `git log --oneline -1` → `a4679da`. 이 폴더는 건드리지 않음 | 학생 진술 |
| 3 | 새 빈 폴더에 clone | 바탕화면에 새 폴더 `bidulgi-repro`를 만들어 `git clone … .` → `git checkout 22f7d678b8ffa00b1e3258d4db59ecbc745fff30` → `HEAD is now at 22f7d67`, `git rev-parse HEAD` = `22f7d678b8ffa00b1e3258d4db59ecbc745fff30`, `git status` 변경 없음(`HEAD detached at 22f7d67`) | 학생 진술 |
| 4 | 런타임·설정 확인 | `node -v` = `v24.22.3`, `npm.cmd --version` = `11.19.1`, `Test-Path .env.example` = `True`, `Test-Path .env` = `False`(설정·인증 파일 복사 안 함) | 학생 진술 |
| 5 | `npm.cmd run check` | `node --check student/extension.mjs` 출력 뒤 오류 없이 종료 | 학생 진술 |
| 6 | `npm.cmd run demo` → 브라우저 | 업무 앱 학생 칸: `[허용] 접근 허용(allow) · 대상 앱: library`(판정 시각 15:47:31), `[거부] 접근 거부(deny) · 대상 앱: repository`(15:47:36), `[추가 확인] 추가 인증 또는 확인 필요(challenge) · 대상 앱: approval`(15:47:40). 보안 기록 학생 칸: 「전체 1건 중 1건 표시(최신순)」, `event-01`, 필터 3개. 「AI 설명 요청」 → `ON_AI_PROVISIONING_PENDING`(권한 준비 중), 기록 유지. 조치 학생 칸: `[미실행] 아직 미실행(idle)`, 「조치 준비」 버튼 없음 | 학생 진술·demo |
| 7 | 종료(`Ctrl+C`) | 브라우저 새로고침 시 `127.0.0.1 연결을 거부했습니다`(`ERR_CONNECTION_REFUSED`) | 학생 진술 |
| 8 | 재실행 시도(새 창) | 새 PowerShell 창이 `C:\WINDOWS\system32`에서 열려 `npm.cmd start`가 `npm error code ENOENT … C:\Windows\System32\package.json`으로 실패. 실행 위치 문제이며 코드 문제 아님(설명서 10장 오류 표에 추가) | 학생 진술 |
| 9 | 재실행(`cd …\bidulgi-repro\on-client` → `npm.cmd start`) | `케셰브 연결 확인: http://127.0.0.1:5189` 출력. Node v24.22.3에서는 SQLite 경고가 나오지 않음 | 학생 진술 |
| 10 | 재실행 화면(기본 미연결) | 보호 현황 학생 칸 `renderIdentity`: 「현재 로그인」「연결 없음」「연결 실패: 기존 서버·에이전트의 연결을 확인할 수 없습니다. 연결 어댑터를 먼저 확인하세요.」, 「내 기기」도 「연결 없음」. 제공 카드: 「확인 불가(요청 실패)」 | 학생 진술 |
| 11 | `tools/start-alekov.ps1` 실행 | **미확인**(이번 재현은 `npm.cmd` 명령으로 진행) | 미확인 |
| 12 | demo 실행 창의 `케셰브 예제: …` 문구, demo 보호 현황 학생 칸 | **미확인**(화면을 기록하지 않음) | 미확인 |

## 3. 13~21단계 기능별 결과(재현 대상 커밋 기준)

확인 시각은 모두 2026-12-22 KST, 재현 A(리눅스 작업 환경)의 값입니다. 「재현 B」 열은 Windows 실습 PC 학생 진술(2.2)의 결과입니다. 브라우저 확인은 한 번의 자동 점검 구간(15:36:51~15:37:04)에 차례로 진행해 항목별 시각 대신 구간으로 적었습니다. 「모의 데이터」 열은 단계 개발 중 각 단계 커밋에서 학생 함수에 만든 입력을 넣어 본 것으로, 재현 대상 커밋의 실행 결과가 아니라 참고용입니다.

| 단계 | 기능(학생 함수) | 재현 A 결과(demo / 기본 미연결) | 확인 시각 | 근거 | 재현 B(Windows, 학생 진술) | 실제 시스템 연결 | 미확인 원인 |
|---|---|---|---|---|---|---|---|
| 13 | 사용자·기기·세션(`renderIdentity`) | demo: 「예제 자료 · 실제 연결 아님」「연습 사용자 (ID practice-user)」. 기본: 「연결 없음」「연결 실패: …」 | 15:36:51~15:37:04 / 15:37:17 | 헤드리스 Chrome 학생 칸 글자 | 기본 미연결 화면 확인(demo 화면은 미기록) | 미확인 | 개인 SDP 설정 미준비(운영자 담당) |
| 13 | 세 메뉴 키보드 이동 | Tab으로 메뉴 진입 후 ↓·↑·Enter로 업무 앱·보안 기록·보호 현황 이동 | 15:36:51~15:37:04 | 초점 요소 id 순서 | 미확인 | 해당 없음 | — |
| 14 | 접근 판정(`renderDecision`) | `[허용] 접근 허용(allow)`, `[거부] 접근 거부(deny)`, `[추가 확인] 추가 인증 또는 확인 필요(challenge)` | 15:36:51~15:37:04 | 학생 칸 글자 | allow·deny·challenge 확인 | 미확인 | SDP 판정 미연결 |
| 15 | 기록 목록·상세(`renderEvents`) | 「전체 1건 중 1건 표시(최신순)」, `event-01 상세` → `data-student-event-detail=event-01` | 15:36:51~15:37:04 | 학생 칸 글자·속성 | 목록·필터 확인(상세 버튼은 미기록) | 미확인 | SDP 감사 기록 미연결 |
| 16 | 기기·세션·알림·도움정보(`renderStatus`) | 「등록 기기」「세션」「알림 (2건)」, 도움정보 6개 값(requestId·component·version·checkedAt·engine.mode·engine.code) | 15:36:51~15:37:04 | 학생 칸 글자 | 미확인 | 미확인 | SDP 미연결 |
| 16 | 미지원 조치 버튼 | demo 기록의 `supportedActions`가 빈 배열 → 버튼 0개(정상) | 15:36:51~15:37:04 | 요소 개수 | 미확인 | 해당 없음 | 지원 조치가 있는 기록이 없음 |
| 17 | AI 연결 점검(`renderAiConnection`) | `[권한 준비 중] AI 연결 점검 실패`(`ON_AI_PROVISIONING_PENDING`) | 15:36:51~15:37:04 | 학생 칸 글자 | 미확인 | 미확인 | 계정 연결·AI 앱 승인·운영자 권한 미준비 |
| 18 | AI 설명(`renderExplanation`) | 「보안 기록에서 기록을 먼저 고르세요…」(요청 전) | 15:36:51~15:37:04 | 학생 칸 글자 | 요청 → `ON_AI_PROVISIONING_PENDING`, 기록 유지 확인 | 미확인 | 실제 AI 설명 호출 미실행(권한 미준비, 유료 요청 반복 금지) |
| 19 | 조치 상태(`renderAction`) | `[미실행] 아직 미실행(idle)`, 「조치 준비」 버튼 0개 | 15:36:51~15:37:04 | 학생 칸 글자·버튼 개수 | `[미실행] 아직 미실행(idle)` 확인 | 미확인 | 조치 집행기 연결 미준비(실제 집행 요청하지 않음) |
| 20 | 패키지 취약점(`renderVulnerabilities`) | `[조회 준비 미완료] 조회 준비 미완료(not_configured)` | 15:36:51~15:37:04 | 학생 칸 글자 | 미확인 | 미확인 | 조회 대상 프로젝트·허용 목록 미준비(운영자 담당) |
| 21 | 설명서·구성도 | 설명서 4~6장 명령·주소·시작 문구가 재현 A 출력과 일치 | 15:36~15:37 | 재현 A 2.1 표 | 명령·주소·시작 문구 일치. system32 실행 위치 오류 발견→설명서 보완 | 해당 없음 | Windows 실행 도구 절차는 미확인 |

## 4. 이동 가능한 구성

- **필요한 파일**: Git 저장소 전체. 앱 실행에는 `on-client/` 폴더만 필요하며, 외부 npm 패키지를 받지 않습니다.
- **설정 예시**: `on-client/.env.example`(비밀값 없음). 실제 값이 필요하면 `.env`로 복사해 `node --env-file=.env src/server.mjs`로 실행합니다. `.env`는 커밋·복사하지 않습니다.
- **설치 절차**: Node.js 22~24 설치 → `git clone` → `cd on-client` → `npm run check`(Windows는 `npm.cmd`) → `npm run demo` 또는 `npm start`. 자세한 절차는 설명서 3~6장.
- **절대 경로·비밀값 의존 없음**: 코드와 문서는 저장소 안의 상대 경로만 씁니다. 개인 SDP 설정·native 호스트 설정·자격은 실행할 때 옵션이나 실행 도구가 프로젝트 밖에서 따로 준비하며, 없으면 기본 미연결로 실행됩니다(재현 A 13번).

## 5. 데이터 보존 계획

| 데이터 | 저장 위치 | 보존·백업 | 복원 | 제한 |
|---|---|---|---|---|
| 학생 코드·문서(`student/extension.mjs`, `docs/STUDENT_*.md`, `README.md`) | Git 저장소 | 커밋 후 GitHub 원격(`step-13`~`step-22` 브랜치)에 푸시하는 것이 백업입니다 | 새 폴더에서 `git clone` 후 `git checkout <40자리 커밋>`(재현 A 3번과 같은 절차) | 커밋·푸시하지 않은 변경은 보존되지 않습니다. 커밋 전 `git status`로 확인합니다. 공개 저장소이므로 비밀값을 넣지 않습니다 |
| 계정 연결 설정·앱 전용 AI 자격 | 프로젝트 밖 `%USERPROFILE%\.aleph-keshev-<프로젝트 키>`(실행 도구가 준비) | 백업·복사·커밋하지 않습니다 | 새 환경에서는 앱의 「계정 연결 확인」과 「AI 연결 시작」을 다시 진행합니다. 문제가 있으면 담당자에게 확인합니다 | 다른 PC나 다른 사람의 파일을 복사해 쓰지 않습니다 |
| `.env`, 개인 SDP 설정 파일·인증서 | 프로젝트 밖(운영자 안내 경로) 또는 커밋 제외 파일 | 백업·커밋하지 않습니다 | 운영자 안내에 따라 다시 받습니다 | `.gitignore`가 `.env`·`.env.*`를 제외합니다(설정 견본 `on-client/.env.example`만 예외) |
| 조치 기록(SQLite) | 운영자가 설정 파일로 지정한 경우에만 사용. 앱이 새로 만들지 않음 | 운영자 관리 | 운영자 관리 | 학생 백업 대상이 아닙니다. 현재 집행기 미연결 |
| 화면에 보이는 판정·기록·설명 | 원천 시스템(SDP·AI 게이트웨이)의 응답. 학생 화면은 브라우저 저장소를 쓰지 않음 | 앱이 저장하지 않습니다 | 「다시 불러오기」로 다시 조회합니다 | 새로고침하면 화면 표시는 사라집니다 |
| 1~12단계 자료실 데이터 | 저장소 루트의 1~12단계 구성(Supabase 등) | 루트 `README.md` 10단계의 정책 사본·해시 검증 절차 | 같은 절차의 시험 사본 복원 | 이번 `on-client` 앱과 별개이며 22단계 재현 범위가 아닙니다 |

## 6. 지원 범위와 미해결 사항

- **지원**: Windows + Node.js 22~24(기준 24.19.0)에서 `on-client` 실행. 리눅스에서는 `npm run demo`·`npm start` 실행과 화면을 재현 A로 확인했습니다(`tools/start-alekov.ps1`은 Windows 전용).
- **미해결·미확인**:
  1. 실제 회사 시스템(SDP) 연결: 개인 SDP 설정이 준비되지 않아 미확인.
  2. AI 연결 승인과 실제 사건 설명: 운영자 권한이 준비되지 않아 `ON_AI_PROVISIONING_PENDING`까지만 확인.
  3. 보안 조치 실제 집행(19단계): 집행기 연결이 준비되지 않았고, 시험 삼아 집행을 요청하지 않음.
  4. 실제 프로젝트 패키지의 OSV 조회(20단계): 조회 대상·허용 목록이 준비되지 않아 `not_configured`까지만 확인.
  5. Windows 실습 PC의 `tools/start-alekov.ps1` 실행과 일부 화면(세 메뉴 키보드 이동, 16·17·20단계 학생 칸): 이번 학생 진술에 기록하지 않음(2.2의 11·12번, 3장 표).
  6. 시작 틀 0.2.22에서 추가된 `ON_AI_LOGIN_REQUIRED` 화면: 이 저장소는 0.2.21이라 미확인(학생 코드는 이 코드를 구분하도록 준비).
- 위 항목이 남아 있으므로 이 릴리스는 **검증 중 버전**입니다.
