const $ = id => document.getElementById(id);
const describe = (item, format) => item.status === 'confirmed' ? format(item) : '미실행';

async function refresh() {
  $('refresh').disabled = true;
  $('summary').hidden = true;
  $('receipt').hidden = true;
  $('status').textContent = '요약을 불러오는 중입니다.';
  try {
    const response = await fetch('/api/operations', { cache: 'no-store' });
    if (!response.ok) throw new Error('SUMMARY_UNAVAILABLE');
    const result = await response.json();
    $('policy').textContent = describe(result.policy, item => `${item.count}개 · API 확인`);
    $('rules').replaceChildren(...result.policy.ruleIds.map(rule => {
      const item = document.createElement('li');
      item.textContent = rule;
      return item;
    }));
    $('detection').textContent = describe(result.detection, item => `${item.eventCount}건 · API 확인`);
    $('revocation').textContent = describe(result.revocation, item => `${item.revokedCount}건 · API 확인`);
    $('recovery').textContent = describe(result.recovery, item => item.version);
    $('request-id').textContent = result.requestId;
    $('checked-at').textContent = result.checkedAt;
    $('summary').hidden = false;
    $('receipt').hidden = false;
    $('status').textContent = '작전실 요약 API 응답을 확인했습니다.';
  } catch {
    $('status').textContent = '작전실 요약을 확인하지 못했습니다. 다시 시도하세요.';
  } finally {
    $('refresh').disabled = false;
  }
}

$('refresh').addEventListener('click', refresh);
await refresh();
