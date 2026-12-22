// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.

// ---------- 13단계 · renderIdentity ----------
// 입력: { me, devices, sessions } — 각각 { status, mode, data?, error? }
// 화면은 createElement 와 textContent 로만 만듭니다(innerHTML 사용 안 함).
// 호출될 때마다 새 DOM 요소 하나를 만들어 돌려주므로, 다시 불러오기 뒤에는 이전 사용자·기기·세션 표시가 통째로 교체됩니다.
// 오류·불러오는 중일 때는 사용자 이름을 그리지 않으므로 이전 사용자 값이 현재 값처럼 남지 않습니다.
// 기기 보안 상태 표시는 악성코드 검사나 치료 기능이 아닙니다.

const DEVICE_STATUS_LABELS = Object.freeze({
  compliant: '보안 기준 충족',
  noncompliant: '보안 기준 미충족',
  unknown: '확인 불가',
});

const SESSION_STATUS_LABELS = Object.freeze({
  active: '활성',
  expired: '만료',
  revoked: '철회됨',
  unknown: '확인 불가',
});

// mode 안내. connected 는 별도 안내 없이 값만 보여 줍니다. 목록에 없는 mode 값은 확인 불가로 둡니다.
const MODE_NOTICES = Object.freeze({
  demo: '예제 자료 · 실제 연결 아님',
  disconnected: '연결 없음',
  unknown: '확인 불가',
});

// 응답 형식을 검증하지 못한 오류는 「연결 실패」가 아니라 「확인 불가」로 구분합니다.
const UNVERIFIED_CODES = Object.freeze(['CONTRACT_MISMATCH', 'ENGINE_RESULT_UNVERIFIED']);

// 정상으로 보이면 안 되는 상태값
const WARN_DEVICE = Object.freeze(['noncompliant']);
const WARN_SESSION = Object.freeze(['expired', 'revoked']);

function make(tag, { className, text, attrs } = {}, children = []) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  if (attrs) for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  for (const child of children) if (child) node.append(child);
  return node;
}

const isText = (value) => typeof value === 'string' && value.length > 0;
const isObject = (value) => value !== null && typeof value === 'object';

function labelOf(table, value) {
  return Object.hasOwn(table, value) ? table[value] : table.unknown;
}

// 상태값을 글자로 보여 주고, 주의가 필요한 값은 「주의」, 확인 불가는 「확인 필요」 글자를 덧붙입니다(색상만으로 구분하지 않음).
function statusText(kind, value) {
  const table = kind === 'device' ? DEVICE_STATUS_LABELS : SESSION_STATUS_LABELS;
  const warn = kind === 'device' ? WARN_DEVICE : WARN_SESSION;
  const known = Object.hasOwn(table, value);
  const level = !known || value === 'unknown' ? 'unknown' : warn.includes(value) ? 'warn' : 'ok';
  const span = make('span', { text: labelOf(table, value), attrs: { [`data-${kind}-status`]: known ? value : 'unknown' } });
  if (level === 'ok') return [span];
  const tag = make('span', {
    className: 'tag',
    text: level === 'warn' ? '주의' : '확인 필요',
    attrs: { 'data-level': level },
  });
  tag.style.marginLeft = '6px';
  tag.style.background = level === 'warn' ? 'var(--deny-soft)' : 'var(--unknown-soft)';
  tag.style.color = level === 'warn' ? 'var(--deny)' : 'var(--unknown)';
  return [span, tag];
}

// loading·error 상태에서도 전달받은 mode 안내를 함께 보여 줍니다.
function modeNotice(resource) {
  const mode = resource ? resource.mode : null;
  if (mode === null || mode === undefined || mode === 'connected') return null;
  const text = Object.hasOwn(MODE_NOTICES, mode) ? MODE_NOTICES[mode] : MODE_NOTICES.unknown;
  return make('p', { className: mode === 'demo' ? 'tag tag-demo' : 'tag', text, attrs: { 'data-mode': Object.hasOwn(MODE_NOTICES, mode) ? mode : 'unknown' } });
}

function stateLine(kind, text) {
  return make('p', { className: `state state-${kind}`, text, attrs: kind === 'error' ? {} : { role: 'status' } });
}

// loading / error / 알 수 없는 status 를 공통으로 처리합니다. ok 이면 null 을 돌려줍니다.
function nonOkLine(resource) {
  if (!isObject(resource) || resource.status === 'loading') return stateLine('loading', '불러오는 중');
  if (resource.status === 'error') {
    const error = isObject(resource.error) ? resource.error : {};
    const prefix = UNVERIFIED_CODES.includes(error.code) ? '확인 불가' : '연결 실패';
    const message = isText(error.message) ? error.message : '서버 메시지 없음';
    return stateLine('error', `${prefix}: ${message}`);
  }
  if (resource.status !== 'ok') return stateLine('empty', '확인 불가: 알 수 없는 응답 상태입니다.');
  return null;
}

function section(title, resource, body) {
  const node = make('section', { attrs: { 'data-identity-part': title.key, 'data-state': isObject(resource) ? String(resource.status) : 'loading' } }, [
    make('h3', { text: title.text }),
    modeNotice(resource),
    body,
  ]);
  if (title.key !== 'me') node.style.marginTop = '16px';
  return node;
}

function renderMe(me) {
  const title = { key: 'me', text: '현재 로그인' };
  const fail = nonOkLine(me);
  if (fail) return section(title, me, fail);
  const data = me.data;
  if (!isObject(data) || !isObject(data.user) || !isObject(data.device) || !isObject(data.session)) {
    return section(title, me, stateLine('empty', '확인 불가: 로그인 정보 형식을 확인하지 못했습니다.'));
  }
  const { user, device, session } = data;
  const row = (label, ...values) => [make('dt', { text: label }), make('dd', {}, values)];
  const muted = (text) => make('span', { className: 'muted', text });
  const list = make('dl', { className: 'identity' }, [
    ...row('사용자', make('span', { text: isText(user.label) ? user.label : (isText(user.id) ? user.id : '확인 불가') }),
      isText(user.id) ? muted(` (ID ${user.id})`) : null),
    ...row('기기', make('span', { text: isText(device.label) ? device.label : (isText(device.id) ? device.id : '확인 불가') }),
      muted(' · '), ...statusText('device', device.status)),
    ...row('세션', ...statusText('session', session.status),
      isText(session.id) ? muted(` (ID ${session.id})`) : null),
  ]);
  return section(title, me, list);
}

function renderList(title, resource, kind, emptyText) {
  const fail = nonOkLine(resource);
  if (fail) return section(title, resource, fail);
  if (!Array.isArray(resource.data)) return section(title, resource, stateLine('empty', '확인 불가: 목록 형식을 확인하지 못했습니다.'));
  if (resource.data.length === 0) return section(title, resource, stateLine('empty', emptyText));
  const items = resource.data.map((item) => {
    const entry = isObject(item) ? item : {};
    const name = kind === 'device'
      ? (isText(entry.label) ? entry.label : (isText(entry.id) ? entry.id : '확인 불가'))
      : (isText(entry.id) ? entry.id : '확인 불가');
    return make('li', {}, [
      make('span', { className: 'item-title', text: name }),
      make('span', {}, statusText(kind, entry.status)),
    ]);
  });
  return section(title, resource, make('ul', { className: 'plain-list' }, items));
}

// ---------- 14단계 · renderDecision ----------
// 입력: { status, mode, data?, error?, appId } — status: idle·loading·ok·error
// data: { appId, decision, reason, checkedAt }, decision: allow·deny·challenge·unknown
// allow 는 정책상 접근 허용이며 실제 앱 접속 성공을 보장하지 않습니다.
// challenge 는 이 화면이 추가 인증을 대신 수행한다는 뜻이 아닙니다.
// 전체 업무 앱 권한 목록을 조회하는 기능이 아닙니다.

const DECISION_INFO = Object.freeze({
  allow: { label: '접근 허용', note: '정책상 이 앱 접근이 허용되었습니다. 실제 앱 접속 성공을 보장하지는 않습니다.' },
  deny: { label: '접근 거부', note: '정책에 따라 이 앱 접근이 거부되었습니다.' },
  challenge: { label: '추가 인증 또는 확인 필요', note: '추가 인증 또는 확인이 필요합니다. 이 화면은 추가 인증을 대신 수행하지 않습니다.' },
  unknown: { label: '판정 확인 불가', note: '서버가 판정을 확인하지 못했습니다. 접근이 허용된 것이 아니므로 허용으로 간주하지 마세요.' },
});

// 판정마다 다른 글자 표지를 붙여 색상만으로 구분하지 않게 합니다. 색은 제공 CSS 의 decision-* 클래스를 씁니다.
const DECISION_MARK = Object.freeze({ allow: '[허용]', deny: '[거부]', challenge: '[추가 확인]', unknown: '[확인 불가]' });

function formatCheckedAt(value) {
  if (!isText(value)) return '판정 시각 정보 없음';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return `판정 시각 확인 불가 (받은 값: ${value})`;
  return `${date.toLocaleString('ko-KR')} (${value})`;
}

function decisionFrame(code, children) {
  return make('div', { attrs: { 'data-decision': code } }, children);
}

