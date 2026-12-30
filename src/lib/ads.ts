/** 무료 사용자 피드 아래의 AdMob 배너. iOS 앱에서만 떠요. 추적 없는(맞춤형이 아닌) 광고만 요청해요. */
import { useEffect } from 'react';
import { isNative } from './native';

export type AdsAdapter = { show: (bottom: number, onHeight: (h: number) => void) => Promise<void>; hide: () => Promise<void> };
declare global { interface Window { __throitAds?: AdsAdapter } }
/** AdMob의 throit 앱 → feed-banner. 앱 ID는 ios/App/App/Info.plist에 있어요. */
const adId = 'ca-app-pub-8822740966905315/1648979075';
/** 직접 확인할 때는 VITE_ADMOB_TEST=1로 구글 테스트 광고를 띄워요. 내 광고를 내가 누르면 AdMob 계정이 정지될 수 있어요. */
const isTesting = import.meta.env.VITE_ADMOB_TEST === '1';

let adapter: Promise<AdsAdapter | null> | null = null;
/** 테스트에서는 window.__throitAds로 가짜 광고를 넣을 수 있어요. */
const load = () => adapter ||= (async () => window.__throitAds ? window.__throitAds : isNative() ? createAds() : null)().catch(() => null);

async function createAds(): Promise<AdsAdapter | null> {
  const { AdMob, AdmobConsentStatus, BannerAdPluginEvents, BannerAdPosition, BannerAdSize, MaxAdContentRating } = await import('@capacitor-community/admob');
  // 광고 동의를 받아야 하는 지역(유럽 등)에서는 광고를 띄우지 않아요.
  // 확인하지 못하면(AdMob에 동의 메시지가 없을 때 등) 한국 시간대에서만 띄워요.
  const free = await AdMob.requestConsentInfo().then(c => c.status === AdmobConsentStatus.NOT_REQUIRED, () => Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Seoul');
  if (!free) return null;
  await AdMob.initialize({ maxAdContentRating: MaxAdContentRating.General });
  let report = (_: number) => {};
  await AdMob.addListener(BannerAdPluginEvents.SizeChanged, s => report(s.height));
  return {
    show: (margin, onHeight) => { report = onHeight; return AdMob.showBanner({ adId, isTesting, adSize: BannerAdSize.ADAPTIVE_BANNER, position: BannerAdPosition.BOTTOM_CENTER, margin, npa: true }); },
    hide: () => AdMob.removeBanner(),
  };
}

// 켜고 끄는 순서가 뒤바뀌지 않게 한 줄로 세워요.
let queue: Promise<void> = Promise.resolve();
const run = (job: (a: AdsAdapter) => Promise<void>) => { queue = queue.then(async () => { const a = await load(); if (a) await job(a); }).catch(() => { /* 광고가 없으면 그냥 비워요 */ }); };
const setHeight = (h: number) => document.documentElement.style.setProperty('--ad-h', `${h}px`);

/** on인 동안 하단 메뉴 바로 위에 배너를 띄우고, 배너만큼 화면 아래를 비워요(--ad-h). */
export function useBanner(on: boolean) {
  useEffect(() => {
    if (!on) return;
    let live = true;
    run(async a => {
      if (!live) return;
      // 메뉴는 늘 화면 맨 아래에 있어서 높이만 재요. 위치로 재면 키보드가 떠 있을 때 배너가 화면 가운데로 올라가요.
      const nav = document.querySelector<HTMLElement>('.bottom-nav'), safe = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sab')) || 0;
      await a.show(nav ? Math.round(nav.offsetHeight - safe) : 0, h => { if (live) setHeight(h); });
    });
    return () => { live = false; setHeight(0); run(a => a.hide()); };
  }, [on]);
}
