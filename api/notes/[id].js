// GET·PUT·DELETE /api/notes/:id — 4단계부터 본인 소유 메모만 다룹니다(남의 메모는 404).
import { notConfigured, notesApiFromEnv } from '../../src/notes-api.mjs';

export default async function handler(request, response) {
  response.setHeader('X-Resource-Id', 'notes:item');
  const api = notesApiFromEnv();
  if (!api) { notConfigured(response); return; }
  await api.item(request, response, request.query?.id);
}
