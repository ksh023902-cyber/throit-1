import { t } from '../lib/i18n';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Camera, Check } from 'lucide-react';
import { Modal } from './Modal';
import { defaultQuad, detectPaper, warpPaper, type Quad } from '../lib/scan';

const OUT_W = 1200, OUT_H = 1600, MAX_SRC = 2200, DETECT = 360;
function canvasOf(img: CanvasImageSource, w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0, w, h); return { c, x }; }

/** 사진 속 종이를 찾아 네 모서리를 보여주고, 확인하면 3:4 페이지로 펴서 돌려줘요. */
export function PaperScanner({ file, onRetake, onCancel, onDone }: { file: File; onRetake: () => void; onCancel: () => void; onDone: (scan: File) => Promise<void> }) {
  const [src, setSrc] = useState(''), [quad, setQuad] = useState<Quad | null>(null), [busy, setBusy] = useState(false);
  const full = useRef<{ data: Uint8ClampedArray; width: number; height: number } | null>(null), stage = useRef<HTMLDivElement>(null), drag = useRef<number | null>(null);
  useEffect(() => {
    let alive = true; const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => {
      if (!alive) return; const k = Math.min(1, MAX_SRC / Math.max(img.naturalWidth, img.naturalHeight)); const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
      const { c, x } = canvasOf(img, w, h); full.current = x.getImageData(0, 0, w, h); setSrc(c.toDataURL('image/jpeg', .85));
      const d = Math.min(1, DETECT / Math.max(w, h)); const small = canvasOf(c, Math.round(w * d), Math.round(h * d));
      setQuad(detectPaper(small.x.getImageData(0, 0, small.c.width, small.c.height)) || defaultQuad());
    };
    img.onerror = () => { if (alive) onCancel(); };
    img.src = url; return () => { alive = false; URL.revokeObjectURL(url); };
  }, [file]);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const i = drag.current; if (i === null || !quad || !stage.current) return; const b = stage.current.getBoundingClientRect();
    const next = quad.map(p => [...p]) as Quad; next[i] = [Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))]; setQuad(next);
  };
  const apply = async () => {
    if (!quad || !full.current) return; setBusy(true);
    try {
      await new Promise(r => setTimeout(r, 30));
      const px = warpPaper(full.current, quad, OUT_W, OUT_H); const c = document.createElement('canvas'); c.width = OUT_W; c.height = OUT_H; c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px), OUT_W, OUT_H), 0, 0);
      const blob = await new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', .88)); if (!blob) throw new Error('scan');
      await onDone(new File([blob], 'scan.jpg', { type: 'image/jpeg' }));
    } finally { setBusy(false); }
  };
  const pts = quad?.map(([x, y]) => `${x * 100},${y * 100}`).join(' ');
  return <Modal title={t('종이 스캔')} hideTitle onClose={() => { if (!busy) onCancel(); }}>
    <div className="scan-wrap">{src && quad ? <div className="scan-stage" ref={stage} data-testid="scan-stage" onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
      <img src={src} alt={t('찍은 사진')} draggable={false} />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><polygon points={pts} /></svg>
      {quad.map(([x, y], i) => <button key={i} type="button" className="scan-corner" style={{ left: `${x * 100}%`, top: `${y * 100}%` }} aria-label={t('모서리 {n}', { n: i + 1 })} onPointerDown={e => { e.preventDefault(); drag.current = i; stage.current?.setPointerCapture(e.pointerId); }} />)}
    </div> : <div className="scan-stage loading-stage" aria-busy />}</div>
    <div className="scan-actions"><button className="secondary" disabled={busy} onClick={onRetake} aria-label={t('다시 찍기')} title={t('다시 찍기')}><Camera size={19} /></button><button className="primary" disabled={busy || !quad} onClick={() => void apply()}><Check size={18} />{busy ? t('펴는 중…') : t('넣기')}</button></div>
  </Modal>;
}
