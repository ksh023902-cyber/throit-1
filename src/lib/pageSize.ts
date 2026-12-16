import type { DiaryPage, PageSize } from '../types';
/** 페이지 비율. w:h. 정하지 않은 페이지는 3:4예요. */
export const pageSizes: { id: PageSize; w: number; h: number }[] = [
  { id: '1:1', w: 1, h: 1 },
  { id: '4:5', w: 4, h: 5 },
  { id: '3:4', w: 3, h: 4 },
  { id: '2:3', w: 2, h: 3 },
  { id: '9:16', w: 9, h: 16 },
];
export const sizeOf = (page: Pick<DiaryPage, 'size'>) => pageSizes.find(s => s.id === page.size) ?? pageSizes[2];
/** 세로÷가로. */
export const heightRatio = (page: Pick<DiaryPage, 'size'>) => { const s = sizeOf(page); return s.h / s.w; };
const r2 = (n: number) => +n.toFixed(2);
/** 페이지 비율을 바꿔요. 가로는 그대로 두고 세로만 늘이거나 줄여서, 붙인 것과 그린 획이 찌그러지지 않고 제자리에 있어요. */
export function resizePage(page: DiaryPage, size: PageSize): DiaryPage {
  const from = heightRatio(page), to = heightRatio({ size });
  if (from === to) return { ...page, size };
  const k = from / to;
  return {
    ...page, size,
    elements: page.elements.map(e => ({ ...e, y: r2(e.y * k) })),
    strokes: page.strokes.map(s => ({ ...s, points: s.points.map(([x, y]) => [x, r2(y * k)] as [number, number]) })),
  };
}
