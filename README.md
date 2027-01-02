# throit — 모바일 웹 프로토타입

React + TypeScript + Vite. 흑백 앱 UI와 종이 질감의 다이어리 페이지.

## 실행

Node.js 24 이상에서:

```sh
npm ci
npm run dev
```

빌드: `npm run build`
도메인 테스트: `npm test`
브라우저 전체 흐름: `npm run test:e2e`

브라우저 테스트는 Playwright가 설치한 Chromium을 사용합니다. 처음 한 번 `npx playwright install chromium`을 실행하세요. 설치된 Google Chrome을 쓰고 싶다면 `CHROME_PATH` 환경 변수에 실행 파일 경로를 지정합니다.

```sh
# macOS 예시
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run test:e2e
```

GitHub Actions(`.github/workflows/e2e.yml`)에서 push와 pull request마다 도메인 테스트와 브라우저 테스트를 실행합니다.

## 구조

- `src/screens/Feed.tsx`: 세로 스냅 피드와 보관
- `src/screens/Search.tsx`: 제목·태그·본문·글 조각 검색, 관련도 정렬
- `src/screens/Bookshelf.tsx`: 다이어리 생성, 표지, 페이지 목록
- `src/screens/Editor.tsx`: 작성, 펜, 사진, 스티커, 드래그, 크기·회전, 50단계 되돌리기, 게시
- `src/screens/Profile.tsx`: 사진·아이디·소개 편집, 내 게시/보관 목록
- `src/components/PageCanvas.tsx`: 읽기·편집·썸네일 공통 페이지 렌더러
- `src/components/PenTray.tsx`: 펜 종류·색상·굵기 선반
- `src/lib/fonts.ts`: 예전에 쓴 글 조각을 보여줄 글꼴 16종(손글씨·붓/마커·고딕/명조/타자기, 모두 Google Fonts 무료 한글 글꼴)과 글꼴별 크기 보정. 페이지 제작 화면은 펜과 스티커만 써요.
- `src/lib/pens.ts`: 펜 5종(볼펜·만년필·붓펜·연필·형광펜), 기본 팔레트, 속도·필압에 따른 굵기 계산
- `src/components/PageViewer.tsx`: 공통 큰 페이지 뷰어
- `src/components/StickerOpener.tsx`: 글·사진·영상 공통 첨부 뷰어
- `src/lib/domain.ts`: 검색·추천·게시 스냅샷 로직
- `src/lib/initialData.ts`: 처음 여는 기기의 기본값. 예전 버전이 넣어 둔 예시 필렛은 앱을 열 때 지워요.
- `tests/fixtures/pages.ts`: 테스트에서만 쓰는 필렛 7장. 그림과 사진은 `public/images/seeds/`에 있고, 스티커 창의 기본 그림 스티커로도 쓰니 지우지 마세요.
- `src/screens/Settings.tsx`: 설정 화면(책장의 톱니바퀴). 계정(구글·애플·이메일 로그인·회원가입, 비밀번호 찾기, 로그아웃, 탈퇴)과 한국어·English 언어 전환
- `src/lib/auth.ts`, `src/lib/supabaseAuth.ts`, `src/lib/authConfig.ts`: 구글·애플·이메일 로그인과 회원가입(비밀번호 찾기 포함). Supabase Auth를 쓰고, 설정값이 없으면 로그인 버튼이 ‘아직 연결되지 않음’ 상태로 보이고 Supabase 코드는 불러오지 않습니다
- `src/lib/i18n.ts`: 화면 글 번역. 한국어 문장을 열쇠로 영어 사전에서 찾고, 고른 언어는 `localStorage`의 `throit-language`에 저장합니다. 새 한국어 문구를 넣으면 `t('...')`로 감싸고 영어 번역을 추가하세요(`npm test`가 빠진 번역을 잡습니다). 사용자가 쓴 글은 번역하지 않습니다.
- `src/lib/translate.ts`: 피드 자동 번역. 다른 사람이 쓴 필렛(제목·태그·글 조각·사진 설명·스티커 속 이야기)과 댓글을 보는 사람의 언어(브라우저 언어가 한국어·영어가 아니면 그 언어, 아니면 앱 언어)로 바꿔 보여 줘요. 기기에 Chrome 내장 AI 번역 모델이 있으면 그걸 쓰고, 없으면 Supabase translate 함수(공식 Google Cloud Translation)를 써요(아래 ‘자동 번역’ 참고). 원래 필렛은 바뀌지 않고, 문자 버튼으로 원문과 번역을 오가요. 한글처럼 글자만 봐도 같은 언어인 글은 번역 요청을 보내지 않아요.
- `src/lib/storage.ts`: IndexedDB 상태와 미디어 Blob 저장
- `src/lib/store.tsx`: 저장 큐, 오류 표시, 저장 재시도

