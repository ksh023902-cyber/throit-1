// 새 신고를 운영자에게 메일로 알려요. supabase/report-alert.sql의 예약 작업이 5분마다 불러요.
// 받는 값이 없고, 알릴 신고가 있을 때 30분에 한 통만 보내서 누가 불러도 괜찮아요.
// 비밀 값: RESEND_API_KEY(발송 전용 키), REPORT_ALERT_TO(받는 주소, 쉼표로 여러 개. 없으면 support@throit.com)
// 배포: supabase functions deploy report-alert --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2';
import { recipients, runAlert } from './alert.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

Deno.serve(async req => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const key = Deno.env.get('RESEND_API_KEY'); if (!key) return json({ error: 'not configured' }, 503);
  const url = Deno.env.get('SUPABASE_URL')!, db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  try {
    const sent = await runAlert({
      dashboard: `https://supabase.com/dashboard/project/${new URL(url).hostname.split('.')[0]}/editor`,
      claim: async () => { const { data, error } = await db.rpc('claim_report_alert'); if (error) throw error; return data || []; },
      finish: async ids => { const { error } = await db.rpc('finish_report_alert', { ids }); if (error) throw error; },
      send: async mail => {
        const res = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
          body: JSON.stringify({ from: 'throit <noreply@throit.com>', to: recipients(Deno.env.get('REPORT_ALERT_TO')), ...mail }) });
        if (!res.ok) throw new Error(`resend ${res.status}`);
      },
    });
    return json({ sent: sent > 0 });
  } catch (e) { console.error('report-alert', e); return json({ error: 'failed' }, 502); }
});
