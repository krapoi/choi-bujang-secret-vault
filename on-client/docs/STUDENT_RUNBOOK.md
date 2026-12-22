# 비둘기(케셰브) 학생 실행 설명서와 시스템 구성도

이 문서는 13~21단계에서 학생이 작성한 보안 Agent **비둘기**를 다른 사람이 실제 폴더와 명령을 확인하며 실행할 수 있도록 정리한 학생 문서입니다. 시작 틀이 제공한 문서(`README.md`, `docs/STUDENT_LAUNCH_GUIDE.md`, `docs/CONNECTION_TROUBLESHOOT.md` 등)는 고치지 않았고, 이 문서는 그 위에 학생이 확인한 내용과 작성 범위를 더합니다.

- **비둘기**: ALEPH 포털에서 붙인 이 앱의 이름입니다. 시작 틀의 기본 이름은 **케셰브(KESHEV)**이며, 실행 창과 서버 로그에는 `케셰브`로 표시됩니다. 같은 앱입니다.
- **목적**: 직원이 자기 로그인 사용자·기기·세션, 업무 앱 접근 판정, 본인 접속 기록과 XDR 경보, 등록 기기·알림, AI 연결 상태와 근거 기반 AI 설명, 보안 조치 상태, 설치 패키지의 알려진 취약점 조회 결과를 한 화면에서 구분해 보는 것입니다.
- **하지 않는 일**: 악성코드 검사·치료, 실시간 전체 위협 탐지, 다른 직원 기록 조회, 학생 화면에서의 조치 실행은 하지 않습니다.

비밀값(API 키·토큰·비밀번호·인증서·개인키)은 이 문서, 코드, 커밋에 넣지 않습니다.

새 빈 폴더에서 이 설명서대로 다시 실행한 결과, 버전(v0.22.0-rc.1, 검증 중)과 데이터 보존 계획은 `docs/STUDENT_RELEASE_RECORD.md`(22단계)에 기록했습니다.

## 1. 지원 환경과 실제로 확인한 버전

| 항목 | 기준(시작 틀) | 실제로 확인한 값 | 비고 |
|---|---|---|---|
| 운영체제 | Windows PC(실행 도구가 PowerShell 스크립트) | Windows 실습 PC에서 PowerShell 사용 확인 | 리눅스 작업 환경에서는 `node src/server.mjs --demo`만 실행해 확인 |
| Node.js | 22~24, 수업 기준 **24.19.0** (`package.json`의 `engines.node`: `24.19.0`) | Windows 실습 PC: `node -v` → `v24.22.3` / 리눅스 작업 환경: `v22.23.5` | 25 이상 또는 21 이하는 `tools/start-alekov.ps1`이 실행을 멈춥니다. 24.19.0이 아니면 참고 문구만 나옵니다 |
| npm | Node.js와 함께 설치 | Windows 실습 PC: `npm.cmd --version` → `11.19.1`. `npm`(npm.ps1)은 실행 정책으로 차단됨 → `npm.cmd`로 실행 / 리눅스 작업 환경: `10.9.9` | PC 보안 설정은 바꾸지 않습니다 |
| Git | 커밋·브랜치 전환에 필요 | Windows 실습 PC에 winget으로 설치 후 `git clone`·`git checkout <커밋>` 동작 확인 | 버전 번호는 기록하지 않았음(미확인) |
| 외부 npm 의존성 | 0개 | `package.json`에 `dependencies` 없음 | `npm install`이 필요 없습니다 |
| 브라우저 | PC 브라우저 | 리눅스 작업 환경의 헤드리스 Chrome(1280px), Windows 실습 PC의 Microsoft Edge에서 화면 확인(학생 진술, `docs/STUDENT_RELEASE_RECORD.md` 2.2) | 확인한 화면 범위는 릴리스 기록 3장 |

## 2. 폴더 구조와 작업 위치

Git 저장소의 최상위는 `on-client`가 아니라 그 위의 **프로젝트 폴더**입니다. 앱은 프로젝트 폴더 안의 `on-client`(앱 폴더)에서 실행합니다.

