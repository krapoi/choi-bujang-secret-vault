// GET·PUT·DELETE /api/notes/:id — 3단계에서는 아직 소유자를 검사하지 않습니다(4단계에서 수정).
import { notConfigured, notesApiFromEnv } from '../../src/notes-api.mjs';

export default async function handler(request, response) {
  const api = notesApiFromEnv();
  if (!api) { notConfigured(response); return; }
  await api.item(request, response, request.query?.id);
}