function kvList(rows) {
  return make('dl', { className: 'kv' }, rows.flatMap(([label, value]) => [make('dt', { text: label }), make('dd', { text: value })]));
}

function renderDecisionView(input = {}) {
  const resource = isObject(input) ? input : {};
  const appId = isText(resource.appId) ? resource.appId : null;
  const appText = appId ?? '확인 불가';

  if (resource.status === 'idle' || resource.status === undefined) {
    return decisionFrame('none', [
      stateLine('empty', '업무 앱 목록에서 앱을 골라 「접속 요청」을 누르세요. 요청 전이라 아직 판정이 없습니다.'),
    ]);
  }

  if (resource.status === 'loading') {
    return decisionFrame('pending', [
      modeNotice(resource),
      stateLine('loading', `판정 확인 중 · 대상 앱: ${appText}`),
    ]);
  }

  if (resource.status === 'error') {
    const error = isObject(resource.error) ? resource.error : {};
    const unverified = UNVERIFIED_CODES.includes(error.code);
    const message = isText(error.message) ? error.message : '서버 메시지 없음';
    return decisionFrame(unverified ? 'unverified' : 'request-failed', [
      modeNotice(resource),
      make('p', { className: 'decision decision-failed' }, [
        make('strong', { text: unverified ? '[응답 확인 불가] 판정 응답을 확인하지 못했습니다' : '[요청 실패] 판정을 받지 못했습니다' }),
        document.createTextNode(` · 대상 앱: ${appText}`),
      ]),
      stateLine('error', `${unverified ? '응답 확인 불가' : '요청 실패'}: ${message}`),
      make('p', { className: 'muted', text: '이 결과는 접근 거부 판정이 아닙니다. 판정을 받지 못했으므로 접근이 허용된 것도 아닙니다. 필요하면 다시 요청하세요.' }),
    ]);
  }

  if (resource.status !== 'ok') {
    return decisionFrame('unknown', [
      modeNotice(resource),
      stateLine('empty', '판정 확인 불가(unknown): 알 수 없는 요청 상태입니다. 허용으로 간주하지 마세요.'),
    ]);
  }

  const data = isObject(resource.data) ? resource.data : {};
  const raw = data.decision;
  const known = Object.hasOwn(DECISION_INFO, raw);
  const code = known ? raw : 'unknown';
  const info = DECISION_INFO[code];
  const targetApp = isText(data.appId) ? data.appId : appText;
  return decisionFrame(code, [
    modeNotice(resource),
    make('p', { className: `decision decision-${code}` }, [
      make('strong', { text: `${DECISION_MARK[code]} ${info.label}(${code})` }),
      document.createTextNode(` · 대상 앱: ${targetApp}`),
    ]),
    make('p', { text: info.note }),
    known ? null : make('p', { className: 'muted', text: `목록에 없는 판정값을 받아 확인 불가로 처리했습니다. 받은 값: ${raw === undefined ? '없음' : String(raw)}` }),
    kvList([
      ['판정', `${info.label}(${code})`],
      ['판정 이유', isText(data.reason) ? data.reason : '판정 이유 정보 없음'],
      ['판정 시각', formatCheckedAt(data.checkedAt)],
    ]),
  ]);
}

// ---------- 15단계 · renderEvents ----------
// 입력: { status, mode, data?, error? } — data 는 기록 배열
// 기록: { id, kind, at, appId, summary, evidence:[{id,text}], rules:[{id,text}], state:{access,session,device}, supportedActions:[] }
// 관측 범위: 앱 서버가 내 SDP 감사 기록에서 맞춰 본 내 최근 기록(최대 40건)과 서버에 이미 저장된 XDR 경보뿐입니다.
// 전체 직원 이력이나 실시간 위협 탐지가 아니며, 화면을 열 때 새로 탐지하지 않습니다.
// 필터는 받은 배열 안에서만 거르고 서버에 다시 묻지 않습니다. 받은 배열·기록 객체는 수정하지 않습니다.
// 조치 버튼은 만들지 않습니다(연결되지 않은 조치 안내는 16단계에서 다룸).

const EVENT_KIND_LABELS = Object.freeze({ access: '접속 기록', xdr: 'XDR 경보' });
const ACCESS_STATE_LABELS = Object.freeze({ allowed: '허용됨', denied: '거부됨', unknown: '확인 불가' });
const WARN_ACCESS = Object.freeze(['denied']);
const NO_APP = ''; // appId 가 없는 기록을 고르는 필터 값

// 필터 선택은 같은 파일 안에 둡니다. 새 자료에 없는 값이면 all 로 되돌립니다.
const eventFilters = { kind: 'all', app: 'all', access: 'all' };

function formatEventTime(value) {
  if (!isText(value)) return '시각 정보 없음';
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return `시각 확인 불가 (받은 값: ${value})`;
  return `${new Date(time).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })} KST (${value})`;
}

const kindText = (kind) => (Object.hasOwn(EVENT_KIND_LABELS, kind) ? `${EVENT_KIND_LABELS[kind]}(${kind})` : `종류 확인 불가(${String(kind)})`);
const appText = (appId) => (isText(appId) ? appId : '앱 확인 불가(appId 없음)');

// 상태값을 「한국어 설명(원래 값)」으로 보여 주고, 주의·확인 필요 글자 표지를 덧붙입니다.
function stateValue(kind, value) {
  const table = { access: ACCESS_STATE_LABELS, session: SESSION_STATUS_LABELS, device: DEVICE_STATUS_LABELS }[kind];
  const warn = { access: WARN_ACCESS, session: WARN_SESSION, device: WARN_DEVICE }[kind];
  const known = Object.hasOwn(table, value);
  const code = known ? value : 'unknown';
  const level = code === 'unknown' ? 'unknown' : warn.includes(code) ? 'warn' : 'ok';
  const nodes = [make('span', { text: `${table[code]}(${known ? code : String(value)})`, attrs: { [`data-${kind}-state`]: code } })];
  if (level !== 'ok') {
    const tag = make('span', { className: 'tag', text: level === 'warn' ? '주의' : '확인 필요', attrs: { 'data-level': level } });
    tag.style.marginLeft = '6px';
    tag.style.background = level === 'warn' ? 'var(--deny-soft)' : 'var(--unknown-soft)';
    tag.style.color = level === 'warn' ? 'var(--deny)' : 'var(--unknown)';
    nodes.push(tag);
  }
  return nodes;
}

function sortEventsNewestFirst(list) {
  const time = (event) => {
    const value = isObject(event) ? Date.parse(event.at) : NaN;
    return Number.isFinite(value) ? value : -Infinity;
  };
  return [...list].sort((a, b) => time(b) - time(a));
}

function matchesFilters(event) {
  if (eventFilters.kind !== 'all' && event.kind !== eventFilters.kind) return false;
  if (eventFilters.app !== 'all' && (isText(event.appId) ? event.appId : NO_APP) !== eventFilters.app) return false;
  const access = isObject(event.state) ? event.state.access : undefined;
  if (eventFilters.access !== 'all' && access !== eventFilters.access) return false;
  return true;
}

function filterSelect(id, labelText, key, options) {
  const values = options.map(([value]) => value);
  if (!values.includes(eventFilters[key])) eventFilters[key] = 'all';
  const option = (value, text) => {
    const node = make('option', { text, attrs: { value } });
    if (value === eventFilters[key]) node.selected = true;
    return node;
  };
  const select = make('select', { attrs: { id, name: key } }, [
    option('all', '전체(all)'),
    ...options.map(([value, text]) => option(value, text)),
  ]);
  select.style.marginLeft = '6px';
  const wrap = make('div', {}, [make('label', { text: labelText, attrs: { for: id } }), select]);
  wrap.style.display = 'inline-block';
  wrap.style.margin = '0 16px 8px 0';
  return { wrap, select };
}

function textEntries(title, entries) {
  const list = Array.isArray(entries) ? entries : [];
  return make('div', {}, [
    make('h4', { text: `${title} (${list.length}건)` }),
    list.length === 0
      ? make('p', { className: 'muted', text: `${title} 없음(빈 배열)` })
      : make('ul', {}, list.map((entry) => {
        const row = isObject(entry) ? entry : {};
        return make('li', { text: `${isText(row.id) ? row.id : 'ID 없음'}: ${isText(row.text) ? row.text : '내용 없음'}` });
      })),
  ]);
}

function eventDetail(event) {
  const state = isObject(event.state) ? event.state : {};
  const row = (label, nodes) => [make('dt', { text: label }), make('dd', {}, nodes)];
  const actions = Array.isArray(event.supportedActions) ? event.supportedActions : [];
  return make('section', { attrs: { 'data-student-event-detail': event.id, 'aria-label': `${event.id} 상세` } }, [
    make('h4', { text: `${event.id} 상세` }),
    make('dl', { className: 'kv' }, [
      ...row('사건 ID', [make('span', { text: event.id })]),
      ...row('종류', [make('span', { text: kindText(event.kind) })]),
      ...row('시각', [make('span', { text: formatEventTime(event.at) })]),
      ...row('앱', [make('span', { text: appText(event.appId) })]),
      ...row('요약', [make('span', { text: isText(event.summary) ? event.summary : '요약 없음' })]),
    ]),
    textEntries('근거(evidence)', event.evidence),
    textEntries('규칙(rules)', event.rules),
    make('h4', { text: '상태(state)' }),
    make('dl', { className: 'kv' }, [
      ...row('접속 상태(access)', stateValue('access', state.access)),
      ...row('세션 상태(session)', stateValue('session', state.session)),
      ...row('기기 상태(device)', stateValue('device', state.device)),
    ]),
    unsupportedActions(actions),
  ]);
}

