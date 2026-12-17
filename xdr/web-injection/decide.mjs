// patterns.json의 수업용 탐지 패턴입니다.
const PATTERNS = [
  {
    "id": "web.sql-injection",
    "name": "SQL 구문 주입",
    "technique": "T1190",
    "condition": "요청 인자에 SQL 절의 조합, 또는 수업용 SQL 주입 표식이 나타남",
    "basis": "검색어의 SQL 단어 하나보다 쿼리 구조를 바꾸는 SQL 절의 조합이 더 강한 신호입니다.",
    "strong": "\\b(?:union\\s+(?:all\\s+)?select|select\\s+[\\w.*]+\\s+from)\\b",
    "marker": "\\bdoc-(?:sql-(?:chain|or|select-chain)|mixed-marker)\\b",
    "weak": "\\b(?:sql|select)\\b|데이터베이스"
  },
  {
    "id": "web.script-injection",
    "name": "스크립트 삽입",
    "technique": "T1190",
    "condition": "요청에 스크립트 태그, 또는 수업용 삽입 표식이 나타남",
    "basis": "스크립트라는 단어가 들어간 검색과 브라우저가 해석할 수 있는 태그 형태를 구분합니다.",
    "strong": "<\\s*script(?:\\s|>|/)",
    "marker": "\\bdoc-(?:script-marker|mixed-marker)\\b",
    "weak": "\\bscript\\b|스크립트"
  },
  {
    "id": "web.path-traversal",
    "name": "경로 이탈",
    "technique": "T1190",
    "condition": "상위 경로 이동 표기가 이어지거나 수업용 반복 표식이 나타남",
    "basis": "이어진 상위 경로 이동은 일반 파일명보다 지정된 경로 범위를 벗어나려는 신호가 강합니다.",
    "strong": "(?:\\.\\.[/\\\\]){2,}",
    "marker": "\\bdoc-up-repeat\\b",
    "weak": "\\.\\.[/\\\\]|\\bup\\b|경로 이탈"
  },
  {
    "id": "web.command-separator",
    "name": "명령 구분자 삽입",
    "technique": "T1190",
    "condition": "요청 값의 명령 구분 가능 표기 또는 수업용 명령 구분자 표식이 나타남",
    "basis": "구분자 하나만으로 명령 실행을 단정하기 어려워 수업 경보의 반복 건수를 함께 봅니다.",
    "strong": "",
    "marker": "\\bdoc-cmd-separator\\b",
    "weak": "명령 구분자|구분 문자"
  },
  {
    "id": "web.ambiguous",
    "name": "단발 주입 의심 신호",
    "technique": "T1190",
    "condition": "뚜렷한 공격 구문 없이 단발 표식, 따옴표 또는 비정상 길이 경보가 나타남",
    "basis": "단발 이상 신호는 정상 입력과 겹칠 수 있어 검토 대상으로만 남깁니다.",
    "strong": "",
    "marker": "",
    "weak": "\\bdoc-one-(?:fragment|marker)\\b|따옴표|주입처럼|평소보다 (?:길|깁)|이상한 검색"
  }
];

function normalize(value) {
  if (typeof value !== 'string') return '';
  let text = value.slice(0, 8192).replace(/\+/gu, ' ');
  for (let pass = 0; pass < 2 && /%[\da-f]{2}/iu.test(text); pass += 1) {
    try {
      const decoded = decodeURIComponent(text);
      if (decoded === text) break;
      text = decoded;
    } catch {
      break;
    }
  }
  return text;
}

function matches(pattern, text) {
  return pattern !== '' && new RegExp(pattern, 'iu').test(text);
}

export function decide(alert) {
  const url = normalize(alert?.data?.url);
  const description = normalize(alert?.rule?.description);
  const count = Number(alert?.data?.count);
  const level = Number(alert?.rule?.level);
  let best = { confidence: 0.1, reason: '웹 주입 패턴 근거 없음' };

  for (const pattern of PATTERNS) {
    let confidence = 0;
    if (matches(pattern.strong, url)) confidence = 0.95;
    else if (matches(pattern.marker, url)) {
      confidence = count >= 3 && level >= 9 ? 0.9 : 0.65;
    } else if (level >= 5 && (matches(pattern.weak, url) || matches(pattern.weak, description))) {
      confidence = 0.55;
    }
    if (confidence > best.confidence) best = { confidence, reason: pattern.name };
  }

  const { confidence, reason } = best;
  const action = confidence >= 0.85 ? 'block' : confidence >= 0.5 ? 'alert' : 'record';
  return { action, confidence, reason };
}
