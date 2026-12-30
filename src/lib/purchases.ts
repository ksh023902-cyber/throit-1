/** 애플 인앱결제. iOS 앱 안에서만 돼요. 결제가 끝나면 애플이 서명한 정보(JWS)를 서버에 보내 확인받아요. */
import { getAuthState } from './auth';
import { isNative } from './native';
import { products, type PaidPlan } from './plans';
import { redeem, subscriptionsOn } from './subscription';

type Owned = { jws: string; account: string };
export type StoreAdapter = {
  /** 요금제별 현지 가격(예: ₩1,000) */
  prices: () => Promise<Partial<Record<PaidPlan, string>>>;
  /** 결제한 정보. 사용자가 취소했거나 승인을 기다리는 중이면 null */
  buy: (productId: string, account: string) => Promise<Owned | null>;
  /** 지금 이 Apple 계정에서 유효한 구독 */
  owned: (askApple: boolean) => Promise<Owned[]>;
  onUpdate: (cb: () => void) => void;
  manage: () => Promise<void>;
};
declare global { interface Window { __throitStore?: StoreAdapter } }

export const canPurchase = () => !!(typeof window !== 'undefined' && window.__throitStore) || isNative();
let adapter: Promise<StoreAdapter> | null = null;
/** 테스트에서는 window.__throitStore로 가짜 스토어를 넣을 수 있어요. */
const load = () => adapter ||= window.__throitStore ? Promise.resolve(window.__throitStore) : createStore();

async function createStore(): Promise<StoreAdapter> {
  const { NativePurchases, PURCHASE_TYPE } = await import('@capgo/native-purchases');
  const ids = Object.values(products);
  const toOwned = (t: { jwsRepresentation?: string; appAccountToken?: string | null }): Owned[] => t.jwsRepresentation ? [{ jws: t.jwsRepresentation, account: t.appAccountToken?.toLowerCase() || '' }] : [];
  return {
    prices: async () => {
      const { products: list } = await NativePurchases.getProducts({ productIdentifiers: ids, productType: PURCHASE_TYPE.SUBS });
      return Object.fromEntries((Object.keys(products) as PaidPlan[]).flatMap(plan => { const p = list.find(x => x.identifier === products[plan]); return p ? [[plan, p.priceString]] : []; }));
    },
    buy: async (productIdentifier, appAccountToken) => {
      try { return toOwned(await NativePurchases.purchaseProduct({ productIdentifier, productType: PURCHASE_TYPE.SUBS, appAccountToken }))[0] || null; }
      catch (e) { if (/cancel|pending/i.test((e as Error).message || '')) return null; throw e; }
    },
    owned: async askApple => {
      if (askApple) await NativePurchases.restorePurchases();
      const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.SUBS, onlyCurrentEntitlements: true });
      return purchases.filter(p => ids.includes(p.productIdentifier)).flatMap(toOwned);
    },
    onUpdate: cb => { void NativePurchases.addListener('transactionUpdated', cb); },
    manage: () => NativePurchases.manageSubscriptions(),
  };
}

export const loadPrices = async () => (await load()).prices();
export const manageSubscription = async () => (await load()).manage();
/** 결제하고 서버 확인까지 끝나면 'ok'. */
export async function buyPlan(plan: PaidPlan, uid: string) {
  const got = await (await load()).buy(products[plan], uid);
  return got ? redeem([got.jws]) : 'cancelled' as const;
}
export async function restorePlan() {
  const list = await (await load()).owned(true);
  return list.length ? redeem(list.map(o => o.jws)) : 'none' as const;
}
/** 이 계정으로 결제한 구독이 있으면 서버에 다시 알려요(결제 직후 인터넷이 끊겼거나, 갱신 소식이 늦을 때). */
async function reportOwned() {
  const uid = getAuthState().user?.uid; if (!uid) return;
  const mine = (await (await load()).owned(false)).filter(o => o.account === uid.toLowerCase());
  if (mine.length) await redeem(mine.map(o => o.jws));
}
let watching = false;
export async function watchPurchases() {
  if (!subscriptionsOn() || !canPurchase()) return;
  const report = () => { void reportOwned().catch(() => { /* 다음에 앱을 열 때 다시 해요 */ }); };
  if (!watching) { watching = true; (await load()).onUpdate(report); }
  report();
}
