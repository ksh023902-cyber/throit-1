/** 애플이 서명한 결제 정보(JWS)를 확인하고 읽어요. WebCrypto만 써서 Deno(Supabase)와 Node(테스트) 모두에서 돌아가요. */
import 'reflect-metadata'; // x509보다 먼저
import { X509Certificate, cryptoProvider } from '@peculiar/x509';

cryptoProvider.set(crypto);

/** Apple Root CA - G3 인증서의 SHA-256 (https://support.apple.com/en-ae/149945) */
export const APPLE_ROOT_G3 = '63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179';
/** 애플 인증서에 들어 있는 표시: 중간 인증서, 앱스토어 결제 서명용 인증서 */
const OID_INTERMEDIATE = '1.2.840.113635.100.6.2.1', OID_RECEIPT_SIGNING = '1.2.840.113635.100.6.11.1';

const bytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const fromUrl = (s: string) => bytes(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='));
const json = (part: string) => JSON.parse(new TextDecoder().decode(fromUrl(part)));
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

export async function verifyJws<T>(jws: string, rootSha256 = APPLE_ROOT_G3): Promise<T> {
  const parts = jws.split('.');
  if (parts.length !== 3) throw new Error('not a JWS');
  const header = json(parts[0]) as { alg?: string; x5c?: string[] };
  if (header.alg !== 'ES256' || header.x5c?.length !== 3) throw new Error('unexpected JWS header');
  const [leaf, middle, root] = header.x5c.map(c => new X509Certificate(bytes(c)));
  if (hex(await crypto.subtle.digest('SHA-256', root.rawData)) !== rootSha256) throw new Error('not signed by Apple');
  const payload = json(parts[1]);
  // 서명한 시각에 인증서가 유효했는지 봐요(오래된 결제 정보도 확인할 수 있게).
  const date = new Date(Number(payload.signedDate));
  if (Number.isNaN(date.getTime())) throw new Error('no signedDate');
  if (!await middle.verify({ publicKey: root, date }) || !await leaf.verify({ publicKey: middle, date })) throw new Error('bad certificate chain');
  if (!middle.getExtension(OID_INTERMEDIATE) || !leaf.getExtension(OID_RECEIPT_SIGNING)) throw new Error('wrong certificate purpose');
  const key = await leaf.publicKey.export({ name: 'ECDSA', namedCurve: 'P-256' }, ['verify']);
  const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, fromUrl(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw new Error('bad signature');
  return payload as T;
}

export type Transaction = { bundleId: string; productId: string; originalTransactionId: string; appAccountToken?: string; expiresDate?: number; revocationDate?: number; isUpgraded?: boolean; signedDate: number };
export type Renewal = { gracePeriodExpiresDate?: number };
export type Notification = { notificationType: string; data?: { bundleId?: string; signedTransactionInfo?: string; signedRenewalInfo?: string } };
export type SubscriptionRow = { active: boolean; plan: 'basic' | 'premium'; provider: 'apple'; current_period_end: string; original_transaction_id: string; signed_at: string };

export const BUNDLE_ID = 'com.throit.app';
/** App Store Connect에 만드는 구독 상품 ID → 요금제. src/lib/plans.ts와 같아야 해요. */
export const PRODUCTS: Record<string, 'basic' | 'premium'> = { 'com.throit.app.basic.monthly': 'basic', 'com.throit.app.premium.monthly': 'premium' };

/** 결제 정보를 구독 상태 한 줄로 바꿔요. 우리 상품이 아니거나, 업그레이드로 대체된 결제면 null. */
export function toRow(tx: Transaction, renewal?: Renewal): SubscriptionRow | null {
  const plan = PRODUCTS[tx.productId];
  if (tx.bundleId !== BUNDLE_ID || !plan || !tx.expiresDate || tx.isUpgraded) return null;
  const end = Math.max(tx.expiresDate, renewal?.gracePeriodExpiresDate || 0);
  return { active: !tx.revocationDate, plan, provider: 'apple', current_period_end: new Date(end).toISOString(), original_transaction_id: tx.originalTransactionId, signed_at: new Date(tx.signedDate).toISOString() };
}

type Saved = { active: boolean; current_period_end: string | null; original_transaction_id: string | null; signed_at: string | null };
/** 저장된 상태를 새 소식으로 바꿔도 되는지: 같은 구독이면 더 나중 소식만, 다른 구독이면 지금 구독이 끝났거나 새 것이 더 오래갈 때만. */
export function replaces(old: Saved | null, row: SubscriptionRow, now = Date.now()): boolean {
  if (!old) return true;
  if (old.original_transaction_id === row.original_transaction_id) return !old.signed_at || Date.parse(old.signed_at) <= Date.parse(row.signed_at);
  const running = old.active && (!old.current_period_end || Date.parse(old.current_period_end) > now);
  return !running || (row.active && !!old.current_period_end && Date.parse(row.current_period_end) > Date.parse(old.current_period_end));
}
