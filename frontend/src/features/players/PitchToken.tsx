import { Goal } from 'lucide-react';
import type { PlayerStats } from '@/shared/api/types';
import { cn } from '@/shared/utils/cn';

export interface PitchTokenProps {
  player: PlayerStats;
  onSelect: (player: PlayerStats) => void;
  /** Tamano del token: en cancha o en la fila de suplentes. */
  size?: 'pitch' | 'bench';
  className?: string;
}

/**
 * Ficha de jugador sobre la cancha: dorsal y nombre.
 *
 * Es un boton: al tocarla se abre la ficha completa con lo reportado en
 * los partidos. Las marcas (capitan, suspendido, goles) llevan siempre
 * icono o letra, nunca solo color.
 */
export function PitchToken({ player, onSelect, size = 'pitch', className }: PitchTokenProps) {
  const big = size === 'pitch';

  return (
    <button
      type="button"
      onClick={() => onSelect(player)}
      aria-label={`Dorsal ${player.jerseyNumber}, ${player.fullName}${
        player.isCaptain ? ', capitan' : ''
      }${player.isSuspended ? ', suspendido' : ''}`}
      className={cn(
        'group flex flex-col items-center gap-1 rounded-xl p-1 transition-transform',
        'hover:scale-105 active:scale-95',
        className,
      )}
    >
      <span
        className={cn(
          'relative grid place-items-center rounded-full border-2 bg-pitch-900 shadow-lg transition-colors',
          big ? 'h-12 w-12 text-lg sm:h-16 sm:w-16 sm:text-2xl' : 'h-11 w-11 text-base',
          player.isSuspended
            ? 'border-rose-500 group-hover:border-rose-400'
            : 'border-pitch-400/80 group-hover:border-pitch-300',
        )}
      >
        <span className="tabular font-bold text-ink-100">{player.jerseyNumber}</span>

        {player.isCaptain ? (
          <span
            className="absolute -top-1 -left-1 grid h-4 w-4 place-items-center rounded-full bg-sky-500 text-[9px] font-bold text-pitch-950"
            title="Capitan"
          >
            C
          </span>
        ) : null}

        {player.isSuspended ? (
          <span
            className="absolute -right-1 -bottom-0.5 grid h-4 w-4 place-items-center rounded-full bg-rose-500 text-[9px] font-bold text-pitch-950"
            title="Suspendido"
          >
            !
          </span>
        ) : null}

        {player.goals > 0 ? (
          <span
            className="tabular absolute -top-1.5 -right-2 inline-flex items-center gap-0.5 rounded-full bg-pitch-500 px-1.5 py-0.5 text-[10px] leading-none font-bold text-pitch-950"
            title={`${player.goals} gol${player.goals === 1 ? '' : 'es'}`}
          >
            <Goal className="h-3 w-3" />
            {player.goals}
          </span>
        ) : null}
      </span>

      <span className="max-w-[92px] rounded bg-pitch-950/85 px-1">
        <span className="line-clamp-2 block text-center text-[11px] leading-tight font-medium text-ink-100">
          {player.fullName}
        </span>
      </span>

      {player.isSuspended ? (
        <span className="text-[10px] font-medium text-rose-300">Suspendido</span>
      ) : null}
    </button>
  );
}

/** Hueco de la formacion sin jugador asignado. */
export function EmptySlot({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center gap-1 p-1" aria-label={`${label}: sin jugador`}>
      <span className="grid h-12 w-12 place-items-center rounded-full border-2 border-dashed border-pitch-600 bg-pitch-950/60 text-ink-400 sm:h-14 sm:w-14">
        —
      </span>
      <span className="rounded bg-pitch-950/85 px-1 text-[10px] text-ink-300">{label}</span>
    </div>
  );
}
