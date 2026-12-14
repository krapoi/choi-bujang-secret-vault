import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
} from '@simplewebauthn/server';

const CHALLENGE_MS = 5 * 60_000;
const PROOF_MS = 15 * 60_000;
const deadline = ms => new Date(Date.now() + ms).toISOString();
function checked({ data, error }) {
  if (error) throw new Error('DEVICE_STORE_UNAVAILABLE');
  return data;
}

export function createDeviceApproval({ db, publicAppUrl, verifyLogin, authSession }) {
  const url = new URL(publicAppUrl);
  if (url.protocol !== 'https:') throw new Error('INVALID_DEVICE_ORIGIN');
  const { origin, hostname: rpID } = url;
  const devices = () => db.from('vault_devices');
  const challenges = () => db.from('vault_device_challenges');
  const sessions = () => db.from('vault_device_sessions');
  const matchingDevice = async (user, id) => checked(await devices().select('*')
    .eq('user_id', user.userId).eq('id', id).maybeSingle());

  async function isApproved(user) {
    if (user.kind !== 'student' || !user.sessionId) return false;
    const proof = checked(await sessions().select('device_id')
      .eq('session_id', user.sessionId).eq('user_id', user.userId)
      .gt('expires_at', deadline(0)).maybeSingle());
    return Boolean(proof && (await matchingDevice(user, proof.device_id))?.approved_at);
  }

  async function options(user, purpose) {
    const rows = checked(await devices().select('id, approved_at').eq('user_id', user.userId));
    const result = purpose === 'register'
      ? await generateRegistrationOptions({
        rpName: 'BYTE BACK 내 자료실', rpID, userName: user.userId,
        userID: new TextEncoder().encode(user.userId),
        excludeCredentials: rows.map(({ id }) => ({ id })),
        authenticatorSelection: {
          authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required',
        },
      })
      : await generateAuthenticationOptions({
        rpID, userVerification: 'required',
        allowCredentials: rows.filter(row => row.approved_at).map(({ id }) => ({ id })),
      });
    if (purpose === 'authenticate' && !result.allowCredentials?.length) return null;
    checked(await challenges().upsert({
      session_id: user.sessionId, user_id: user.userId, purpose, challenge: result.challenge,
      expires_at: deadline(CHALLENGE_MS),
    }));
    return result;
  }

  async function complete(user, purpose, response) {
    const saved = checked(await challenges().delete()
      .eq('session_id', user.sessionId).eq('user_id', user.userId).eq('purpose', purpose)
      .gt('expires_at', deadline(0)).select('challenge').maybeSingle());
    if (!saved || !response || typeof response.id !== 'string') return 'invalid';
    const expectations = {
      response, expectedChallenge: saved.challenge, expectedOrigin: origin,
      expectedRPID: rpID, requireUserVerification: true,
    };
    if (purpose === 'register') {
      const result = await verifyRegistrationResponse(expectations).catch(() => null);
      const info = result?.registrationInfo;
      if (!result?.verified || !info || info.credentialDeviceType !== 'singleDevice') return 'invalid';
      const key = info.credential;
      checked(await devices().insert({
        id: key.id, user_id: user.userId, public_key: Buffer.from(key.publicKey).toString('base64url'),
        counter: key.counter,
      }));
      return 'pending';
    }

    const device = await matchingDevice(user, response.id);
    if (!device?.approved_at) return 'pending';
    const result = await verifyAuthenticationResponse({
      ...expectations,
      credential: { id: device.id, publicKey: Buffer.from(device.public_key, 'base64url'), counter: device.counter },
    }).catch(() => null);
    if (!result?.verified || result.authenticationInfo.credentialDeviceType !== 'singleDevice') return 'invalid';
    const updated = checked(await devices().update({ counter: result.authenticationInfo.newCounter })
      .eq('id', device.id).eq('user_id', user.userId).eq('counter', device.counter)
      .not('approved_at', 'is', null).select('id').maybeSingle());
    if (!updated) return 'invalid';
    checked(await sessions().upsert({
      session_id: user.sessionId, user_id: user.userId, device_id: device.id, expires_at: deadline(PROOF_MS),
    }));
    return 'approved';
  }

  async function handle(request, response) {
    response.setHeader('Cache-Control', 'no-store');
    const send = (code, body) => response.status(code).json(body);
    if (!['GET', 'POST'].includes(request.method)) {
      response.setHeader('Allow', 'GET, POST');
      return send(405, { error: 'METHOD_NOT_ALLOWED' });
    }
    if (request.method === 'POST' && request.headers?.origin !== origin) {
      return send(403, { error: 'ORIGIN_MISMATCH' });
    }
    try {
      const user = await verifyLogin(await authSession.authorizationFromCookies(request, response));
      if (user?.kind !== 'student' || !user.sessionId) return send(401, { error: 'LOGIN_REQUIRED' });
      if (request.method === 'GET') {
        return send(200, { status: await isApproved(user) ? 'approved' : 'verification_required' });
      }
      const { action, purpose, credential } = request.body ?? {};
      if (!['register', 'authenticate'].includes(purpose)) return send(400, { error: 'INVALID_ACTION' });
      if (action === 'options') {
        const result = await options(user, purpose);
        return result ? send(200, { options: result }) : send(200, { status: 'pending' });
      }
      if (action !== 'verify') return send(400, { error: 'INVALID_ACTION' });
      const status = await complete(user, purpose, credential);
      return send(status === 'invalid' ? 403 : 200, { status });
    } catch {
      return send(503, { status: 'unavailable', error: 'DEVICE_APPROVAL_UNAVAILABLE' });
    }
  }
  return { handle, isApproved };
}