// 16단계: 연결되지 않은 조치가 넘어온 경우에만 「<action> 미지원」 비활성 버튼을 둡니다.
// 버튼은 disabled 이고 클릭 처리기가 없어 어떤 요청도 보내지 않습니다. 빈 배열이면 버튼을 만들지 않습니다.
function unsupportedActions(actions) {
  const list = actions.filter(isText);
  if (list.length === 0) return make('p', { className: 'muted', text: '조치: 없음. 조치 버튼을 만들지 않습니다.' });
  return make('div', { attrs: { 'data-student-unsupported-actions': '' } }, [
    make('h4', { text: '조치(아직 지원하지 않음)' }),
    make('p', { text: '아래 조치는 아직 지원하지 않습니다. 조치 실행 연결은 준비 중이며, 버튼을 눌러도 요청을 보내지 않고 아무 조치도 실행되지 않습니다.' }),
    make('div', {}, list.map((action) => {
      const button = make('button', { className: 'btn', text: `${action} 미지원`, attrs: { type: 'button', disabled: '', 'data-student-unsupported-action': action } });
      button.style.marginRight = '8px';
      return button;
    })),
  ]);
}

// ---------- 16단계 · renderStatus ----------
// 입력: { devices, sessions, notifications, diagnostics, mode }
// devices·sessions·diagnostics: { status, mode, data?, error? }, notifications: [{ resource, code, message }]
// 진단 정보는 제공 화면이 조회해 넘겨 줍니다. 학생 코드는 /api/diagnostics 를 직접 호출하지 않습니다.
// 다시 시도는 사용자가 위쪽 「다시 불러오기」 버튼을 직접 누를 때만 일어납니다. 자동으로 다시 요청하지 않습니다.

const RESOURCE_LABELS = Object.freeze({
  me: '로그인 정보', apps: '업무 앱', events: '보안 기록', devices: '등록 기기', sessions: '세션',
  access: '접속 판정', diagnostics: '도움정보', vulnerabilities: '취약점 정보', aiConnection: 'AI 연결',
});
const TIMEOUT_CODES = Object.freeze(['TIMEOUT', 'REQUEST_TIMEOUT', 'ENGINE_TIMEOUT', 'WB_CLCO_TIMEOUT']);
const SAFE_CODE = /^[A-Za-z0-9._:-]{1,64}$/;
// 화면·복사 값에 열쇠·토큰 형태가 섞이면 가립니다.
const SECRET_LIKE = /(?:Bearer\s+\S+|sk-[A-Za-z0-9_-]{8,}|gh[pousr]_[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{12,}|eyJ[A-Za-z0-9_-]{10,}\.|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:api[_ -]?key|authorization|password|secret|token|비밀번호|토큰)\s*[:=]\s*\S+)/i;
const RETRY_HINT = '다시 시도는 위쪽 「다시 불러오기」 버튼을 직접 누르세요. 자동으로 다시 요청하지 않습니다.';

// 받침 유무에 맞춰 을/를을 붙입니다(예: 등록 기기를, 세션을).
function withObject(word) {
  const last = word.charCodeAt(word.length - 1);
  if (last < 0xac00 || last > 0xd7a3) return `${word}을(를)`;
  return `${word}${(last - 0xac00) % 28 === 0 ? '를' : '을'}`;
}

const safeText = (value) => (isText(value) ? (SECRET_LIKE.test(value) ? '[비밀로 보이는 값이라 가림]' : value) : null);
const safeCode = (value) => (typeof value === 'string' && SAFE_CODE.test(value) ? value : '확인 불가');
const resourceText = (value) => {
  const code = safeCode(value);
  return Object.hasOwn(RESOURCE_LABELS, code) ? `${RESOURCE_LABELS[code]}(${code})` : code;
};

function failureLines(subject, resource, retryHint) {
  const error = isObject(resource.error) ? resource.error : {};
  const code = safeCode(error.code);
  const message = safeText(error.message) ?? '서버 메시지 없음';
  const head = TIMEOUT_CODES.includes(code)
    ? `${withObject(subject)} 불러오지 못했습니다(시간 초과)`
    : UNVERIFIED_CODES.includes(code) ? `${subject} 확인 불가(응답 형식 불일치)` : `${withObject(subject)} 불러오지 못했습니다`;
  return [
    stateLine('error', `${head}: ${message} [코드 ${code}]`),
    make('p', { className: 'muted', text: retryHint }),
  ];
}

function statusSection(key, title, children) {
  const node = make('section', { attrs: { 'data-student-status-part': key } }, [make('h3', { text: title }), ...children]);
  node.style.marginTop = '16px';
  return node;
}

function listSection({ key, title, subject, resource, scope, emptyText, rowText }) {
  const res = isObject(resource) ? resource : {};
  const head = [modeNotice(res), make('p', { className: 'muted', text: scope })];
  if (!isObject(resource) || res.status === 'loading' || res.status === 'idle' || res.status === undefined) {
    return statusSection(key, title, [...head, stateLine('loading', `${withObject(subject)} 불러오는 중`)]);
  }
  if (res.status === 'error') return statusSection(key, title, [...head, ...failureLines(subject, res, RETRY_HINT)]);
  if (res.status !== 'ok' || !Array.isArray(res.data)) {
    return statusSection(key, title, [...head, stateLine('error', `${subject} 확인 불가: 받은 자료 형식을 확인하지 못했습니다.`), make('p', { className: 'muted', text: RETRY_HINT })]);
  }
  if (res.data.length === 0) return statusSection(key, title, [...head, stateLine('empty', emptyText)]);
  return statusSection(key, title, [
    ...head,
    make('p', { text: `${res.data.length}건` }),
    make('ul', { className: 'plain-list' }, res.data.map((item) => make('li', {}, rowText(isObject(item) ? item : {})))),
  ]);
}

function notificationSection(notifications) {
  const list = Array.isArray(notifications) ? notifications.filter(isObject) : [];
  if (list.length === 0) return statusSection('notifications', '알림', [stateLine('empty', '주의할 알림이 없습니다.')]);
  return statusSection('notifications', `알림 (${list.length}건)`, [
    make('ul', { className: 'plain-list' }, list.map((item) => make('li', { attrs: { 'data-student-notification': safeCode(item.resource) } }, [
      make('p', { className: 'item-title', text: `자료: ${resourceText(item.resource)}` }),
      make('p', { text: `코드: ${safeCode(item.code)}` }),
      make('p', { text: `내용: ${safeText(item.message) ?? '메시지 없음'}` }),
    ]))),
  ]);
}

// 진단 결과에서 정해진 여섯 값만 꺼냅니다. 그 밖의 값(ai 설정 등)은 화면에도 복사 값에도 넣지 않습니다.
function pickDiagnostics(data) {
  const d = isObject(data) ? data : {};
  const engine = isObject(d.engine) ? d.engine : {};
  return [
    ['requestId', safeText(d.requestId)],
    ['component', safeText(d.component)],
    ['version', safeText(d.version)],
    ['checkedAt', safeText(d.checkedAt)],
    ['engine.mode', safeText(engine.mode)],
    ['engine.code', typeof engine.code === 'string' ? safeCode(engine.code) : null],
  ].map(([name, value]) => [name, value ?? '확인 불가']);
}

function diagnosticsSection(diagnostics) {
  const res = isObject(diagnostics) ? diagnostics : {};
  const copyStatus = make('p', { className: 'muted', attrs: { role: 'status' } });
  const copyButton = make('button', { className: 'btn', text: '도움정보 복사', attrs: { type: 'button' } });
  const intro = make('p', {
    className: 'muted',
    text: '「도움정보 복사」는 도움을 요청할 때 전달할 진단 값을 클립보드에 복사합니다. 아래 여섯 값만 복사하며 API 키·인증 토큰·비밀번호는 포함하지 않습니다. 버튼을 누를 때만 복사하고 어디에도 전송하지 않습니다.',
  });
  let body;
  let fields = null;
  if (res.status === 'ok') {
    fields = pickDiagnostics(res.data);
    body = [make('dl', { className: 'kv' }, fields.flatMap(([name, value]) => [make('dt', { text: name }), make('dd', { text: value })]))];
  } else if (res.status === 'loading') {
    body = [stateLine('loading', '도움정보를 불러오는 중')];
  } else if (res.status === 'error') {
    body = failureLines('도움정보', res, '다시 시도는 위쪽 「도움정보 불러오기」 버튼을 직접 누르세요. 자동으로 다시 요청하지 않습니다.');
  } else {
    body = [stateLine('empty', '도움정보를 아직 불러오지 않았습니다. 위쪽 「도움정보 불러오기」 버튼을 직접 누르면 여기에 표시됩니다.')];
  }
  if (fields) {
    const text = fields.map(([name, value]) => `${name}: ${value}`).join('\n');
    copyButton.addEventListener('click', async () => {
      try {
        if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') throw new Error('clipboard unavailable');
        await navigator.clipboard.writeText(text);
        copyStatus.textContent = '도움정보 여섯 값을 클립보드에 복사했습니다. 붙여 넣기 전에 내용을 한 번 더 확인하세요.';
      } catch {
        copyStatus.textContent = '클립보드에 복사하지 못했습니다. 위에 보이는 값을 직접 선택해 복사하세요.';
      }
    });
  } else {
    copyButton.disabled = true;
    copyStatus.textContent = '복사할 도움정보가 없습니다. 도움정보를 불러온 뒤 복사할 수 있습니다.';
  }
  return statusSection('diagnostics', '도움정보(진단)', [modeNotice(res), ...body, intro, copyButton, copyStatus]);
}

