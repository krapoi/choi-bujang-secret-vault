// patterns.json과 같은 탐지 패턴입니다.
const PATTERNS = [
  {
    "id": "privilege.admin-group",
    "name": "관리자 그룹 변경",
    "techniques": [
      "T1078"
    ],
    "condition": "관리자 그룹 추가 또는 권한 제거 직후 재가입이 보고됨",
    "basis": "관리자 그룹을 바꾸면 기존 계정에 새로운 권한이 부여될 수 있으므로 검증된 변경 여부를 확인합니다.",
    "strong": "관리자\\s*그룹.{0,60}(?:추가|들어가|다시\\s*관리자(?:로)?\\s*들어)",
    "weak": "관리자\\s*그룹|(?:과제|로컬|수업)\\s*그룹"
  },
  {
    "id": "privilege.elevated-command",
    "name": "예상 밖 관리자 명령",
    "techniques": [
      "T1068",
      "T1078"
    ],
    "condition": "신규 관리자, 다른 계정 권한 또는 처음 보는 주소와 함께 관리자 명령 실행이 보고됨",
    "basis": "실제로 상승한 권한의 사용이 보고되면 단순 명령 실패나 권한 확인 화면보다 강한 신호입니다.",
    "strong": "(?:방금\\s*관리자가\\s*된|처음\\s*보는\\s*주소|다른\\s*계정의\\s*권한).{0,100}관리자\\s*명령.{0,24}실행",
    "weak": "관리자\\s*명령|권한\\s*(?:명령|상승)"
  },
  {
    "id": "privilege.unusual-context",
    "name": "비정상 접속 맥락의 관리자 권한",
    "techniques": [
      "T1078"
    ],
    "condition": "낯선 주소에서 관리자 전환 또는 업무 외 시각의 관리자 권한 변경이 보고됨",
    "basis": "낯선 출발 위치나 비업무 시각은 권한 변경 자체와 함께 확인할 때 의심 근거가 됩니다.",
    "strong": "관리자\\s*권한으로\\s*바뀌었.{0,70}처음\\s*봅니다|(?:업무처럼\\s*보이지\\s*않는\\s*시각|수업\\s*시간\\s*밖).{0,100}관리자\\s*(?:그룹|명령)",
    "weak": "계정\\s*종류|권한\\s*상승|낯선\\s*주소"
  }
];

export function decide(alert) {
  const description = typeof alert?.rule?.description === 'string'
    ? alert.rule.description.slice(0, 4096) : '';
  const level = Number.isFinite(alert?.rule?.level) ? alert.rule.level : 0;
  const strong = level >= 9
    && PATTERNS.find(pattern => new RegExp(pattern.strong, 'u').test(description));
  if (strong) return { action: 'block', confidence: 0.95, reason: strong.name };

  const weak = level >= 5
    && PATTERNS.find(pattern => new RegExp(pattern.weak, 'u').test(description));
  if (weak) return { action: 'alert', confidence: 0.6, reason: weak.name + ' 확인 필요' };
  return { action: 'record', confidence: 0.1, reason: '비정상 권한 변경 근거 없음' };
}
