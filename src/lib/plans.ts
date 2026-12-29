/** 요금제와 App Store Connect 구독 상품 ID. 가격은 App Store에서, 월 한도는 서버(plan_limits)에서 받아요. */
export type PaidPlan = 'basic' | 'premium';
export type Plan = 'free' | PaidPlan;
export const products: Record<PaidPlan, string> = { basic: 'com.throit.app.basic.monthly', premium: 'com.throit.app.premium.monthly' };
/** 앱 페이지 주소. 웹에서는 결제할 수 없어서 여기로 보내요. 앱이 나오면 채워요(비어 있으면 웹에서 구독 버튼을 숨겨요). */
export const APP_STORE_URL = '';
