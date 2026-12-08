// POST /api/auth/login — 서버가 Supabase Auth로 로그인하고 HttpOnly 쿠키를 설정합니다.
import { authApiFromEnv, notConfigured } from '../../src/notes-api.mjs';

export default async function handler(request, response) {
  const api = authApiFromEnv();
  if (!api) { notConfigured(response); return; }
  await api.login(request, response);
}
