import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decide as decideAccess } from '../../src/decider.mjs';
import { buildBlockRules, isBlocked } from '../brute-force/respond.mjs';
import { decide } from './decide.mjs';

const fixtureUrl = new URL('../fixtures/web-injection.json', import.meta.url);
const rulesUrl = new URL('./block-rules.json', import.meta.url);
const logUrl = new URL('../alerts.log', import.meta.url);
export const RULE_ID = 'xdr.web_injection.block_source';

// Call only where the server has independently verified the source address.
export async function decideWithWebInjection(request, { verifiedSourceAddress, rules, now = new Date() }) {
  const decision = await decideAccess(request);
  if (decision.decision === 'deny') return decision;

  const rule = isBlocked(verifiedSourceAddress, rules, now);
  if (rule?.ruleId !== RULE_ID) return decision;
  return {
    ...decision,
    decision: 'deny',
    reasonCode: 'web_injection_source_blocked',
    ruleIds: [RULE_ID],
  };
}

export async function respond(path = fixtureUrl, now = new Date(), { rulesPath = rulesUrl, logPath = logUrl } = {}) {
  const fixture = JSON.parse(await readFile(path, 'utf8'));
  if (fixture?.schema !== 'aleph.xdr.fixture.v1' || fixture.moduleKey !== 'web-injection'
      || !Array.isArray(fixture.alerts)) {
    throw new Error('웹 주입 경보 묶음 형식이 아닙니다.');
  }

  const judged = fixture.alerts.map(alert => ({ alert, decision: decide(alert) }));
  const { rules: candidates } = buildBlockRules(judged, now);
  const rules = candidates.map(rule => ({ ...rule, ruleId: RULE_ID }));
  const log = judged.filter(({ decision }) => decision.action !== 'record').map(({ alert, decision }) => {
    const alertId = typeof alert?.id === 'string' && /^wi-[0-9]{1,8}$/u.test(alert.id)
      ? alert.id : '[가림]';
    return `${now.toISOString()} | ${decision.action.toUpperCase()} | ${alertId} | confidence=${decision.confidence.toFixed(2)} | ${decision.reason}`;
  });
  const output = { schema: 'choi-bujang.xdr.block-rules.v1', moduleKey: 'web-injection', rules };
  await writeFile(rulesPath, JSON.stringify(output, null, 2) + '\n', 'utf8');
  if (log.length) await appendFile(logPath, log.join('\n') + '\n', 'utf8');
  return { rules, logged: log.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { rules, logged } = await respond(process.argv[2]);
    console.log(`거부 규칙 ${rules.length}개 · 알림 ${logged}줄`);
  } catch {
    console.error('웹 주입 대응 기록을 생성하지 못했습니다.');
    process.exitCode = 1;
  }
}
