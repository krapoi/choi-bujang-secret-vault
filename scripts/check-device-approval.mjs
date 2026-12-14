import assert from 'node:assert/strict';
import { createDeviceApproval } from '../src/device-approval.mjs';
import { createNotesApi } from '../src/notes-api.mjs';

export async function checkDeviceApproval() {
  const user = {
    kind: 'student', userId: '10000000-0000-4000-8000-000000000002',
    sessionId: '10000000-0000-4000-8000-000000000004',
  };
  let proof = null;
  let device = null;
  const db = { from(table) {
    const filters = new Map();
    return {
      select() { return this; },
      eq(key, value) { filters.set(key, value); return this; },
      gt() { return this; },
      async maybeSingle() {
        const row = table === 'vault_devices' ? device : proof;
        return { data: row && [...filters].every(([key, value]) => row[key] === value) ? row : null };
      },
    };
  } };
  const approval = createDeviceApproval({
    db, publicAppUrl: 'https://vault.example.test',
    verifyLogin: async () => user, authSession: { authorizationFromCookies: async () => 'fixture' },
  });
  const api = createNotesApi({
    verifyLogin: async () => user, deviceApproval: approval, repo: { list: async () => [] },
  });
  const request = { method: 'GET', headers: { authorization: 'fixture' } };
  function response() {
    return { setHeader() {}, status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
  }
  const unapproved = response();
  await api.collection(request, unapproved);
  assert.equal(unapproved.code, 403);
  assert.deepEqual(unapproved.body, { error: 'DEVICE_APPROVAL_REQUIRED' });

  proof = { session_id: user.sessionId, user_id: user.userId, device_id: 'fixture-device' };
  device = { id: proof.device_id, user_id: user.userId, approved_at: null };
  assert.equal(await approval.isApproved(user), false);
  device.approved_at = '2026-10-01T00:00:00.000Z';
  assert.equal(await approval.isApproved({ ...user, sessionId: 'other-session' }), false);
  const approved = response();
  await api.collection(request, approved);
  assert.equal(approved.code, 200);
  assert.deepEqual(approved.body, { notes: [] });
  device.approved_at = null;
  assert.equal(await approval.isApproved(user), false);

  return [
    { attackId: 'unapproved_browser_local', expected: 'Local API fixture: 403', observed: 'Local API fixture: 403' },
    { attackId: 'approved_browser_local', expected: 'Local API fixture: 200', observed: 'Local API fixture: 200' },
  ];
}