'use client';

import { motion, Reorder, useDragControls, type PanInfo } from 'motion/react';
import { GripVertical, Pin, PinOff, Shield, ShieldCheck, Swords } from 'lucide-react';
import { EvidenceCard } from './EvidenceCard';
import type { EvidenceCard as EvidenceCardType } from '@/src/types/game';

interface DraggablePoolCardProps {
  card: EvidenceCardType;
  index: number;
  burned: boolean;
  revealed: boolean;
  lupyLeft: number;
  onReveal: () => void;
  onPin: () => void;
  onDragStartCard: (id: string) => void;
  onDragMoveCard: (point: { x: number; y: number }) => void;
  onDragEndCard: (id: string, point: { x: number; y: number }) => void;
}

export function DraggablePoolCard({
  card,
  index,
  burned,
  revealed,
  lupyLeft,
  onReveal,
  onPin,
  onDragStartCard,
  onDragMoveCard,
  onDragEndCard,
}: DraggablePoolCardProps) {
  const dragControls = useDragControls();
  const canDrag = !burned;
  const displayCard = revealed
    ? card
    : { ...card, description: 'Zapieczętowany trop. Użyj lupy lub przypnij na tablicę.' };

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.22,
        delay: Math.min(index * 0.045, 0.18),
        ease: [0.16, 1, 0.3, 1],
      }}
      drag={canDrag}
      dragControls={dragControls}
      dragListener={false}
      dragSnapToOrigin
      dragElastic={0.14}
      dragMomentum={false}
      whileDrag={{
        scale: 1.03,
        rotate: 0,
        zIndex: 50,
      }}
      onPointerDown={(e) => {
        if (!canDrag || e.pointerType === 'touch') return;
        const target = e.target as HTMLElement;
        if (target.closest('button')) return;
        dragControls.start(e);
      }}
      onDragStart={() => onDragStartCard(card.id)}
      onDrag={(_, info: PanInfo) => onDragMoveCard(info.point)}
      onDragEnd={(_, info: PanInfo) => onDragEndCard(card.id, info.point)}
      data-testid={`evidence-pool-card-${card.id}`}
      className={canDrag ? 'relative cursor-grab active:cursor-grabbing' : 'relative'}
    >
      <EvidenceCard
        card={displayCard}
        burned={burned}
        revealed={revealed}
        onSelect={!revealed && !burned && lupyLeft > 0 ? onReveal : undefined}
        revealLabel={`Lupa (${lupyLeft})`}
        actionsSlot={
          !burned ? (
            <>
              <button
                type="button"
                onClick={onPin}
                aria-label={`Przypnij trop: ${card.title}`}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 font-mono-dossier text-[11px] font-bold uppercase tracking-wider text-zinc-200 transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Pin className="h-3.5 w-3.5" />
                Przypnij
              </button>
              <button
                type="button"
                aria-label={`Przeciągnij trop na tablicę: ${card.title}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragControls.start(e);
                }}
                className="ml-auto inline-flex min-h-[40px] min-w-[40px] touch-none items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-200"
                title="Przeciągnij na tablicę śledczą"
              >
                <GripVertical className="h-4 w-4" />
              </button>
            </>
          ) : undefined
        }
      />
    </motion.div>
  );
}

interface PinnedBoardCardProps {
  card: EvidenceCardType;
  index: number;
  revealed: boolean;
  lupyLeft: number;
  isProtected?: boolean;
  canProtect?: boolean;
  onToggleProtect?: () => void;
  onReveal: () => void;
  onUnpin: () => void;
  onConfront: () => void;
}

export function PinnedBoardCard({
  card,
  index,
  revealed,
  lupyLeft,
  isProtected,
  canProtect,
  onToggleProtect,
  onReveal,
  onUnpin,
  onConfront,
}: PinnedBoardCardProps) {
  const dragControls = useDragControls();
  const displayCard = revealed
    ? card
    : { ...card, description: 'Trop przypięty jako zapieczętowany. Użyj lupy, aby odtajnić treść.' };

  return (
    <Reorder.Item
      value={card.id}
      dragControls={dragControls}
      dragListener={false}
      initial={{ opacity: 0, y: 10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.15 } }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      whileDrag={{ scale: 1.02, zIndex: 40 }}
      data-testid={`pinned-evidence-card-${card.id}`}
      className="relative"
    >
      <EvidenceCard
        card={displayCard}
        pinned
        revealed={revealed}
        badgeIndex={String(index + 1).padStart(2, '0')}
        onSelect={!revealed && lupyLeft > 0 ? onReveal : undefined}
        revealLabel={`Lupa (${lupyLeft})`}
        actionsSlot={
          <>
            <button
              type="button"
              onClick={onConfront}
              aria-label={`Konfrontuj z dowodem: ${card.title}`}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-800/80 bg-red-950/45 px-2.5 font-mono-dossier text-[11px] font-bold uppercase tracking-wider text-red-200 transition hover:bg-red-950/75"
            >
              <Swords className="h-3.5 w-3.5" />
              Konfrontuj
            </button>
            {canProtect && onToggleProtect && (
              <button
                type="button"
                onClick={onToggleProtect}
                aria-pressed={Boolean(isProtected)}
                aria-label={isProtected ? `Zdejmij ochronę z tropu: ${card.title}` : `Chroń przed spaleniem: ${card.title}`}
                className={`inline-flex min-h-[40px] items-center gap-1 rounded-lg border px-2.5 font-mono-dossier text-[11px] transition ${
                  isProtected
                    ? 'border-emerald-600/80 bg-emerald-950/55 font-bold text-emerald-300'
                    : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-emerald-700/70'
                }`}
              >
                {isProtected ? <ShieldCheck className="h-3.5 w-3.5" /> : <Shield className="h-3.5 w-3.5" />}
                {isProtected ? 'Chroniony' : 'Chroń'}
              </button>
            )}
            <button
              type="button"
              onClick={onUnpin}
              aria-label={`Odepnij trop: ${card.title}`}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 font-mono-dossier text-[11px] text-zinc-300 transition hover:border-zinc-500 hover:text-zinc-100"
            >
              <PinOff className="h-3.5 w-3.5" />
              Odepnij
            </button>
            <button
              type="button"
              aria-label={`Zmień kolejność przypiętego tropu: ${card.title}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                dragControls.start(e);
              }}
              className="ml-auto inline-flex min-h-[40px] min-w-[40px] cursor-grab touch-none items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-400 active:cursor-grabbing hover:border-zinc-600 hover:text-zinc-200"
              title="Przeciągnij w górę lub w dół"
            >
              <GripVertical className="h-4 w-4" />
            </button>
          </>
        }
      />
    </Reorder.Item>
  );
}
