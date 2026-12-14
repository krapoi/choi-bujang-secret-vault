// 자료 API.
// - 3단계: 모든 요청의 Authorization 토큰을 틀의 src/verify-login.mjs로 검사합니다.
//   브라우저가 보낸 userId·role·owner_id는 믿지 않고, 검사가 돌려준 userId만 씁니다.
// - 4단계: 읽기·추가·수정·삭제 모두 검증된 사용자 ID와 DB의 owner_id를 비교합니다.
//   비교는 쿼리 조건(owner_id = 사용자 ID)으로 넣어 확인과 실행 사이에 틈이 없게 합니다.
//   남의 메모는 존재 여부를 알리지 않도록 404로, 남의 ID로 소유자를 바꾸려는 요청은 403으로 거부합니다.
// 서버 전용 키, 토큰, 메모 본문, Supabase 오류 원문은 응답·로그에 넣지 않습니다.
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { createDeviceApproval } from './device-approval.mjs';
import { createLoginVerifier } from './verify-login.mjs';
import {
  AuthHttpError, clearSessionCookies, createAuthSession, emailFromVerifiedAuthorization,
  isSameOrigin, setSessionCookies,
} from './auth-session.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const MAX_TITLE = 200;
const MAX_BODY = 5000;
const COLUMNS = 'id, title, content';

const toNote = (row) => ({ id: row.id, title: row.title, body: row.content });

class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

function send(response, status, body) {
  response.setHeader('Cache-Control', 'no-store');
  if (status === 204) { response.status(204).end(); return; }
  response.status(status).json(body);
}

function readJson(request) {
  let body = request.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { throw new HttpError(400, 'INVALID_JSON'); }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'INVALID_JSON');
  return body;
}

// 본문에 소유자처럼 보이는 값이 있으면 믿지 않고, 본인 ID가 아니면 거부합니다.
const OWNER_FIELDS = ['owner_id', 'ownerId', 'userId', 'user_id'];
function rejectForeignOwner(body, userId) {
  for (const field of OWNER_FIELDS) {
    if (Object.hasOwn(body, field)
        && (typeof body[field] !== 'string' || body[field].toLowerCase() !== userId.toLowerCase())) {
      throw new HttpError(403, 'OWNER_MISMATCH');
    }
  }
}

function readNoteFields(body) {
  const { title, body: text } = body;
  if (typeof title !== 'string' || !title.trim() || title.length > MAX_TITLE) {
    throw new HttpError(400, 'INVALID_TITLE');
  }
  if (typeof text !== 'string' || text.length > MAX_BODY) throw new HttpError(400, 'INVALID_BODY');
  return { title: title.trim(), content: text };
}

// 실제 저장소(Supabase). 시험에서는 같은 모양의 메모리 저장소로 바꿔 끼웁니다.
export function supabaseNotesRepo(supabase) {
  const failed = (error) => {
    console.error('notes_api: Supabase 처리 실패', error?.code ?? 'unknown');
    return new HttpError(502, 'NOTES_UNAVAILABLE');
  };
  return {
    async list(ownerId) {
      const { data, error } = await supabase.from('notes').select(COLUMNS)
        .eq('owner_id', ownerId).order('created_at', { ascending: true });
      if (error || !Array.isArray(data)) throw failed(error);
      return data;
    },
    async get(id, ownerId) {
      const { data, error } = await supabase.from('notes').select(`${COLUMNS}, owner_id`)
        .eq('id', id).eq('owner_id', ownerId).maybeSingle();
      if (error) throw failed(error);
      return data;
    },
    async create(row) {
      const { data, error } = await supabase.from('notes').insert(row).select('id').single();
      if (error?.code === '23505') throw new HttpError(409, 'NOTE_ID_EXISTS');
      if (error || !data) throw failed(error);
      return data.id;
    },
    // 기존 행의 소유자(조건)와 새 행의 소유자(owner_id 값)가 모두 본인이어야 바뀝니다.
    async update(id, ownerId, fields) {
      const { data, error } = await supabase.from('notes').update({ ...fields, owner_id: ownerId })
        .eq('id', id).eq('owner_id', ownerId).select(COLUMNS).maybeSingle();
      if (error) throw failed(error);
      return data;
    },
    async remove(id, ownerId) {
      const { data, error } = await supabase.from('notes').delete()
        .eq('id', id).eq('owner_id', ownerId).select('id');
      if (error || !Array.isArray(data)) throw failed(error);
      return data.length > 0;
    },
  };
}

