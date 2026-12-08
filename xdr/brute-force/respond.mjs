// 보너스 「무차별 로그인 공격을 잡아 냅니다」 제작 4: 알림과 차단
// decide.mjs 의 판단 결과를 받아
//   1) block 후보만 출발 주소별 거부 규칙으로 만들고(만료 시각·근거 경보 번호 포함)
//   2) block·alert 판단을 xdr/alerts.log 에 한 줄씩 쌓습니다.
// decide.mjs 는 판단만 돌려주고, 파일 쓰기와 규칙 연결은 이 파일만 합니다.
// 판정기(src/decider.mjs)의 기존 규칙은 고치지 않습니다.
//
// 판정기 연결의 한계: docs/DECIDER_REQUEST.md 의 요청 18개 항목에는 출발 주소(IP)가 없습니다.
// 계약에 없는 값을 만들어 쓰지 않으므로, 이 파일은 거부 규칙을 block-rules.json 으로 내보내고
// 주소를 아는 쪽에서 쓸 수 있는 isBlocked(srcip) 검사 함수만 제공합니다.
//
// 실행: node xdr/brute-force/respond.mjs [경보 파일 경로]
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decide } from './decide.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const DEFAULT_FIXTURE = resolve(HERE, '../fixtures/brute-force.json');
const RULES_FILE = resolve(HERE, 'block-rules.json');
const ALERT_LOG = resolve(HERE, '../alerts.log');
export const RULE_ID = 'xdr.brute_force.block_source';
const BLOCK_TTL_MINUTES = 60;

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/u;

// 로그 한 줄에 넣을 값은 짧은 안전 문자만 남깁니다(줄바꿈·비밀값 모양 차단).
function clean(value, max = 80) {
  return String(value ?? '-').replace(/[\r\n\t]+/gu, ' ')
    .replace(/\b(sb_secret_|sb_publishable_|eyJ)[A-Za-z0-9._-]+/gu, '[가림]').slice(0, max);
}

// 판단 결과로 거부 규칙을 만듭니다.
// - block 판단이 있는 출발 주소만 대상
// - 같은 주소가 정상 이벤트(record)에도 나오면 정상 사용자를 막을 수 있으므로 규칙을 만들지 않음
export function buildBlockRules(judged, now = new Date()) {
  const normalSources = new Set(judged
    .filter(item => item.decision.action === 'record')
    .map(item => item.alert?.data?.srcip));
  const bySource = new Map();
  const skipped = [];
  for (const item of judged) {
    if (item.decision.action !== 'block') continue;
    const srcip = item.alert?.data?.srcip;
    if (typeof srcip !== 'string' || !IPV4.test(srcip)) { skipped.push({ alertId: item.alert?.id, why: '주소 형식 아님' }); continue; }
    if (normalSources.has(srcip)) { skipped.push({ alertId: item.alert?.id, srcip, why: '정상 이벤트와 같은 주소' }); continue; }
    const rule = bySource.get(srcip) ?? { ruleId: RULE_ID, action: 'deny', srcip, evidenceAlertIds: [], reasons: [] };
    rule.evidenceAlertIds.push(item.alert.id);
    if (!rule.reasons.includes(item.decision.reason)) rule.reasons.push(item.decision.reason);
    bySource.set(srcip, rule);
  }
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + BLOCK_TTL_MINUTES * 60 * 1000).toISOString();
  const rules = [...bySource.values()].map(rule => ({ ...rule, createdAt, expiresAt }));
  return { rules, skipped };
}

// 주소를 아는 쪽에서 쓰는 검사: 만료되지 않은 거부 규칙에 있으면 그 규칙을, 없으면 null
export function isBlocked(srcip, rules, now = new Date()) {
  return rules.find(rule => rule.srcip === srcip && Date.parse(rule.expiresAt) > now.getTime()) ?? null;
}

export function alertLogLines(judged, now = new Date()) {
  return judged
    .filter(item => item.decision.action === 'block' || item.decision.action === 'alert')
    .map(item => [
      now.toISOString(),
      item.decision.action.toUpperCase(),
      clean(item.alert?.id, 20),
      `src=${clean(item.alert?.data?.srcip, 45)}`,
      `user=${clean(item.alert?.data?.srcuser, 40)}`,
      `confidence=${item.decision.confidence.toFixed(2)}`,
      clean(item.decision.reason, 120),
    ].join(' | '));
}

export async function respond(fixturePath = DEFAULT_FIXTURE, now = new Date()) {
  const fixture = JSON.parse(await readFile(fixturePath, 'utf8'));
  if (fixture?.schema !== 'aleph.xdr.fixture.v1' || !Array.isArray(fixture.alerts)) {
    throw new Error('경보 묶음 형식(aleph.xdr.fixture.v1)이 아닙니다.');
  }
  const judged = [];
  for (const alert of fixture.alerts) judged.push({ alert, decision: await decide(alert) });
  const { rules, skipped } = buildBlockRules(judged, now);
  await writeFile(RULES_FILE, `${JSON.stringify({ schema: 'choi-bujang.xdr.block-rules.v1',
    moduleKey: 'brute-force', rules, skipped }, null, 2)}\n`, 'utf8');
  const lines = alertLogLines(judged, now);
  if (lines.length) await appendFile(ALERT_LOG, `${lines.join('\n')}\n`, 'utf8');
  return { judged, rules, skipped, logged: lines.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const path = process.argv[2] ? resolve(process.argv[2]) : DEFAULT_FIXTURE;
  const { rules, skipped, logged } = await respond(path);
  console.log(`거부 규칙 ${rules.length}개 → xdr/brute-force/block-rules.json`);
  for (const rule of rules) console.log(`  deny ${rule.srcip} 만료 ${rule.expiresAt} 근거 ${rule.evidenceAlertIds.join(',')}`);
  if (skipped.length) console.log(`규칙에서 뺀 block 후보 ${skipped.length}건: ${skipped.map(s => `${s.alertId}(${s.why})`).join(', ')}`);
  console.log(`알림 ${logged}줄 → xdr/alerts.log`);
}