function renderStatusView(input = {}) {
  const value = isObject(input) ? input : {};
  return make('div', { attrs: { 'data-student-status': '' } }, [
    modeNotice({ mode: value.mode }),
    listSection({
      key: 'devices', title: '등록 기기', subject: '등록 기기', resource: value.devices,
      scope: '내 이름으로 등록되고 회수되지 않은 기기(최대 100개)를 표시합니다. 지금 쓰는 기기가 맨 앞에 옵니다. 기기 보안 상태 표시는 악성코드 검사나 치료 기능이 아닙니다.',
      emptyText: '등록된 기기가 없습니다. 조회는 정상적으로 끝났고 결과가 0건입니다.',
      rowText: (d) => [
        make('span', { className: 'item-title', text: isText(d.label) ? d.label : (isText(d.id) ? d.id : '이름 확인 불가') }),
        make('span', { text: ' · ' }),
        ...stateValue('device', d.status),
      ],
    }),
    listSection({
      key: 'sessions', title: '세션', subject: '세션', resource: value.sessions,
      scope: '지금 검증된 연결 하나만 표시합니다. 지난 세션 목록이 아닙니다.',
      emptyText: '현재 연결 없음: 검증된 세션이 없습니다. 조회는 정상적으로 끝났고 결과가 0건입니다.',
      rowText: (s) => [
        make('span', { className: 'item-title', text: `세션 ID ${isText(s.id) ? s.id : '확인 불가'}` }),
        make('span', { text: ' · ' }),
        ...stateValue('session', s.status),
      ],
    }),
    notificationSection(value.notifications),
    diagnosticsSection(value.diagnostics),
  ]);
}

// ---------- 17단계 · renderAiConnection / renderExplanation(기초) ----------
// renderAiConnection 입력: { status, mode, data?, error?, checkedAt, explanationAccepted:false }
// data: { transportChecked:true, audienceAuthorization:'test'|'verified', modelCount, help }
// 연결 점검(모델 목록 응답)은 사건 설명 실행이 아닙니다. 사건 설명은 보안 기록에서 따로 요청합니다.
// 학생 코드는 AI 를 직접 호출하지 않고, 자동으로 다시 점검하지 않습니다. 열쇠·원문 오류는 화면에 쓰지 않습니다.

const AI_RECHECK_HINT = '다시 점검은 위쪽 「AI 연결 점검」 또는 「현재 API 연결 점검」 버튼을 직접 누르세요. 자동으로 다시 점검하지 않습니다.';

// code → [원인 분류, 안내]. 목록에 없는 code 는 확인 불가로 둡니다.
const AI_ERROR_GROUPS = [
  [['ON_AI_LOGIN_REQUIRED'], '계정 연결 필요',
    '학생 앱에서 먼저 포털 계정을 연결하세요. 보호 현황의 계정 연결 확인을 마친 뒤 직접 다시 점검하세요.'],
  [['ON_AI_PROVISIONING_PENDING'], '권한 준비 중',
    '운영 측의 계정 연결·앱 전용 AI 이용 권한 준비가 끝나지 않았습니다. 학생 코드 문제가 아닙니다. 담당자에게 계정 연결과 앱 권한 확인을 요청하세요.'],
  [['AI_REQUEST_UNVERIFIED', 'SUBJECT_SCOPE_UNVERIFIED', 'ON_AI_AUTHORIZATION_CHANGED'], '확인 불가',
    'AI 연결 또는 권한 상태를 확인할 수 없습니다. 연결 완료로 보지 마세요. 담당자에게 계정 연결과 앱 권한 확인을 요청하세요.'],
  [['WB_CLCO_AUTH_REQUIRED'], '인증 실패',
    '계정 연결을 다시 확인하고, 계속되면 담당자에게 확인하세요. Workbench 열쇠나 AI 회사 원본 열쇠를 복사하지 마세요.'],
  [['WB_CLCO_ACCESS_BLOCKED'], '접근 제한',
    '학생 앱의 AI 이용이 제한됐습니다. 계정 연결을 다시 확인하고 담당자에게 이용 권한을 확인하세요.'],
  [['WB_CLCO_COHORT_BUDGET_EXHAUSTED'], '반 사용량 소진', '반의 AI 사용량이 소진됐습니다. 담당자에게 확인하세요.'],
  [['WB_CLCO_LIMIT_REACHED'], '이용 한도 도달', 'AI 이용 한도에 도달했습니다. 담당자에게 확인하세요.'],
  [['WB_CLCO_SESSION_CLOSED'], '이용 시간 아님', '지금은 AI 이용 시간이 아닙니다. 이용 시간을 확인하세요.'],
  [['WB_CLCO_RATE_LIMITED'], '요청 제한', '요청이 잠시 제한됐습니다. 잠시 뒤 직접 다시 점검하세요.'],
  [['WB_CLCO_TIMEOUT', 'REQUEST_TIMEOUT', 'ENGINE_TIMEOUT', 'TIMEOUT'], '시간 초과', '응답 시간이 초과됐습니다. 잠시 뒤 직접 다시 점검하세요.'],
  [['NETWORK_ERROR'], '네트워크 오류', '앱 서버와 통신하지 못했습니다. 잠시 뒤 직접 다시 점검하세요.'],
  [['WB_CLCO_CANCELLED', 'CANCELLED', 'REQUEST_CANCELLED'], '취소됨', '요청을 취소했습니다. 이전 결과는 현재 결과가 아닙니다.'],
  [['ON_AI_MODEL_LIST_EMPTY', 'MODEL_NOT_CONFIGURED'], '쓸 수 있는 모델 없음', '현재 앱 권한으로 쓸 수 있는 AI 모델이 없습니다. 담당자에게 모델 허용 설정 확인을 요청하세요.'],
  [['ON_AI_INVALID_INPUT', 'ON_AI_INVALID_OUTPUT'], '확인 불가', '사건 근거나 AI 응답 형식을 확인할 수 없습니다. 기존 기록을 확인하세요.'],
];

function classifyAiError(code) {
  const group = AI_ERROR_GROUPS.find(([codes]) => codes.includes(code));
  return group ? { label: group[1], guide: group[2] } : { label: '확인 불가', guide: '원인을 확인할 수 없습니다. 연결 완료로 보지 말고 담당자에게 확인하세요.' };
}

function aiErrorLines(error, retryHint) {
  const err = isObject(error) ? error : {};
  const code = safeCode(err.code);
  const message = safeText(err.message) ?? '서버 메시지 없음';
  const { label, guide } = classifyAiError(code);
  return [
    make('p', { className: 'decision decision-failed' }, [make('strong', {
      text: label === '취소됨' ? '[취소됨] AI 연결 점검을 취소했습니다. 현재 점검 결과가 없습니다' : `[${label}] AI 연결 점검 실패`,
    })]),
    stateLine('error', `${code}: ${message}`),
    make('p', { text: `안내: ${guide}` }),
    retryHint ? make('p', { className: 'muted', text: retryHint }) : null,
  ];
}