```text
choi-bujang-secret-vault/            ← 프로젝트 폴더(Git 최상위). 커밋·브랜치 전환은 여기서
├─ README.md                         ← 1~12단계 기록 + 13~21단계 요약(학생 작성)
├─ AGENTS.md, src/, public/, api/ …  ← 1~12단계 자료실(이번 앱과 별개, 그대로 보존)
└─ on-client/                        ← 앱 폴더. 실행은 여기서
   ├─ package.json                   ← start / demo / check 스크립트, engines.node 24.19.0
   ├─ .env.example                   ← 비밀 없는 설정 견본(실제 .env는 커밋하지 않음)
   ├─ tools/start-alekov.ps1         ← 제공 실행 도구(Node 버전·포트·폴더 확인 후 서버 실행)
   ├─ src/server.mjs                 ← 제공 로컬 앱 서버(127.0.0.1 전용)
   ├─ src/engine/ , student/engine-adapter.mjs   ← 접근 제어·XDR(SDP) 연결부(기본 미연결)
   ├─ src/ai/                        ← AI 게이트웨이(CLCO) 점검·설명, 앱 전용 자격 보관(credential-vault, vault-service)
   ├─ src/connection/                ← 계정 연결(native-login, native-context)과 AI 연결 관리(manager.mjs)
   ├─ src/actions/                   ← 보안 조치 준비·집행·결과 조회 연결부
   ├─ src/vulnerabilities/           ← package-lock.json 대조와 OSV 조회
   ├─ public/index.html, app.js …    ← 제공 화면(브라우저). public/ai-connect.mjs 는 계정 연결·AI 연결 버튼 처리
   ├─ student/extension.mjs          ← 학생 작성 화면 함수(13~20단계). 앱이 실제로 불러오는 학생 파일
   ├─ examples/pc-saas/              ← 시작 틀 제공 참고 예제(앱이 불러오지 않음, 학생 작성 아님)
   └─ docs/STUDENT_RUNBOOK.md        ← 이 문서
```

이 저장소에서 13~21단계 작업은 단계별 브랜치(`step-13` … `step-21`)에 커밋되어 있습니다. 각 브랜치는 앞 단계 브랜치 위에 쌓여 있어, 마지막 브랜치에 앞 단계 함수가 모두 들어 있습니다.

## 3. 처음 받기와 PowerShell 여는 위치

1. 파일 탐색기에서 프로젝트를 받을 폴더(예: 바탕화면)를 엽니다. 주소 표시줄에 `powershell`을 입력하고 Enter를 누르면 그 폴더에서 PowerShell 창이 열립니다.
2. 저장소를 받고 브랜치로 전환합니다.

```powershell
git clone https://github.com/krapoi/choi-bujang-secret-vault.git
cd choi-bujang-secret-vault
git switch step-21
```

3. 앱 폴더로 이동합니다.

```powershell
cd on-client
```

이미 받은 프로젝트라면 프로젝트 폴더에서 `git fetch origin` 뒤 `git switch <브랜치>`로 전환합니다. 기존 작업 폴더의 파일을 지우거나 덮어쓰지 않습니다. Git 저장소가 아닌 폴더에서 `git fetch`를 실행하면 `fatal: not a git repository`가 나오므로, 그때는 새 폴더에 `git clone`으로 받습니다.

## 4. 실행 명령

앱 폴더(`on-client`)의 PowerShell에서 실행합니다.

| 목적 | 명령 | 동작(코드 기준) |
|---|---|---|
| 문법 확인 | `npm.cmd run check` | `node --check student/extension.mjs`. 학생 파일의 문법만 확인하며 실행 확인이 아닙니다 |
| 예제 화면 | `npm.cmd run demo` | `node src/server.mjs --demo`. 예제 자료이며 실제 연결이 아닙니다 |
| 기본 실행 | `npm.cmd start` | `node src/server.mjs`. 기본은 회사 시스템(SDP) 미연결(`evidenceMode: 'disconnected'`) |
| 제공 실행 도구 | `powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1` | Node 22~24, 포트, 앱 폴더를 확인한 뒤 서버를 켭니다. `-Demo`, `-Port 5190`, `-Background`, `-NoNativeHost` 옵션이 있습니다 |
| 설정 파일 사용 | `node --env-file=.env src/server.mjs` | `.env.example`을 복사해 만든 `.env`를 읽습니다. `.env`는 커밋하지 않습니다 |

