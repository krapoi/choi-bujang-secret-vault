// patterns.json의 탐지 근거를 이 파일에 함께 기록합니다.
const PATTERNS = [
  {
    "id": "cve.remote-lookup",
    "name": "JNDI 원격 조회 표현식",
    "technique": "T1190",
    "cve": "CVE-2021-44228",
    "condition": "URL 또는 User-Agent에 원격 프로토콜과 대상이 포함된 완결된 JNDI 조회 표현식이 있음",
    "basis": "원격 조회 표현식은 취약한 Log4j가 입력을 평가하도록 유도하는 신호입니다.",
    "strong": "\\$\\{\\s*jndi\\s*:\\s*(?:ldaps?|rmi|dns|iiop)\\s*://[^\\s{}]+\\}",
    "weak": "\\bjndi\\b|조회 형태가 잘린|원격 조회 구문"
  },
  {
    "id": "cve.scanner-trace",
    "name": "취약점 점검 도구 흔적",
    "technique": "T1190",
    "cve": "CVE-2021-44228",
    "condition": "요청 또는 경보 설명에 알려진 점검 도구 이름이나 점검 도구 흔적이 있음",
    "basis": "점검 도구는 승인된 진단에도 쓰이므로 도구 흔적만으로는 차단하지 않습니다.",
    "weak": "\\b(?:nuclei|nikto|nessus|zgrab|log4shell[-_ ]scanner)\\b|점검 (?:도구|흔적)"
  },
  {
    "id": "cve.weak-reference",
    "name": "취약점 또는 라이브러리 단순 언급",
    "technique": "T1190",
    "cve": "CVE-2021-44228",
    "condition": "중간 수준 경보에 CVE 번호, 라이브러리 이름 또는 불완전한 표기가 있음",
    "basis": "문서와 수업 검색에도 나타날 수 있는 표현은 경보 검토에만 사용합니다.",
    "weak": "\\bcve-2021-44228\\b|\\blog4j\\b|취약점 (?:목록|이름)|라이브러리 이름|중괄호"
  }
];

function normalize(value) {
  if (typeof value !== 'string') return '';
  let text = value.slice(0, 8192);
  for (let pass = 0; pass < 2; pass += 1) {
    try {
      const decoded = decodeURIComponent(text);
      if (text === decoded) break;
      text = decoded;
    } catch {
      break;
    }
  }
  return text;
}

export function decide(alert) {
  const inputs = [normalize(alert?.data?.url), normalize(alert?.data?.useragent)];
  const description = normalize(alert?.rule?.description);
  const level = alert?.rule?.level;
  const strong = PATTERNS.find(pattern => pattern.strong
    && inputs.some(value => new RegExp(pattern.strong, 'iu').test(value)));
  if (strong) return { action: 'block', confidence: 0.95, reason: strong.name };

  const weak = PATTERNS.find(pattern => {
    const test = new RegExp(pattern.weak, 'iu');
    return inputs.some(value => test.test(value))
      || (Number.isFinite(level) && level >= 5 && test.test(description));
  });
  if (weak) return { action: 'alert', confidence: 0.6, reason: weak.name };
  return { action: 'record', confidence: 0.1, reason: '해당 취약점의 탐지 패턴 근거 없음' };
}