## 저장과 게시

기록·프로필·보관 상태는 브라우저 IndexedDB `throit-v1`에 저장합니다. 사진과 영상은 별도 `media` 저장소에 Blob으로 보관합니다. 파일당 20MB 제한이 있습니다. 자료를 원격 서버에 업로드하지 않습니다.

초안(`drafts`)과 게시본(`published`)은 독립된 데이터입니다. ‘올리기’가 게시용 스냅샷을 생성하고, 다시 편집한 초안은 ‘다시 올리기’를 눌러야 게시 화면에 반영됩니다. 검색·피드·프로필의 올린 페이지는 게시본만 읽습니다. 올린 페이지는 현재 사용자의 authorId로, 보관한 페이지는 savedIds로 각각 필터링합니다.

보관 태그는 다음 피드 진입 또는 새로고침 때 추천 순서에 반영합니다. 현재 보고 있는 피드에서 보관을 눌러도 화면이 갑자기 바뀌지 않도록 방문 시점의 취향을 유지합니다.

이 버전은 기기 내 프로토타입입니다. 실제 사용자 간 게시/동기화나 계정 인증 백엔드는 없습니다. 브라우저 데이터를 지우면 기록도 지워집니다. 로컬 주소와 배포 주소는 서로 다른 저장소를 사용합니다.

## 좋아요·댓글·팔로우

다른 사람과 함께 쓰는 데이터는 Supabase에 있어요. 표와 보안 규칙(RLS)은 `supabase/social.sql`이고, Supabase SQL Editor에서 한 번 실행하면 돼요.

- 로그인한 동안 내 프로필과 올린 필렛을 서버에 올려요(`src/lib/social.ts`의 `syncMine`). 사진·스티커는 `media` 저장소에 올리고 그 주소로 바꿔 넣어요. 숨긴 필렛은 다른 사람에게 보이지 않아요.
- 피드·검색·프로필은 이 기기 필렛과 서버의 다른 사람 필렛을 합쳐 보여줘요.
- 좋아요·댓글·팔로우는 로그인해야 쓸 수 있고, 로그인하지 않았으면 로그인 창이 떠요.
- 서버에 올리지 못한 필렛이 있으면 위쪽에 알림 줄과 ‘다시 시도’가 떠요. 인터넷이 돌아오거나 앱으로 돌아올 때, 30초마다 저절로 다시 올려요.
- 표가 아직 없으면 숫자는 0으로 보이고 피드에는 내 필렛만 보여요.
- 테스트에서는 `window.__throitSocial`로 가짜 서버를 넣어요(`tests/e2e/social.spec.ts`).

## 시안과 소재

기존 앱 화면 시안 파일/링크는 이번 작업에 제공되지 않았습니다. 요청된 하단 탭, 책장 표지와 하단 편집 도구를 기준으로 구성했습니다. 기존 `throit` 폴더의 다이어리 이미지를 샘플 페이지에 사용했습니다. 정확한 이전 시안과의 일치 여부는 미검증입니다.

## 검증 범위