`npm run …`이 `이 시스템에서 스크립트를 실행할 수 없으므로 … npm.ps1 파일을 로드할 수 없습니다`로 멈추면 `npm` 대신 `npm.cmd`를 씁니다. 실행 정책을 바꾸지 않습니다.

`.env.example`의 항목(비밀 없음): `ON_PORT=5189`, `ON_ENGINE_ADAPTER=./student/engine-adapter.mjs`, `ON_AI_MODEL=aleph/auto`, `ON_PROJECT_DIRECTORY=`(20단계 조회 대상 프로젝트, 담당자 준비), `ON_APPROVED_PUBLIC_PACKAGES=[]`(20단계 공개 조회 허용 목록, 담당자 준비).

## 5. 브라우저 주소와 정상 시작 신호

- 주소: `http://127.0.0.1:5189/` (서버는 `127.0.0.1`에만 열리며 다른 PC에서 접속할 수 없습니다. `-Port`나 `ON_PORT`로 바꾸면 주소도 같은 번호로 엽니다.)
- 정상 시작 신호(코드에 있는 문구):
  - `npm.cmd run demo`: `케셰브 예제: http://127.0.0.1:5189`
  - `npm.cmd start`: `케셰브 연결 확인: http://127.0.0.1:5189`
  - 실행 도구: `케셰브가 켜졌습니다. 브라우저에서 http://127.0.0.1:5189/ 을 여세요.` 와 `서버가 응답한 것만 확인했습니다. AI 연결 상태는 화면에서 따로 확인해 주세요.`
  - Node.js 버전에 따라 `ExperimentalWarning: SQLite is an experimental feature`가 함께 나올 수 있습니다. 경고이며 서버는 계속 실행됩니다(리눅스 작업 환경 Node v22.23.5에서는 나왔고, Windows 실습 PC Node v24.22.3에서는 나오지 않았습니다).
- 화면: 위쪽 메뉴 「보호 현황」「업무 앱」「보안 기록」이 보이면 정상입니다. 「다시 불러오기」 버튼으로 자료를 다시 조회합니다.

## 6. 종료와 재실행

1. **종료**: 서버를 실행한 PowerShell 창에서 `Ctrl+C`를 누릅니다. `-Background`로 켰다면 안내된 프로세스 번호의 `node`를 작업 관리자에서 종료합니다.
2. **재실행**: 같은 앱 폴더에서 4장의 명령을 다시 실행합니다. 실행·종료는 학생 파일을 바꾸지 않습니다.
3. **코드 갱신 후 재실행**: 프로젝트 폴더에서 `git fetch origin` → `git switch <브랜치>`(또는 `git pull`) → `cd on-client` → `npm.cmd run check` → `npm.cmd run demo` 순서입니다. 브라우저는 새로고침합니다.

## 7. 시스템 구성도

### 7.1 Mermaid

