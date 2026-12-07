// 3단계 화면: Supabase Auth 공식 SDK로 로그인하고, 받은 세션 토큰으로 자료 API를 부릅니다.
// Project URL과 publishable key는 공개용 값이라 화면 코드에 둡니다.
// 서버 전용 키(sb_secret_…)는 절대 이 파일에 넣지 않습니다.
// 비밀번호와 토큰은 콘솔·화면에 출력하지 않습니다.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/+esm';

const SUPABASE_URL = 'https://jsktmrosgsbbqrwlxijm.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_hoHuM6bt-xyNSPXWFR1BAQ_Uh-G3cLI';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (id) => document.getElementById(id);

// Supabase가 돌려준 로그인 실패 이유를 알아보기 쉬운 말로 바꿉니다.
function loginErrorText(error) {
  const message = error?.message ?? '';
  if (/invalid login credentials/iu.test(message)) return '이메일 또는 비밀번호가 맞지 않습니다.';
  if (/email not confirmed/iu.test(message)) return '이메일 확인이 끝나지 않은 계정입니다.';
  if (/rate limit|too many/iu.test(message)) return '시도가 너무 많습니다. 잠시 뒤 다시 시도하세요.';
  if (/fetch|network/iu.test(message)) return '로그인 서버에 연결하지 못했습니다.';
  return `로그인 실패: ${message || '알 수 없는 이유'}`;
}

// ---------- 제작 1: 로그인·로그아웃 ----------
let currentSession = null;

function renderSession(session) {
  currentSession = session;
  const loggedIn = Boolean(session?.access_token);
  $('login-panel').hidden = loggedIn;
  $('session-panel').hidden = !loggedIn;
  $('notes-panel').hidden = !loggedIn;
  $('logged-out-note').hidden = loggedIn;
  $('session-email').textContent = loggedIn ? (session.user?.email ?? '알 수 없는 사용자') : '';
  if (loggedIn) {
    loadNotes();
  } else {
    $('notes').replaceChildren();
    resetEditor();
  }
}

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('login-error').textContent = '';
  $('login-button').disabled = true;
  const { error } = await supabase.auth.signInWithPassword({
    email: $('login-email').value.trim(),
    password: $('login-password').value,
  });
  $('login-button').disabled = false;
  $('login-password').value = '';
  if (error) $('login-error').textContent = loginErrorText(error);
});

$('logout-button').addEventListener('click', async () => {
  $('logout-error').textContent = '';
  const { error } = await supabase.auth.signOut();
  if (error) $('logout-error').textContent = `로그아웃 실패: ${error.message}`;
});

supabase.auth.onAuthStateChange((event, session) => {
  // 토큰만 새로 받은 경우에는 세션만 바꾸고 목록을 다시 부르지 않습니다.
  if (event === 'TOKEN_REFRESHED') { currentSession = session; return; }
  // 콜백 안에서 다른 Supabase 호출을 기다리지 않도록 다음 차례로 미룹니다.
  setTimeout(() => renderSession(session), 0);
});

// ---------- 제작 3: 내 메모 추가·수정·삭제 ----------
async function api(path, options = {}) {
  const token = currentSession?.access_token;
  const response = await fetch(path, {
    ...options,
    cache: 'no-store',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  let data = null;
  if (response.status !== 204) {
    try { data = await response.json(); } catch { data = null; }
  }
  if (!response.ok) {
    const code = typeof data?.error === 'string' ? data.error : '';
    throw new Error(`요청 실패 (HTTP ${response.status}${code ? `, ${code}` : ''})`);
  }
  return data;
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
  const list = $('notes');
  try {
    const data = await api('/api/notes');
    const notes = Array.isArray(data?.notes) ? data.notes : [];
    if (!notes.length) {
      const empty = document.createElement('li');
      empty.textContent = '아직 메모가 없습니다. 위에서 추가해 보세요.';
      list.replaceChildren(empty);
      return;
    }
    list.replaceChildren(...notes.map(noteItem));
  } catch (error) {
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
// 처음 열 때는 onAuthStateChange의 INITIAL_SESSION 이벤트가 저장된 세션으로 화면을 그립니다.
