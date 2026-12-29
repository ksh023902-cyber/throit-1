import { t } from '../lib/i18n';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { removePost } from '../lib/social';
import { Modal } from './Modal';

/** 내가 올린 필렛 지우기: 한 번 확인한 뒤 서버에서 먼저 지우고, 되면 이 기기에서도 지워요. */
export function DeletePageButton({id,className,onDone}:{id:string;className:string;onDone:()=>void}){
 const {notify,deletePublished}=useStore();const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const remove=async()=>{if(busy)return;setBusy(true);const e=await removePost(id);if(e){notify(e);setBusy(false);return;}await deletePublished(id).catch(()=>{});setBusy(false);setOpen(false);onDone();};
 return <><button type="button" className={className} aria-label={t('필렛 삭제')} title={t('필렛 삭제')} onClick={()=>setOpen(true)}><Trash2 size={18}/></button>{open&&<Modal title={t('필렛 삭제')} onClose={()=>{if(!busy)setOpen(false);}}><div className="button-row cancel-row"><button type="button" className="secondary" disabled={busy} onClick={()=>setOpen(false)}>{t('취소')}</button><button type="button" className="danger-fill" disabled={busy} onClick={()=>void remove()}>{t('삭제')}</button></div></Modal>}</>;
}
