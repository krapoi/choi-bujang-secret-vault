// 화면 코드: Supabase SDK도 Supabase 키도 두지 않습니다.
// 로그인·로그아웃·자료는 모두 같은 출처의 서버 함수(/api/auth/*, /api/notes)로만 부릅니다.
// 로그인 토큰은 서버가 HttpOnly 쿠키에 두므로 이 스크립트는 토큰을 볼 수도 저장할 수도 없습니다.
// 비밀번호는 로그인 요청 본문에만 담고 콘솔·화면에 출력하지 않습니다.
const $ = (id) => document.getElementById(id);

// 서버 함수가 돌려준 오류 코드를 알아보기 쉬운 말로 바꿉니다.
function loginErrorText(code, status) {
  if (code === 'INVALID_CREDENTIALS') return '이메일 또는 비밀번호가 맞지 않습니다.';
  if (code === 'EMAIL_NOT_CONFIRMED') return '이메일 확인이 끝나지 않은 계정입니다.';
  if (code === 'TOO_MANY_ATTEMPTS') return '시도가 너무 많습니다. 잠시 뒤 다시 시도하세요.';
  if (code === 'INVALID_LOGIN_INPUT') return '이메일과 비밀번호를 모두 입력하세요.';
  if (code === 'AUTH_UNAVAILABLE' || status === 0) return '로그인 서버에 연결하지 못했습니다.';
  return `로그인 실패 (HTTP ${status}${code ? `, ${code}` : ''})`;
}

// 같은 출처 서버 함수 호출. 쿠키는 브라우저가 자동으로 붙입니다.
async function call(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      ...options,
      cache: 'no-store',
      credentials: 'same-origin',
      headers: options.body ? { 'Content-Type': 'application/json' } : {},
    });
  } catch {
    return { ok: false, status: 0, data: null };
  }
  let data = null;
  if (response.status !== 204) {
    try { data = await response.json(); } catch { data = null; }
  }
  return { ok: response.ok, status: response.status, data };
}

// ---------- 로그인·로그아웃 ----------
let loggedIn = false;
let deviceApproved = false;
let approvalCheck = 0;

function lockNotes() {
  deviceApproved = false;
  $('notes-panel').hidden = true;
  $('notes').replaceChildren();
  resetEditor();
}

async function checkDevice() {
  const check = ++approvalCheck;
  lockNotes();
  if (!loggedIn || !navigator.onLine) return;
  $('device-status').textContent = '서버에서 기기 승인 상태를 확인 중입니다.';
  const result = await call('/api/auth/device-approval');
  if (check !== approvalCheck || !loggedIn || !navigator.onLine) return;
  if (result.ok && result.data?.status === 'approved') {
    deviceApproved = true;
    $('device-status').textContent = '서버에서 등록 기기로 확인했습니다.';
    $('notes-panel').hidden = false;
    await loadNotes();
  } else {
    $('device-status').textContent = result.ok && result.data?.status === 'pending'
      ? '기기 승인 대기 중입니다.'
      : '기기 승인을 확인할 수 없습니다. 등록 기기로 확인된 뒤 자료실이 열립니다.';
  }
}

function renderSession(email) {
  approvalCheck += 1;
  loggedIn = typeof email === 'string';
  lockNotes();
  $('login-panel').hidden = loggedIn;
  $('session-panel').hidden = !loggedIn;
  $('device-panel').hidden = !loggedIn;
  $('logged-out-note').hidden = loggedIn;
  $('session-email').textContent = loggedIn ? (email || '로그인한 사용자') : '';
  $('device-status').textContent = '';
  if (loggedIn) void checkDevice();
}

async function usePasskey(purpose) {
  if (!loggedIn || !navigator.onLine) return;
  const check = ++approvalCheck;
  lockNotes();
  $('device-register').disabled = true;
  $('device-check').disabled = true;
  const post = payload => call('/api/auth/device-approval', {
    method: 'POST', body: JSON.stringify({ purpose, ...payload }),
  });
  try {
    const result = await post({ action: 'options' });
    if (check !== approvalCheck) return;
    if (!result.ok) throw new Error('DEVICE_APPROVAL_UNAVAILABLE');
    if (!result.data?.options) {
      $('device-status').textContent = '관리자 승인을 기다리거나 기기 승인 요청을 먼저 보내세요.';
      return;
    }
    const options = result.data.options;
    const credential = purpose === 'register'
      ? await navigator.credentials.create({ publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(options) })
      : await navigator.credentials.get({ publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options) });
    if (check !== approvalCheck) return;
    const verified = await post({ action: 'verify', credential: credential.toJSON() });
    if (check !== approvalCheck) return;
    if (!verified.ok) throw new Error('PASSKEY_VERIFICATION_FAILED');
    if (verified.data?.status === 'approved') {
      await checkDevice();
    } else {
      $('device-status').textContent = '승인 요청을 보냈습니다. 관리자 승인 후 승인된 기기 확인을 누르세요.';
    }
  } catch {
    if (check === approvalCheck) {
      $('device-status').textContent = '기기 패스키를 확인하지 못했습니다. 브라우저 지원과 관리자 승인 상태를 확인하세요.';
    }
  } finally {
    $('device-register').disabled = false;
    $('device-check').disabled = false;
  }
}

