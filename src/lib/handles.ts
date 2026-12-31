/** 기본 아이디: 순한 낱말 두 개와 숫자를 무작위로 붙여요. 모든 짝이 금지 표현에 걸리지 않는지 domain.test.ts가 확인해요. */
export const DEFAULT_HANDLE = 'my.little.days';
export const HANDLE_PATTERN = '[A-Za-z0-9_.가-힣]+', HANDLE_MAX = 24;
export const HANDLE_WORDS = {
  ko: [['조용한', '포근한', '느긋한', '반짝이는', '다정한', '산뜻한', '고요한', '말랑한', '푸른', '맑은', '따뜻한', '싱그러운'], ['달빛', '종이', '구름', '고래', '단풍', '조약돌', '참새', '등불', '수달', '여우비', '새벽', '돌담', '은하수', '책갈피']],
  en: [['quiet', 'tiny', 'sunny', 'mellow', 'gentle', 'cozy', 'paper', 'misty', 'lucky', 'calm', 'bright', 'breezy'], ['moon', 'page', 'cloud', 'fern', 'pebble', 'otter', 'river', 'maple', 'lantern', 'sparrow', 'meadow', 'comet', 'acorn', 'harbor']],
} as const;
/** 그사이 다른 사람이 같은 아이디를 정해서 서버의 고유 인덱스(profiles_handle_unique)가 거절했어요. */
export const isTakenError = (e: unknown) => (e as { code?: string })?.code === '23505';
const pick = <T,>(list: readonly T[]): T => list[crypto.getRandomValues(new Uint32Array(1))[0] % list.length];
/** 욕설이나 혐오로 읽히는 숫자는 빼요. */
const numbers = Array.from({ length: 900 }, (_, i) => String(i + 100)).filter(n => !/18|69|88|420|666/.test(n));

/** 서로 다른 아이디 후보. 한국어 앱이면 한글과 영문을 섞고, 아니면 영문만 써요. */
export function randomHandles(count: number, lang: string): string[] {
  const out = new Set<string>();
  while (out.size < count) {
    const korean = lang === 'ko' && pick([true, false]), [a, b] = HANDLE_WORDS[korean ? 'ko' : 'en'];
    out.add(korean ? pick(a) + pick(b) + pick(numbers) : [pick(a), pick(b)].join(pick(['.', '_'])) + pick(numbers));
  }
  return [...out];
}