```mermaid
flowchart LR
  subgraph PC["학생 PC"]
    browser["브라우저<br/>public/index.html · public/app.js<br/>student/extension.mjs(학생 화면 함수)"]
    connui["연결 버튼 처리<br/>public/ai-connect.mjs"]
    server["로컬 앱 서버<br/>src/server.mjs<br/>127.0.0.1:5189 /api/*"]
    native["계정 연결<br/>src/connection/native-login.mjs<br/>src/connection/native-context.mjs"]
    connmgr["AI 연결 관리<br/>src/connection/manager.mjs<br/>src/ai/connection.mjs"]
    vault["앱 전용 자격 보관<br/>src/ai/credential-vault.mjs<br/>src/ai/vault-service.mjs<br/>(프로젝트 밖 Windows 사용자 폴더)"]
    adapter["엔진 연결부<br/>student/engine-adapter.mjs<br/>src/engine/sdp-host.mjs"]
    aisvc["AI 점검·설명<br/>src/ai/service.mjs"]
    actsvc["조치 연결부<br/>src/actions/"]
    vuln["패키지 조회<br/>src/vulnerabilities/<br/>package-lock.json · node_modules"]
  end
  aleph["ALEPH 포털<br/>https://aleph-omega.vercel.app<br/>계정 확인·AI 앱 승인"]
  sdp["접근 제어·XDR 시스템(SDP·기존 엔진)<br/>본인·기기·세션·판정·기록·조치 집행"]
  gate["AI 게이트웨이(CLCO)<br/>https://ai-classroom-gateway-production.up.railway.app<br/>앱 권한·사용량·모델"]
  provider["AI 공급사<br/>모델 응답"]
  osv["OSV<br/>https://api.osv.dev/v1/querybatch"]

  browser --- connui
  connui -- "POST /api/native-login/start·status·redeem·current·cancel" --> server
  connui -- "POST /api/ai/connect/start·finish·status·cancel" --> server
  browser -- "GET /api/me·apps·events·devices·sessions·diagnostics<br/>POST /api/access" --> server
  browser -- "POST /api/ai/check · /api/ai/explain" --> server
  browser -- "POST /api/actions/prepare·execute·result" --> server
  browser -- "GET /api/vulnerabilities" --> server
  server --> native
  native -. "확인 번호 승인 확인" .-> aleph
  server --> connmgr
  connmgr --> native
  connmgr -. "AI 앱 승인 확인" .-> aleph
  connmgr -- "승인된 앱 전용 자격 저장" --> vault
  connui -. "승인 페이지 열기(사용자가 직접)" .-> aleph
  server --> adapter
  adapter -. "개인 SDP 설정이 있을 때만(기본 미연결)" .-> sdp
  server --> aisvc
  aisvc -- "자격 읽기" --> vault
  aisvc -. "운영자 권한 준비 후" .-> gate
  gate -.-> provider
  server --> actsvc
  actsvc -. "집행기 연결 준비 전(미연결)" .-> sdp
  server --> vuln
  vuln -. "허용 목록이 있을 때만" .-> osv
```

실선은 이 저장소 코드 안의 호출 관계입니다. 점선은 외부 연결이며, 설정이나 운영자 준비가 있어야 열립니다. 계정 연결은 `tools/start-alekov.ps1`이 `tools/prepare-native-host.ps1`로 준비한 native 호스트 설정이 있을 때만 켜지며, 없으면 `/api/native-login/*`은 `NATIVE_HOST_DISABLED`로 응답합니다(`npm.cmd start`·`npm.cmd run demo`로 켠 경우). AI 연결 관리(`manager.mjs`)는 확인 번호·승인 결과를 서버 메모리와 자격 보관소 안에서만 다루고, 브라우저에는 고정된 공개 상태(`awaiting_approval`·`checking`·`connected`·`error`·`unknown`·`cancelled`)만 돌려줍니다. 기본 실행(`npm.cmd start`)에서는 SDP 미연결, 데모(`npm.cmd run demo`)에서는 예제 자료를 씁니다.

### 7.2 같은 내용의 글(ASCII)

```text
[브라우저: public/app.js + public/ai-connect.mjs + student/extension.mjs]
      │  HTTP (127.0.0.1:5189, /api/*)
      ▼
[로컬 앱 서버: src/server.mjs]
      ├─▶ [계정 연결: src/connection/native-login.mjs] ─ ─▶ [ALEPH 포털]               (/api/native-login/*, native 호스트 설정 시에만)
      ├─▶ [AI 연결 관리: src/connection/manager.mjs] ─ ─▶ [ALEPH 포털 AI 앱 승인]       (/api/ai/connect/start·finish·status·cancel)
      │        └─▶ [앱 전용 자격 보관: src/ai/credential-vault.mjs, vault-service.mjs] (프로젝트 밖)
      ├─▶ [엔진 연결부: student/engine-adapter.mjs, src/engine/] ─ ─▶ [접근 제어·XDR(SDP)]  (개인 SDP 설정 시에만, 기본 미연결)
      ├─▶ [AI 점검·설명: src/ai/service.mjs] ─(보관 자격)─ ─▶ [AI 게이트웨이(CLCO)] ─ ─▶ [AI 공급사]   (운영자 권한 준비 후)
      ├─▶ [조치 연결부: src/actions/] ─ ─▶ [SDP 조치 집행]                        (집행기 연결 준비 전)
      └─▶ [패키지 조회: src/vulnerabilities/] ─ ─▶ [OSV api.osv.dev]               (허용 목록이 있을 때만)
```

### 7.3 경로별 표

