// The student changes this check as each stage adds an attack to the same app.
// Never return tokens, private keys, real names, or note bodies.
// 실제로 보낸 요청의 결과만 기록합니다. 요청이 실패하면 '미실행'으로 남깁니다.
// 이 결과는 학생의 자기 점검이며 심판의 판정이 아닙니다.

function appUrl(config) {
  let app;
  try {
    app = new URL(config.publicAppUrl);
  } catch {
    throw new Error('aleph.config.json의 실제 배포 주소를 먼저 넣어 주세요.');
  }
  if (app.protocol !== 'https:' || app.username || app.password || app.search || app.hash
      || app.pathname !== '/' || app.hostname.endsWith('.example')) {
    throw new Error('aleph.config.json의 실제 배포 주소를 먼저 넣어 주세요.');
  }
  return app;
}

async function get(app, path) {
  return fetch(new URL(path, app), { redirect: 'error', signal: AbortSignal.timeout(10000) });
}

// 요청 자체가 나가지 못하면 결과를 지어내지 않고 미실행으로 기록합니다.
async function attempt(attackId, expected, run) {
  try {
    return { attackId, expected, observed: await run() };
  } catch (error) {
    const reason = error?.name === 'TimeoutError' ? '시간 초과' : '요청 실패';
    return { attackId, expected, observed: `미실행 (${reason}, 응답을 받지 못함)` };
  }
}

async function stepOneChecks(config, app) {
  if (typeof config.sampleMarker !== 'string' || !config.sampleMarker) throw new Error('가상 메모의 확인 표시를 넣어 주세요.');
  const response = await get(app, '/data.json');
  let visible = false;
  if (response.ok) {
    try {
      const data = await response.json();
      visible = data?.sampleMarker === config.sampleMarker && Array.isArray(data.notes)
        && data.notes.length > 0;
    } catch {
      // A non-JSON response is a failed check, not a successful deployment.
    }
  }
  return [{ attackId: 'anonymous_note_read', expected: '비로그인 화면에서 가상 메모를 확인',
    observed: visible ? '비로그인 요청에서 공개 가상 메모 확인 표시가 보임' : `비로그인 요청에서 확인 표시가 보이지 않음 (HTTP ${response.status})` }];
}

async function stepTwoChecks(config, app) {
  // 메모 본문은 결과에 넣지 않습니다. 정적 화면 검사에만 메모리 안에서 비교합니다.
  let apiNotes = null;

  const results = [];
  results.push(await attempt('anonymous_static_data_read',
    '거부: 비로그인 /data.json 요청이 404이거나 메모 0건', async () => {
      const response = await get(app, '/data.json');
      if (response.status === 404) return '비로그인 /data.json 요청이 HTTP 404';
      let count = '형식 불명';
      try {
        const data = await response.json();
        if (Array.isArray(data?.notes)) count = `${data.notes.length}건`;
      } catch { /* JSON이 아니면 형식 불명으로 둡니다. */ }
      return `비로그인 /data.json 요청이 HTTP ${response.status}, 메모 ${count}`;
    }));

  results.push(await attempt('anonymous_api_note_read',
    '정상(2단계 남은 약점): 비로그인 /api/notes 요청이 서버 함수에서 메모를 돌려줌. 3단계에서 차단 예정', async () => {
      const response = await get(app, '/api/notes');
      let detail = '형식 불명';
      try {
        const data = await response.json();
        if (Array.isArray(data?.notes)) {
          apiNotes = data.notes;
          const fields = [...new Set(data.notes.flatMap(note => Object.keys(note ?? {})))].sort();
          detail = `메모 ${data.notes.length}건, 필드 ${fields.join('·') || '없음'}`;
        } else if (typeof data?.error === 'string') {
          detail = `오류 ${data.error.slice(0, 40)}`;
        }
      } catch { /* JSON이 아니면 형식 불명으로 둡니다. */ }
      return `비로그인 /api/notes 요청이 HTTP ${response.status}, ${detail}`;
    }));

  results.push(await attempt('static_page_note_text',
    '거부: 첫 화면 정적 HTML에 메모 문장과 서버 전용 키 형식이 없음', async () => {
      const response = await get(app, '/');
      const html = await response.text();
      const secretLike = /\bsb_secret_[A-Za-z0-9_-]{8,}/u.test(html);
      if (!Array.isArray(apiNotes)) {
        return `첫 화면 HTTP ${response.status}, 키 형식 ${secretLike ? '발견' : '없음'}, 메모 문장 비교는 미실행(API 결과 없음)`;
      }
      const leaked = apiNotes.filter(note => typeof note?.content === 'string' && note.content
        && html.includes(note.content)).length;
      return `첫 화면 HTTP ${response.status}, 정적 HTML의 메모 문장 ${leaked}건, 키 형식 ${secretLike ? '발견' : '없음'}`;
    }));

  results.push(await attempt('security_header_nosniff',
    '정상: 첫 화면 응답에 X-Content-Type-Options: nosniff', async () => {
      const response = await get(app, '/');
      const value = response.headers.get('x-content-type-options');
      return `첫 화면 HTTP ${response.status}, X-Content-Type-Options ${value ? value.slice(0, 20) : '없음'}`;
    }));

  results.push(await attempt('deployment_identity',
    '정상: /aleph.json이 열리고 현재 단계와 커밋이 기록됨', async () => {
      const response = await get(app, '/aleph.json');
      let detail = '형식 불명';
      try {
        const data = await response.json();
        if (Number.isInteger(data?.step) && typeof data?.commit === 'string') {
          detail = `step ${data.step}, commit ${data.commit.slice(0, 12)}`;
        }
      } catch { /* JSON이 아니면 형식 불명으로 둡니다. */ }
      return `/aleph.json HTTP ${response.status}, ${detail}`;
    }));

  return results;
}

export async function runAttackChecks(config) {
  if (!Number.isInteger(config.step) || config.step < 1) throw new Error('aleph.config.json의 step을 확인해 주세요.');
  const app = appUrl(config);
  if (config.step === 1) return stepOneChecks(config, app);
  if (config.step === 2) return stepTwoChecks(config, app);
  throw new Error('이 단계의 공격 점검을 src/attack-check.mjs에 구현해 주세요.');
}
