import { ArrowDown, ArrowUp, BringToFront, SendToBack } from 'lucide-react';
import { t } from '../lib/i18n';
import type { LayerMove } from '../lib/layers';

const moves = [
  { move: 'back', label: '맨 뒤로', Icon: SendToBack },
  { move: 'backward', label: '한 칸 뒤로', Icon: ArrowDown },
  { move: 'forward', label: '한 칸 앞으로', Icon: ArrowUp },
  { move: 'front', label: '맨 앞으로', Icon: BringToFront },
] as const;

export function LayerTray({ index, count, low, onMove }: { index: number; count: number; low: boolean; onMove: (move: LayerMove) => void }) {
  return <div className={`pen-tray layer-tray ${low ? 'low' : ''}`} role="group" aria-label={t('앞뒤 순서')}>
    {moves.map(({ move, label, Icon }) => <button key={move} type="button" disabled={move === 'back' || move === 'backward' ? index === 0 : index === count - 1} onClick={() => onMove(move)}><Icon size={19}/><span>{t(label)}</span></button>)}
  </div>;
}
