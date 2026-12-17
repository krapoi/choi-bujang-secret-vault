// patterns.json과 같은 탐지 규칙입니다.
const PATTERNS = [
  {
    "id": "exfil.unfamiliar-destination",
    "name": "생소한 목적지로 대량 반출",
    "technique": "T1048",
    "condition": "낯선 목적지 또는 외부 주소로 자료가 전송됐고 전송량·파일 수가 큼",
    "basis": "평소와 다른 목적지 및 대량 전송이 함께 나타나면 단순한 목적지 변경보다 강한 유출 신호입니다.",
    "event": "처음\\s*보는\\s*(?:목적지|주소)|외부\\s*주소|평소와\\s*다른\\s*주소|다른\\s*주소",
    "transfer": "나갔|전송|올라갔|복사",
    "minBytes": 50000000,
    "minFiles": 50
  },
  {
    "id": "exfil.repeated-transfer",
    "name": "대량 반복 전송 또는 이례적 야간 전송",
    "technique": "T1048",
    "condition": "같은 목적지로 대량 전송이 반복되거나 수업·업무 시간 밖의 대량 전송이 관찰됨",
    "basis": "짧은 시간의 반복과 이례적인 시간대는 전송량이 클 때 유출 대응의 우선순위를 높입니다.",
    "event": "같은\\s*목적지|(?:수업|업무)\\s*시간\\s*밖",
    "transfer": "나갔|전송",
    "minBytes": 50000000,
    "minCount": 5
  },
  {
    "id": "exfil.unusual-channel",
    "name": "명령 통로 또는 비정상 포트의 자료 전송",
    "technique": "T1041",
    "condition": "경보에 명령 통로 또는 평소 쓰지 않는 포트의 자료 전송이 있고 규모도 큼",
    "basis": "명령 통로에서 관찰된 자료 전송은 T1041의 탐지 단서이며, 포트나 양만으로 실제 통로를 확정하지 않습니다.",
    "event": "명령\\s*통로|평소에\\s*쓰지\\s*않던\\s*포트",
    "transfer": "전송|나갔",
    "minBytes": 50000000,
    "minFiles": 50
  },
  {
    "id": "exfil.unconfirmed-transfer",
    "name": "단발성 전송·압축 이상",
    "technique": "T1048",
    "condition": "전송 실패, 소량 전송, 압축 생성 등으로 대량 반출이 확인되지 않음",
    "basis": "압축·조회·단발 전송은 정상 작업과 겹치므로 이 신호만 있을 때는 검토 대상으로 남깁니다.",
    "event": "전송|압축|파일\\s*수|백업",
    "transfer": ""
  }
];

function measurement(value) {
  if (typeof value === 'string' && /^\d+$/u.test(value)) value = Number(value);
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export function decide(alert) {
  const description = typeof alert?.rule?.description === 'string'
    ? alert.rule.description.slice(0, 4096) : '';
  const level = Number.isFinite(alert?.rule?.level) ? alert.rule.level : 0;
  const bytes = measurement(alert?.data?.bytes);
  const files = measurement(alert?.data?.files);
  const count = measurement(alert?.data?.count);
  const matches = PATTERNS.filter(pattern => new RegExp(pattern.event, 'u').test(description));

  const strong = level >= 9 && !/실패|외부\s*전송은\s*(?:아직\s*)?없/u.test(description)
    && matches.find(pattern => pattern.transfer && new RegExp(pattern.transfer, 'u').test(description)
      && bytes > 0 && (bytes >= (pattern.minBytes ?? Infinity)
        || files >= (pattern.minFiles ?? Infinity) || count >= (pattern.minCount ?? Infinity)));
  if (strong) return { action: 'block', confidence: 0.95, reason: strong.name };
  if (level >= 5 && matches.length) {
    return { action: 'alert', confidence: 0.6, reason: matches[0].name + ' 확인 필요' };
  }
  return { action: 'record', confidence: 0.1, reason: '외부 반출 근거 부족' };
}
