import { randomUUID } from 'node:crypto';
import { RULE_IDS } from '../src/decider.mjs';

export default function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }

  const requestId = randomUUID();
  response.setHeader('X-Request-Id', requestId);
  return response.status(200).json({
    requestId,
    checkedAt: new Date().toISOString(),
    policy: { status: 'confirmed', count: RULE_IDS.length, ruleIds: RULE_IDS },
    detection: { status: 'not_run', eventCount: null },
    revocation: { status: 'not_run', revokedCount: null },
    recovery: { status: 'not_run', version: null },
  });
}