| 화면 영역 | 브라우저 → 서버 | 서버 → 외부 | 학생 함수 |
|---|---|---|---|
| 계정 연결 확인(제공 화면) | `POST /api/native-login/start`·`status`·`redeem`·`current`·`cancel` | ALEPH 포털(native 호스트 설정 시) | 없음(제공 화면 `public/ai-connect.mjs`) |
| AI 연결 승인(제공 화면) | `POST /api/ai/connect/start`·`finish`·`status`·`cancel` | ALEPH 포털 승인 → 앱 전용 자격 보관 | 없음(제공 화면 `public/ai-connect.mjs`) |
| 로그인 사용자·기기·세션 | `GET /api/me`, `/api/devices`, `/api/sessions` | SDP(기본 미연결) | `renderIdentity` |
| 업무 앱 접근 판정 | `GET /api/apps`, `POST /api/access` | SDP 판정 | `renderDecision` |
| 접속 기록·XDR 경보 | `GET /api/events` | SDP 감사 기록·저장된 XDR 경보 | `renderEvents` |
| 기기·세션·알림·도움정보 | `GET /api/devices`, `/api/sessions`, `/api/diagnostics` | 없음(도움정보는 로컬 점검) | `renderStatus` |
| AI 연결 점검 | `POST /api/ai/check` | CLCO 모델 목록 | `renderAiConnection` |
| AI 사건 설명 | `POST /api/ai/explain` | CLCO → AI 공급사 | `renderExplanation` |
| 보안 조치 상태 | `POST /api/actions/prepare`, `/execute`, `/result` | SDP 조치 집행(미연결) | `renderAction` |
| 설치 패키지 취약점 | `GET /api/vulnerabilities` | OSV(허용 목록 있을 때만) | `renderVulnerabilities` |

## 8. 제공 코드와 학생 작성 코드의 경계

| 구분 | 파일 | 내용 |
|---|---|---|
| 제공(수정하지 않음) | `src/server.mjs`, `src/engine/`, `src/ai/`, `src/actions/`, `src/vulnerabilities/`, `src/connection/` | 로컬 서버, 외부 연결, 응답 형식 검사, 인증·자격 보관 |
| 제공(수정하지 않음) | `public/index.html`, `public/app.js`, `public/ai-connect.mjs`, `public/vulnerabilities-view.mjs`, `public/style.css` | 제공 화면·버튼·계정 연결·AI 연결 승인·요청 취소·늦은 응답 무시·형식 검사, 학생 함수 호출 |
| 제공 참고 예제(앱이 불러오지 않음) | `examples/pc-saas/student-extension.mjs`, `examples/pc-saas/README.md` | 시작 틀이 준 PC 상태 예제입니다. `renderStatus`만 예제로 구현되어 있고 나머지 함수는 「학생 구현 대기」 문구를 반환합니다. **학생 작성 파일이 아니며** 앱은 이 파일을 불러오지 않습니다 |
| 제공(수정하지 않음) | `tools/start-alekov.ps1`, `package.json`, `.env.example` | 실행 도구, 스크립트, 설정 견본 |
| 학생 작성 | `student/extension.mjs` | 앱이 실제로 불러오는 학생 파일입니다(`public/app.js`의 `STUDENT_MODULE = '/student/extension.mjs'`, `src/server.mjs`가 이 경로를 `student/extension.mjs`로 제공). 아래 8개 화면 함수가 모두 구현되어 있고 「학생 구현 대기」 문구는 남아 있지 않습니다. 학생 함수는 받은 값을 `createElement`·`textContent`로 그리기만 하고, `fetch` 등 네트워크 요청·자동 재요청·조치 실행·티켓 저장을 하지 않습니다 |
| 학생 작성 | `docs/STUDENT_RUNBOOK.md`, 저장소 루트 `README.md`의 13~21단계 단락 | 이 문서 |

`student/extension.mjs` 안의 위치(21단계 커밋 기준, 이 문서 작성으로 학생 코드는 바뀌지 않았습니다):

