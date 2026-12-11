// 사건은 반 엔진의 검증을 거친 뒤 전달됩니다.
export function readDetectionEvent(event) {
  const at = event?.at;
  const method = event?.method;
  const subject = event?.identity?.sub;
  if (typeof at !== 'string' || !Number.isFinite(Date.parse(at))
      || typeof method !== 'string' || !method.trim()
      || typeof subject !== 'string' || !subject.trim()) {
    return null;
  }
  return { at, method, subject };
}

const WINDOW_MS = 10 * 60 * 1000;
const READ_LIMIT = 120;

export function detect(events) {
  if (!Array.isArray(events)) throw new TypeError('invalid_detection_events');
  const readsBySubject = new Map();
  for (const event of events) {
    const input = readDetectionEvent(event);
    if (!input) throw new TypeError('invalid_detection_event');
    if (input.method !== 'GET') continue;

    const { subject, at } = input;
    if (!readsBySubject.has(subject)) readsBySubject.set(subject, []);
    readsBySubject.get(subject).push(Date.parse(at));
  }

  for (const [subject, timestamps] of readsBySubject) {
    timestamps.sort((first, second) => first - second);
    let start = 0;
    for (let end = 0; end < timestamps.length; end += 1) {
      while (timestamps[end] - timestamps[start] > WINDOW_MS) start += 1;
      if (end - start + 1 > READ_LIMIT) {
        return { action: 'propose_revocation', reasonCode: 'burst_read', subject };
      }
    }
  }
  return { action: 'observe' };
}