`tests/e2e/journey.spec.ts`에서 작성 → 올리기 → 검색 → 보관 → 새로고침 → 프로필 다시 열기, 초안 노출 방지, 게시본 독립성, 펜·되돌리기·드래그, 스티커의 글/사진/영상 첨부 복원, 프로필 사진·아이디 저장, 태그 추천, 모바일·데스크톱 가로 넘침을 확인합니다.

## 이미지 스티커 배경 제거

U²-Net 작은 모델(`public/models/u2netp.onnx`, 4.5MB, Apache-2.0)을 앱에 넣어 두고 `onnxruntime-web`(MIT)으로 기기 안에서 피사체를 찾아요(`src/lib/sticker.ts`). 외부 CDN에서 받는 것이 없고 사진은 서버로 보내지 않아요. 예전에 쓰던 `@imgly/background-removal`(AGPL)은 뺐어요. 테스트는 `window.__throitRemoveBackground`로 모델 대신 가짜를 넣어요.

## 로그인(구글·애플·이메일) 연결

이메일·비밀번호 가입은 Supabase에서 기본으로 켜져 있어 따로 할 일이 없습니다. 가입하면 확인 메일이 가고, 링크를 누르면 가입이 끝납니다. Supabase 기본 메일 발송은 시간당 보낼 수 있는 수가 적어서, 사용자가 많아지면 Authentication → Emails → SMTP Settings에 메일 서비스를 연결하세요. 비밀번호 찾기 메일의 링크로 들어오면 새 비밀번호 창이 뜹니다(`src/components/PasswordRecoveryModal.tsx`).

로그인은 Supabase Auth(무료 요금제로 충분)를 씁니다. GitHub Pages에는 서버가 없어서 로그인 처리를 Supabase가 맡습니다. 버튼을 누르면 구글·애플 화면으로 넘어갔다가 사이트로 돌아옵니다.