| 학생 함수(createStudentView 반환) | 구현 함수와 줄 |
|---|---|
| `renderIdentity` | `createStudentView` 안 1070줄, 보조 함수 `renderMe` 108줄·`renderList` 130줄 |
| `renderDecision` | `renderDecisionView` 180줄 |
| `renderEvents` | `renderEventsView` 978줄, 상세 `eventDetail` 334줄, 미지원 조치 `unsupportedActions` 361줄 |
| `renderStatus` | `renderStatusView` 506줄 |
| `renderAiConnection` | `renderAiConnectionView` 586줄 |
| `renderExplanation` | `renderExplanationView` 680줄 |
| `renderAction` | `renderActionView` 798줄 |
| `renderVulnerabilities` | `renderVulnerabilitiesView` 921줄 |
| (내보내기) | `export function createStudentView` 1068줄 |

| 단계 | 학생 함수 | 받는 값(제공 코드가 전달) | 학생 코드가 구분해 보여 주는 것 |
|---|---|---|---|
| 13 | `renderIdentity` | `{ me, devices, sessions }` | 불러오는 중·정상·실패, 기기 compliant/noncompliant/unknown, 세션 active/expired/revoked/unknown, demo·disconnected·unknown 모드 안내. 오류 시 이전 사용자 이름 제거 |
| 14 | `renderDecision` | `{ status, mode, data?, error?, appId }` | 요청 전·요청 중·판정·요청 실패, `접근 허용(allow)`·`접근 거부(deny)`·`추가 인증 또는 확인 필요(challenge)`·`판정 확인 불가(unknown)`, 판정 이유·시각 |
| 15 | `renderEvents` | `{ status, mode, data?, error? }` | 최신순 목록, `data-student-event-id`, 「기록 종류」「업무 앱」「접속 상태」 필터(받은 배열 안에서만), `<event.id> 상세`와 `data-student-event-detail`, 빈 목록과 실패 구분 |
| 16 | `renderStatus` (+ 15단계 상세) | `{ devices, sessions, notifications, diagnostics, mode }` | 빈 목록·실패·시간 초과, 다시 시도 안내(자동 재요청 없음), 알림 항목, 도움정보 6개 값과 「도움정보 복사」 버튼, 상세의 「`<action>` 미지원」 비활성 버튼 |
| 17 | `renderAiConnection` | `{ status, mode, data?, error?, checkedAt, explanationAccepted }` | 점검 전·점검 중·`시험 연결 점검(test)`·`앱 권한 확인 후 점검(verified)`, 오류 원인(권한 준비 중·인증·접근 제한·한도·이용 시간·시간 초과·취소·모델 없음), 「사건 설명은 아직 실행하지 않았습니다」 |
| 18 | `renderExplanation` | `{ event, explanation, checkedAt }` | 성공한 설명에만 `data-student-explanation-event`, 근거 ID — 근거 글, 규칙 ID — 규칙 글, 확인 불가 상태, 제안과 미실행 상태, 근거 불일치·`executed:true` 거부 |
| 19 | `renderAction` | `{ status, event, actionId, target, receipt, observation, message, confirmationExpiresAt?, error? }` | idle~expired 11개 상태, ACK(pending)는 효과 아님, `succeeded`이면서 `effectApplied: true`일 때만 효과 확인, unknown은 결과만 재조회, `data-student-action-event`·`data-student-action-request` |
| 20 | `renderVulnerabilities` | `{ status, mode, data?, error? }` | 조회 전·조회 중·실패·취소, complete/partial/not_checked/not_configured/unverifiable, 정확한 설치 버전과 `data-student-package-name`·`data-student-package-version`, 취약점 id·modified, partial에서 받은 ID 유지 |

## 9. 확인한 기능과 미확인 기능

확인 방법을 세 가지로 구분합니다(새 폴더 재현 결과는 `docs/STUDENT_RELEASE_RECORD.md`). **코드 읽음**은 제공 코드와 학생 코드를 대조한 것, **모의 데이터**는 리눅스 작업 환경의 헤드리스 Chrome에서 학생 함수에 만든 입력을 넣어 본 것, **demo 실행**은 같은 환경에서 `node src/server.mjs --demo`를 켜고 실제 화면을 조작한 것입니다. Windows 실습 PC의 화면 확인과 실제 회사 시스템·AI 연결은 모두 미확인입니다.

