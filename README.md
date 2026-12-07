# BYTE BACK 방어전 — 내 자료실 (2단계)

이 저장소는 방어전 R5 시작 틀에서 만든 실습용 자료실입니다. 다루는 메모는 모두 학습용 가상 자료입니다. 실제 학생 자료, 토큰, 비밀키를 넣지 마세요.

## 현재 단계: 2단계 「자료를 코드 밖으로 옮깁니다」

- 가상 메모 네 건은 Supabase의 `public.notes` 테이블에 있습니다. 테이블에는 `owner_id uuid` 칸이 있고(외래키 없음), RLS가 켜져 있으며, `anon`·`authenticated` 역할은 이 테이블을 읽을 수 없습니다.
- 테이블 생성·입력 SQL은 `supabase/notes.sql`입니다. 이 파일에는 메모 문장이 들어 있으므로 `.gitignore`로 Git에서 제외했습니다. GitHub에는 올라가지 않으며, 학생이 로컬에 보관한 파일을 Supabase **SQL Editor**에서 한 번 실행합니다.
- 화면(`/`)은 Vercel 서버 함수 `/api/notes`가 Supabase에서 읽어 온 `title`·`content`만 표시합니다.
- 정적 `public/data.json`은 만들지 않습니다. `aleph.config.json`의 `step`이 2 이상이면 빌드가 이 파일을 지우고 복사하지 않습니다. 저장소 루트 `data.json`은 `notes: []` 상태로만 둡니다.
- 배포 식별 파일 `/aleph.json`은 계속 만들어지며, `step`에 현재 단계가 기록됩니다.
- `vercel.json`이 모든 응답에 `X-Content-Type-Options: nosniff` 보안 헤더를 붙입니다. 첫 화면이 인라인 스크립트를 쓰므로 CSP는 아직 넣지 않았습니다.
- `aleph.config.json`: `step` 2, `repoUrl`은 이 GitHub 저장소, `publicAppUrl`은 `https://choi-bujang-secret-vault-lyart-phi.vercel.app/`, `judgeIssuer`는 운영 측 값 그대로입니다. 로그인 발급자·허용 경로·원본 API 주소는 아직 없습니다(3단계·5단계 대상).
- `src/decider.mjs`의 `RULE_IDS`는 시작 틀의 기본 거부 규칙 `starter.deny` 하나뿐입니다(6단계 대상).

### 환경변수 (값은 적지 않습니다)

| 이름 | 용도 | 넣는 곳 |
|---|---|---|
| `SUPABASE_URL` | 학습용 Supabase 프로젝트 주소 | Vercel → Settings → Environment Variables |
| `SUPABASE_SECRET_KEY` | 서버 전용 키. `api/notes.js`만 읽습니다. | Vercel → Settings → Environment Variables (Sensitive) |

서버 전용 키는 브라우저 파일·응답·로그·Git·README에 넣지 않습니다. `api/notes.js`는 키 값과 Supabase 오류 원문을 응답이나 로그에 쓰지 않고, 오류 코드만 남깁니다.

### 다시 실행하는 방법

1. Supabase SQL Editor에서 `supabase/notes.sql`을 실행하고, 파일 맨 아래 확인 쿼리로 행 4개, `owner_id`(uuid, nullable), 외래키 0개, RLS 켜짐, `anon`·`authenticated` 권한 없음을 확인합니다.
2. Vercel 환경변수 두 개를 넣고 다시 배포합니다.
3. 로컬 점검: `npm run build -- --local` 뒤 `public/`에 `data.json`이 없어야 합니다.
4. 배포 점검: `/`에 카드 네 장이 보이고, `/data.json`은 404여야 합니다. 개발자 도구 Network 탭에서 `/` 응답 헤더에 `x-content-type-options: nosniff`가 있어야 합니다.
5. 자기 점검과 제출 묶음: 로컬에 `bundle-notes.json`(Git 제외)을 만든 뒤 `npm run bundle`을 실행하면 `src/attack-check.mjs`가 배포 주소로 실제 요청을 보내고 `artifacts/submission.json`을 만듭니다. 요청이 나가지 못한 점검은 '미실행'으로 기록됩니다. 이 결과는 심판 판정이 아닙니다.

## 공개 API의 남은 약점

서버 전용 키를 Vercel 환경변수에만 두는 것은 **데이터베이스 키의 노출을 막는 조치**일 뿐, 함수를 부르는 사람을 확인하는 인증이 아닙니다. `/api/notes`는 공개 주소이므로 현재 구현에서는 다음 약점이 남아 있습니다.

| 확인 항목 | 현재 구현 기준 상태 |
|---|---|
| 비로그인 호출 | **누구나 호출 가능.** 로그인·인가 검사가 없습니다. |
| 요청 제한 | **없음.** 반복 요청이나 자동 수집을 막지 않습니다. |
| 응답 데이터 | 메모 네 건의 `title`·`content` 전체. `id`·`owner_id`는 돌려주지 않습니다. |
| 허용 메서드 | `GET`만 허용, 그 밖에는 405 |
| 서버 전용 키 | 코드·응답·로그에 값을 쓰지 않도록 구현. 배포본의 실제 응답·로그는 아래 기록 표에서 확인합니다. |

이 표는 코드를 읽고 쓴 것입니다. 배포된 함수의 실제 상태 코드와 응답은 아래 「확인 기록」에 따로 적고, 확인하지 않은 항목은 '미확인'으로 둡니다.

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

`npm run test:package`는 `api/` 함수가 시작 틀의 두 개(`ai.js`, `threat-intel.js`)뿐인지 확인하는 패키징 단계용 시험이라, 2단계에서 `api/notes.js`를 추가한 뒤에는 실패합니다. 시작 틀 기준표(`package/baseline-functions.json`)는 바꾸지 않았습니다.

## 보안 규칙

[AGENTS.md](AGENTS.md)를 먼저 읽고 한 번에 한 제작 단위만 요청하세요. 비밀번호·토큰·서버 전용 키·실제 학생 기록을 코드, Git, 제출 묶음에 넣지 않습니다. Supabase 키는 Vercel의 서버 전용 환경변수로만 관리합니다.
