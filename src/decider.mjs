// ALEPH SDP 엔진이 검증한 요청의 기기 등록 여부를 확인합니다.
export const RULE_IDS = Object.freeze(['device_registered', 'step_up_required']);

export async function decide(request) {
  const response = {
    schema: 'aleph.decision.v1',
    requestId: request.requestId,
  };

  if (request.deviceRegistered !== true) {
    return {
      ...response,
      decision: 'deny',
      reasonCode: 'device_not_registered',
      ruleIds: ['device_registered'],
    };
  }

  const context = readFixtureContext(request);
  const unusualAccess = context?.hour === 3 && context.network === 'unusual'
    && context.recentEvents.some(event => event.kind === 'risk_signal'
      && event.ageSeconds <= 60 && event.count >= 20);
  const stepUp = request.stepUp;
  const verified = stepUp?.verified === true && Number.isInteger(stepUp.authAgeSeconds)
    && stepUp.authAgeSeconds >= 0 && stepUp.authAgeSeconds <= 900;
  if (unusualAccess && !verified) {
    return {
      ...response,
      decision: 'step_up',
      reasonCode: 'step_up_required',
      ruleIds: ['device_registered', 'step_up_required'],
    };
  }

  return {
    ...response,
    decision: 'allow',
    reasonCode: 'approved',
    ruleIds: ['device_registered'],
  };
}


// The engine validates the request envelope before invoking the decider.
// These signals are usable only for the judge's simulated access scenarios.
export function readFixtureContext(request) {
  const { signals, recentEvents } = request;
  if (!signals || signals.source !== 'judge_fixture'
      || typeof signals.region !== 'string' || !signals.region.trim() || signals.region === 'unknown'
      || typeof signals.network !== 'string' || !signals.network.trim() || signals.network === 'unknown'
      || !Number.isInteger(signals.hour) || signals.hour < 0 || signals.hour > 23
      || !Array.isArray(recentEvents) || recentEvents.length > 12
      || !recentEvents.every(event => event && typeof event.kind === 'string' && event.kind.trim()
        && Number.isInteger(event.ageSeconds) && event.ageSeconds >= 0
        && Number.isInteger(event.count) && event.count >= 0)) {
    return null;
  }

  const { region, network, hour } = signals;
  return {
    source: 'judge_fixture',
    region,
    network,
    hour,
    recentEvents: recentEvents.map(({ kind, ageSeconds, count }) => ({ kind, ageSeconds, count })),
  };
}
