// POST /api/auth/logout — 세션을 끝내고 쿠키를 지웁니다.
import { authApiFromEnv, notConfigured } from '../../src/notes-api.mjs';

export default async function handler(request, response) {
  const api = authApiFromEnv();
  if (!api) { notConfigured(response); return; }
  await api.logout(request, response);
}