1. [Supabase](https://supabase.com/dashboard)에서 새 프로젝트를 만듭니다.
2. Authentication → URL Configuration에서 Site URL을 `https://throit.com`으로, Redirect URLs에 `https://throit.com/**`, `https://www.throit.com/**`를 추가합니다(로컬 개발은 `http://127.0.0.1:5173/**`도).
3. Google: [Google Cloud 콘솔](https://console.cloud.google.com/apis/credentials)에서 OAuth 동의 화면을 만들고, ‘OAuth 클라이언트 ID’(웹 애플리케이션)를 만듭니다. 승인된 JavaScript 원본은 `https://throit.com`, `https://www.throit.com`, 승인된 리디렉션 URI는 `https://<프로젝트ID>.supabase.co/auth/v1/callback`입니다. 받은 클라이언트 ID와 보안 비밀을 Supabase Authentication → Sign In / Providers → Google에 넣고 켭니다(보안 비밀은 Supabase에만 넣고 저장소에는 넣지 않습니다).
   **로그인 창에 `throit.com` 표시하기**: 위 방식은 구글이 Supabase 주소로 돌려보내서 로그인 창에 `supabase.co`가 보여요. `src/lib/googleAuth.ts`는 구글에서 곧바로 throit으로 돌아와 ID 토큰을 Supabase에 넘겨요(무료, 같은 구글 계정은 같은 사용자로 이어져요). 구글 설정이 끝나기 전에는 꺼져 있어요.
   - 웹: 위 웹 클라이언트의 승인된 리디렉션 URI에 `https://throit.com/`을 **추가**하고(기존 `supabase.co` 주소는 지우지 않아요. 이미 설치된 앱이 써요), `GOOGLE_WEB_READY`를 `true`로 바꿔요. 켜기 전에는 브라우저 localStorage에 `throit-google-direct`=`1`을 넣어 확인해요.
   - iOS: 구글 콘솔에서 iOS용 OAuth 클라이언트 ID(번들 ID `com.throit.app`)를 만들고, Supabase Google 설정의 Client IDs에서 웹 ID 뒤에 쉼표로 이어 넣어요. 그다음 `GOOGLE_IOS_CLIENT_ID`를 채우고, 뒤집은 ID(`com.googleusercontent.apps.…`)를 `Info.plist`의 `CFBundleURLSchemes`에 추가해 새로 빌드해요.
4. GitHub 저장소 Settings → Secrets and variables → Actions → **Variables** 탭에 아래 두 값을 넣고, Actions에서 ‘Deploy to GitHub Pages’를 다시 실행합니다(공개용 값입니다. `service_role`/secret 키는 절대 넣지 마세요).
   - `SUPABASE_URL` = Project URL (예: `https://abcd1234.supabase.co`)
   - `SUPABASE_ANON_KEY` = anon public 키 또는 publishable 키
5. 회원 탈퇴를 쓰려면 Supabase SQL Editor에서 아래를 한 번 실행합니다.

   ```sql
   create or replace function public.delete_user() returns void
   language sql security definer set search_path = '' as $$
     delete from auth.users where id = auth.uid();
   $$;
   revoke execute on function public.delete_user() from public, anon;
   grant execute on function public.delete_user() to authenticated;
   ```
6. **Apple** 로그인은 Apple Developer Program(유료, 연 99달러) 가입이 필요합니다. Services ID와 Sign in with Apple 키(.p8)를 만들고, 반환 URL에 `https://<프로젝트ID>.supabase.co/auth/v1/callback`을 넣은 뒤 Supabase의 Apple 제공자에 Services ID와 비밀 키를 넣습니다.

가입할 때 고른 언어와 국가는 계정의 `user_metadata`에 `language`, `country`로 저장돼요(`src/lib/region.ts`). 로그인 탭에서 구글·애플로 처음 가입하면 로그인 직후 창(`src/components/AccountSetup.tsx`)에서 받아요. 로그인 방식과 상관없이 구글·애플 계정에 `language`가 없으면 떠요. 메일 템플릿에서는 `{{ .Data.language }}`, `{{ .Data.country }}`로 읽어요. 나라별 인원은 Supabase SQL Editor에서 봐요: `select raw_user_meta_data->>'country' as country, raw_user_meta_data->>'language' as language, count(*) from auth.users group by 1, 2 order by 3 desc;`

로컬 개발에서는 `.env.local`에 `VITE_SUPABASE_URL=...`, `VITE_SUPABASE_ANON_KEY=...`를 넣으면 됩니다. 테스트는 `window.__throitAuth`로 가짜 로그인 서비스를 넣어 확인합니다(`tests/e2e/account.spec.ts`).

## iOS 앱 (App Store)

`ios/`는 Capacitor 9로 만든 Xcode 프로젝트예요. 웹 빌드(`dist`)를 앱 안에 넣어 띄워요. 번들 ID는 `com.throit.app`(`capacitor.config.ts`, Xcode에서 바꿀 수 있어요).

Mac에서(Node.js 24 이상, Xcode 26 이상):

```sh
npm ci
# .env.local 에 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY 를 넣어야 앱에서도 로그인돼요
npm run ios        # 빌드 → ios/App/App/public 으로 복사 → Xcode 열기
```

Xcode에서 App 타깃 → Signing & Capabilities → Team을 고른 뒤(Sign in with Apple 권한은 `ios/App/App/App.entitlements`에 들어 있어요) Product → Archive → Distribute App으로 올려요.

- 앱 안 구글·애플 로그인은 iOS 시스템 로그인 창(`ios/App/App/AuthSessionPlugin.swift`)으로 열고 `com.throit.app://auth-callback`으로 돌아와요(`src/lib/native.ts`). Supabase Authentication → URL Configuration → Redirect URLs에 `com.throit.app://auth-callback`을 추가하세요.
- 가입 확인·비밀번호 재설정 메일 링크는 앱 안에서는 `https://throit.com/`으로 가요.
- 카메라·사진·마이크 권한 문구와 URL 스킴은 `ios/App/App/Info.plist`에 있어요.

## 신고·차단, 약관

- 필렛 보기·댓글·다른 사람 프로필의 깃발 버튼으로 신고(스팸·부적절한 내용·괴롭힘·기타)하고 글쓴이를 차단해요. 신고한 필렛·댓글과 차단한 사람의 필렛·댓글은 바로 안 보여요.
- 표는 `supabase/social.sql`의 `reports`, `blocks`예요. 신고는 Supabase Table Editor → `reports`에서 확인하고(App Store 규정상 24시간 안에), 지운 뒤 `status`를 `removed`로 바꿔요.
- **신고 알림**: 새 신고가 있으면 support@throit.com으로 메일이 가요(5분마다 확인, 30분에 한 통까지). 받는 곳을 바꾸거나 더하려면 비밀 값 `REPORT_ALERT_TO`에 주소를 쉼표로 이어 적어요. 처음 한 번만 켜요.
  1. Resend에서 발송 전용 키를 만들어 Supabase → Edge Functions → Secrets에 `RESEND_API_KEY`로 넣어요. 키는 저장소에 적지 않아요.
  2. `npx supabase functions deploy report-alert --no-verify-jwt --project-ref <프로젝트ID>`
  3. SQL Editor에서 `supabase/report-alert.sql`을 실행해요.
- 올릴 수 없는 표현은 `src/lib/moderation.ts`(앱)와 `supabase/moderation.sql`(서버)에 같은 목록으로 있어요. 고칠 때는 둘 다 고치고 SQL을 다시 실행해요.
- 내가 올린 필렛은 편집 화면이나 크게 보기의 휴지통 버튼으로 지워요. 서버의 필렛, 사진, 댓글, 좋아요도 함께 지워져요.
- 고객지원 페이지(App Store 지원 주소)는 `public/support.html`(https://throit.com/support.html)이에요.
- 개인정보처리방침 `public/privacy.html`, 이용약관 `public/terms.html`(https://throit.com/privacy.html, /terms.html). 연락처는 `src/lib/legal.ts`와 두 페이지의 `support@throit.com`이에요.

## 구독 (베이직·프리미엄)

| | 무료 | 베이직 | 프리미엄 |
| --- | --- | --- | --- |
| 피드 배너 광고 | 있음 | 없음 | 없음 |
| 댓글·게시물 월 한도 | 각 3개 | 각 3개 | 없음 |
| 서버 저장·기기 간 동기화 | 없음 | 없음 | 있음 |

- 결제는 애플 인앱결제(`src/lib/purchases.ts`, `@capgo/native-purchases`)이고 iOS 앱 안에서만 돼요. 서버 함수 `supabase/functions/apple-subscription`이 애플 서명을 확인해 `subscriptions` 표에 적고, 갱신·해지·환불도 애플이 이 함수로 알려줘요.
- **가격**은 베이직 월 1,000원, 프리미엄 월 4,900원이에요. 실제 결제 가격은 App Store Connect에서 정해요. 앱은 거기서 받은 현지 가격을 보여주고, 가격을 받지 못했을 때와 웹에서는 `src/lib/plans.ts`의 `listPrices`를 보여줘요. 가격을 바꾸면 둘 다 고쳐요.
- **월 한도**는 `plan_limits` 표의 숫자예요(무료·베이직은 댓글 3개, 게시물 3개로 시작, null이면 무제한). 앱을 다시 올리지 않고 SQL로 바꿔요: `update public.plan_limits set comments_per_month = 30, posts_per_month = 10 where plan in ('free', 'basic');`
- 달은 한국 시간으로 1일에 바뀌고, 지운 댓글·게시물도 센 채로 남아요. 이미 올린 필렛을 고쳐 올리는 건 세지 않아요.
- 테스트: `npm test`(서명 확인), `npm run test:sql`(한도·권한, Postgres 필요), `tests/e2e/subscription.spec.ts`(화면).

### 첫 출시 전에 할 일

`<프로젝트ID>`는 Supabase 주소 `https://<프로젝트ID>.supabase.co`의 앞부분이에요.

1. App Store Connect → 비즈니스: 유료 앱 계약, 세금, 은행 정보를 등록해요. 처리에 며칠 걸릴 수 있고, 끝나기 전에는 상품과 가격이 앱에 안 나와요.
2. App Store Connect → 앱 → 구독: 그룹 하나(`throit`)에 1개월 상품 두 개를 만들어요. 등급은 프리미엄이 1, 베이직이 2예요. 상품 ID는 `com.throit.app.premium.monthly`, `com.throit.app.basic.monthly`(`src/lib/plans.ts`). 가격(프리미엄 4,900원, 베이직 1,000원), 한국어·영어 이름, 심사용 구독 창 캡처를 넣어요.
3. AdMob(완료): throit 앱과 `feed-banner` 배너를 만들어 `ios/App/App/Info.plist`(앱 ID)와 `src/lib/ads.ts`(배너 ID)에 넣었어요. AdMob 홈에 나오는 계정 승인 안내는 직접 마쳐 주세요. TestFlight 등으로 직접 확인할 빌드는 `VITE_ADMOB_TEST=1 npm run ios`로 만들어 구글 테스트 광고를 띄우고, 심사에 낼 빌드는 `npm run ios`로 만들어요. 광고 동의가 필요한 지역(유럽 등)에서는 광고가 안 떠요.
4. Supabase SQL Editor에서 `supabase/subscriptions.sql`을 실행해요(`social.sql` 다음). 이때부터 웹에서도 월 한도가 적용돼요. 이어서 `supabase/moderation.sql`도 실행해요(부적절한 표현 막기).
5. 서버 함수: `npx supabase functions deploy apple-subscription --project-ref <프로젝트ID>`
6. App Store Connect → 앱 정보 → App Store 서버 알림(버전 2)의 프로덕션·샌드박스 URL에 `https://<프로젝트ID>.supabase.co/functions/v1/apple-subscription`을 넣어요.
7. `npm ci` → `VITE_ADMOB_TEST=1 npm run ios`로 새로 빌드해 TestFlight에 올리고 결제, 복원, 베이직 → 프리미엄 변경, 광고를 확인해요.
8. 심사: 버전 페이지에서 두 구독을 함께 골라 제출해요. 앱 설명에 이용약관 주소(https://throit.com/terms.html)를 넣고, 개인정보 라벨에 광고 데이터와 구매 내역을 더해요.
9. 출시 뒤: `src/lib/plans.ts`의 `APP_STORE_URL`을 채우면 웹의 구독 버튼이 App Store로 이어져요. AdMob에서 앱을 스토어 등록정보와 연결해요(연결하고 앱 검토가 끝나야 광고가 제대로 나와요). `public/app-ads.txt`가 확인되려면 App Store의 마케팅 URL이 `https://throit.com`이어야 해요.

## 자동 번역 (Google Cloud Translation)

다른 사람 필렛·댓글 번역은 기기에 Chrome 내장 번역이 있으면 그걸 쓰고, 없으면 Supabase Edge Function `translate`(`supabase/functions/translate/index.ts`)가 공식 Google Cloud Translation API로 번역해요. API 키는 Supabase 비밀 값에만 있어요. 함수가 없으면 번역하지 않고 원문을 보여줘요.

1. [Google Cloud 콘솔](https://console.cloud.google.com/)에서 결제 계정을 연결하고 Cloud Translation API를 켠 뒤, API 키를 만들어 'Cloud Translation API'만 쓰도록 제한하세요. 매달 50만 자까지 무료, 그 뒤로 100만 자당 20달러예요. Quotas에서 하루 사용량 한도를 걸어 두세요.
2. Mac 터미널에서(Supabase CLI):
   ```sh
   npx supabase login
   npx supabase link --project-ref <프로젝트ID>
   npx supabase secrets set GOOGLE_TRANSLATE_API_KEY=<API 키>
   npx supabase functions deploy translate --no-verify-jwt
   ```
   2026-12-30 확인: `translate` 함수는 이미 올라가 있고 `GOOGLE_TRANSLATE_API_KEY`만 비어 있어요(함수가 503 'not configured'를 돌려줘요). 키를 넣는 `secrets set` 한 줄만 하면 돼요.