$('device-register').addEventListener('click', () => usePasskey('register'));
$('device-check').addEventListener('click', () => usePasskey('authenticate'));
function updateConnection() {
  $('offline-note').hidden = navigator.onLine;
  if (!navigator.onLine) {
    approvalCheck += 1;
    lockNotes();
    $('device-status').textContent = '연결 후 기기 상태를 다시 확인합니다.';
  } else if (loggedIn) {
    void checkDevice();
  }
}
window.addEventListener('offline', updateConnection);
window.addEventListener('online', updateConnection);
updateConnection();

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('login-error').textContent = '';
  $('login-button').disabled = true;
  const result = await call('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: $('login-email').value.trim(), password: $('login-password').value }),
  });
  $('login-button').disabled = false;
  $('login-password').value = '';
  if (result.ok) {
    renderSession(result.data?.email ?? '');
  } else {
    $('login-error').textContent = loginErrorText(result.data?.error, result.status);
  }
});

$('logout-button').addEventListener('click', async () => {
  $('logout-error').textContent = '';
  const result = await call('/api/auth/logout', { method: 'POST' });
  if (result.ok) {
    renderSession(null);
  } else {
    $('logout-error').textContent = `로그아웃 실패 (HTTP ${result.status})`;
  }
});

// ---------- 내 메모 추가·수정·삭제 ----------
async function api(path, options = {}) {
  if (!deviceApproved) throw new Error('기기 승인 확인이 필요합니다.');
  const result = await call(path, options);
  if (result.status === 401) {
    // 세션이 끝났으면 로그인 화면으로 돌아갑니다.
    renderSession(null);
    throw new Error('로그인이 필요합니다.');
  }
  if (result.status === 403 && result.data?.error === 'DEVICE_APPROVAL_REQUIRED') {
    void checkDevice();
    throw new Error('기기 승인을 다시 확인하세요.');
  }
  if (!result.ok) {
    const code = typeof result.data?.error === 'string' ? result.data.error : '';
    throw new Error(`요청 실패 (HTTP ${result.status}${code ? `, ${code}` : ''})`);
  }
  return result.data;
}

function resetEditor() {
  $('note-id').value = '';
  $('note-title').value = '';
  $('note-body').value = '';
  $('editor-title').textContent = '새 메모';
  $('note-save').textContent = '추가';
  $('note-cancel').hidden = true;
}

function startEdit(note) {
  $('note-id').value = note.id;
  $('note-title').value = note.title;
  $('note-body').value = note.body;
  $('editor-title').textContent = '메모 수정';
  $('note-save').textContent = '저장';
  $('note-cancel').hidden = false;
  $('note-title').focus();
}

function noteItem(note) {
  const item = document.createElement('li');
  const title = document.createElement('strong');
  const body = document.createElement('span');
  const actions = document.createElement('div');
  const edit = document.createElement('button');
  const remove = document.createElement('button');
  title.textContent = note.title;
  body.textContent = note.body;
  actions.className = 'row';
  edit.type = 'button';
  edit.className = 'secondary';
  edit.textContent = '수정';
  edit.addEventListener('click', () => startEdit(note));
  remove.type = 'button';
  remove.className = 'danger';
  remove.textContent = '삭제';
  remove.addEventListener('click', async () => {
    $('note-error').textContent = '';
    try {
      await api(`/api/notes/${encodeURIComponent(note.id)}`, { method: 'DELETE' });
      if ($('note-id').value === note.id) resetEditor();
      await loadNotes();
    } catch (error) {
      $('note-error').textContent = error.message;
    }
  });
  actions.append(edit, remove);
  item.append(title, body, actions);
  return item;
}

async function loadNotes() {
  if (!deviceApproved) return;
  const check = approvalCheck;
  const list = $('notes');
  try {
    const data = await api('/api/notes');
    if (!deviceApproved || check !== approvalCheck) return;
    const notes = Array.isArray(data?.notes) ? data.notes : [];
    if (!notes.length) {
      const empty = document.createElement('li');
      empty.textContent = '아직 메모가 없습니다. 위에서 추가해 보세요.';
      list.replaceChildren(empty);
      return;
    }
    list.replaceChildren(...notes.map(noteItem));
  } catch (error) {
    if (!deviceApproved || check !== approvalCheck) return;
    const item = document.createElement('li');
    item.textContent = `메모를 불러오지 못했습니다. ${error.message}`;
    list.replaceChildren(item);
  }
}

$('note-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('note-error').textContent = '';
  const id = $('note-id').value;
  const payload = JSON.stringify({ title: $('note-title').value.trim(), body: $('note-body').value });
  try {
    if (id) {
      await api(`/api/notes/${encodeURIComponent(id)}`, { method: 'PUT', body: payload });
    } else {
      await api('/api/notes', { method: 'POST', body: payload });
    }
    resetEditor();
    await loadNotes();
  } catch (error) {
    $('note-error').textContent = error.message;
  }
});

$('note-cancel').addEventListener('click', resetEditor);

// 처음 열 때 쿠키의 로그인 상태를 서버에 물어 화면을 그립니다.
const initial = await call('/api/auth/session');
renderSession(initial.ok ? (initial.data?.email ?? '') : null);
