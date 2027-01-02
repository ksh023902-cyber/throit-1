/** 요금제와 App Store Connect 구독 상품 ID. 앱에서 보이는 가격은 App Store에서, 월 한도는 서버(plan_limits)에서 받아요. */
export type PaidPlan = 'basic' | 'premium';
export type Plan = 'free' | PaidPlan;
export const products: Record<PaidPlan, string> = { basic: 'com.throit.app.basic.monthly', premium: 'com.throit.app.premium.monthly' };
/** 한국 App Store 판매 가격. 웹이거나 App Store에서 가격을 받지 못했을 때 보여줘요. App Store Connect에서 가격을 바꾸면 같이 고쳐요. */
export const listPrices: Record<PaidPlan, string> = { basic: '₩1,000', premium: '₩4,900' };
/** 앱 페이지 주소. 웹에서는 결제할 수 없어서 여기로 보내요. 앱이 나오면 채워요(비어 있으면 웹에서 구독 버튼을 숨겨요). */
export const APP_STORE_URL = '';
