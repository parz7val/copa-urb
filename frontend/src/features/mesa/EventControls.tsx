import { useState } from 'react';
import { CircleDot, Goal, Square, Triangle } from 'lucide-react';
import { useMesaStore } from '@/features/mesa/store';
import { useLocalSnapshot } from '@/features/mesa/useMesaView';
import { Button } from '@/shared/ui/Button';
import { Crest } from '@/shared/ui/Crest';
import { Modal } from '@/shared/ui/Modal';
import { useToasts } from '@/shared/ui/Toast';
import type { MatchEventType } from '@/shared/api/types';

interface PendingEvent {
  eventType: MatchEventType;
  teamId: string;
  teamName: string;
}

/**
 * Controles del Operador 2 (Eventos).
 *
 * Registrar un gol son exactamente dos toques: `+ GOL` y el dorsal. Las
 * tarjetas exigen jugador; el gol y la falta son opcionales.
 *
 * Cada equipo tiene su panel y sus cuatro botones; el color nunca
 * sustituye a la palabra, asi que el operador lee la accion sin mirar el
 * icono.
 */
export function EventControls({ disabled }: { disabled?: boolean }) {
  const snapshot = useLocalSnapshot();
  const sendEvent = useMesaStore((s) => s.sendEvent);
  const homeName = useMesaStore((s) => s.homeTeamName);
  const awayName = useMesaStore((s) => s.awayTeamName);
  const toast = useToasts((s) => s.push);

  const [pending, setPending] = useState<PendingEvent | null>(null);

  const finished = snapshot.status === 'FINISHED';

  const ask = (eventType: MatchEventType, teamId: string, teamName: string) => {
    setPending({ eventType, teamId, teamName });
  };

  const confirmPlayer = (playerId?: string) => {
    if (!pending) return;
    const { eventType, teamId } = pending;
    const needsPlayer = eventType === 'YELLOW' || eventType === 'RED';
    if (needsPlayer && !playerId) {
      toast({
        tone: 'warning',
        title: 'La tarjeta exige un jugador',
        description: 'Elige el dorsal en el que se registra la tarjeta.',
      });
      return;
    }
    setPending(null);
    void sendEvent(eventType, teamId, playerId);
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TeamEvents
        side="home"
        title={homeName}
        subtitle="Local"
        disabled={disabled || finished}
        onGoal={() => ask('GOAL', snapshot.homeTeamId, homeName)}
        onFoul={() => ask('FOUL', snapshot.homeTeamId, homeName)}
        onYellow={() => ask('YELLOW', snapshot.homeTeamId, homeName)}
        onRed={() => ask('RED', snapshot.homeTeamId, homeName)}
      />

      <TeamEvents
        side="away"
        title={awayName}
        subtitle="Visitante"
        disabled={disabled || finished}
        onGoal={() => ask('GOAL', snapshot.awayTeamId, awayName)}
        onFoul={() => ask('FOUL', snapshot.awayTeamId, awayName)}
        onYellow={() => ask('YELLOW', snapshot.awayTeamId, awayName)}
        onRed={() => ask('RED', snapshot.awayTeamId, awayName)}
      />

      <PlayerPicker
        pending={pending}
        onClose={() => setPending(null)}
        onConfirm={confirmPlayer}
      />
    </div>
  );
}

function TeamEvents({
  side,
  title,
  subtitle,
  disabled,
  onGoal,
  onFoul,
  onYellow,
  onRed,
}: {
  side: 'home' | 'away';
  title: string;
  subtitle: string;
  disabled?: boolean;
  onGoal: () => void;
  onFoul: () => void;
  onYellow: () => void;
  onRed: () => void;
}) {
  return (
    <div className="rounded-2xl border border-pitch-700 bg-pitch-850 p-4">
      <div className="mb-4 flex items-center gap-2">
        <Crest name={title} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-100">{title}</p>
          <p className="text-xs text-ink-300">{subtitle}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          size="lg"
          variant="primary"
          disabled={disabled}
          onClick={onGoal}
          icon={<Goal className="h-5 w-5" />}
          data-testid={`goal-${side}`}
        >
          + GOL
        </Button>
        <Button
          size="lg"
          variant="secondary"
          disabled={disabled}
          onClick={onFoul}
          icon={<CircleDot className="h-5 w-5" />}
          data-testid={`foul-${side}`}
        >
          + FALTA
        </Button>
        <Button
          size="lg"
          variant="secondary"
          disabled={disabled}
          onClick={onYellow}
          icon={<Square className="h-5 w-5 text-amber-400" />}
          data-testid={`yellow-${side}`}
        >
          AMARILLA
        </Button>
        <Button
          size="lg"
          variant="danger"
          disabled={disabled}
          onClick={onRed}
          icon={<Triangle className="h-5 w-5" />}
          data-testid={`red-${side}`}
        >
          ROJA
        </Button>
      </div>
    </div>
  );
}

/**
 * Selector de dorsal.
 *
 * Segunda pantalla del gesto de dos toques: el operador elige el numero y
 * el evento queda registrado con ese jugador.
 */
function PlayerPicker({
  pending,
  onClose,
  onConfirm,
}: {
  pending: PendingEvent | null;
  onClose: () => void;
  onConfirm: (playerId?: string) => void;
}) {
  const players = useMesaStore((s) => s.players);

  const roster = pending
    ? players
        .filter((p) => p.teamId === pending.teamId)
        .sort((a, b) => a.jerseyNumber - b.jerseyNumber)
    : [];

  const needsPlayer = pending?.eventType === 'YELLOW' || pending?.eventType === 'RED';

  return (
    <Modal
      open={pending !== null}
      title={`${pending?.teamName ?? ''} · ${pending?.eventType ?? ''}`}
      description={
        needsPlayer
          ? 'Elige el dorsal del jugador. Las tarjetas siempre se registran contra un jugador.'
          : 'Elige el dorsal del autor o confirma el evento sin jugador.'
      }
      confirmLabel={needsPlayer ? 'Registrar con dorsal' : 'Registrar sin jugador'}
      confirmVariant="primary"
      onClose={onClose}
      onConfirm={() => onConfirm(undefined)}
    >
      <div data-testid="player-picker" className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {roster.map((p) => (
          <button
            key={p.playerId}
            type="button"
            data-testid={`dorsal-${p.jerseyNumber}`}
            onClick={() => onConfirm(p.playerId)}
            className="tabular flex h-16 flex-col items-center justify-center rounded-xl border border-pitch-600 bg-pitch-850 text-lg font-bold text-ink-100 transition-colors hover:border-pitch-500 hover:text-pitch-300"
          >
            {p.jerseyNumber}
          </button>
        ))}
        {roster.length === 0 ? (
          <p className="col-span-full py-4 text-center text-sm text-ink-300">
            No hay plantilla cargada para este equipo.
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
