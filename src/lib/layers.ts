import type { DiaryPage, PageElement } from '../types';

export type LayerMove = 'front' | 'forward' | 'backward' | 'back';

/** 맨 뒤에 놓인 글은 제목처럼 크게 보여요 (styles.css의 .lead: 8.6cqw, 나머지 글은 6.5cqw). */
export const isLead = (page: Pick<DiaryPage, 'body' | 'elements'>, id: string) => !page.body && page.elements[0]?.id === id && page.elements[0].kind === 'text';
const LEAD = 8.6 / 6.5;

/**
 * 조각의 앞뒤 순서를 바꿔요. 배열의 뒤쪽일수록 앞에 보여요.
 * 한 칸 이동은 눈에 보이게 바뀌도록 실제로 겹친 다음 조각을 건너뛰어요.
 */
export function moveLayer(page: DiaryPage, id: string, move: LayerMove, overlaps: (other: string) => boolean = () => true): PageElement[] {
  const list = page.elements, from = list.findIndex(e => e.id === id), end = list.length - 1;
  if (from < 0) return list;
  let to = move === 'front' ? end : 0;
  if (move === 'forward') { to = list.findIndex((e, i) => i > from && overlaps(e.id)); if (to < 0) to = Math.min(end, from + 1); }
  if (move === 'backward') { to = from - 1; while (to >= 0 && !overlaps(list[to].id)) to--; if (to < 0) to = Math.max(0, from - 1); }
  if (to === from) return list;
  const next = list.filter(e => e.id !== id);
  next.splice(to, 0, list[from]);
  // 순서만 바꿨는데 글자 크기가 달라지지 않게 맞춰요.
  return next.map(e => {
    const was = isLead(page, e.id), now = isLead({ body: page.body, elements: next }, e.id);
    return was === now ? e : { ...e, scale: +((e.scale || 1) * (was ? LEAD : 1 / LEAD)).toFixed(4) };
  });
}
