/**
 * 애플 구독을 확인해 subscriptions 표에 적어요. 두 곳에서 불러요.
 * - 앱: 결제·구매 복원 직후 { transactions: [JWS, …] } (로그인 필요)
 * - 애플: 갱신·해지·환불 때 { signedPayload } (App Store Server Notifications V2)
 * 애플 서명을 직접 확인하므로 따로 넣을 비밀 키는 없어요.
 */
import { createClient } from '@supabase/supabase-js';
import { replaces, toRow, verifyJws, type Notification, type Renewal, type SubscriptionRow, type Transaction } from './apple.ts';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const exists = async (id: string) => !!(await admin.auth.admin.getUserById(id)).data.user;
/** 이 결제를 쓰고 있는 계정: 이미 등록된 계정이 우선이고, 없으면 결제할 때의 계정(appAccountToken). 탈퇴한 계정이면 null. */
async function ownerOf(tx: Transaction): Promise<string | null> {
  const { data, error } = await admin.from('subscriptions').select('user_id').eq('original_transaction_id', tx.originalTransactionId).maybeSingle();
  if (error) throw error;
  if (data) return data.user_id;
  const buyer = tx.appAccountToken?.toLowerCase();
  return buyer && await exists(buyer) ? buyer : null;
}
async function save(userId: string, row: SubscriptionRow) {
  const { data: old, error: readError } = await admin.from('subscriptions').select('active,current_period_end,original_transaction_id,signed_at').eq('user_id', userId).maybeSingle();
  if (readError) throw readError;
  if (!replaces(old, row)) return;
  const { error } = await admin.from('subscriptions').upsert({ user_id: userId, ...row, updated_at: new Date().toISOString() });
  if (error) throw error;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  let body: { signedPayload?: string; transactions?: string[] };
  try { body = await req.json(); } catch { return reply(400, { error: 'json' }); }

  if (typeof body.signedPayload === 'string') {
    let tx: Transaction, renewal: Renewal | undefined;
    try {
      const n = await verifyJws<Notification>(body.signedPayload);
      if (!n.data?.signedTransactionInfo) return reply(200, { ok: true }); // TEST 알림 등
      tx = await verifyJws<Transaction>(n.data.signedTransactionInfo);
      renewal = n.data.signedRenewalInfo ? await verifyJws<Renewal>(n.data.signedRenewalInfo) : undefined;
    } catch { return reply(401, { error: 'signature' }); }
    const row = toRow(tx, renewal), owner = row && await ownerOf(tx);
    // 탈퇴한 계정이면 저장할 곳이 없어요. 애플이 계속 다시 보내지 않게 200으로 답해요.
    if (row && owner) await save(owner, row);
    return reply(200, { ok: true });
  }

  const token = (req.headers.get('Authorization') || '').replace(/^Bearer /i, '');
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return reply(401, { error: 'login' });
  if (!Array.isArray(body.transactions) || body.transactions.length > 20) return reply(400, { error: 'transactions' });
  let best: { row: SubscriptionRow; tx: Transaction } | null = null;
  for (const jws of body.transactions) {
    let tx: Transaction;
    try { tx = await verifyJws<Transaction>(String(jws)); } catch { return reply(400, { error: 'signature' }); }
    const row = toRow(tx);
    if (row && (!best || row.current_period_end > best.row.current_period_end)) best = { row, tx };
  }
  if (!best) return reply(200, { ok: false });
  const owner = await ownerOf(best.tx);
  if (owner && owner !== user.id) return reply(409, { error: 'other-account' });
  await save(user.id, best.row);
  return reply(200, { ok: true });
});
