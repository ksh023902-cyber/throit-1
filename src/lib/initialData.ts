import type { AppData } from '../types';

/** 예전 버전이 기기에 저장해 둔 예시 필렛과 그 보관 기록을 지워요. 내 필렛은 그대로예요. */
export function withoutSamples(data: AppData): AppData {
  return { ...data, published: data.published.filter(p => p.diaryId !== 'community'), savedIds: data.savedIds.filter(id => !id.startsWith('seed-')) };
}

export function initialData(): AppData { return { version:1,profile:{id:'me',handle:'my.little.days',bio:'평범한 하루를, 조금 더 오래.'},diaries:[{id:'my-diary',title:'내 작은 날들',cover:'charcoal'},{id:'my-notes',title:'문득 떠오른 생각',cover:'linen'}],drafts:[],published:[],savedIds:[] }; }
