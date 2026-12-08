// 5단계 추가: 로그인을 서버 함수로 옮깁니다.
// - 브라우저에는 Supabase SDK도 공개 키도 두지 않습니다.
// - 서버가 Supabase Auth 공식 SDK(signInWithPassword·refreshSession)로 로그인하고,
//   받은 토큰은 브라우저 스크립트가 읽을 수 없는 HttpOnly 쿠키에만 둡니다.
// - 쿠키로 인증하는 상태 변경 요청은 같은 출처(Origin)에서 온 것만 받습니다.
// 비밀번호·토큰·서버 전용 키는 응답 본문·로그에 넣지 않습니다.
import { createClient } from '@supabase/supabase-js';
import { decodeJwt } from 'jose';

export const ACCESS_COOKIE = '__Host-vault_at';
export const REFRESH_COOKIE = '__Host-vault_rt';
const REFRESH_MAX_AGE = 7 * 24 * 60 * 60;
const REFRESH_MARGIN = 30; // 만료 30초 전이면 미리 새로 받습니다.

export class AuthHttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

export function parseCookies(header) {
  const cookies = {};
  if (typeof header !== 'string') return cookies;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 1) continue;
    const name = part.slice(0, index).trim();
    if (!(name in cookies)) cookies[name] = part.slice(index + 1).trim();
  }
  return cookies;
}

function cookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${maxAge}`;
}

function appendSetCookie(response, values) {
  const existing = typeof response.getHeader === 'function' ? response.getHeader('Set-Cookie') : undefined;
  const list = existing === undefined ? [] : Array.isArray(existing) ? existing : [String(existing)];
  response.setHeader('Set-Cookie', [...list, ...values]);
}

export function setSessionCookies(response, session) {
  const accessAge = Number.isSafeInteger(session.expires_in) && session.expires_in > 0
    ? session.expires_in : 3600;
  appendSetCookie(response, [
    cookie(ACCESS_COOKIE, session.access_token, accessAge),
    cookie(REFRESH_COOKIE, session.refresh_token, REFRESH_MAX_AGE),
  ]);
}

export function clearSessionCookies(response) {
  appendSetCookie(response, [cookie(ACCESS_COOKIE, '', 0), cookie(REFRESH_COOKIE, '', 0)]);
}

// 쿠키 인증의 상태 변경 요청은 같은 출처에서 온 것만 받습니다(SameSite=Strict와 이중 방어).
export function isSameOrigin(request) {
  const origin = request.headers?.origin;
  const host = request.headers?.['x-forwarded-host'] ?? request.headers?.host;
  if (typeof origin !== 'string' || typeof host !== 'string') return false;
  try {
    const url = new URL(origin);
    return url.protocol === 'https:' && url.host === host.split(',')[0].trim();
  } catch {
    return false;
  }
}

const SAFE_TOKEN = /^[A-Za-z0-9._~+/=-]{16,8192}$/u;

function tokenExpiresSoon(token) {
  try {
    const { exp } = decodeJwt(token);
    return !Number.isSafeInteger(exp) || exp - REFRESH_MARGIN <= Math.floor(Date.now() / 1000);
  } catch {
    return true;
  }
}

// 요청마다 새 Auth 클라이언트를 씁니다. 로그인한 세션이 다른 요청과 섞이지 않게 하려는 것입니다.
export function createAuthSession({ supabaseUrl, supabaseKey, createAuthClient } = {}) {
  const newClient = createAuthClient ?? (() => createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  }));

  async function login(email, password) {
    let result;
    try {
      result = await newClient().auth.signInWithPassword({ email, password });
    } catch {
      throw new AuthHttpError(502, 'AUTH_UNAVAILABLE');
    }
    const { data, error } = result;
    if (error) {
      const code = error.code ?? '';
      if (code === 'invalid_credentials' || /invalid login credentials/iu.test(error.message ?? '')) {
        throw new AuthHttpError(401, 'INVALID_CREDENTIALS');
      }
      if (code === 'email_not_confirmed') throw new AuthHttpError(403, 'EMAIL_NOT_CONFIRMED');
      if (error.status === 429 || /rate/iu.test(code)) throw new AuthHttpError(429, 'TOO_MANY_ATTEMPTS');
      console.error('auth_api: 로그인 실패', code || error.status || 'unknown');
      throw new AuthHttpError(502, 'AUTH_UNAVAILABLE');
    }
    if (!data?.session?.access_token || !data.session.refresh_token) {
      throw new AuthHttpError(502, 'AUTH_UNAVAILABLE');
    }
    return data.session;
  }

  async function refresh(refreshToken) {
    try {
      const { data, error } = await newClient().auth.refreshSession({ refresh_token: refreshToken });
      if (error || !data?.session?.access_token || !data.session.refresh_token) return null;
      return data.session;
    } catch {
      return null;
    }
  }

  // 쿠키에서 Bearer 값을 만듭니다. 액세스 토큰이 곧 만료되면 갱신 토큰으로 새로 받고 쿠키도 바꿉니다.
  async function authorizationFromCookies(request, response) {
    const cookies = parseCookies(request.headers?.cookie);
    const access = cookies[ACCESS_COOKIE];
    if (access && SAFE_TOKEN.test(access) && !tokenExpiresSoon(access)) return `Bearer ${access}`;
    const refreshToken = cookies[REFRESH_COOKIE];
    if (!refreshToken || !/^[A-Za-z0-9._~+/=-]{8,2048}$/u.test(refreshToken)) return null;
    const session = await refresh(refreshToken);
    if (!session) {
      clearSessionCookies(response);
      return null;
    }
    setSessionCookies(response, session);
    return `Bearer ${session.access_token}`;
  }

  async function logout(request) {
    const cookies = parseCookies(request.headers?.cookie);
    const access = cookies[ACCESS_COOKIE];
    if (!access || !SAFE_TOKEN.test(access)) return;
    try {
      // 서버에서도 이 세션의 갱신 토큰을 무효화합니다. 실패해도 쿠키는 지웁니다.
      await newClient().auth.admin.signOut(access, 'local');
    } catch { /* 쿠키 삭제는 계속 진행합니다. */ }
  }

  return { login, logout, authorizationFromCookies };
}

// 검증을 통과한 토큰에서만 이메일을 읽습니다(화면 표시용).
export function emailFromVerifiedAuthorization(authorization) {
  try {
    const email = decodeJwt(authorization.replace(/^Bearer\s+/u, '')).email;
    return typeof email === 'string' && email.length <= 320 ? email : null;
  } catch {
    return null;
  }
}