function renderAiConnectionView(input = {}) {
  const res = isObject(input) ? input : {};
  const frame = (state, children) => make('div', { attrs: { 'data-student-ai-state': state } }, [modeNotice(res), ...children]);

  if (res.status === 'idle' || res.status === undefined) {
    // 계정 연결을 다시 하는 등 idle 이 오면 이전 점검 결과 없이 점검 전 상태로 그립니다.
    return frame('idle', [
      stateLine('empty', 'AI 연결 점검 전입니다. 아직 점검 결과가 없습니다.'),
      make('p', { className: 'muted', text: '설정값이 있다는 것만으로 이용 권한이 확인된 것은 아닙니다. 점검은 위쪽 버튼을 직접 눌러 시작합니다.' }),
    ]);
  }
  if (res.status === 'loading') {
    return frame('loading', [
      stateLine('loading', 'AI 연결 점검 중'),
      make('p', { className: 'muted', text: '점검을 멈추려면 위쪽 「AI 연결 점검 취소」를 누르세요. 취소하면 늦게 온 응답은 표시하지 않습니다.' }),
    ]);
  }
  if (res.status === 'error') return frame('error', aiErrorLines(res.error, AI_RECHECK_HINT));
  if (res.status !== 'ok' || !isObject(res.data)) {
    return frame('unverified', [stateLine('error', 'AI 연결 확인 불가: 받은 점검 결과 형식을 확인하지 못했습니다.'), make('p', { className: 'muted', text: AI_RECHECK_HINT })]);
  }

  const data = res.data;
  const kind = data.audienceAuthorization === 'verified' ? 'verified' : data.audienceAuthorization === 'test' ? 'test' : 'unknown';
  const kindLabel = { test: '시험 연결 점검(test)', verified: '앱 권한 확인 후 점검(verified)', unknown: '점검 종류 확인 불가(unknown)' }[kind];
  const kindNote = {
    test: '시험 연결로 모델 응답만 확인했습니다. 앱 전용 이용 권한 발급은 아직 확인되지 않았습니다.',
    verified: '점검 시각 기준으로 앱 권한 확인과 모델 응답을 확인했습니다.',
    unknown: '점검 종류를 확인할 수 없어 연결 완료로 보지 않습니다.',
  }[kind];
  const modelCount = Number.isInteger(data.modelCount) && data.modelCount >= 0 ? `${data.modelCount}개` : '확인 불가';
  const help = isObject(data.help) ? data.help : {};
  return frame(kind === 'unknown' ? 'unverified' : 'ok', [
    make('p', { className: 'decision' }, [make('strong', { text: `[연결 점검 결과] ${kindLabel}` })]),
    make('p', { text: kindNote }),
    kvList([
      ['점검 종류', kindLabel],
      ['응답 모델 수(modelCount)', modelCount],
      ['점검 시각(checkedAt)', isText(res.checkedAt) ? formatCheckedAt(res.checkedAt) : '점검 시각 정보 없음'],
      ['도움 코드', isText(help.code) ? safeCode(help.code) : '없음'],
    ]),
    make('p', { attrs: { 'data-student-explanation-not-run': '' }, text: '연결만 점검했습니다. 사건 설명은 아직 실행하지 않았습니다. 모델 목록 응답은 사건 설명 결과가 아닙니다. 사건 설명은 보안 기록에서 사건별로 「AI 설명 요청」을 눌러 따로 요청하고 확인합니다.' }),
    make('p', { className: 'muted', text: AI_RECHECK_HINT }),
  ]);
}

// ---------- 18단계 · renderExplanation(완성) ----------
// 입력: { event, explanation, checkedAt }
// event: 보안 기록에서 고른 기록(15단계와 같은 모양) 또는 null
// explanation: { status, mode, data?, error? }, data: { summary, evidenceIds, proposals:[{action,evidenceIds,reason}], requiresHumanConfirmation:true, executed:false }
// AI 설명은 참고용 해석입니다. 사실 판단은 근거 글과 연동 시스템이 알려 준 상태로 합니다.
// 근거 ID 가 이 기록에 없으면 설명을 쓰지 않고, 없는 근거를 만들어 맞추지 않습니다. 실행 버튼은 만들지 않습니다.

const EXPLANATION_FAIL_REASONS = Object.freeze({
  ON_AI_INVALID_INPUT: '근거 부족: 이 기록에는 AI 설명에 쓸 근거·규칙이 충분하지 않거나 형식을 확인할 수 없습니다.',
  ON_AI_INVALID_OUTPUT: '근거 불일치: AI 응답의 근거 ID·조치·형식이 이 기록과 맞지 않습니다.',
  SUBJECT_SCOPE_UNVERIFIED: '현재 로그인과 이 기록의 연결을 확인할 수 없습니다.',
});
const STATE_NAMES_KO = Object.freeze({ access: '접속', session: '세션', device: '기기' });

function explanationFrame(state, children) {
  return make('div', { attrs: { 'data-student-explanation-state': state } }, children);
}

// 실패·근거 불일치 화면. data-student-explanation-event 는 붙이지 않습니다.
function explanationFailure(state, title, code, message, reason, eventId) {
  return explanationFrame(state, [
    make('p', { className: 'decision decision-failed' }, [make('strong', { text: title })]),
    stateLine('error', `AI 설명 실패: ${code}: ${message}`),
    reason ? make('p', { text: `실패 이유: ${reason}` }) : null,
    make('p', { className: 'muted', text: `기록은 그대로입니다.${eventId ? ` 사건 ID: ${eventId}` : ''} AI 설명 실패는 업무 앱 판정·보안 기록에 영향을 주지 않으며 과제 실패가 아닙니다. 다시 요청은 보안 기록의 「AI 설명 요청」을 직접 누르세요.` }),
  ]);
}

// 설명이 이 기록과 맞는지 다시 확인합니다. 맞지 않으면 이유 문자열을, 맞으면 null 을 돌려줍니다.
function explanationMismatch(event, data) {
  if (data.executed !== false) return 'AI 가 이미 실행했다고 답한 설명은 쓸 수 없습니다(executed 가 false 가 아님).';
  if (data.requiresHumanConfirmation !== true) return '사람 확인이 필요하다는 표시(requiresHumanConfirmation:true)가 없어 쓸 수 없습니다.';
  if (!isText(data.summary)) return 'AI 요약이 없어 쓸 수 없습니다.';
  const evidence = Array.isArray(event.evidence) ? event.evidence : [];
  const known = new Set(evidence.filter(isObject).map((row) => row.id));
  const cited = Array.isArray(data.evidenceIds) ? data.evidenceIds : [];
  if (cited.length === 0) return '근거 부족: 설명이 인용한 근거 ID 가 없습니다.';
  const missing = cited.filter((id) => !known.has(id));
  if (missing.length > 0) return `근거 불일치: 이 기록에 없는 근거 ID(${missing.map(String).join(', ')})를 인용했습니다.`;
  const actions = Array.isArray(event.supportedActions) ? event.supportedActions : [];
  for (const proposal of Array.isArray(data.proposals) ? data.proposals : []) {
    if (!isObject(proposal) || !actions.includes(proposal.action)) return '근거 불일치: 이 기록이 지원하지 않는 조치를 제안했습니다.';
    const ids = Array.isArray(proposal.evidenceIds) ? proposal.evidenceIds : [];
    if (ids.length === 0 || ids.some((id) => !known.has(id))) return '근거 불일치: 제안의 근거 ID 가 이 기록과 맞지 않습니다.';
  }
  return null;
}

