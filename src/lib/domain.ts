import type { AppData, DiaryPage } from '../types';
export const uid = () => crypto.randomUUID();
export const normalize = (s: string) => s.normalize('NFKC').toLocaleLowerCase().replace(/#/g, '').trim();
export const tagsFrom = (s: string) => [...new Set(s.split(/[\s,#]+/).map(normalize).filter(Boolean))].slice(0, 8);
export function searchPages(pages: DiaryPage[], query: string) {
 const terms = normalize(query).split(/\s+/).filter(Boolean);
 if (!terms.length) return [];
 return pages.map(page => {
  const title = normalize(page.title), tags = page.tags.map(normalize), body = normalize(page.body + ' ' + page.elements.map(e => e.text || '').join(' '));
  let score = 0;
  for (const term of terms) { const hit = (title === term ? 20 : title.includes(term) ? 9 : 0) + (tags.includes(term) ? 12 : tags.some(t => t.includes(term)) ? 6 : 0) + (body.includes(term) ? 3 : 0); if (!hit) return { page, score: 0 }; score += hit; }
  return { page, score };
 }).filter(p => p.score > 0).sort((a,b) => b.score-a.score || (b.page.publishedAt || '').localeCompare(a.page.publishedAt || '')).map(p => p.page);
}
export function recommendPages(pages: DiaryPage[], savedIds: string[]) {
 const weights = new Map<string, number>();
 pages.filter(p => savedIds.includes(p.id)).forEach(p => p.tags.forEach(t => weights.set(normalize(t), (weights.get(normalize(t)) || 0) + 1)));
 const score = (p: DiaryPage) => p.tags.reduce((n,t) => n+(weights.get(normalize(t)) || 0), 0);
 return [...pages].sort((a,b) => Number(savedIds.includes(a.id))-Number(savedIds.includes(b.id)) || score(b)-score(a));
}
export function publishPage(data: AppData, page: DiaryPage): AppData {
 if (!page.title.trim()) throw new Error('필렛 제목을 적어주세요.');
 const snapshot = structuredClone({ ...page, publishedAt: new Date().toISOString() });
 return { ...data, drafts: data.drafts.map(p => p.id === page.id ? page : p), published: [snapshot, ...data.published.filter(p => p.id !== page.id)] };
}
/** 내가 올린 필렛을 책장과 피드에서 모두 빼요. 내 것이 아니면 그대로예요. */
export function deletePage(data: AppData, id: string): AppData {
 if (!data.published.some(p => p.id === id && p.authorId === data.profile.id)) return data;
 const keep = (x: string) => x !== id;
 return { ...data, drafts: data.drafts.filter(p => keep(p.id)), published: data.published.filter(p => keep(p.id)), hiddenIds: (data.hiddenIds || []).filter(keep), savedIds: data.savedIds.filter(keep) };
}
export function newPage(diaryId: string, authorId: string): DiaryPage { return { id: uid(), diaryId, authorId, title: '', body: '', tags: [], theme: 'white', elements: [], strokes: [], createdAt: new Date().toISOString() }; }
/** 책장 배치: 내가 쓴 필렛의 순서와 숨길 필렛. */
export type ShelfLayout = { pageOrder: string[]; hiddenPageIds: string[] };
export const byOrder = <T extends { id: string }>(items: T[], order: string[]) => { const rank = new Map(order.map((id, i) => [id, i])); return items.map((item, i) => ({ item, i })).sort((a, b) => (rank.get(a.item.id) ?? order.length + a.i) - (rank.get(b.item.id) ?? order.length + b.i)).map(x => x.item); };
export function arrangeShelf(data: AppData, layout: ShelfLayout): AppData {
 const mine = new Set([...data.drafts.map(p => p.id), ...data.published.filter(p => p.authorId === data.profile.id).map(p => p.id)]);
 return { ...data, drafts: byOrder(data.drafts, layout.pageOrder), hiddenIds: [...new Set([...(data.hiddenIds || []).filter(id => !mine.has(id)), ...layout.hiddenPageIds.filter(id => mine.has(id))])] };
}
/** 책장에 보이는 필렛 (숨긴 필렛은 빠져요). */
export const visiblePages = (data: AppData) => { const hidden = new Set(data.hiddenIds || []); return data.drafts.filter(p => !hidden.has(p.id)); };
/** 필렛이 쓰는 사진·영상 id(배경, 사진·스티커, 첨부)를 모두 모아요. */
export const pageAssetIds = (page: DiaryPage) => [...new Set([page.backgroundAssetId, ...page.elements.flatMap(e => [e.assetId, e.attachment?.assetId])].filter((x): x is string => !!x))];
/** 사진·영상 id를 바꾼 복사본을 만들어요(이 기기 id → 누구나 볼 수 있는 주소). */
export function withAssets(page: DiaryPage, map: Record<string, string>): DiaryPage {
 const m = (id?: string) => id && map[id] ? map[id] : id;
 return { ...page, backgroundAssetId: m(page.backgroundAssetId), elements: page.elements.map(e => ({ ...e, assetId: m(e.assetId), ...(e.attachment ? { attachment: { ...e.attachment, assetId: m(e.attachment.assetId) } } : {}) })) };
}
/** 주소(/images/…, 웹 배포의 ./images/…, https://…)는 그대로 쓰고, 나머지는 이 기기에 저장한 사진·영상의 id예요. */
export const isMediaUrl = (id?: string) => !!id && /^(\.?\/|https?:|data:|blob:)/.test(id);
