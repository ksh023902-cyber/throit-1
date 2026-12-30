import type { AppData } from '../types';
import { DEFAULT_HANDLE } from './handles.ts';

export const defaultBio = '...';
const oldDefaultBio = '평범한 하루를, 조금 더 오래.';

/** 예전 버전이 기기에 저장해 둔 예시 필렛과 그 보관 기록을 지워요. 내 필렛은 그대로예요. 고치지 않은 예전 기본 소개는 새 기본 소개로 바꿔요. */
export function withoutSamples(data: AppData): AppData {
  return { ...data, profile: data.profile.bio === oldDefaultBio ? { ...data.profile, bio: defaultBio } : data.profile, published: data.published.filter(p => p.diaryId !== 'community'), savedIds: data.savedIds.filter(id => !id.startsWith('seed-')) };
}

export function initialData(): AppData { return { version:1,profile:{id:'me',handle:DEFAULT_HANDLE,bio:defaultBio},diaries:[{id:'my-diary',title:'내 작은 날들',cover:'charcoal'},{id:'my-notes',title:'문득 떠오른 생각',cover:'linen'}],drafts:[],published:[],savedIds:[] }; }