function renderExplanationView(input = {}) {
  const value = isObject(input) ? input : {};
  const event = isObject(value.event) ? value.event : null;
  const res = isObject(value.explanation) ? value.explanation : {};
  const eventId = event && isText(event.id) ? event.id : null;

  // 1) 오류는 event 가 null 이어도 먼저 보여 줍니다.
  if (res.status === 'error') {
    const err = isObject(res.error) ? res.error : {};
    const code = safeCode(err.code);
    const cancelled = ['CANCELLED', 'REQUEST_CANCELLED', 'WB_CLCO_CANCELLED'].includes(code);
    const reason = EXPLANATION_FAIL_REASONS[code] ?? classifyAiError(code).guide;
    return explanationFailure(cancelled ? 'cancelled' : 'error',
      cancelled ? '[취소됨] AI 설명 요청을 취소했습니다. 이전 설명은 현재 결과가 아닙니다' : '[실패] AI 설명을 받지 못했습니다',
      code, safeText(err.message) ?? '서버 메시지 없음', reason, eventId);
  }
  // 오류 없이 기록이 없으면 먼저 고르라고 안내합니다.
  if (!event || !eventId) {
    return explanationFrame('no-event', [
      modeNotice(res),
      stateLine('empty', '보안 기록에서 기록을 먼저 고르세요. 기록의 「AI 설명 요청」을 누르면 그 기록의 설명이 여기에 표시됩니다.'),
    ]);
  }
  if (res.status === 'loading') {
    return explanationFrame('loading', [modeNotice(res), stateLine('loading', `AI 설명 요청 중 · 사건 ID: ${eventId}`)]);
  }
  if (res.status !== 'ok') {
    return explanationFrame('idle', [
      stateLine('empty', `선택한 기록: ${eventId}. 아직 AI 설명을 요청하지 않았습니다. 보안 기록에서 「AI 설명 요청」을 누르세요.`),
    ]);
  }

  const data = isObject(res.data) ? res.data : {};
  const mismatch = explanationMismatch(event, data);
  if (mismatch) {
    return explanationFailure('mismatch', '[사용 불가] 이 설명은 이 기록과 맞지 않아 쓸 수 없습니다',
      'ON_AI_INVALID_OUTPUT', '설명 내용을 표시하지 않습니다.', mismatch, eventId);
  }

  // 2) 성공한 설명에만 성공 속성을 붙입니다.
  const evidenceById = new Map((event.evidence || []).filter(isObject).map((row) => [row.id, row]));
  const rules = Array.isArray(event.rules) ? event.rules.filter(isObject) : [];
  const state = isObject(event.state) ? event.state : {};
  const unknownStates = ['access', 'session', 'device'].filter((key) => state[key] === 'unknown' || !isText(state[key]));
  const proposals = Array.isArray(data.proposals) ? data.proposals : [];
  const actions = Array.isArray(event.supportedActions) ? event.supportedActions : [];
  const section = (title, children) => make('section', {}, [make('h4', { text: title }), ...children]);

  return make('div', { attrs: { 'data-student-explanation-event': eventId, 'data-student-explanation-state': 'ok' } }, [
    modeNotice(res),
    make('p', { className: 'decision' }, [make('strong', { text: `AI 설명(참고용) · 사건 ID: ${eventId}` })]),
    kvList([
      ['사건 ID', eventId],
      ['설명 시각', isText(value.checkedAt) ? formatCheckedAt(value.checkedAt) : '시각 정보 없음'],
    ]),
    section('AI 요약(참고용 해석)', [
      make('p', { text: safeText(data.summary) ?? '요약 없음' }),
      make('p', { className: 'muted', text: 'AI 설명은 해석입니다. 사실 판단은 아래 근거 글과 연동 시스템이 알려 준 상태로 하세요.' }),
    ]),
    section(`인용한 근거 (${data.evidenceIds.length}건)`, [
      make('ul', {}, data.evidenceIds.map((id) => {
        const row = evidenceById.get(id);
        return make('li', { attrs: { 'data-student-explanation-evidence': id }, text: `${id} — ${safeText(row.text) ?? '근거 글 없음'}` });
      })),
    ]),
    section(`규칙 (${rules.length}건)`, [
      rules.length === 0
        ? make('p', { className: 'muted', text: '규칙 없음' })
        : make('ul', {}, rules.map((rule) => make('li', { text: `${isText(rule.id) ? rule.id : 'ID 없음'} — ${safeText(rule.text) ?? '규칙 글 없음'}` }))),
    ]),
    section('현재 상태(연동 시스템 기준)', [
      make('dl', { className: 'kv' }, ['access', 'session', 'device'].flatMap((key) => [
        make('dt', { text: STATE_NAMES_KO[key] }), make('dd', {}, stateValue(key, state[key])),
      ])),
      make('p', { text: '확인 불가 상태' }),
      unknownStates.length === 0
        ? make('p', { text: '없음' })
        : make('ul', {}, unknownStates.map((key) => make('li', { text: `${STATE_NAMES_KO[key]}: 확인 불가(unknown)` }))),
      unknownStates.length === 0 ? null : make('p', { className: 'muted', text: '확인 불가는 정상이나 안전이라는 뜻이 아닙니다.' }),
    ]),
    section(`AI 제안 (${proposals.length}건)`, proposals.length === 0
      ? [make('p', { text: actions.length === 0
        ? '연동 시스템이 지원하는 조치가 없어 제안이 없습니다(정상).'
        : 'AI 가 제안한 조치가 없습니다.' })]
      : [
        make('ul', {}, proposals.map((p) => make('li', {}, [
          make('p', { className: 'item-title', text: `조치: ${p.action}` }),
          make('p', { text: `이유: ${safeText(p.reason) ?? '이유 없음'}` }),
          make('p', { text: `근거 ID: ${p.evidenceIds.join(', ')}` }),
          make('p', { text: '상태: 사람 확인이 필요하며 실행되지 않았습니다.' }),
        ]))),
        make('p', { className: 'muted', text: '이 화면에는 실행 버튼이 없습니다. 설명·제안만으로 보안 조치가 실행되지 않습니다.' }),
      ]),
  ]);
}

// ---------- 19단계 · renderAction ----------
// 입력: { status, event, actionId, target, receipt, observation, message, confirmationExpiresAt?, error? }
// status: idle·loading·executing·prepared·pending·succeeded·denied·failed·unknown·error·expired
// 학생 코드는 조치 버튼·POST 요청·확인 티켓을 만들거나 저장하지 않습니다. 제공 화면의 버튼만 씁니다.
// 접수 응답(ACK, pending)은 효과가 아닙니다. succeeded 이면서 observation.effectApplied === true 일 때만 효과 확인으로 표시합니다.
// 보안 조치를 실제로 처리하는 연동 시스템 연결은 아직 준비되지 않았습니다.

const RECHECK_BUTTON = '「연동 시스템 결과만 재조회」(시작 틀 0.2.21 화면에서는 「원천 결과만 재조회」)';
const ACTION_STATUS_INFO = Object.freeze({
  idle: { label: '아직 미실행(idle)', note: '조치를 준비하거나 실행하지 않았습니다.', level: 'none' },
  loading: { label: '조치 준비 또는 결과 조회 중(loading) · 완료 아님', note: '연동 시스템에 확인하는 중입니다. 결과는 아직 확인되지 않았습니다.', level: 'wait' },
  prepared: { label: '준비됨·미실행(prepared)', note: '조치를 준비만 했고 실행하지 않았습니다. 아래 사건·근거·조치·실제 대상·확인 기한을 읽은 뒤, 집행하려면 제공 화면의 「대상과 조치를 확인했으며 집행합니다」를 직접 누르세요.', level: 'wait' },
  executing: { label: '서버에 전달 중(executing) · 완료 아님', note: '사람 확인 뒤 서버에 전달하는 중입니다. 결과가 아직 없습니다.', level: 'wait' },
  pending: { label: '서버 접수·처리 중(pending) · 완료 아님', note: `서버가 요청을 받았다는 응답(ACK)일 뿐이며 효과가 확인된 것이 아닙니다. 결과는 ${RECHECK_BUTTON}를 직접 눌러 확인하세요.`, level: 'wait' },
  succeeded: { label: '효과 확인(succeeded)', note: '연동 시스템이 조치 효과를 관측했습니다(effectApplied: true).', level: 'ok' },
  denied: { label: '거절(denied)', note: '연동 시스템이 이 조치를 거절했습니다. 효과는 적용되지 않았습니다.', level: 'bad' },
  failed: { label: '실패(failed)', note: '연동 시스템이 조치 처리에 실패했다고 알렸습니다.', level: 'bad' },
  unknown: { label: '결과 불명(unknown) · 효과 없음으로 판단 금지', note: `성공으로도, 효과 없음으로도 판단하지 마세요. 다시 집행하지 말고 ${RECHECK_BUTTON}를 직접 눌러 결과만 재조회하세요.`, level: 'unknown' },
  expired: { label: '확인 기한 지남(expired) · 다시 준비 필요', note: '이번 준비로는 집행할 수 없습니다. AI 설명의 「<조치> 조치 준비」를 다시 눌러 대상과 기한을 새로 확인하세요.', level: 'bad' },
  error: { label: '요청 처리 안 됨(error)', note: '요청이 처리되지 않았습니다. 아래 원인을 확인하세요.', level: 'bad' },
});

