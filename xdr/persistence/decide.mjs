// patterns.json과 같은 탐지 규칙을 외부 의존성 없이 사용합니다.
const PATTERNS = [
  {
    "id": "persistence.service",
    "name": "비정상 서비스 등록·변경",
    "technique": "T1543",
    "condition": "서비스 등록·실행 파일 변경 경보에 서명 없음 또는 기존 목록에 없는 서비스 근거가 있음",
    "basis": "새 서비스나 실행 파일 변경은 반복 실행을 만들 수 있으며, 서명·기준 목록과 대조하면 정상 변경을 구분할 수 있습니다.",
    "event": "서비스",
    "strong": "서명\\s*(?:없는|없습니다)|서명이\\s*없습니다|평소\\s*목록에\\s*없는"
  },
  {
    "id": "persistence.scheduled-task",
    "name": "낯선 예약 작업",
    "technique": "T1053",
    "condition": "예약 작업 경보와 임시 실행 경로 또는 시작 항목과의 공통 파일이 함께 관찰됨",
    "basis": "낯선 예약 작업이 임시 경로의 프로그램을 실행하도록 설정되면 단순 일정 생성보다 의심 근거가 강합니다.",
    "event": "예약\\s*작업",
    "strong": "임시\\s*(?:폴더|파일)"
  },
  {
    "id": "persistence.startup",
    "name": "비정상 시작 항목 변경",
    "technique": "T1547.001",
    "condition": "시작 폴더·시작 프로그램 경보에 기존 목록에 없는 항목이나 예약 작업과 공유하는 임시 파일이 나타남",
    "basis": "기준 목록에 없는 시작 항목이나 여러 자동 실행 경로가 공유하는 임시 파일은 추가 확인이 필요한 근거입니다.",
    "event": "시작\\s*(?:폴더|프로그램|항목)",
    "strong": "평소\\s*목록에\\s*없는|같은\\s*임시\\s*파일"
  },
  {
    "id": "persistence.unconfirmed-file",
    "name": "등록 확인 전 임시 실행 파일",
    "technique": "T1543",
    "condition": "임시 실행 파일이 관찰됐지만 자동 실행 등록 증거가 없음",
    "basis": "임시 파일만으로 지속성 등록을 판단할 수 없어 검토 대상으로 남깁니다.",
    "event": "임시\\s*폴더.*실행\\s*파일",
    "strong": ""
  }
];

const TEMP_PATH = /(?:^|[/\\])(?:temp|tmp)(?:[/\\]|$)/iu;

export function decide(alert) {
  const description = typeof alert?.rule?.description === 'string' ? alert.rule.description.slice(0, 4096) : '';
  const path = typeof alert?.data?.path === 'string' ? alert.data.path.slice(0, 4096) : '';
  const level = Number.isFinite(alert?.rule?.level) ? alert.rule.level : 0;
  const matches = PATTERNS.filter(pattern => new RegExp(pattern.event, 'iu').test(description));

  const strong = level >= 9 && matches.find(pattern => pattern.strong
    && (new RegExp(pattern.strong, 'iu').test(description)
      || (pattern.id === 'persistence.scheduled-task' && TEMP_PATH.test(path))));
  if (strong) return { action: 'block', confidence: 0.95, reason: strong.name };

  if (level >= 5 && matches.length) {
    return { action: 'alert', confidence: 0.6, reason: matches[0].name + ' 확인 필요' };
  }
  return { action: 'record', confidence: 0.1, reason: '지속성 변경의 근거 부족' };
}
