import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const noteId = '10000000-0000-4000-8000-000000000003';
const ownerId = '10000000-0000-4000-8000-000000000002'; // Synthetic account B.
const route = '/api/test/restore-note';
const contentHash = ({ title, body }) =>
  createHash('sha256').update(JSON.stringify([title, body])).digest('hex');

export function createFixtureRestoreServer(root) {
  return createServer(async (request, response) => {
    const send = (status, body) => {
      response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify(body));
    };
    if (request.url !== route) return send(404, { error: 'NOT_FOUND' });
    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST');
      return send(405, { error: 'METHOD_NOT_ALLOWED' });
    }
    if (request.headers.origin || request.headers['transfer-encoding']
        || Number(request.headers['content-length'] ?? 0) !== 0) {
      return send(400, { error: 'BODY_OR_BROWSER_REQUEST_NOT_ALLOWED' });
    }

    let note;
    let hash;
    try {
      ({ note, sha256: hash } = JSON.parse(await readFile(join(root, 'private', 'backup.json'), 'utf8')));
      if (note?.id !== noteId || note.ownerId !== ownerId
          || typeof note.title !== 'string' || typeof note.body !== 'string'
          || contentHash(note) !== hash) {
        return send(422, { error: 'INVALID_BACKUP' });
      }
    } catch (error) {
      return send(error.code === 'ENOENT' ? 404 : 422, { error: 'BACKUP_UNAVAILABLE' });
    }

    const notesDir = join(root, 'notes');
    const target = join(notesDir, `${noteId}.json`);
    try {
      await mkdir(notesDir, { recursive: true });
      const { title, body } = note;
      await writeFile(target, JSON.stringify({ id: noteId, ownerId, title, body }) + '\n',
        { flag: 'wx', mode: 0o600 });
      const restored = JSON.parse(await readFile(target, 'utf8'));
      if (restored.id !== noteId || restored.ownerId !== ownerId || contentHash(restored) !== hash) {
        return send(500, { error: 'RESTORE_VERIFICATION_FAILED' });
      }
      return send(201, { id: noteId, ownerId, sha256: hash });
    } catch (error) {
      if (error.code === 'EEXIST') return send(409, { error: 'NOTE_ALREADY_EXISTS' });
      return send(500, { error: 'RESTORE_FAILED' });
    }
  });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const server = createFixtureRestoreServer(resolve('artifacts/note-recovery'));
  server.listen(0, '127.0.0.1', () => {
    console.log(`POST http://127.0.0.1:${server.address().port}${route}`);
  });
}
