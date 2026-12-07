// 2단계: 가상 메모를 Supabase에서 서버 쪽으로만 읽어 화면에 돌려줍니다.
// 서버 전용 키는 Vercel 환경변수 SUPABASE_SECRET_KEY에만 둡니다.
// 키 값과 Supabase 오류 원문은 응답·로그에 넣지 않습니다.
// 남은 약점: 이 함수는 아직 공개 주소라서 누구나 로그인 없이 호출할 수 있습니다.
import { createClient } from '@supabase/supabase-js';

// 공개해도 되는 칸만 고릅니다. owner_id, id 같은 내부 값은 돌려주지 않습니다.
const PUBLIC_COLUMNS = 'title, content';

function readConfig(env) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY;
  if (typeof url !== 'string' || typeof key !== 'string' || !key.trim()) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
  } catch {
    return null;
  }
  return { url, key };
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    response.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
    return;
  }

  const config = readConfig(process.env);
  if (!config) {
    // 어떤 값이 빠졌는지만 이름으로 알리고 값은 출력하지 않습니다.
    console.error('notes_api: SUPABASE_URL 또는 SUPABASE_SECRET_KEY 환경변수가 없거나 형식이 다릅니다.');
    response.status(500).json({ error: 'NOTES_NOT_CONFIGURED' });
    return;
  }

  const supabase = createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await supabase
    .from('notes')
    .select(PUBLIC_COLUMNS)
    .order('id', { ascending: true });

  if (error || !Array.isArray(data)) {
    // 오류 원문에는 내부 정보가 섞일 수 있어 코드만 남깁니다.
    console.error('notes_api: Supabase 조회 실패', error?.code ?? 'unknown');
    response.status(502).json({ error: 'NOTES_UNAVAILABLE' });
    return;
  }

  response.status(200).json({
    notes: data.map(({ title, content }) => ({ title, content })),
  });
}
