// GET /api/auth/session — 쿠키의 로그인 상태를 verify-login으로 확인합니다.
import { authApiFromEnv, notConfigured } from '../../src/notes-api.mjs';

export default async function handler(request, response) {
  const api = authApiFromEnv();
  if (!api) { notConfigured(response); return; }
  await api.session(request, response);
}
