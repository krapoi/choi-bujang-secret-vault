// 보너스 「무차별 로그인 공격을 잡아 냅니다」 제작 1: 경보 읽기 (확인용)
// xdr/fixtures/brute-force.json 의 Wazuh 모양 경보에서
// 시각·출발 주소·계정·규칙 수준·설명만 뽑아 한 줄씩 출력합니다.
// - 경보 원본 파일은 읽기만 하고 고치지 않습니다.
// - 비밀값처럼 보이는 값(비밀번호·토큰·키 형태)은 출력 전에 가립니다.
// - 확인용이라 decide.mjs 가 이 파일을 불러오지 않습니다.
//
// 실행: node xdr/brute-force/read-alerts.mjs [경보 파일 경로]
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_FIXTURE = resolve(fileURLToPath(new URL('../fixtures/brute-force.json', import.meta.url)));

// 비밀값처럼 보이는 형태: 키=값 꼴의 비밀번호·토큰, JWT, 서버 키, 긴 난수 문자열
const SECRET_PATTERNS = [
  /\b(pass(word|wd)?|pwd|secret|token|api[_-]?key|authorization|bearer)\s*[:=]\s*\S+/giu,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}(\.[A-Za-z0-9_-]*)?/gu,
  /\b(sb_secret_|sb_publishable_|sk-|ghp_|xox[abp]-)[A-Za-z0-9_-]{6,}/gu,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/gu,
  /\b[A-Fa-f0-9]{32,}\b/gu,
  /\b[A-Za-z0-9+/_-]{40,}={0,2}/gu,
];

export function mask(value) {
  if (value === undefined || value === null) return '-';
  let text = String(value).replace(/[\r\n\t]+/gu, ' ');
  for (const pattern of SECRET_PATTERNS) text = text.replace(pattern, '[가림]');
  return text;
}

// 경보 하나에서 다섯 칸만 뽑습니다. 다른 칸은 건드리지도 출력하지도 않습니다.
export function pick(alert) {
  return {
    time: mask(alert?.timestamp),
    srcip: mask(alert?.data?.srcip),
    user: mask(alert?.data?.srcuser),
    level: Number.isFinite(alert?.rule?.level) ? alert.rule.level : '-',
    description: mask(alert?.rule?.description),
  };
}

export async function readAlerts(path = DEFAULT_FIXTURE) {
  const fixture = JSON.parse(await readFile(path, 'utf8'));
  if (fixture?.schema !== 'aleph.xdr.fixture.v1' || !Array.isArray(fixture.alerts)) {
    throw new Error('경보 묶음 형식(aleph.xdr.fixture.v1)이 아닙니다.');
  }
  return fixture.alerts.map(pick);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const path = process.argv[2] ? resolve(process.argv[2]) : DEFAULT_FIXTURE;
  const fixture = JSON.parse(await readFile(path, 'utf8'));
  const rows = await readAlerts(path);
  console.log(['시각', '출발 주소', '계정', '수준', '설명'].join('\t'));
  for (const row of rows) {
    console.log([row.time, row.srcip, row.user, row.level, row.description].join('\t'));
  }
  console.log(`경보 ${fixture.alerts.length}건, 뽑은 줄 ${rows.length}줄`);
}