| 기능 | 코드 읽음 | 모의 데이터 | demo 실행 | 실제 계정·연결 |
|---|---|---|---|---|
| 13 사용자·기기·세션, 다시 불러오기, 서버 종료 후 실패 표시 | 확인 | 확인 | 확인 | 미확인 |
| 13 세 메뉴 마우스·Tab·화살표·Enter 이동 | 확인 | — | 확인 | 미확인 |
| 14 판정 4종 표시, 요청 실패와 거부 구분 | 확인 | 확인 | allow·deny·challenge 확인 | 미확인 |
| 15 최신순·필터·상세·빈 목록·실패·다시 불러오기 뒤 상세 초기화 | 확인 | 확인(기록 4건) | 확인(demo 기록 1건) | 미확인 |
| 16 빈 목록·실패·시간 초과·알림·도움정보 복사·미지원 버튼 | 확인 | 확인 | 확인(실패 후 15초간 자동 요청 0건) | 미확인 |
| 17 AI 연결 점검 상태·오류 원인 구분 | 확인 | 확인(오류 코드 14종) | 권한 준비 중(ON_AI_PROVISIONING_PENDING) 확인 | 미확인(운영자 권한 준비 필요) |
| 17 점검 중 취소 | 확인 | — | 미확인(demo 응답이 빨라 취소 불가) | 미확인 |
| 18 근거·규칙·상태 연결, 근거 불일치 거부 | 확인 | 확인 | AI 실패 뒤 기록·판정 정상 동작 확인 | 미확인(실제 AI 설명 미호출) |
| 19 조치 상태 11종, 효과 관측 조건 | 확인 | 확인 | 지원 조치 없음 → 준비 버튼 0개 확인 | 미확인(집행기 미연결, 실제 집행 요청하지 않음) |
| 20 조회 상태 5종, partial ID 유지, 버전 범위 거부 | 확인 | 확인 | not_configured 확인, 다시 조회 시 새 요청 확인 | 미확인(조회 대상·허용 목록 미준비) |
| Windows 실습 PC에서 `tools/start-alekov.ps1` 실행 | 스크립트 읽음 | — | — | 미확인 |
| Windows 실습 PC에서 새 폴더 clone → `npm.cmd run check` → `npm.cmd run demo` → 종료 → `npm.cmd start` | — | — | 학생 진술로 확인(14·15·18·19단계 화면, 기본 미연결 화면) | 미확인 |

## 10. 오류별 확인 순서

