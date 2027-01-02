/** 신고 알림 메일. 신고한 사람이나 신고된 글은 메일에 넣지 않아요. */
export type DueReport = { id: string; kind: string; reason: string };
/** 받는 주소: 쉼표로 여러 개를 적을 수 있고, 비어 있으면 고객지원 주소예요. */
export const recipients = (value?: string) => { const list = (value || '').split(',').map(x => x.trim()).filter(Boolean); return list.length ? list : ['support@throit.com']; };
const KIND: Record<string, string> = { post: '필렛', comment: '댓글', user: '사용자' };
const REASON: Record<string, string> = { spam: '스팸', inappropriate: '부적절한 내용', harassment: '괴롭힘·혐오', other: '기타' };
export function alertMail(reports: DueReport[], dashboard: string) {
  const counts = new Map<string, number>();
  for (const r of reports) { const k = `${KIND[r.kind] || r.kind} · ${REASON[r.reason] || r.reason}`; counts.set(k, (counts.get(k) || 0) + 1); }
  return {
    subject: `[throit] 새 신고 ${reports.length}건`,
    text: [`새 신고 ${reports.length}건`, '', ...[...counts].map(([k, n]) => `- ${k}: ${n}건`), '', `확인: ${dashboard}`].join('\n'),
  };
}
type Deps = { claim: () => Promise<DueReport[]>; finish: (ids: string[]) => Promise<void>; send: (m: { subject: string; text: string }) => Promise<void>; dashboard: string };
/** 메일이 나간 뒤에만 '알림'으로 적어요. 실패하면 오류를 던지고, 다음 차례에 다시 보내요. */
export async function runAlert(d: Deps): Promise<number> {
  const reports = await d.claim(); if (!reports.length) return 0;
  await d.send(alertMail(reports, d.dashboard));
  await d.finish(reports.map(r => r.id));
  return reports.length;
}
