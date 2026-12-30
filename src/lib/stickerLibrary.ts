import type { AppData, LibrarySticker } from '../types';
const BASE = import.meta.env?.BASE_URL ?? '/';
/** 처음부터 스티커 창에 있는 그림 스티커. 파일은 public/images/seeds에 있어요. */
const pictures = ['ticket-stub.svg', 'star-gold.svg', 'photo-latte.jpg', 'tape-clear.svg', 'photo-cake.jpg', 'bear.svg', 'strawberry.svg', 'stamp-card.svg', 'paper-strip.svg', 'worry-jar.svg', 'photo-strip.jpg', 'place-stamp.svg', 'ferry-ticket.svg', 'tangerine.svg', 'tape-lace.svg', 'pressed-flower.svg', 'record-sleeve.svg', 'index-tabs.svg', 'pie-clock.svg', 'coffee-doodle.svg'].map(name => `${BASE}images/seeds/${name}`);
export function stickerLibrary(data: AppData): LibrarySticker[] {
 if (data.stickers) return data.stickers;
 const defaults = ['✿','✳','♡','☾','★','✈','☁','❋'].map((text,i)=>({id:`default-${i}`,text}));
 const assets = [...new Set([...[...data.drafts,...data.published].flatMap(p=>p.elements.filter(e=>e.kind==='sticker'&&e.assetId).map(e=>e.assetId!)),...pictures])];
 return [...defaults,...assets.map(assetId=>({id:assetId,assetId}))];
}
/** iOS가 ✳ ✈ ☁ 같은 기호를 컬러 이모지로 바꿔 그리지 않게, 화면에 그릴 때만 글자 모양 표시(U+FE0E)를 붙여요. 저장된 값은 그대로예요. */
export const asSymbol = (text: string) => text.replace(/[✿✳♡☾★✈☁❋](?![\uFE0E\uFE0F])/g, '$&\uFE0E');
