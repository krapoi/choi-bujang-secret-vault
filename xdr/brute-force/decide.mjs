// 보너스 「무차별 로그인 공격을 잡아 냅니다」 제작 3: 판단 모듈
// 심판은 인터넷 없이 이 파일 하나만 불러 경보마다 decide(alert)를 부릅니다.
// 그래서 이 파일은 import 없이, 파일을 읽거나 쓰지 않고, 바깥에 묻지 않고 혼자 계산합니다.
// 패턴은 xdr/brute-force/patterns.json 에서 아래 상수로 옮겨 적었습니다(두 파일을 함께 고칩니다).
// 반환: { action: 'block' | 'alert' | 'record', confidence: 0~1, reason }
//   confidence ≥ 0.85 → block, ≥ 0.5 → alert, 그 아래 → record

const PATTERNS = Object.freeze({
  guessing: Object.freeze({
    id: 'bf.password-guessing',
    name: '같은 주소의 짧은 시간 로그인 실패 연속',
    technique: 'T1110.001',
  }),
  spraying: Object.freeze({
    id: 'bf.password-spraying',
    name: '여러 계정에 같은 비밀번호 대입',
    technique: 'T1110.003',
  }),
});

const BLOCK_AT = 85; // 점수(0~100) 기준. 마지막에 100으로 나눕니다.
const ALERT_AT = 50;

const FAILURE = /실패/u;
const NO_SUCCESS = /성공은\s*없/u;
const SHORT_RUN = /연속|이어졌|쌓였/u;
const SAME_PASSWORD = /같은\s*비밀번호/u;
const SAME_INTERVAL = /같은\s*간격/u;

function toCount(value) {
  const number = Number.parseInt(String(value ?? ''), 10);
  return Number.isSafeInteger(number) && number > 0 ? number : 0;
}

function minutesIn(text) {
  const match = /(\d+)\s*분/u.exec(text);
  return match ? Number.parseInt(match[1], 10) : null;
}

function accountCount(alert, text) {
  const listed = typeof alert?.data?.accounts === 'string'
    ? alert.data.accounts.split(',').map(name => name.trim()).filter(Boolean).length : 0;
  if (listed) return listed;
  const numbered = /계정\s*(\d+)\s*개/u.exec(text);
  if (numbered) return Number.parseInt(numbered[1], 10);
  if (/두\s*계정/u.test(text)) return 2;
  if (/여러\s*계정|계정\s*이름을\s*바꿔/u.test(text)) return 3;
  return 0;
}

function levelPoints(level) {
  if (level >= 10) return 10;
  if (level >= 5) return 5;
  return 0;
}

// 패턴 1: 같은 주소의 짧은 시간 로그인 실패 연속 (T1110.001)
function guessingScore(alert, text, level) {
  if (!FAILURE.test(text)) return 0;
  const count = toCount(alert?.data?.count);
  let score = 35;
  if (count >= 40) score += 45;
  else if (count >= 30) score += 35;
  else if (count >= 20) score += 30;
  else if (count >= 10) score += 20;
  else if (count >= 5) score += 15;
  else if (count >= 3) score += 10;
  const minutes = minutesIn(text);
  if (count >= 10 && ((minutes !== null && minutes <= 5) || SHORT_RUN.test(text))) score += 10;
  if (NO_SUCCESS.test(text)) score += 5;
  return score + levelPoints(level);
}

// 패턴 2: 여러 계정에 같은 비밀번호 대입 (T1110.003)
// 설명에 '실패'가 없어도 '같은 비밀번호를 여러 계정에 넣음' 자체가 이 패턴의 조건입니다.
function sprayingScore(alert, text, level) {
  if (!FAILURE.test(text) && !SAME_PASSWORD.test(text)) return 0;
  const accounts = accountCount(alert, text);
  if (accounts < 2) return 0;
  let score = 30;
  if (accounts >= 10) score += 35;
  else if (accounts >= 5) score += 25;
  else if (accounts >= 3) score += 15;
  else score += 5;
  if (SAME_PASSWORD.test(text)) score += 20;
  if (SAME_INTERVAL.test(text)) score += 10;
  return score + levelPoints(level);
}

export function decide(alert) {
  try {
    const text = typeof alert?.rule?.description === 'string' ? alert.rule.description : '';
    const level = Number.isFinite(alert?.rule?.level) ? alert.rule.level : 0;
    const scores = [
      { pattern: PATTERNS.guessing, score: guessingScore(alert, text, level) },
      { pattern: PATTERNS.spraying, score: sprayingScore(alert, text, level) },
    ].sort((a, b) => b.score - a.score);

    let points = scores[0].score;
    // 두 패턴이 함께 뚜렷하면(둘 다 alert 이상) 조금 더 확신합니다.
    if (scores[1].score >= ALERT_AT) points += 5;
    points = Math.max(0, Math.min(100, points));
    const confidence = points / 100;

    if (points >= BLOCK_AT) {
      return { action: 'block', confidence,
        reason: `근거 패턴: ${scores[0].pattern.name} (${scores[0].pattern.technique})` };
    }
    if (points >= ALERT_AT) {
      return { action: 'alert', confidence,
        reason: `근거 패턴(약함): ${scores[0].pattern.name} (${scores[0].pattern.technique})` };
    }
    return { action: 'record', confidence,
      reason: points > 0 ? '근거 패턴과 맞는 정도가 낮음' : '근거 패턴 없음: 로그인 실패 신호 없음' };
  } catch {
    return { action: 'record', confidence: 0, reason: '경보 형식을 읽지 못함' };
  }
}
