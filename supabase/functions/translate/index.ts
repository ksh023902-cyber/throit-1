// throit 자동 번역: 앱이 보낸 글을 Google Cloud Translation API(공식, 유료·매달 50만 자 무료)로 번역해 돌려줘요.
// API 키는 Supabase 비밀 값 GOOGLE_TRANSLATE_API_KEY 에만 두고 앱에는 넣지 않아요.
// 배포: supabase secrets set GOOGLE_TRANSLATE_API_KEY=... && supabase functions deploy translate --no-verify-jwt
const MAX_TEXTS = 50, MAX_CHARS = 5000;
const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const key = Deno.env.get('GOOGLE_TRANSLATE_API_KEY');
  if (!key) return json({ error: 'not configured' }, 503);
  let body: { q?: unknown; target?: unknown };
  try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  const q = Array.isArray(body.q) ? body.q.filter((s): s is string => typeof s === 'string') : [];
  const target = typeof body.target === 'string' && /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(body.target) ? body.target : '';
  if (!q.length || !target) return json({ error: 'bad request' }, 400);
  // 남이 이 주소로 번역 비용을 쓰지 못하게 한 번에 보낼 수 있는 양을 줄여요.
  if (q.length > MAX_TEXTS || q.reduce((n, s) => n + s.length, 0) > MAX_CHARS) return json({ error: 'too long' }, 413);
  const res = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(key)}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ q, target, format: 'text' }),
  });
  if (!res.ok) return json({ error: 'upstream', status: res.status }, 502);
  const data = await res.json() as { data?: { translations?: { translatedText: string; detectedSourceLanguage?: string }[] } };
  const list = data.data?.translations || [];
  return json({ translations: list.map(t => ({ text: t.translatedText, from: t.detectedSourceLanguage || '' })) });
});
