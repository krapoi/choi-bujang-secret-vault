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
    renderEvents() { return '학생 구현 대기: 본인 접속·XDR 기록을 연결하세요.'; },
    renderStatus() { return '학생 구현 대기: 기기·세션·알림과 연결 점검 상태를 구분하세요.'; },
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}