function renderActionView(input = {}) {
  const s = isObject(input) ? input : {};
  const rawStatus = isText(s.status) ? s.status : 'unknown';
  const event = isObject(s.event) ? s.event : null;
  const target = isObject(s.target) ? s.target : null;
  const receipt = isObject(s.receipt) ? s.receipt : null;
  const observation = isObject(s.observation) ? s.observation : null;
  const effectConfirmed = rawStatus === 'succeeded' && observation !== null && observation.effectApplied === true;

  // succeeded 인데 효과 관측이 없으면 결과 불명으로 처리합니다. 목록에 없는 status 도 결과 불명입니다.
  let status = Object.hasOwn(ACTION_STATUS_INFO, rawStatus) ? rawStatus : 'unknown';
  if (status === 'succeeded' && !effectConfirmed) status = 'unknown';
  const info = ACTION_STATUS_INFO[status];

  const attrs = { 'data-student-action-state': status };
  if (event && isText(event.id)) attrs['data-student-action-event'] = event.id;
  if (receipt && isText(receipt.requestId)) attrs['data-student-action-request'] = receipt.requestId;

  const rows = [];
  if (event && isText(event.id)) rows.push(['현재 사건 ID', event.id]);
  if (event && Array.isArray(event.evidence)) {
    const ids = event.evidence.filter(isObject).map((row) => row.id).filter(isText);
    rows.push(['근거 ID', ids.length ? ids.join(', ') : '없음']);
  }
  if (isText(s.actionId)) rows.push(['조치(actionId)', s.actionId]);
  if (target) {
    rows.push(['실제 대상(target.id)', isText(target.id) ? target.id : '확인 불가']);
    rows.push(['대상 세대(target.generation)', Number.isSafeInteger(target.generation) ? String(target.generation) : '확인 불가']);
  }
  if (receipt) {
    if (isText(receipt.requestId)) rows.push(['요청 ID(requestId)', receipt.requestId]);
    rows.push(['영수증 ID(receiptId)', isText(receipt.receiptId) ? receipt.receiptId : '확인 불가']);
    rows.push(['버전(version)', Number.isSafeInteger(receipt.version) ? String(receipt.version) : '확인 불가']);
    if (typeof receipt.replayed === 'boolean') rows.push(['재전송 응답(replayed)', receipt.replayed ? 'true: 같은 요청의 기존 결과이며 새로 집행하지 않았습니다' : 'false']);
  }
  if ((status === 'prepared' || status === 'expired') && isText(s.confirmationExpiresAt)) {
    rows.push(['사람 확인 기한(confirmationExpiresAt)', formatCheckedAt(s.confirmationExpiresAt)]);
  }
  if (observation) {
    rows.push(['관측 시각(observedAt)', isText(observation.observedAt) ? formatCheckedAt(observation.observedAt) : '확인 불가']);
    rows.push(['효과 적용(effectApplied)', observation.effectApplied === true ? 'true' : observation.effectApplied === false ? 'false' : '확인 불가']);
  }

  const err = isObject(s.error) ? s.error : null;
  const markText = { denied: '[거절]', failed: '[실패]', expired: '[기한 지남]', error: '[처리 안 됨]' }[status]
    ?? { none: '[미실행]', wait: '[완료 아님]', ok: '[효과 확인]', unknown: '[결과 불명]' }[info.level];
  return make('div', { attrs }, [
    make('p', { className: effectConfirmed ? 'decision decision-allow' : 'decision decision-failed' }, [make('strong', { text: `${markText} ${info.label}` })]),
    make('p', { text: info.note }),
    rawStatus === 'succeeded' && !effectConfirmed
      ? make('p', { className: 'state state-error', text: 'succeeded 로 받았지만 effectApplied: true 관측이 없어 효과 확인으로 표시하지 않습니다.' })
      : null,
    rows.length ? kvList(rows) : null,
    effectConfirmed ? make('p', { text: `효과 확인(succeeded) · 관측 시각 ${observation.observedAt} · effectApplied: true · receiptId ${receipt && isText(receipt.receiptId) ? receipt.receiptId : '확인 불가'}` }) : null,
    receipt && receipt.superseded === true ? make('p', { className: 'muted', text: '이전 조회 결과는 최신 결과를 대신하지 않습니다(superseded). 결과만 다시 조회하세요.' }) : null,
    err ? stateLine('error', `${safeCode(err.code)}: ${safeText(err.message) ?? '서버 메시지 없음'}`) : null,
    isText(s.message) && !err ? make('p', { className: 'muted', text: `제공 화면 메시지: ${safeText(s.message)}` }) : null,
    status === 'idle'
      ? make('p', { className: 'muted', text: '지금 기록은 연동 시스템이 지원하는 조치가 없어(supportedActions 빈 배열) 「조치 준비」 버튼이 나오지 않는 것이 정상입니다. 보안 조치를 실제로 처리하는 연동 시스템 연결은 아직 준비되지 않았습니다.' })
      : null,
    make('p', { className: 'muted', text: '이 칸에는 버튼이 없습니다. 준비·집행·재조회는 제공 화면의 버튼을 직접 누르세요. 확인 번호(티켓)는 이 칸에 전달되지 않으며 만들거나 저장하지 않습니다. 「조치 화면 취소」는 이미 서버에 전달된 조치 효과를 되돌리지 않습니다.' }),
  ]);
}

// ---------- 20단계 · renderVulnerabilities ----------
// 입력: { status, mode, data?, error? } — status: idle·loading·error·ok
// data.status: complete·partial·not_checked·not_configured·unverifiable
// data: lockfileVersion, lockfileHash, checkedAt, packages:[{ name, version, status, vulnerabilities:[{id,modified}], source, checkedAt }]
// 결과는 package-lock.json 과 설치된 node_modules 메타데이터를 대조한 정확한 설치 버전 기준입니다(^1.2.0 같은 범위 아님).
// 조회 실패·미조회는 「취약점 없음」이 아닙니다. 알려진 취약점이 없다는 결과도 앱 전체가 안전하다는 보장이 아닙니다.

const SCAN_STATUS_LABELS = Object.freeze({
  complete: ['모두 조회', '허용된 공개 패키지를 모두 조회했습니다.'],
  partial: ['일부 조회 실패', '일부 패키지는 조회를 확인하지 못했습니다. 이미 받은 취약점 ID 는 그대로 표시합니다.'],
  not_checked: ['아직 조회 안 함', '승인된 공개 조회 대상 패키지가 없어 OSV 를 조회하지 않았습니다. 허용 목록은 담당자가 준비합니다. 취약점 없음이 아닙니다.'],
  not_configured: ['조회 준비 미완료', '조회 대상 프로젝트 설정이 없어 조회하지 않았습니다. 대상 경로는 담당자가 준비합니다. 취약점 없음이 아닙니다.'],
  unverifiable: ['lock 파일 확인 불가', 'package-lock.json 을 확인할 수 없어 설치 버전을 대조하지 못했습니다. 취약점 없음이 아닙니다.'],
});
const PACKAGE_STATUS_LABELS = Object.freeze({
  known_vulnerabilities: '알려진 항목 있음',
  none_found: '알려진 항목 없음',
  unverifiable: '조회 확인 불가',
});
const EXACT_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const SCAN_RETRY_HINT = '다시 조회는 보호 현황의 「설치 패키지 조회」 버튼을 직접 누르세요. 자동으로 다시 조회하지 않습니다.';

function packageStatusText(pkg) {
  const vulns = Array.isArray(pkg.vulnerabilities) ? pkg.vulnerabilities : [];
  if (pkg.status === 'unverifiable' && vulns.length > 0) return '일부 확인·전체 조회 확인 불가(unverifiable)';
  if (Object.hasOwn(PACKAGE_STATUS_LABELS, pkg.status)) return `${PACKAGE_STATUS_LABELS[pkg.status]}(${pkg.status})`;
  return `조회 확인 불가(${safeCode(pkg.status)})`;
}

function packageRow(pkg) {
  const name = isText(pkg.name) ? pkg.name : '이름 확인 불가';
  const exact = isText(pkg.version) && EXACT_VERSION.test(pkg.version);
  const versionText = exact ? pkg.version : `정확한 설치 버전 확인 불가(받은 값: ${isText(pkg.version) ? pkg.version : '없음'})`;
  const vulns = (Array.isArray(pkg.vulnerabilities) ? pkg.vulnerabilities : []).filter(isObject);
  const attrs = { 'data-student-package-name': name, 'data-student-package-version': exact ? pkg.version : '' };
  const note = pkg.status === 'none_found'
    ? '조회 범위(OSV)에서 이 버전에 알려진 취약점 항목이 없다는 뜻입니다. 안전하다는 보장은 아닙니다.'
    : pkg.status === 'unverifiable'
      ? (vulns.length > 0 ? '일부만 확인됐고 전체 조회는 확인할 수 없습니다. 받은 취약점 ID 는 지우지 않고 표시합니다. 취약점 없음이 아닙니다.' : '이 패키지의 조회를 확인할 수 없습니다. 취약점 없음이 아닙니다.')
      : null;
  return make('li', { attrs }, [
    make('p', { className: 'item-title', text: `${name}@${versionText}` }),
    kvList([
      ['패키지(name)', name],
      ['설치 버전(version)', versionText],
      ['조회 결과(status)', packageStatusText(pkg)],
      ['출처(source)', isText(pkg.source) ? pkg.source : '확인 불가'],
      ['조회 시각(checkedAt)', isText(pkg.checkedAt) ? formatCheckedAt(pkg.checkedAt) : '확인 불가'],
    ]),
    note ? make('p', { className: 'muted', text: note }) : null,
    vulns.length === 0
      ? make('p', { className: 'muted', text: '받은 취약점 ID: 없음' })
      : make('div', {}, [
        make('p', { text: `받은 취약점 ID (${vulns.length}건)` }),
        make('ul', {}, vulns.map((v) => make('li', { attrs: { 'data-student-vulnerability-id': isText(v.id) ? v.id : '' }, text: `${isText(v.id) ? v.id : 'ID 확인 불가'} · 수정 시각(modified) ${isText(v.modified) ? formatCheckedAt(v.modified) : '확인 불가'}` }))),
      ]),
  ]);
}

