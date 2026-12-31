import test from 'node:test';
import assert from 'node:assert/strict';
import { initialData, withoutSamples } from '../src/lib/initialData.ts';
import { stickerLibrary } from '../src/lib/stickerLibrary.ts';
import { samplePages } from './fixtures/pages.ts';
const withPosts=()=>({...initialData(),published:structuredClone(samplePages)});
import { newPage, publishPage, recommendPages, searchPages, tagsFrom } from '../src/lib/domain.ts';
test('publish creates an independent snapshot, drafts stay out of discovery',()=>{const d=initialData(),p=newPage('my-diary','me');p.title='오직 나의 초안';p.body='숨겨진 기록';d.drafts.push(p);assert.equal(searchPages(d.published,'숨겨진').length,0);const posted=publishPage(d,p);p.body='바뀐 초안';assert.equal(searchPages(posted.published,'숨겨진').length,1);assert.equal(searchPages(posted.published,'바뀐').length,0);assert.equal(posted.published.filter(x=>x.authorId==='me').length,1);assert.equal(publishPage(posted,p).published.filter(x=>x.id===p.id).length,1);});
test('rank recommendations by shared saved tags, with saved entries last',()=>{const d=withPosts();assert.equal(recommendPages(d.published,['post-movie'])[0].id,'post-music');assert.equal(recommendPages(d.published,['post-movie']).at(-1)?.id,'post-movie');});
test('search title, tags, body and text elements; require all query terms',()=>{const d=withPosts();assert.equal(searchPages(d.published,'#소설')[0].id,'post-novel');assert.equal(searchPages(d.published,'해안도로')[0].id,'post-travel');assert.equal(searchPages(d.published,'충분해')[0].id,'post-worry');assert.equal(searchPages(d.published,'작은 오븐')[0].id,'post-cafe');assert.equal(searchPages(d.published,'소설 해안도로').length,0);assert.deepEqual(tagsFrom('#일상, 일상 #밤'),['일상','밤']);});
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fontOf, googleFontsUrl, textFonts } from '../src/lib/fonts.ts';
test('text fonts: unknown or missing fonts fall back to the pen handwriting, and every font is loaded by the stylesheet',()=>{assert.equal(fontOf(undefined).family,'Nanum Pen Script');assert.equal(fontOf('없는 글꼴').id,'pen');assert.ok(textFonts.length>=12);assert.equal(new Set(textFonts.map(f=>f.id)).size,textFonts.length);const css=readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');assert.ok(css.includes(`@import url('${googleFontsUrl()}')`));});
test('the default bio is ..., and only an unedited old default is replaced',()=>{const d=initialData(),bio=(b:string)=>withoutSamples({...d,profile:{...d.profile,bio:b}}).profile.bio;assert.equal(d.profile.bio,'...');assert.equal(bio('평범한 하루를, 조금 더 오래.'),'...');assert.equal(bio('내 소개'),'내 소개');assert.equal(bio(''),'');});
test('a new feed has no sample pages, and samples saved by older versions are removed without losing my pages or the picture stickers',()=>{const fresh=initialData();assert.deepEqual(fresh.published,[]);const old={...initialData(),published:samplePages.map(p=>({...p,id:p.id.replace('post-','seed-'),diaryId:'community'}))};const mine=publishPage(old,{...newPage('my-diary','me'),title:'내 필렛'});mine.savedIds=['seed-movie','someone-post'];const next=withoutSamples(mine);assert.deepEqual(next.published.map(p=>p.title),['내 필렛']);assert.deepEqual(next.savedIds,['someone-post']);assert.deepEqual(next.drafts,mine.drafts);
 assert.deepEqual(stickerLibrary(fresh),stickerLibrary(old));assert.equal(stickerLibrary(fresh).length,28);});
import { arrangeShelf, visiblePages } from '../src/lib/domain.ts';
test('profile edit reorders my pages and hides them from the bookshelf without touching other people\'s hidden pages',()=>{const d=initialData();const a={...newPage('my-diary','me'),title:'첫째'},b={...newPage('my-diary','me'),title:'둘째'},c={...newPage('my-notes','me'),title:'메모'};d.drafts.push(a,b,c);d.hiddenIds=['someone-else'];
 const next=arrangeShelf(d,{pageOrder:[b.id,c.id,a.id],hiddenPageIds:[a.id,'post-movie']});
 assert.deepEqual(next.drafts.map(x=>x.title),['둘째','메모','첫째']);assert.deepEqual(next.hiddenIds,['someone-else',a.id]);assert.deepEqual(visiblePages(next).map(x=>x.title),['둘째','메모']);
 const back=arrangeShelf(next,{pageOrder:[],hiddenPageIds:[]});assert.deepEqual(back.drafts.map(x=>x.title),['둘째','메모','첫째']);assert.deepEqual(back.hiddenIds,['someone-else']);assert.equal(visiblePages(back).length,3);});
import { readdirSync } from 'node:fs';
import { en, t, setLang } from '../src/lib/i18n.ts';
test('every Korean UI string has an English translation, and t() fills placeholders',()=>{
 const root=new URL('../src/',import.meta.url),skip=/initialData\.ts$|domain\.ts$|i18n\.ts$|moderation\.ts$|handles\.ts$/,missing:string[]=[];
 const walk=(dir:URL):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(new URL(`${e.name}/`,dir)):/\.tsx?$/.test(e.name)?[fileURLToPath(new URL(e.name,dir))]:[]);
 for(const file of walk(root).filter(f=>!skip.test(f)))for(let line of readFileSync(file,'utf8').split('\n')){
  if(/^\s*(\/\*\*|\*|\/\/)/.test(line))continue;
  line=line.replace(/\/\*.*?\*\//g,'').replace(/pattern="[^"]*"/g,'').replace(/\['일상'[^\]]*\]/g,'');
  for(const [tok] of line.matchAll(/\/\*.*?\*\/|`[^`]*`|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|>[^<>{}'"`]*[가-힣][^<>{}'"`]*(?=[<{])/g)){
   if(!/[가-힣]/.test(tok)||tok.startsWith('/*'))continue;
   if(tok.startsWith("'")){const key=tok.slice(1,-1).replace(/\\'/g,"'");if(!(key in en)&&key!=='한국어')missing.push(key);}
   else missing.push(`untranslated ${tok}`);
  }
 }
 assert.deepEqual(missing,[]);
 assert.equal(t('올린 필렛 {n}개',{n:3}),'올린 필렛 3개');setLang('en');assert.equal(t('올린 필렛 {n}개',{n:3}),'3 posted fillets');assert.equal(t('피드'),'Feed');setLang('ko');assert.equal(t('피드'),'피드');
});
import { pageAssetIds, withAssets } from '../src/lib/domain.ts';
test('sharing a page swaps on-device photo ids for public addresses without touching the original',()=>{const p={...newPage('d','me'),backgroundAssetId:'bg',elements:[{id:'a',kind:'photo' as const,x:0,y:0,width:1,rotation:0,assetId:'ph'},{id:'b',kind:'sticker' as const,x:0,y:0,width:1,rotation:0,text:'✿',attachment:{kind:'video' as const,assetId:'vd'}},{id:'c',kind:'photo' as const,x:0,y:0,width:1,rotation:0,assetId:'/images/x.png'}]};
 assert.deepEqual(pageAssetIds(p),['bg','ph','vd','/images/x.png']);
 const s=withAssets(p,{bg:'https://x/bg',ph:'https://x/ph',vd:'https://x/vd'});
 assert.equal(s.backgroundAssetId,'https://x/bg');assert.equal(s.elements[0].assetId,'https://x/ph');assert.equal(s.elements[1].attachment?.assetId,'https://x/vd');assert.equal(s.elements[2].assetId,'/images/x.png');assert.equal(p.elements[0].assetId,'ph');});
import { localRecords, mergeRemote, pendingPush, stampChanges } from '../src/lib/syncMerge.ts';
test('sync: changes get stamped, deletes leave a record, and the newer side wins when merging',()=>{
 const a0=initialData();const p={...newPage('my-diary','me'),title:'첫 필렛'};
 const a1=stampChanges(a0,{...a0,drafts:[p]},'2026-01-01T00:00:01.000Z');
 assert.equal(a1.drafts[0].updatedAt,'2026-01-01T00:00:01.000Z');assert.equal(a1.metaUpdatedAt,'2026-01-01T00:00:01.000Z');
 const push=pendingPush(a1,{});assert.deepEqual(push.records.map(r=>r.key),[`d:${p.id}`]);assert.ok(push.state);
 // 다른 기기: 아무것도 없는 상태에서 받으면 필렛과 순서가 들어와요
 const b=mergeRemote(initialData(),{records:push.records,state:push.state});assert.ok(b.changed);assert.equal(b.data.drafts[0].title,'첫 필렛');
 assert.equal(b.data.published.filter(x=>x.authorId==='me').length,0);
 // 이 기기에서 더 나중에 고친 게 있으면 서버의 예전 것으로 덮지 않아요
 const a2=stampChanges(a1,{...a1,drafts:[{...a1.drafts[0],title:'고친 필렛'}]},'2026-01-01T00:00:05.000Z');
 assert.equal(mergeRemote(a2,{records:push.records,state:null}).changed,false);
 // 다른 기기에서 지운 게 더 나중이면 이 기기에서도 지워요
 const del=mergeRemote(a2,{records:[{key:`d:${p.id}`,page:null,updatedAt:'2026-01-01T00:00:09.000Z'}],state:null});assert.equal(del.data.drafts.length,0);
 const a3=stampChanges(a2,{...a2,drafts:[]},'2026-01-01T00:00:10.000Z');assert.ok(localRecords(a3).some(r=>r.key===`d:${p.id}`&&r.page===null));
 // 올린 필렛도 같이 맞춰요
 const posted=stampChanges(a1,publishPage(a1,a1.drafts[0]),'2026-01-01T00:00:03.000Z');assert.ok(pendingPush(posted,{}).records.some(r=>r.key===`p:${p.id}`));
 const c=mergeRemote(initialData(),{records:pendingPush(posted,{}).records,state:null});assert.equal(c.data.published[0].id,p.id);assert.equal(c.data.published[0].authorId,'me');
});
import { eraseStrokes, eraserSizes } from '../src/lib/eraser.ts';
test('eraser cuts only the part it passes over, splitting a stroke in two and leaving far strokes untouched',()=>{let n=0;const id=()=>`e${n++}`;const line={id:'a',points:[[10,50],[90,50]] as [number,number][],color:'#000',size:.5};const far={id:'b',points:[[10,10],[90,10]] as [number,number][],color:'#000',size:.5};
 const out=eraseStrokes([line,far],[[50,45],[50,55]],2.5,id);assert.equal(out.length,3);assert.equal(out[2],far);const [left,right]=out;assert.ok(left.points.at(-1)![0]<48&&left.points.at(-1)![0]>46);assert.ok(right.points[0][0]>52&&right.points[0][0]<54);
 assert.deepEqual(eraseStrokes([line],[[10,50],[90,50]],2.5,id),[]);assert.equal(eraseStrokes([line],[[50,80]],2.5,id)[0],line);
 const wide=eraseStrokes([{...line,widths:[1,1]}],[[50,50]],eraserSizes.at(-1)!.radius,id);assert.equal(wide.length,2);assert.equal(wide[0].widths!.length,wide[0].points.length);assert.ok(wide[1].points[0][0]-wide[0].points.at(-1)![0]>17);});
import { cleanPaper, detectPaper, warpPaper, type Quad } from '../src/lib/scan.ts';
test('scanner finds a tilted sheet of paper on a dark desk and flattens it',()=>{
 const W=200,H=160,data=new Uint8ClampedArray(W*H*4),paper:Quad=[[.22,.15],[.8,.2],[.75,.88],[.15,.8]];
 const inside=(x:number,y:number)=>paper.every((a,i)=>{const b=paper[(i+1)%4];return (b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0])>=0;});
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const o=(y*W+x)*4,on=inside(x/(W-1),y/(H-1)),v=on?(x%17===0?90:225):45+(x*y)%20;data[o]=v;data[o+1]=v-(on?6:0);data[o+2]=v-(on?14:0);data[o+3]=255;}
 const q=detectPaper({data,width:W,height:H});assert.ok(q);q!.forEach((p,i)=>{assert.ok(Math.abs(p[0]-paper[i][0])<.03&&Math.abs(p[1]-paper[i][1])<.03,`corner ${i}: ${p}`);});
 const out=warpPaper({data,width:W,height:H},q!,60,80);let dark=0;for(let i=0;i<60*80;i++)if(out[i*4]<120)dark++;assert.ok(dark<60*80*.2);assert.ok(out[(40*60+30)*4]>200);
 const plain=new Uint8ClampedArray(400).fill(0).map((_,i)=>[235,230,218,255][i%4]);cleanPaper(plain);assert.ok(plain[0]>240&&plain[2]>240);const flat=new Uint8ClampedArray(W*H*4).fill(128);assert.equal(detectPaper({data:flat,width:W,height:H}),null);
});
import { coverPoint, subjectMask } from '../src/lib/scan.ts';
test('long-press lift keeps only the subject under the finger, mapped through the page crop',()=>{
 assert.deepEqual(coverPoint(.5,.5,300,400),[.5,.5]);const [u]=coverPoint(0,.5,800,400);assert.ok(Math.abs(u-.3125)<1e-9);
 const W=40,H=20,a=new Uint8Array(W*H);for(let y=5;y<15;y++){for(let x=3;x<12;x++)a[y*W+x]=255;for(let x=25;x<36;x++)a[y*W+x]=255;}
 const m=subjectMask(a,W,H,30/39,10/19)!;assert.equal(m[10*W+30],1);assert.equal(m[10*W+5],0);assert.equal([...m].filter(Boolean).length,110);
 assert.ok(subjectMask(a,W,H,30/39,10/19)![10*W+26]);assert.equal(subjectMask(a,W,H,18/39,1/19,.05),null);
});
import { roughOutline } from '../src/lib/scan.ts';
test('while lifting, a rough outline hugs the pressed drawing and not the rest of the paper',()=>{
 const W=80,H=80,d=new Uint8ClampedArray(W*H*4);for(let i=0;i<W*H;i++){const x=i%W,y=(i-x)/W;const disc=(x-25)**2+(y-30)**2<100,box=x>50&&x<70&&y>50&&y<70;const c=disc?[200,40,40]:box?[40,40,200]:[245,242,235];d.set([...c,255],i*4);}
 const o=roughOutline({data:d,width:W,height:H},25/79,30/79)!;assert.ok(o.length>20);const xs=o.map(p=>p[0]*79),ys=o.map(p=>p[1]*79);
 assert.ok(Math.min(...xs)>10&&Math.max(...xs)<40&&Math.min(...ys)>15&&Math.max(...ys)<45);
});
import { heightRatio, resizePage } from '../src/lib/pageSize.ts';
test('page size: unset pages are 3:4, and resizing keeps things where they were on screen',()=>{const p={...newPage('my-diary','me'),elements:[{id:'a',kind:'text' as const,x:10,y:60,width:40,rotation:0}],strokes:[{id:'s',points:[[5,30],[20,90]] as [number,number][],color:'#000',size:1}]};assert.equal(heightRatio(p),4/3);const sq=resizePage(p,'1:1');assert.equal(sq.size,'1:1');assert.equal(sq.elements[0].y,80);assert.equal(sq.elements[0].x,10);assert.deepEqual(sq.strokes[0].points,[[5,40],[20,120]]);const back=resizePage(sq,'3:4');assert.equal(back.elements[0].y,60);assert.deepEqual(back.strokes[0].points,[[5,30],[20,90]]);});
import { scriptLang, translatePage, viewerLang, worthTranslating } from '../src/lib/translate.ts';
test('auto translation: guess the script, skip text already in the viewer\'s language, and translate every piece of text on a page',async()=>{
 assert.equal(scriptLang('오늘 날씨 좋다'),'ko');assert.equal(scriptLang('今日はいい天気'),'ja');assert.equal(scriptLang('今天天气好'),'zh');assert.equal(scriptLang('hello'),null);
 assert.equal(worthTranslating('오늘','ko'),false);assert.equal(worthTranslating('오늘','en'),true);assert.equal(worthTranslating('✿ 123','en'),false);assert.equal(worthTranslating('bonjour','en'),true);
 assert.equal(viewerLang({language:'ja-JP'}),'ja');setLang('en');assert.equal(viewerLang({language:'ko-KR'}),'en');setLang('ko');assert.equal(viewerLang({language:'en-US'}),'ko');
 const p={...newPage('d','someone'),title:'바다',body:'',tags:['여행 기록'],elements:[{id:'a',kind:'text' as const,x:0,y:0,width:1,rotation:0,text:'파도 소리'},{id:'b',kind:'sticker' as const,x:0,y:0,width:1,rotation:0,text:'✿',attachment:{kind:'text' as const,text:'비밀 이야기'}},{id:'c',kind:'sticker' as const,x:0,y:0,width:1,rotation:0,text:'고양이',assetId:'img'}]};
 const out=await translatePage(p,async l=>l.map(s=>`EN(${s})`));
 assert.ok(out);assert.equal(out.title,'EN(바다)');assert.deepEqual(out.tags,['EN(여행_기록)']);assert.equal(out.elements[0].text,'EN(파도 소리)');assert.equal(out.elements[1].text,'✿');assert.equal(out.elements[1].attachment?.text,'EN(비밀 이야기)');assert.equal(out.elements[2].text,'고양이');assert.equal(p.title,'바다');
 assert.equal(await translatePage(p,async l=>l),null);
});
import { BLOCKED_PATTERNS, hasBlockedText, pageHasBlockedText } from '../src/lib/moderation.ts';
import { deletePage } from '../src/lib/domain.ts';
test('blocked words: catches disguised spellings, leaves ordinary words alone, and the server uses the same list',()=>{
 for(const s of ['씨발','씨.발','씨\u200B발','ㅅㅂ 진짜','야 이 병신아','FUCK you','ｆｕｃｋ','f*ck','좋은 날\nkill yourself'])assert.ok(hasBlockedText(s),s);
 for(const s of ['오늘 다시 발견한 카페','여행의 시발점','감염병 신고','감염병신고 전화','새끼 고양이','아저씨 발자국','보지 마세요','출시발표','순창녀','Scunthorpe','ㅋㅋㅋ',''])assert.ok(!hasBlockedText(s),s);
 const p=newPage('d','me');assert.ok(!pageHasBlockedText(p));
 assert.ok(pageHasBlockedText({...p,tags:['씨발']}));
 assert.ok(pageHasBlockedText({...p,elements:[{id:'s',kind:'sticker',x:0,y:0,width:1,rotation:0,attachment:{kind:'text',text:'씨발'}}]}));
 assert.ok(!samplePages.some(pageHasBlockedText));
 const sql=readFileSync(new URL('../supabase/moderation.sql',import.meta.url),'utf8');
 assert.deepEqual([...sql.matchAll(/^    '\((.*)\)',?$/gm)].map(m=>m[1]),BLOCKED_PATTERNS);
});
test('deleting a posted fillet removes it everywhere, leaves a sync record, and never touches other people\'s fillets',()=>{
 const p={...newPage('my-diary','me'),title:'지울 필렛'},d0=withPosts();d0.drafts.push(p);
 const d={...publishPage(d0,p),hiddenIds:[p.id],savedIds:[p.id]};
 const next=stampChanges(d,deletePage(d,p.id));
 assert.ok(![...next.drafts,...next.published].some(x=>x.id===p.id));assert.deepEqual([next.hiddenIds,next.savedIds],[[],[]]);
 assert.ok(next.deleted?.[`d:${p.id}`]&&next.deleted[`p:${p.id}`]);
 const seed=d.published.find(x=>x.authorId!=='me')!;assert.equal(deletePage(d,seed.id),d);
});
import { isMediaUrl } from '../src/lib/domain.ts';
test('sample pictures load on the website too, where paths start with ./',()=>{for(const id of ['/images/seeds/a.svg','./images/seeds/a.svg','https://x/y','blob:1'])assert.ok(isMediaUrl(id),id);for(const id of [undefined,'','3f2b6c1e-0000','.hidden'])assert.ok(!isMediaUrl(id),String(id));});
import { asSymbol } from '../src/lib/stickerLibrary.ts';
test('symbols iOS would draw as emoji are marked as plain text, only once',()=>{assert.equal(asSymbol('✳'),'✳\uFE0E');assert.equal(asSymbol('✈☁'),'✈\uFE0E☁\uFE0E');assert.equal(asSymbol('✳\uFE0E'),'✳\uFE0E');assert.equal(asSymbol('안녕 😀'),'안녕 😀');});
import { isLead, moveLayer } from '../src/lib/layers.ts';
test('layer moves reorder pieces, skip ones that do not overlap, and keep text the same size',()=>{
 const el=(id:string,kind:'text'|'sticker'='sticker')=>({id,kind,x:0,y:0,width:10,rotation:0});
 const p={...newPage('d','me'),elements:[el('a'),el('b'),el('c'),el('d')]};const ids=(l:{id:string}[])=>l.map(e=>e.id).join('');
 assert.equal(ids(moveLayer(p,'b','front')),'acdb');assert.equal(ids(moveLayer(p,'c','back')),'cabd');
 assert.equal(ids(moveLayer(p,'b','forward')),'acbd');assert.equal(ids(moveLayer(p,'c','backward')),'acbd');
 assert.equal(ids(moveLayer(p,'a','forward',o=>o==='c')),'bcad');assert.equal(ids(moveLayer(p,'d','backward',o=>o==='b')),'adbc');
 assert.equal(moveLayer(p,'d','front'),p.elements);assert.equal(moveLayer(p,'a','backward'),p.elements);
 const q={...p,elements:[el('t','text'),el('s')]};assert.ok(isLead(q,'t'));
 const back=moveLayer(q,'s','back');assert.equal(ids(back),'st');assert.ok(Math.abs(back[1].scale!*6.5-8.6)<.01);
 assert.ok(Math.abs(moveLayer({...q,elements:back},'t','back')[0].scale!-1)<.001);
});
import { HANDLE_MAX, HANDLE_PATTERN, HANDLE_WORDS, randomHandles } from '../src/lib/handles.ts';
test('random usernames are distinct, valid, and never read as a blocked word',()=>{
 const valid=new RegExp(`^${HANDLE_PATTERN}$`);
 for(const lang of ['ko','en']){const list=randomHandles(200,lang);assert.equal(new Set(list).size,200);for(const h of list){assert.match(h,valid);assert.ok(h.length<=HANDLE_MAX);assert.ok(!hasBlockedText(h),h);}}
 const ko=randomHandles(200,'ko');assert.ok(ko.some(h=>/^[가-힣]/.test(h))&&ko.some(h=>/^[a-z]/.test(h)));
 assert.ok(randomHandles(20,'en').every(h=>/^[a-z._]+\d{3}$/.test(h)));
 for(const [a,b] of [HANDLE_WORDS.ko,HANDLE_WORDS.en])for(const x of a)for(const y of b)for(const s of ['','.','_'])assert.ok(!hasBlockedText(x+s+y+'123'),x+s+y);
});
