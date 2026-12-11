import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createFixtureRestoreServer } from './restore-fixture-note.mjs';

export async function checkLocalRecovery() {
  const cwd = await mkdtemp(join(tmpdir(), 'aleph-recovery-'));
  try {
    for (const path of ['src/decider.mjs', 'aleph.config.json',
      'supabase/notes-rls.sql', 'supabase/notes-revoke-direct.sql']) {
      await mkdir(dirname(join(cwd, path)), { recursive: true });
      await cp(new URL(`../${path}`, import.meta.url), join(cwd, path));
    }
    const script = fileURLToPath(new URL('./policy-preview.mjs', import.meta.url));
    const policy = (...args) => execFileSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
    policy('snapshot');
    const base = join(cwd, 'artifacts', 'policy-recovery');
    const { version } = JSON.parse(await readFile(join(base, 'backup', 'manifest.json'), 'utf8'));
    if (!policy('preview').includes('변경 범위 src/decider.mjs')) throw new Error('복원 범위 불일치');
    policy('restore-trial', version);
    if (!policy('preview').includes('변경 범위 없음')) throw new Error('복원 후 정책 불일치');

    const note = {
      id: '10000000-0000-4000-8000-000000000003', ownerId: '10000000-0000-4000-8000-000000000002',
      title: 'Recovery fixture', body: 'Synthetic note',
    };
    const hash = ({ title, body }) =>
      createHash('sha256').update(JSON.stringify([title, body])).digest('hex');
    await mkdir(join(cwd, 'private'));
    await writeFile(join(cwd, 'private', 'backup.json'), JSON.stringify({ note, sha256: hash(note) }));
    const server = createFixtureRestoreServer(cwd).listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api/test/restore-note`,
        { method: 'POST', signal: AbortSignal.timeout(5000) });
      if (response.status !== 201) throw new Error(`가상 메모 복원 HTTP ${response.status}`);
      const restored = JSON.parse(await readFile(join(cwd, 'notes', `${note.id}.json`), 'utf8'));
      if (restored.id !== note.id || restored.ownerId !== note.ownerId || hash(restored) !== hash(note)) {
        throw new Error('복원된 가상 메모가 사본과 다릅니다.');
      }
    } finally {
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
    return [
      { attackId: 'policy_restore_local', expected: '시험 정책이 검증된 사본과 일치',
        observed: '시험 정책이 검증된 사본과 일치' },
      { attackId: 'note_restore_local', expected: 'HTTP 201 및 ID·소유자·내용 해시 일치',
        observed: 'HTTP 201 및 ID·소유자·내용 해시 일치' },
    ];
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
