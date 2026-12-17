import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mask } from '../brute-force/read-alerts.mjs';

const DEFAULT_FIXTURE = new URL('../fixtures/web-injection.json', import.meta.url);

function redact(value) {
  if (typeof value !== 'string') return '-';
  return mask(value
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/gu, '[가림]')
    .replace(/\bBearer\s+\S+/giu, 'Bearer [가림]')
    .replace(/\b(?:password|passwd|pwd|secret|token|authorization|(?:api|private)[_-]?key)\s*["']?\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/giu, '[가림]'))
    .replace(/[\u0000-\u001f\u007f\u0085\u2028\u2029]/gu, ' ');
}

export async function readAlerts(path = DEFAULT_FIXTURE) {
  const fixture = JSON.parse(await readFile(path, 'utf8'));
  if (fixture?.schema !== 'aleph.xdr.fixture.v1' || fixture.moduleKey !== 'web-injection'
      || !Array.isArray(fixture.alerts)) {
    throw new Error('웹 주입 경보 묶음 형식이 아닙니다.');
  }
  return fixture.alerts.map(alert => ({
    time: redact(alert?.timestamp),
    srcip: redact(alert?.data?.srcip),
    user: redact(alert?.data?.srcuser),
    level: Number.isFinite(alert?.rule?.level) ? alert.rule.level : '-',
    description: redact(alert?.rule?.description),
  }));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    for (const row of await readAlerts(process.argv[2])) console.log(JSON.stringify(row));
  } catch {
    console.error('웹 주입 경보 파일을 읽을 수 없습니다.');
    process.exitCode = 1;
  }
}
