import type { AppData, LibrarySticker } from '../types';
export function stickerLibrary(data: AppData): LibrarySticker[] {
 if (data.stickers) return data.stickers;
 const defaults = ['✿','✳','♡','☾','★','✈','☁','❋'].map((text,i)=>({id:`default-${i}`,text}));
 const assets = [...new Set([...data.drafts,...data.published].flatMap(p=>p.elements.filter(e=>e.kind==='sticker'&&e.assetId).map(e=>e.assetId!)))];
 return [...defaults,...assets.map(assetId=>({id:assetId,assetId}))];
}
/** iOS가 ✳ ✈ ☁ 같은 기호를 컬러 이모지로 바꿔 그리지 않게, 화면에 그릴 때만 글자 모양 표시(U+FE0E)를 붙여요. 저장된 값은 그대로예요. */
export const asSymbol = (text: string) => text.replace(/[✿✳♡☾★✈☁❋](?![\uFE0E\uFE0F])/g, '$&\uFE0E');
