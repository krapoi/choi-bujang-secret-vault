// GET /api/notes  — 로그인한 사용자의 메모 목록
// POST /api/notes — 메모 추가 (owner_id는 서버가 확인한 사용자 ID)
import { notConfigured, notesApiFromEnv } from '../../src/notes-api.mjs';

export default async function handler(request, response) {
  response.setHeader('X-Resource-Id', 'notes');
  const api = notesApiFromEnv();
  if (!api) { notConfigured(response); return; }
  await api.collection(request, response);
}