| 상황(화면·창 메시지) | 원인(코드 기준) | 확인 순서 | 복구 |
|---|---|---|---|
| `git : 'git' 용어가 … 인식되지 않습니다` | Git 미설치 또는 PATH 미반영 | `git --version` | `winget install --id Git.Git -e --source winget` 후 PowerShell 창을 새로 엽니다 |
| `fatal: not a git repository` | 현재 폴더가 Git 저장소가 아님 | 현재 위치에 `.git` 폴더가 있는지 확인 | 3장 순서로 새 폴더에 `git clone` |
| `node : … 인식되지 않습니다` / `Node.js 가 없습니다` | Node.js 미설치 | `node -v` | Node.js 24 설치(`winget install --id OpenJS.NodeJS.24 -e --source winget`) 후 새 창. 기본 LTS 패키지는 24가 아닐 수 있습니다 |
| `지금 Node.js 는 vXX 입니다` | 실행 도구는 22~24만 허용 | `node -v` | 22~24 설치 |
| `npm.ps1 파일을 로드할 수 없습니다` | PowerShell 실행 정책 | — | `npm.cmd run …`으로 실행(정책 변경 없음) |
| `포트 5189 를 다른 프로그램이 쓰고 있습니다` | 포트 충돌 | — | 그 프로그램은 두고 `-Port 5190`, 브라우저도 `:5190` |
| `앱 폴더가 아닙니다` / `시작 틀 폴더가 아닙니다` | 실행 위치 오류 | 현재 폴더가 `on-client`인지 | `cd on-client` 후 다시 실행 |
| `npm error code ENOENT … C:\Windows\System32\package.json` | 새 PowerShell 창이 `C:\WINDOWS\system32`에서 열려 `package.json`이 없는 곳에서 `npm.cmd` 실행(Windows 실습 PC에서 실제로 겪음) | 프롬프트의 현재 폴더 확인 | 앱 폴더로 이동(`cd <프로젝트 폴더>\on-client`) 후 다시 실행 |
| 화면의 「연결 없음」「예제 자료」 | 기본 미연결(`disconnected`) 또는 `--demo` | 실행한 명령 확인 | 정상 상태이며 성공이 아닙니다. 실제 연결은 담당자 안내(`docs/SDP_HOST_CONNECTION.md`) |
| 「…을(를) 불러오지 못했습니다: 로컬 서버에 연결할 수 없습니다 [코드 NETWORK_ERROR]」 | 서버 종료·통신 실패 | 서버 창이 켜져 있는지 | 서버를 다시 켜고 위쪽 「다시 불러오기」를 직접 누름(자동 재요청 없음) |
| 「…(시간 초과)」, `TIMEOUT` | 10초 안에 응답 없음 | 서버 창 메시지 | 잠시 뒤 「다시 불러오기」 |
| 「확인 불가」, `CONTRACT_MISMATCH` | 응답 형식이 계약과 다름 | 도움정보의 `engine.code` | 정상·빈 결과로 보지 않음. 도움정보를 담당자에게 전달 |
| AI 칸 `ON_AI_PROVISIONING_PENDING`(권한 준비 중) | 운영자 계정·앱 권한 준비 전 | 계정 연결·AI 앱 승인을 마쳤는지 | 학생 코드 문제가 아님. 담당자 확인 후 「AI 연결 점검」을 직접 다시 누름 |
| AI 칸 `WB_CLCO_AUTH_REQUIRED` / `WB_CLCO_ACCESS_BLOCKED` | 인증 실패 / 접근 제한 | 계정 연결 상태 | 계정 연결을 다시 확인, 담당자 확인. 열쇠를 복사하지 않음 |
| AI 칸 `WB_CLCO_COHORT_BUDGET_EXHAUSTED` / `WB_CLCO_LIMIT_REACHED` / `WB_CLCO_SESSION_CLOSED` | 사용량·한도·이용 시간 | — | 담당자 확인 / 이용 시간 확인 |
| AI 설명 `ON_AI_INVALID_INPUT` / `ON_AI_INVALID_OUTPUT` | 근거 부족 / 근거 불일치 | 선택한 기록의 근거·규칙 | 기록은 그대로. 다른 기록에서 다시 요청 |
| 조치 칸 「결과 불명(unknown)」, `ACTION_TIMEOUT` | 전달 후 결과 미확인 | — | 다시 집행하지 않고 「원천 결과만 재조회」(안내서 이름: 「연동 시스템 결과만 재조회」) |
| 패키지 칸 `not_configured` / `not_checked` | 조회 대상·허용 목록 미준비 | `.env`의 `ON_PROJECT_DIRECTORY`·`ON_APPROVED_PUBLIC_PACKAGES`(담당자 준비) | 미조회이며 취약점 없음이 아님. 학생이 임의로 설정을 바꾸지 않음 |
| 「학생 구현 … 실행 중 오류가 발생했습니다」 | `student/extension.mjs` 실행 오류 | `npm.cmd run check` | 첫 오류 줄을 기준으로 학생 함수 한 곳만 수정 |

오류 코드 전체 목록은 제공 문서 `docs/CONNECTION_TROUBLESHOOT.md`에 있습니다. 도움정보는 「보호 현황」의 「도움정보 불러오기」→ 내용 확인 → 「확인했으며 복사합니다」 또는 학생 칸의 「도움정보 복사」로 복사하며, 비밀값이 들어가지 않고 자동 전송되지 않습니다.

## 11. 지원하지 않는 범위

- 실제 회사 시스템(SDP) 연결, AI 게이트웨이를 통한 실제 사건 설명, 보안 조치 집행, 실제 프로젝트 패키지의 OSV 조회는 운영자 준비가 필요하며 이 문서 작성 시점에 확인하지 않았습니다.
- 시작 틀의 기준 환경은 Windows + Node.js 24.19.0입니다. macOS·Linux에서 `tools/start-alekov.ps1`을 실행하는 것은 지원 범위가 아닙니다. 리눅스에서는 `node src/server.mjs --demo`로 화면만 확인했습니다.
- OSV 조회 결과가 없다는 것은 그 시점에 알려진 항목이 없다는 뜻이며 앱이나 패키지가 안전하다는 보장이 아닙니다.
