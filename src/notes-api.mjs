// 3단계 자료 API.
// - 제작 2: 모든 요청의 Authorization 토큰을 틀의 src/verify-login.mjs로 검사합니다.
//   브라우저가 보낸 userId·role·owner_id는 믿지 않고, 검사가 돌려준 userId만 씁니다.
// - 제작 3: 로그인한 사용자의 메모 추가·조회·수정·삭제.
//   남은 허점(4단계에서 수정): GET·PUT·DELETE /:id는 아직 소유자를 검사하지 않습니다.
// 서버 전용 키, 토큰, 메모 본문, Supabase 오류 원문은 응답·로그에 넣지 않습니다.
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from './verify-login.mjs';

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
    async get(id) {
      const { data, error } = await supabase.from('notes').select(COLUMNS).eq('id', id).maybeSingle();
      if (error) throw failed(error);
      return data;
    },
    async create(row) {
      const { data, error } = await supabase.from('notes').insert(row).select('id').single();
      if (error?.code === '23505') throw new HttpError(409, 'NOTE_ID_EXISTS');
      if (error || !data) throw failed(error);
      return data.id;
    },
    async update(id, fields) {
      const { data, error } = await supabase.from('notes').update(fields).eq('id', id)
        .select(COLUMNS).maybeSingle();
      if (error) throw failed(error);
      return data;
    },
    async remove(id) {
      const { data, error } = await supabase.from('notes').delete().eq('id', id).select('id');
      if (error || !Array.isArray(data)) throw failed(error);
      return data.length > 0;
    },
  };
}

export function createNotesApi({ verifyLogin, repo }) {
  // 토큰이 없거나 검사에 실패하면 자료 없이 401로 거부합니다.
  async function requireLogin(request) {
    const authorization = request.headers?.authorization;
    let user = null;
    try { user = await verifyLogin(authorization); } catch { user = null; }
    if (!user || typeof user.userId !== 'string' || !UUID.test(user.userId)) {
      throw new HttpError(401, 'LOGIN_REQUIRED');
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
      const user = await requireLogin(request);
      if (request.method === 'GET') {
        const rows = await repo.list(user.userId);
        send(response, 200, { notes: rows.map(toNote) });
        return;
      }
      if (request.method === 'POST') {
        const body = readJson(request);
        const fields = readNoteFields(body);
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

  // GET·PUT·DELETE /api/notes/:id
  async function item(request, response, rawId) {
    await run(response, async () => {
      await requireLogin(request);
      const id = typeof rawId === 'string' && UUID.test(rawId) ? rawId.toLowerCase() : null;
      if (!['GET', 'PUT', 'DELETE'].includes(request.method)) throw notAllowed('GET, PUT, DELETE');
      if (!id) throw new HttpError(404, 'NOTE_NOT_FOUND');
      if (request.method === 'GET') {
        const row = await repo.get(id);
        if (!row) throw new HttpError(404, 'NOTE_NOT_FOUND');
        send(response, 200, toNote(row));
        return;
      }
      if (request.method === 'PUT') {
        const fields = readNoteFields(readJson(request));
        const row = await repo.update(id, fields);
        if (!row) throw new HttpError(404, 'NOTE_NOT_FOUND');
        send(response, 200, toNote(row));
        return;
      }
      if (!(await repo.remove(id))) throw new HttpError(404, 'NOTE_NOT_FOUND');
      send(response, 204);
    });
  }

  return { collection, item };
}

// Vercel 서버 함수에서 한 번만 만듭니다.
let runtimeApi;
export function notesApiFromEnv() {
  if (runtimeApi) return runtimeApi;
  const config = JSON.parse(readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8'));
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (typeof url !== 'string' || typeof key !== 'string' || !key.trim()) {
    // 값은 출력하지 않고 이름만 알립니다.
    console.error('notes_api: SUPABASE_URL 또는 SUPABASE_SECRET_KEY 환경변수가 없습니다.');
    return null;
  }
  try {
    const supabase = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const verifyLogin = createLoginVerifier({ config, supabaseSecretKey: key });
    runtimeApi = createNotesApi({ verifyLogin, repo: supabaseNotesRepo(supabase) });
    return runtimeApi;
  } catch (error) {
    // verify-login의 설정 오류 코드(예: invalid_student_identity_provider)만 남깁니다.
    console.error('notes_api: 로그인 검사 설정 오류', error?.message ?? 'unknown');
    return null;
  }
}

export function notConfigured(response) {
  send(response, 500, { error: 'NOTES_NOT_CONFIGURED' });
}
