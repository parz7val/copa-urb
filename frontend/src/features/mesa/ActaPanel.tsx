import { Undo2 } from 'lucide-react';
import { useMesaStore } from '@/features/mesa/store';
import { useActa } from '@/features/mesa/useMesaView';
import { EVENT_LABEL } from '@/features/mesa/acta';
import { Badge } from '@/shared/ui/Primitives';
import { cn } from '@/shared/utils/cn';

const EVENT_TONE: Record<string, 'brand' | 'neutral' | 'amber' | 'rose'> = {
  GOAL: 'brand',
  FOUL: 'neutral',
  YELLOW: 'amber',
  RED: 'rose',
};

/**
 * Acta en vivo.
 *
 * "Deshacer" esta siempre visible: es la red de seguridad del operador.
 * Los eventos anulados no se ocultan, se muestran tachados: el deshacer
 * deja rastro de auditoria.
 */
export function ActaPanel({ disabled }: { disabled?: boolean }) {
  const acta = useActa();
  const undo = useMesaStore((s) => s.undo);
  const players = useMesaStore((s) => s.players);

  const playerName = (id?: string) =>
    id ? players.find((p) => p.playerId === id)?.fullName : undefined;

  if (acta.length === 0) {
    return (
      <p className="px-3 py-8 text-center text-sm text-ink-300">
        Todavia no hay eventos en el acta.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-pitch-800">
      {acta.map((e) => (
        <li
          key={e.id}
          className={cn(
            'flex items-center gap-3 px-1 py-2.5',
            e.voidedAtUtc && 'opacity-60',
          )}
        >
          <span className="tabular w-10 shrink-0 text-sm text-ink-300">
            {e.matchMinute}'
          </span>

          <Badge
            tone={EVENT_TONE[e.eventType] ?? 'neutral'}
            className={cn(e.voidedAtUtc && 'line-through')}
          >
            {EVENT_LABEL[e.eventType] ?? e.eventType}
          </Badge>

          <span className="min-w-0 flex-1 truncate text-sm text-ink-200">
            {e.teamName}
            {e.playerId ? ` · ${playerName(e.playerId) ?? 'Jugador'}` : ''}
          </span>

          {e.pending ? <Badge tone="sky">Pendiente</Badge> : null}
          {e.voidedAtUtc ? <Badge tone="rose">Anulado</Badge> : null}

          {e.canUndo && !disabled ? (
            <button
              type="button"
              onClick={() => void undo(e)}
              className="shrink-0 rounded-lg p-2 text-ink-300 transition-colors hover:bg-pitch-800 hover:text-amber-300"
              title="Deshacer evento"
              aria-label={`Deshacer ${EVENT_LABEL[e.eventType] ?? e.eventType}`}
            >
              <Undo2 className="h-4 w-4" />
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