function renderVulnerabilitiesView(input = {}) {
  const res = isObject(input) ? input : {};
  const frame = (state, children) => make('div', { attrs: { 'data-student-vulnerabilities-state': state } }, [
    modeNotice(res),
    ...children,
    make('p', { className: 'muted', text: 'OSV 는 알려진 취약점 데이터베이스입니다. 조회 결과가 없다는 사실만으로 해당 패키지나 앱 전체가 안전하다고 보장할 수 없습니다.' }),
  ]);

  // 조회 전·조회 중·오류일 때는 이전 표를 그리지 않습니다.
  if (res.status === 'idle' || res.status === undefined) {
    return frame('idle', [stateLine('empty', '조회 전: 보호 현황의 「설치 패키지 조회」를 직접 누르면 결과가 여기에 표시됩니다.')]);
  }
  if (res.status === 'loading') {
    return frame('loading', [stateLine('loading', '조회 중: 설치 패키지와 OSV 를 대조하고 있습니다. 이전 결과는 현재 결과가 아닙니다.'),
      make('p', { className: 'muted', text: '멈추려면 「패키지 조회 취소」를 누르세요. 취소 뒤 늦게 온 응답은 표시하지 않습니다.' })]);
  }
  if (res.status === 'error') {
    const err = isObject(res.error) ? res.error : {};
    const code = safeCode(err.code);
    const cancelled = ['CANCELLED', 'REQUEST_CANCELLED'].includes(code);
    return frame(cancelled ? 'cancelled' : 'error', [
      stateLine('error', `${cancelled ? '조회 취소' : '조회 실패'}: ${safeText(err.message) ?? '서버 메시지 없음'} [코드 ${code}]`),
      make('p', { text: '조회 결과를 받지 못했습니다. 취약점 없음이 아니며, 이전 결과는 현재 결과가 아닙니다.' }),
      make('p', { className: 'muted', text: SCAN_RETRY_HINT }),
    ]);
  }
  if (res.status !== 'ok' || !isObject(res.data)) {
    return frame('unverified', [stateLine('error', '조회 결과 확인 불가: 받은 자료 형식을 확인하지 못했습니다. 취약점 없음이 아닙니다.'), make('p', { className: 'muted', text: SCAN_RETRY_HINT })]);
  }

  const data = res.data;
  const known = Object.hasOwn(SCAN_STATUS_LABELS, data.status);
  const [label, explain] = known ? SCAN_STATUS_LABELS[data.status] : ['조회 결과 확인 불가', '전체 조회 상태를 확인할 수 없습니다. 취약점 없음이 아닙니다.'];
  const summary = [['전체 조회 상태', `${label}(${known ? data.status : safeCode(data.status)})`]];
  if (isText(data.code)) summary.push(['상태 코드', safeCode(data.code)]);
  if (data.lockfileVersion !== undefined) summary.push(['lockfileVersion', String(data.lockfileVersion)]);
  if (isText(data.lockfileHash)) summary.push(['lockfileHash', data.lockfileHash]);
  if (isText(data.checkedAt)) summary.push(['조회 시각(checkedAt)', formatCheckedAt(data.checkedAt)]);
  if (isObject(data.excluded) && Number.isInteger(data.excluded.count)) summary.push(['조회 제외 패키지 수', `${data.excluded.count}개 (허용되지 않았거나 비공개 패키지는 밖으로 보내 조회하지 않음)`]);

  const packages = Array.isArray(data.packages) ? data.packages.filter(isObject) : [];
  const counts = packages.reduce((acc, p) => { acc[p.status] = (acc[p.status] || 0) + 1; return acc; }, {});
  return frame(known ? data.status : 'unverified', [
    make('p', { className: data.status === 'complete' ? 'decision' : 'decision decision-failed' }, [make('strong', { text: `[${label}] ${label}(${known ? data.status : safeCode(data.status)})` })]),
    make('p', { text: explain }),
    kvList(summary),
    make('p', { className: 'muted', text: '설치 버전은 package-lock.json 과 설치된 node_modules 메타데이터를 대조한 정확한 버전입니다. ^1.2.0 같은 버전 범위가 아닙니다.' }),
    packages.length === 0
      ? stateLine('empty', ['complete', 'partial'].includes(data.status) ? '표시할 패키지 조회 결과가 없습니다.' : '조회한 패키지가 없습니다(빈 배열). 취약점 없음이 아닙니다.')
      : make('div', {}, [
        make('p', { text: `패키지 ${packages.length}개 · 알려진 항목 있음 ${counts.known_vulnerabilities || 0} · 알려진 항목 없음 ${counts.none_found || 0} · 조회 확인 불가 ${counts.unverifiable || 0}` }),
        make('ul', { className: 'plain-list' }, packages.map(packageRow)),
      ]),
    make('p', { className: 'muted', text: SCAN_RETRY_HINT }),
  ]);
}

function renderEventsView(input = {}) {
  const resource = isObject(input) ? input : {};
  const scopeNote = make('p', {
    className: 'muted',
    text: '내 접속 기록과 서버에 저장된 XDR 경보만 표시합니다(최근 최대 40건). 전체 로그나 다른 직원의 기록이 아니며, 이 화면을 열 때 새로 탐지하지 않습니다.',
  });
  const frame = (state, children) => make('div', { attrs: { 'data-student-events-state': state } }, [modeNotice(resource), scopeNote, ...children]);

  if (!isObject(input) || resource.status === 'loading' || resource.status === undefined) {
    return frame('loading', [stateLine('loading', '기록을 불러오는 중')]);
  }
  if (resource.status === 'error') {
    const error = isObject(resource.error) ? resource.error : {};
    const message = isText(error.message) ? error.message : '서버 메시지 없음';
    const unverified = UNVERIFIED_CODES.includes(error.code);
    return frame(unverified ? 'unverified' : 'error', [
      stateLine('error', unverified ? `기록 확인 불가: ${message}` : `기록을 불러오지 못했습니다: ${message}`),
      make('p', { className: 'muted', text: '이전 목록은 표시하지 않습니다. 기록이 없는 상태가 아니라 조회 결과를 받지 못한 상태입니다.' }),
    ]);
  }
  if (resource.status !== 'ok' || !Array.isArray(resource.data)) {
    return frame('unverified', [stateLine('error', '기록 확인 불가: 받은 자료 형식을 확인하지 못했습니다.')]);
  }
  if (resource.data.length === 0) {
    return frame('empty', [stateLine('empty', '표시할 기록이 없습니다. 조회는 정상적으로 끝났고 결과가 0건입니다.')]);
  }

  // 새 자료가 올 때마다 이 함수가 다시 불리고, 상세 선택은 여기서 비운 상태로 새로 시작합니다.
  const events = sortEventsNewestFirst(resource.data).filter(isObject);
  let selectedId = null;

  const kinds = [...new Set(events.map((e) => e.kind))];
  const apps = [...new Set(events.map((e) => (isText(e.appId) ? e.appId : NO_APP)))];
  const accesses = [...new Set(events.map((e) => (isObject(e.state) ? e.state.access : undefined)).filter(isText))];
  const kindFilter = filterSelect('student-events-filter-kind', '기록 종류', 'kind', kinds.map((k) => [k, kindText(k)]));
  const appFilter = filterSelect('student-events-filter-app', '업무 앱', 'app', apps.map((a) => [a, appText(a || null)]));
  const accessFilter = filterSelect('student-events-filter-access', '접속 상태', 'access',
    accesses.map((a) => [a, `${Object.hasOwn(ACCESS_STATE_LABELS, a) ? ACCESS_STATE_LABELS[a] : '확인 불가'}(${a})`]));

  const count = make('p', { attrs: { role: 'status' } });
  const list = make('ul', { className: 'plain-list' });
  const detail = make('div', {});
  const root = frame('ok', [
    make('div', {}, [kindFilter.wrap, appFilter.wrap, accessFilter.wrap]),
    count,
    list,
    detail,
  ]);

  function draw() {
    const shown = events.filter(matchesFilters);
    if (!shown.some((e) => e.id === selectedId)) selectedId = null;
    count.textContent = `전체 ${events.length}건 중 ${shown.length}건 표시 (최신순)`;
    list.replaceChildren(...(shown.length === 0
      ? [make('li', {}, [stateLine('empty', '선택한 필터에 맞는 기록이 없습니다.')])]
      : shown.map((event) => {
        const open = event.id === selectedId;
        const button = make('button', {
          className: 'btn',
          text: `${event.id} 상세`,
          attrs: { type: 'button', 'aria-expanded': String(open), 'aria-controls': 'student-events-detail' },
        });
        button.addEventListener('click', () => {
          selectedId = open ? null : event.id;
          draw();
          const again = list.querySelector(`[data-student-event-id="${CSS.escape(event.id)}"] button`);
          if (again) again.focus();
        });
        return make('li', { attrs: { 'data-student-event-id': event.id } }, [
          make('p', { className: 'item-title', text: isText(event.summary) ? event.summary : '요약 없음' }),
          make('p', { text: `사건 ID: ${event.id} · 시각: ${formatEventTime(event.at)}` }),
          make('p', { text: `종류: ${kindText(event.kind)} · 앱: ${appText(event.appId)}` }),
          button,
        ]);
      })));
    const selected = shown.find((e) => e.id === selectedId);
    detail.replaceChildren(...(selected ? [eventDetail(selected)] : []));
    detail.id = 'student-events-detail';
  }

  for (const [key, control] of [['kind', kindFilter.select], ['app', appFilter.select], ['access', accessFilter.select]]) {
    control.addEventListener('change', () => {
      eventFilters[key] = control.value;
      draw();
    });
  }
  draw();
  return root;
}

export function createStudentView() {
  return {
    renderIdentity({ me, devices, sessions } = {}) {
      return make('div', { attrs: { 'data-student-identity': '' } }, [
        renderMe(me),
        renderList({ key: 'devices', text: '내 기기' }, devices, 'device', '표시할 기기가 없습니다.'),
        renderList({ key: 'sessions', text: '내 세션' }, sessions, 'session', '표시할 세션이 없습니다.'),
      ]);
    },
    renderDecision(input) {
      return renderDecisionView(input);
    },
    renderEvents(input) {
      return renderEventsView(input);
    },
    renderStatus(input) {
      return renderStatusView(input);
    },
    renderVulnerabilities(input) {
      return renderVulnerabilitiesView(input);
    },
    renderAiConnection(input) {
      return renderAiConnectionView(input);
    },
    renderExplanation(input) {
      return renderExplanationView(input);
    },
    renderAction(input) {
      return renderActionView(input);
    },
  };
}