export function createNotesApi({ verifyLogin, repo, authSession, deviceApproval }) {
  // 토큰이 없거나 검사에 실패하면 자료 없이 401로 거부합니다.
  // Authorization 헤더(심판·도구용)가 있으면 그것을, 없으면 HttpOnly 쿠키(화면용)를 씁니다.
  async function requireLogin(request, response) {
    let authorization = request.headers?.authorization;
    if (!authorization && authSession) {
      // 쿠키는 브라우저가 자동으로 붙이므로, 상태를 바꾸는 요청은 같은 출처에서 온 것만 받습니다.
      if (!['GET', 'HEAD'].includes(request.method) && !isSameOrigin(request)) {
        throw new HttpError(403, 'ORIGIN_MISMATCH');
      }
      authorization = await authSession.authorizationFromCookies(request, response);
    }
    let user = null;
    try { user = await verifyLogin(authorization); } catch { user = null; }
    if (!user || typeof user.userId !== 'string' || !UUID.test(user.userId)) {
      throw new HttpError(401, 'LOGIN_REQUIRED');
    }
    if (deviceApproval && user.kind === 'student' && !await deviceApproval.isApproved(user)) {
      throw new HttpError(403, 'DEVICE_APPROVAL_REQUIRED');
    }
    return user;
  }

  async function run(response, work) {
    try {
      await work();
    } catch (error) {
      if (error instanceof HttpError) {
        if (error.status === 405) response.setHeader('Allow', error.allow);
        send(response, error.status, { error: error.code });
        return;
      }
      console.error('notes_api: 처리 중 예외', error?.name ?? 'Error');
      send(response, 500, { error: 'INTERNAL_ERROR' });
    }
  }

  const notAllowed = (allow) => Object.assign(new HttpError(405, 'METHOD_NOT_ALLOWED'), { allow });

  // GET /api/notes, POST /api/notes
  async function collection(request, response) {
    await run(response, async () => {
      const user = await requireLogin(request, response);
      if (request.method === 'GET') {
        const rows = await repo.list(user.userId);
        send(response, 200, { notes: rows.map(toNote) });
        return;
      }
      if (request.method === 'POST') {
        const body = readJson(request);
        rejectForeignOwner(body, user.userId);
        const fields = readNoteFields(body);
        // owner_id는 언제나 검증된 사용자 ID로 저장합니다.
        const row = { ...fields, owner_id: user.userId };
        if (body.id !== undefined) {
          if (typeof body.id !== 'string' || !UUID.test(body.id)) throw new HttpError(400, 'INVALID_ID');
          row.id = body.id.toLowerCase();
        }
        const id = await repo.create(row);
        send(response, 201, { id });
        return;
      }
      throw notAllowed('GET, POST');
    });
  }

  // GET·PUT·DELETE /api/notes/:id — 본인 소유 행만 대상입니다. 남의 행과 없는 행은 같은 404입니다.
  async function item(request, response, rawId) {
    await run(response, async () => {
      const user = await requireLogin(request, response);
      const id = typeof rawId === 'string' && UUID.test(rawId) ? rawId.toLowerCase() : null;
      if (!['GET', 'PUT', 'DELETE'].includes(request.method)) throw notAllowed('GET, PUT, DELETE');
      if (!id) throw new HttpError(404, 'NOTE_NOT_FOUND');
      if (request.method === 'GET') {
        const row = await repo.get(id, user.userId);
        if (row?.owner_id !== user.userId) throw new HttpError(404, 'NOTE_NOT_FOUND');
        send(response, 200, toNote(row));
        return;
      }
      if (request.method === 'PUT') {
        const body = readJson(request);
        rejectForeignOwner(body, user.userId);
        const fields = readNoteFields(body);
        const row = await repo.update(id, user.userId, fields);
        if (!row) throw new HttpError(404, 'NOTE_NOT_FOUND');
        send(response, 200, toNote(row));
        return;
      }
      if (!(await repo.remove(id, user.userId))) throw new HttpError(404, 'NOTE_NOT_FOUND');
      send(response, 204);
    });
  }

  return { collection, item };
}

