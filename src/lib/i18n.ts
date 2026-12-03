/** 앱 화면에 보이는 글을 한국어·영어로 바꿔요. 한국어 문장이 그대로 열쇠이고, 영어일 때만 아래 사전에서 찾아요. */
export type Lang = 'ko' | 'en';
export const languages: { id: Lang; label: string }[] = [{ id: 'ko', label: '한국어' }, { id: 'en', label: 'English' }];
const KEY = 'throit-language';

export const en: Record<string, string> = {
  // 공통·하단 메뉴
  'throit — 하루를 펼치다': 'throit — unfold your day', 'throit 피드 홈': 'throit feed home', '검색 열기': 'Open search', '다시 저장': 'Save again', '하단 메뉴': 'Bottom menu', '피드': 'Feed', '책장': 'Bookshelf', '닫기': 'Close', '취소': 'Cancel', '완료': 'Done', '적용 중…': 'Applying…', '저장 중…': 'Saving…', '저장하기': 'Save', '되돌리기': 'Undo', '모두 지우기': 'Clear all', '다시 시도': 'Try again', '수정': 'Edit', '추가': 'Add', '편집': 'Edit',
  // 설정
  '설정': 'Settings', '설정 열기': 'Open settings', '언어': 'Language', '앱에 보이는 글의 언어를 골라요. 이 기기에만 저장돼요.': 'Choose the language for the app. It is saved on this device only.', '뒤로': 'Back',
  // 계정·로그인
  '계정': 'Account', '로그인': 'Log in', '회원가입': 'Sign up', '가입한 Google이나 Apple 계정으로 로그인해요.': 'Log in with the Google or Apple account you signed up with.', '비밀번호를 따로 만들 필요 없이 Google이나 Apple 계정으로 바로 가입해요.': 'Sign up with your Google or Apple account. No new password needed.', '{provider}로 로그인': 'Log in with {provider}', '{provider}로 가입하기': 'Sign up with {provider}', '로그인 중…': 'Signing in…', '로그인 서비스가 아직 연결되지 않았어요. 연결되면 바로 쓸 수 있어요.': 'Sign-in is not connected yet. You can use it as soon as it is.', '{provider}로 로그인됨': 'Signed in with {provider}', '계정 사진': 'Account photo', '이름 없는 계정': 'Unnamed account', '로그아웃': 'Log out', '회원 탈퇴': 'Delete account', '계정을 지우면 되돌릴 수 없어요. 이 기기에 저장된 필렛은 그대로 남아요.': 'Deleting your account cannot be undone. Fillets saved on this device stay as they are.', '탈퇴하기': 'Delete account', '탈퇴하는 중…': 'Deleting…',
  '가입을 완료했어요. 환영해요!': 'You are signed up. Welcome!', '이미 가입된 계정이라 로그인했어요.': 'You already have an account, so we logged you in.', '로그인했어요.': 'Logged in.', '로그아웃했어요.': 'Logged out.', '로그아웃하지 못했어요. 다시 시도해주세요.': 'Could not log out. Please try again.', '탈퇴했어요. 그동안 고마웠어요.': 'Your account was deleted. Thank you for being here.',
  '로그인 서비스가 아직 연결되지 않았어요.': 'Sign-in is not connected yet.', 'Apple 로그인이 아직 준비되지 않았어요.': 'Apple sign-in is not ready yet.', 'Google 로그인이 아직 준비되지 않았어요.': 'Google sign-in is not ready yet.', '이 주소에서는 아직 로그인을 쓸 수 없어요. 로그인 서비스 설정에 이 주소를 추가해야 해요.': 'Sign-in is not allowed on this address yet. It needs to be added in the sign-in service settings.', '같은 이메일로 다른 방법을 써서 가입한 계정이 있어요. 처음 가입한 방법으로 로그인해주세요.': 'An account with this email already uses another sign-in method. Please log in the way you first signed up.', '인터넷 연결을 확인하고 다시 시도해주세요.': 'Check your internet connection and try again.', '보안을 위해 다시 로그인한 뒤 탈퇴해주세요.': 'For security, please log in again and then delete your account.', '로그인하지 못했어요. 잠시 후 다시 시도해주세요.': 'Could not log in. Please try again in a moment.', '지금은 탈퇴를 처리할 수 없어요. 잠시 후 다시 시도해주세요.': 'Your account cannot be deleted right now. Please try again in a moment.',
  // 작성자 프로필
  '작성자 프로필 사진': 'Author profile photo', '@{handle} 프로필': '@{handle} profile', '올린 필렛 {n}개': '{n} posted fillets', '아직 올린 필렛이 없어요.': 'No posted fillets yet.', '{name} 프로필 보기': 'View {name} profile',
  // 배경 조절
  '배경을 적용하지 못했어요. 다시 시도해주세요.': 'Could not apply the background. Please try again.', '배경 조절': 'Adjust background', '배경 위치와 크기 조절': 'Adjust background position and size', '배경 미리보기': 'Background preview', '이미지를 열지 못했어요.': 'Could not open the image.',
  // 페이지
  '필렛 사진': 'Fillet photo', '사진 불러오는 중': 'Loading photo', '이미지 스티커': 'Image sticker', '스티커 불러오는 중': 'Loading sticker', '{title} 크게 보기': 'View {title} larger', '필렛 배경': 'Fillet background', '{kind} 선택: {text}': 'Select {kind}: {text}', '글': 'Text', '사진': 'Photo', '스티커': 'Sticker', '영상': 'Video', '{kind} 크기 조절': 'Resize {kind}', '{kind} 각도 조절': 'Rotate {kind}', '스티커 속 이야기 바꾸기': 'Change the story in the sticker', '스티커 속 이야기 넣기': 'Add a story to the sticker', '스티커 속 이야기': 'Story in the sticker', '스티커 열기: {name}': 'Open sticker: {name}', '제목 없는 필렛': 'Untitled fillet', '보관됨': 'Saved', '보관하기': 'Save',
  // 펜
  '펜 설정': 'Pen settings', '펜 종류': 'Pen type', '펜 색상': 'Pen color', '색 직접 고르기': 'Pick a custom color', '펜 굵기': 'Pen thickness',
  '볼펜': 'Ballpoint', '굵기가 일정한 펜': 'A pen with even thickness', '만년필': 'Fountain pen', '천천히 그으면 굵고, 빨리 그으면 가늘어져요': 'Thick when slow, thin when fast', '붓펜': 'Brush pen', '끝이 뾰족하게 빠지는 붓 느낌': 'A brush feel with pointed ends', '연필': 'Pencil', '얇고 반투명해서 겹치면 진해져요': 'Thin and translucent, darker where it overlaps', '형광펜': 'Highlighter', '투명하게 글씨 위에 칠할 수 있어요': 'Paint over writing transparently',
  '가늘게': 'Fine', '보통': 'Medium', '굵게': 'Bold',
  '먹색': 'Ink black', '회색': 'Gray', '남색': 'Navy', '하늘색': 'Sky blue', '초록': 'Green', '겨자색': 'Mustard', '주황': 'Orange', '빨강': 'Red', '분홍': 'Pink', '보라': 'Purple',
  // 글꼴
  '손글씨': 'Handwriting', '붓·마커': 'Brush & marker', '반듯한 글씨': 'Neat type',
  '나눔손글씨 펜': 'Nanum Pen', '개구': 'Gaegu', '하이멜로디': 'Hi Melody', '감자꽃': 'Gamja Flower', '푸어스토리': 'Poor Story', '싱글데이': 'Single Day', '큐트': 'Cute Font', '연성': 'Yeon Sung', '나눔손글씨 붓': 'Nanum Brush', '동해독도': 'East Sea Dokdo', '주아': 'Jua', '고딕': 'Gothic', '고운돋움': 'Gowun Dodum', '명조': 'Myeongjo', '고운바탕': 'Gowun Batang', '타자기': 'Typewriter',
  // 프로필 편집
  '프로필 편집': 'Edit profile', '프로필 사진 미리보기': 'Profile photo preview', '프로필 사진 변경': 'Change profile photo', '아이디': 'Username', '프로필 아이디': 'Profile username', '한글, 영문, 숫자, 마침표와 밑줄을 사용할 수 있어요.': 'You can use Korean, English letters, numbers, periods and underscores.', '한 줄 소개': 'Bio', '필렛 배치': 'Fillet layout', '위아래 화살표로 책장에 놓일 순서를 바꾸고, 눈 모양으로 숨겨요. 숨긴 필렛은 피드에도 보이지 않아요.': 'Use the up and down arrows to reorder your bookshelf, and the eye to hide. Hidden fillets do not appear in the feed either.', '숨김 · ': 'Hidden · ', '게시함': 'Posted', '초안': 'Draft', '{title} 앞으로': 'Move {title} forward', '{title} 뒤로': 'Move {title} back', '{title} 보이기': 'Show {title}', '{title} 숨기기': 'Hide {title}', '아직 쓴 필렛이 없어요.': 'No fillets written yet.', '책장의 ‘위치 옮기기’에서는 필렛을 끌어서 옮길 수 있어요.': 'On the bookshelf, use “Move” to drag fillets into place.', '위치 옮기기': 'Move', '내 필렛': 'My fillets', '손잡이를 끌어 원하는 자리에 놓거나, 화살표로 한 칸씩 옮겨요.': 'Drag a handle to where you want it, or use the arrows to move one spot at a time.', '{title} 끌어서 옮기기': 'Drag {title} to move', '필렛 위치를 저장했어요.': 'Fillet order saved.', '숨긴 필렛 보기 ({n})': 'View hidden fillets ({n})', '보관함 열기 ({n})': 'Open saved fillets ({n})', '숨긴 필렛': 'Hidden fillets', '숨긴 필렛은 책장과 피드에 보이지 않아요.': 'Hidden fillets do not appear on your bookshelf or in the feed.', '{title} 열기': 'Open {title}', '다시 보이기': 'Show again', '숨긴 필렛이 없어요.': 'No hidden fillets.', '필렛을 다시 보이게 했어요.': 'Fillet is visible again.', '사진 저장 중…': 'Saving photo…',
  // 스티커 그리기·목록
  '그림을 변환하지 못했어요.': 'Could not convert the drawing.', '먼저 스티커를 그려주세요.': 'Draw a sticker first.', '스티커를 저장하지 못했어요.': 'Could not save the sticker.', '스티커 그리기': 'Draw a sticker', '스티커 그림판': 'Sticker drawing pad', '여기에 그려보세요': 'Draw here', '그림 되돌리기': 'Undo drawing', '그림 모두 지우기': 'Clear drawing', '스티커로 저장': 'Save as sticker', '이미지': 'Image', '{name} 스티커 추가': 'Add {name} sticker', '저장된 이미지 스티커': 'Saved image sticker', '{name} 스티커 삭제': 'Delete {name} sticker', '스티커에 연결된 사진': 'Photo linked to the sticker',
  // 파일·저장 오류
  '이미지 파일을 선택해주세요.': 'Please choose an image file.', '20MB 이하의 파일을 선택해주세요.': 'Please choose a file of 20MB or less.', '이미지 준비 중…': 'Preparing image…', '배경 제거 중…': 'Removing background…', '배경 제거 모델 준비 중…': 'Preparing background removal…', '피사체를 찾지 못했어요. 다른 이미지를 선택해주세요.': 'Could not find a subject. Please choose another image.', '이미지를 변환하지 못했어요.': 'Could not convert the image.', '사진 또는 영상 파일을 선택해주세요.': 'Please choose a photo or video file.', '저장 공간이 부족해요. 오래된 사진이나 영상을 지운 뒤 다시 시도해주세요.': 'Not enough storage. Delete old photos or videos and try again.', '읽을 수 없는 이미지예요. 다른 사진을 선택해주세요.': 'This image cannot be read. Please choose another photo.', '읽을 수 없는 이미지예요. 다른 이미지를 선택해주세요.': 'This image cannot be read. Please choose another image.', '기기 저장소를 열지 못했어요. 브라우저의 저장소 설정을 확인해주세요.': 'Could not open device storage. Please check your browser storage settings.', '저장하지 못했어요. 저장 공간을 확보한 뒤 다시 저장해주세요. 현재 화면의 내용은 유지됩니다.': 'Could not save. Free up storage and save again. What is on screen is kept.',
  // 알림
  '필렛을 올렸어요. 피드와 프로필에서 만나요.': 'Fillet posted. Find it in the feed and on your profile.', '필렛을 다시 공개했어요.': 'Fillet is visible again.', '필렛을 숨겼어요.': 'Fillet hidden.', '보관을 해제했어요.': 'Removed from saved.', '필렛을 보관했어요.': 'Fillet saved.', '프로필과 책장 배치를 저장했어요.': 'Profile and bookshelf layout saved.', '프로필을 저장했어요.': 'Profile saved.', '새 필렛 작성을 취소했어요.': 'New fillet discarded.',
  // 책장
  '내 작은 날들': 'My little days', '새 필렛': 'New fillet', '책장 메뉴': 'Bookshelf menu', '새 필렛 쓰기': 'Write a new fillet', '내 프로필 사진': 'My profile photo', '필렛': 'Fillets', '게시': 'Posted', '보관한 필렛 보기 ({n})': 'View saved fillets ({n})', '보관': 'Saved', '필렛 추가': 'Add fillet', '필렛 쓰기': 'Write fillet', '게시한 필렛 · 편집': 'Posted · Edit', '나만의 초안': 'Private draft', '모든 필렛을 숨겼어요': 'All fillets are hidden', '아직 쓴 필렛이 없어요': 'No fillets written yet', '첫 필렛 쓰기': 'Write your first fillet', '보관한 필렛': 'Saved fillets', '피드에서 마음에 닿은 필렛을 보관해 보세요.': 'Save fillets that touch you in the feed.',
  // 편집기
  '지금 연결된 영상': 'Currently linked video', '지금 연결된 사진': 'Currently linked photo', '배경을 제거하지 못했어요. 연결을 확인하고 다시 시도해주세요.': 'Could not remove the background. Check your connection and try again.', '필렛 제목을 적어주세요.': 'Please add a fillet title.', '올리기를 완료하지 못했어요. 저장 공간을 확인해주세요.': 'Could not post. Please check your storage.', '새 필렛 작성 취소': 'Discard new fillet', '작성 취소': 'Discard writing', '지금까지 쓴 내용은 저장되지 않고 이 필렛이 사라져요.': 'What you wrote will not be saved and this fillet will be removed.', '계속 쓰기': 'Keep writing', '지우고 나가기': 'Discard and leave', '편집 도구': 'Editing tools', '배치': 'Arrange', '글쓰기': 'Write', '펜': 'Pen', '배경': 'Background', '올리기': 'Post', '이미지 업로드': 'Upload image', '흰 도화지로 변경': 'Switch to plain white paper', '글 수정': 'Edit text', '글 조각 내용': 'Text content', '글꼴': 'Font', '이 글 지우기': 'Delete this text', '이미지로 스티커 만들기': 'Make a sticker from an image', '직접 그려서 만들기': 'Draw your own', '스티커 수정 완료': 'Finish editing stickers', '스티커 수정': 'Edit stickers', '선택한 조각': 'Selected piece', '글 조각': 'Text', '크기': 'Size', '조각 크기': 'Piece size', '기울기': 'Tilt', '조각 기울기': 'Piece tilt', '연결 수정': 'Edit link', '이야기 연결': 'Link a story', '선택한 조각 삭제': 'Delete selected piece', '{kind} 삭제': 'Delete {kind}', '삭제': 'Delete', '필렛 제목': 'Fillet title', '태그': 'Tags', '올리는 중…': 'Posting…', '스티커 이미지 파일': 'Sticker image file', '배경 이미지 파일': 'Background image file', '연결할 파일': 'File to link', '스티커에 이야기 연결': 'Link a story to the sticker', '연결할 글': 'Text to link', '이 스티커에 담아둘 이야기': 'A story to keep in this sticker', '연결하기': 'Link', '다른 영상으로 바꾸기': 'Replace with another video', '다른 사진으로 바꾸기': 'Replace with another photo', '영상 고르기': 'Choose a video', '사진 고르기': 'Choose a photo', '20MB 이하 영상을 넣을 수 있어요.': 'You can add videos up to 20MB.', '큰 사진은 저장 공간을 아끼도록 알맞게 줄여서 넣어요.': 'Large photos are resized to save storage.', '이 기기 브라우저에 저장돼요.': 'It is stored in this device’s browser.', '연결 해제': 'Unlink',
  // 피드·검색
  '추천 필렛 목록': 'Recommended fillets', '보관 취소': 'Unsave', '마음에 닿았다면, 보관': 'If it touched you, save it', '이전 필렛': 'Previous fillet', '다음 필렛': 'Next fillet', '아직 올라온 필렛이 없어요.': 'No fillets posted yet.', '피드로': 'To feed', '검색': 'Search', '제목, 태그, 본문 검색': 'Search titles, tags and text', '제목, 태그, 마음에 남은 문장': 'Title, tag, a line that stayed with you', '검색어 지우기': 'Clear search', '기록 {n}개': '{n} entries', '관련도순': 'By relevance', '검색 결과 없음': 'No results',
};

function stored(): Lang { try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'ko'; } catch { return 'ko'; } }
let current: Lang = stored();
const listeners = new Set<(l: Lang) => void>();

export const getLang = () => current;
export function setLang(lang: Lang) {
  current = lang;
  try { localStorage.setItem(KEY, lang); } catch { /* 저장이 막혀도 이번 화면에는 바로 적용돼요 */ }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  listeners.forEach(f => f(lang));
}
export function onLangChange(f: (l: Lang) => void) { listeners.add(f); return () => { listeners.delete(f); }; }

/** 한국어 문장을 지금 언어로 바꿔요. {n}처럼 중괄호로 감싼 자리는 vars 값으로 채워요. */
export function t(ko: string, vars?: Record<string, string | number>): string {
  const text = current === 'en' ? en[ko] ?? ko : ko;
  return vars ? text.replace(/\{(\w+)\}/g, (m, k) => k in vars ? String(vars[k]) : m) : text;
}
