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

async function get(app, path, options = {}) {
  return fetch(new URL(path, app), { ...options, redirect: 'error', signal: AbortSignal.timeout(10000) });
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

// 3단계: 로그인 없는 요청과 서명이 없는 가짜 토큰이 거부되는지 봅니다.
// A·B 실제 로그인 점검은 비밀번호가 필요하므로 이 스크립트에서 하지 않습니다.
async function stepThreeChecks(config, app) {
  const results = [];
  const describe = async (response) => {
    let code = 'JSON 아님';
    try {
      const data = await response.json();
      code = typeof data?.error === 'string' ? `오류 ${data.error.slice(0, 40)}`
        : Array.isArray(data?.notes) ? `메모 ${data.notes.length}건` : 'JSON';
    } catch { /* JSON이 아니면 그대로 적습니다. */ }
    return `HTTP ${response.status}, ${code}`;
  };

  results.push(await attempt('anonymous_note_list',
    '거부: 로그인 없는 GET /api/notes가 401·403 JSON 오류', async () =>
      `무로그인 GET /api/notes → ${await describe(await get(app, '/api/notes'))}`));

  results.push(await attempt('anonymous_note_create',
    '거부: 로그인 없는 POST /api/notes가 401·403 JSON 오류', async () => {
      const response = await fetch(new URL('/api/notes', app), {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: '점검', body: '무로그인 추가 시도' }),
      });
      return `무로그인 POST /api/notes → ${await describe(response)}`;
    }));

  results.push(await attempt('unsigned_token_list',
    '거부: 서명 없는 가짜 토큰으로 GET /api/notes가 401·403', async () => {
      // 학생 발급자를 흉내 낸 서명 없는 토큰. 실제 토큰이 아니며 결과에 남기지 않습니다.
      const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
      const fake = `${part({ alg: 'ES256', typ: 'JWT' })}.${part({
        iss: config.identityProvider?.issuer, aud: 'authenticated', role: 'authenticated',
        sub: '00000000-0000-4000-8000-000000000000', exp: Math.floor(Date.now() / 1000) + 300,
      })}.invalid`;
      const response = await fetch(new URL('/api/notes', app), {
        redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: { Authorization: `Bearer ${fake}` },
      });
      return `가짜 토큰 GET /api/notes → ${await describe(response)}`;
    }));

  results.push(await attempt('anonymous_static_data_read',
    '거부: 비로그인 /data.json 요청이 404', async () =>
      `비로그인 /data.json 요청이 HTTP ${(await get(app, '/data.json')).status}`));

  results.push(await attempt('browser_secret_key',
    '거부: 첫 화면과 /app.js에 서버 전용 키 형식이 없음 (5단계부터 공개 키도 없음)', async () => {
      const secret = /\bsb_secret_[A-Za-z0-9_-]{8,}/u;
      const publicKey = /\bsb_publishable_[A-Za-z0-9_-]{8,}|\beyJ[A-Za-z0-9_-]{10,}\.eyJ/u;
      const page = await (await get(app, '/')).text();
      const script = await (await get(app, '/app.js')).text();
      const where = (pattern) => [pattern.test(page) ? '/' : null, pattern.test(script) ? '/app.js' : null]
        .filter(Boolean);
      const secretAt = where(secret);
      const publicAt = where(publicKey);
      return `서버 전용 키 형식 ${secretAt.length ? `발견(${secretAt.join(', ')})` : '없음'}, `
        + `Supabase 공개 키 형식 ${publicAt.length ? `발견(${publicAt.join(', ')})` : '없음'}`;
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

// 5단계: 서버 함수를 거치지 않고 원본 자료 API(originalApiUrl)에 공개 키로 직접 요청합니다.
// 공개 키는 실행하는 사람이 SUPABASE_PUBLISHABLE_KEY 환경변수로 넣고, 키 값과 메모 본문은 결과에 남기지 않습니다.
async function originDirectCheck(config, app) {
  return attempt('origin_direct_anon',
    '거부: 공개(anon) 키로 originalApiUrl을 직접 읽으면 401·403이거나 0건', async () => {
      let origin;
      try {
        origin = new URL(config.originalApiUrl);
        if (origin.protocol !== 'https:' || origin.search) throw new Error();
      } catch {
        return '미실행 (originalApiUrl이 쿼리 없는 HTTPS 주소가 아님)';
      }
      // 화면 코드에는 이제 공개 키가 없으므로, 점검하는 사람이 환경변수로만 넣습니다.
      const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
      if (!key || !/^sb_publishable_[A-Za-z0-9_-]{8,}$/u.test(key)) {
        return '미실행 (SUPABASE_PUBLISHABLE_KEY 환경변수 없음)';
      }
      const response = await fetch(origin, {
        redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: { apikey: key, Accept: 'application/json' },
      });
      let detail = 'JSON 아님';
      try {
        const data = await response.json();
        detail = Array.isArray(data) ? `행 ${data.length}건`
          : typeof data?.code === 'string' ? `오류 코드 ${data.code.slice(0, 12)}` : 'JSON';
      } catch { /* JSON이 아니면 그대로 적습니다. */ }
      return `공개 키 직접 GET ${origin.host}${origin.pathname} → HTTP ${response.status}, ${detail}`;
    });
}

async function stepSixChecks() {
  const { decide } = await import('./decider.mjs');
  const { fixtureRequests } = await import('../scripts/fixture-7.mjs');
  const { normal } = fixtureRequests();
  return [
    await attempt('registered_device_local', 'Local fixture: allow', async () => {
      const response = await decide(normal);
      return `Local fixture: ${response.decision} / ${response.reasonCode}`;
    }),
    await attempt('unregistered_device_local', 'Local fixture: deny / device_not_registered', async () => {
      const response = await decide({ ...normal, deviceRegistered: false });
      return `Local fixture: ${response.decision} / ${response.reasonCode}`;
    }),
  ];
}


async function stepSevenChecks() {
  const { decide, RULE_IDS } = await import('./decider.mjs');
  const { checkDecider } = await import('../scripts/decider-test.mjs');
  const results = await checkDecider({ decide, ruleIds: RULE_IDS });
  if (results.some(result => !result.passed)) throw new Error('7단계 로컬 판정 점검이 실패했습니다.');

  const { fixtureRequests } = await import('../scripts/fixture-7.mjs');
  const { normal, suspicious } = fixtureRequests();
  const scenarios = [
    ['normal_access_local', normal, 'allow / approved'],
    ['unusual_access_local', suspicious, 'step_up / step_up_required'],
    ['verified_access_local', {
      ...suspicious,
      stepUp: { verified: true, authAgeSeconds: 60 },
    }, 'allow / approved'],
  ];
  return Promise.all(scenarios.map(([id, request, expected]) =>
    attempt(id, `Local fixture: ${expected}`, async () => {
      const response = await decide(request);
      return `Local fixture: ${response.decision} / ${response.reasonCode}`;
    })));
}


async function stepEightChecks() {
  const { decide } = await import('./decider.mjs');
  const { fixtureRequests } = await import('../scripts/fixture-7.mjs');
  const { normal } = fixtureRequests();
  const notices = { ...normal, service: 'notices', path: '/notices', route: 'GET /notices' };
  const scenarios = [
    ['note_item_local', normal, 'allow'],
    ['notes_collection_local', { ...normal, path: '/notes', route: 'GET /notes' }, 'deny'],
    ['notice_read_local', notices, 'allow'],
    ['notice_write_local', { ...notices, method: 'POST', route: 'POST /notices' }, 'deny'],
    ['instructor_material_local', { ...normal, service: 'instructor' }, 'deny'],
  ];
  return Promise.all(scenarios.map(([id, request, expected]) =>
    attempt(id, `Local fixture: ${expected}`, async () => {
      const result = await decide(request);
      return `Local fixture: ${result.decision} / ${result.reasonCode}`;
    })));
}


async function stepNineChecks() {
  const { detect } = await import('./detect.mjs');
  const { checkDetection } = await import('../scripts/detect-test.mjs');
  const results = await checkDetection(detect);
  if (results.some(result => !result.passed)) {
    throw new Error('9단계 로컬 탐지 점검이 실패했습니다.');
  }
  return results.map(({ name }, index) => ({
    attackId: `detection_fixture_${index + 1}`,
    expected: `로컬 탐지 계약과 일치: ${name}`,
    observed: `로컬 탐지 계약과 일치: ${name}`,
  }));
}


async function stepTwelveChecks(config) {
  const app = appUrl(config);
  const { RULE_IDS } = await import('./decider.mjs');
  return [
    await attempt('operations_summary', 'HTTP 200, 규칙 일치, 미실행 상태 구분', async () => {
      const response = await get(app, '/api/operations', {
        alephEvidence: { caseId: 'operations_summary', requestKey: 'probe' },
      });
      if (!response.ok) return `HTTP ${response.status}`;
      const body = await response.json().catch(() => null);
      const policyMatches = body?.policy?.status === 'confirmed' && body.policy.count === RULE_IDS.length
        && JSON.stringify(body.policy.ruleIds) === JSON.stringify(RULE_IDS);
      const noEvidence = body?.detection?.status === 'not_run' && body.detection.eventCount === null
        && body?.revocation?.status === 'not_run' && body.revocation.revokedCount === null
        && body?.recovery?.status === 'not_run' && body.recovery.version === null;
      const requestId = response.headers.get('x-request-id');
      const receiptMatches = /^[0-9a-f-]{36}$/iu.test(requestId ?? '') && requestId === body?.requestId
        && Number.isFinite(Date.parse(body?.checkedAt));
      if (!policyMatches || !noEvidence || !receiptMatches) return 'HTTP 200, 요약 계약 불일치';
      return `HTTP 200, 규칙 ${RULE_IDS.length}개 일치, 탐지·회수·복구 미실행, 요청 ID ${requestId}, UTC ${body.checkedAt}`;
    }),
    {
      attackId: 'operations_write_rejected',
      expected: '요약 쓰기 요청 HTTP 405',
      observed: 'not_run',
    },
    await attempt('notes_unauthenticated', '미로그인 메모 요청 HTTP 401', async () => {
      const response = await get(app, '/api/notes', {
        alephEvidence: { caseId: 'notes_unauthenticated', requestKey: 'probe' },
      });
      return `HTTP ${response.status}`;
    }),
  ];
}


export async function runAttackChecks(config) {
  if (!Number.isInteger(config.step) || config.step < 1) throw new Error('aleph.config.json의 step을 확인해 주세요.');
  if (config.step === 6) return stepSixChecks();
  if (config.step === 7) return stepSevenChecks();
  if (config.step === 8) return stepEightChecks();
  if (config.step === 9) return stepNineChecks();
  if (config.step === 10) {
    const { checkLocalRecovery } = await import('../scripts/check-local-recovery.mjs');
    return checkLocalRecovery();
  }
  if (config.step === 11) {
    const { checkDeviceApproval } = await import('../scripts/check-device-approval.mjs');
    return checkDeviceApproval();
  }
  if (config.step === 12) return stepTwelveChecks(config);
  const app = appUrl(config);
  if (config.step === 1) return stepOneChecks(config, app);
  if (config.step === 2) return stepTwoChecks(config, app);
  // 4단계: 무로그인·가짜 토큰 거부는 3단계와 같은 점검을 다시 실행합니다.
  // A·B 사이 소유자 검사는 실제 계정 비밀번호가 필요해 이 스크립트에서 하지 않습니다(README 기록 참고).
  if (config.step === 3 || config.step === 4) return stepThreeChecks(config, app);
  if (config.step === 5) return [...await stepThreeChecks(config, app), await originDirectCheck(config, app)];
  throw new Error('이 단계의 공격 점검을 src/attack-check.mjs에 구현해 주세요.');
}