// 로그인·로그아웃·세션 확인 서버 함수 (5단계 추가)
export function createAuthApi({ verifyLogin, authSession }) {
  const run = async (response, work) => {
    try {
      await work();
    } catch (error) {
      if (error instanceof HttpError || error instanceof AuthHttpError) {
        if (error.status === 405) response.setHeader('Allow', error.allow);
        send(response, error.status, { error: error.code });
        return;
      }
      console.error('auth_api: 처리 중 예외', error?.name ?? 'Error');
      send(response, 500, { error: 'INTERNAL_ERROR' });
    }
  };
  const onlyPost = (request) => {
    if (request.method !== 'POST') throw Object.assign(new HttpError(405, 'METHOD_NOT_ALLOWED'), { allow: 'POST' });
    if (!isSameOrigin(request)) throw new HttpError(403, 'ORIGIN_MISMATCH');
  };

  // POST /api/auth/login {email, password} → HttpOnly 쿠키 설정, 200 {email}
  async function login(request, response) {
    await run(response, async () => {
      onlyPost(request);
      const body = readJson(request);
      const { email, password } = body;
      if (typeof email !== 'string' || !email.trim() || email.length > 320
          || typeof password !== 'string' || !password || password.length > 1024) {
        throw new HttpError(400, 'INVALID_LOGIN_INPUT');
      }
      const session = await authSession.login(email.trim(), password);
      setSessionCookies(response, session);
      send(response, 200, { email: session.user?.email ?? email.trim() });
    });
  }

  // POST /api/auth/logout → 쿠키 삭제, 204
  async function logout(request, response) {
    await run(response, async () => {
      onlyPost(request);
      await authSession.logout(request);
      clearSessionCookies(response);
      send(response, 204);
    });
  }

  // GET /api/auth/session → 로그인 상태면 200 {email}, 아니면 401
  async function session(request, response) {
    await run(response, async () => {
      if (request.method !== 'GET') throw Object.assign(new HttpError(405, 'METHOD_NOT_ALLOWED'), { allow: 'GET' });
      const authorization = await authSession.authorizationFromCookies(request, response);
      let user = null;
      try { user = authorization ? await verifyLogin(authorization) : null; } catch { user = null; }
      if (!user || user.kind !== 'student') {
        if (authorization) clearSessionCookies(response);
        throw new HttpError(401, 'LOGIN_REQUIRED');
      }
      send(response, 200, { email: emailFromVerifiedAuthorization(authorization) });
    });
  }

  return { login, logout, session };
}

// Vercel 서버 함수에서 한 번만 만듭니다.
let runtimeApi;
let runtimeAuthApi;
let runtimeDeviceApproval;
function buildRuntime() {
  if (runtimeApi) return true;
  const config = JSON.parse(readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8'));
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (typeof url !== 'string' || typeof key !== 'string' || !key.trim()) {
    // 값은 출력하지 않고 이름만 알립니다.
    console.error('notes_api: SUPABASE_URL 또는 SUPABASE_SECRET_KEY 환경변수가 없습니다.');
    return false;
  }
  try {
    const supabase = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const verifyLogin = createLoginVerifier({ config, supabaseSecretKey: key });
    const authSession = createAuthSession({ supabaseUrl: url, supabaseKey: key });
    runtimeDeviceApproval = config.step >= 11
      ? createDeviceApproval({ db: supabase, publicAppUrl: config.publicAppUrl, verifyLogin, authSession }) : null;
    runtimeApi = createNotesApi({
      verifyLogin, repo: supabaseNotesRepo(supabase), authSession, deviceApproval: runtimeDeviceApproval,
    });
    runtimeAuthApi = createAuthApi({ verifyLogin, authSession });
    return true;
  } catch (error) {
    // verify-login의 설정 오류 코드(예: invalid_student_identity_provider)만 남깁니다.
    console.error('notes_api: 로그인 검사 설정 오류', error?.message ?? 'unknown');
    return false;
  }
}

export function notesApiFromEnv() {
  return buildRuntime() ? runtimeApi : null;
}

export function deviceApprovalFromEnv() {
  return buildRuntime() ? runtimeDeviceApproval : null;
}

export function authApiFromEnv() {
  return buildRuntime() ? runtimeAuthApi : null;
}

export function notConfigured(response) {
  send(response, 500, { error: 'NOTES_NOT_CONFIGURED' });
}
