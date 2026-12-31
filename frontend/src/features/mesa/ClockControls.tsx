import { useState } from 'react';
import { Pause, Play, Timer, Trophy, Zap } from 'lucide-react';
import { useMesaStore } from '@/features/mesa/store';
import { useLocalSnapshot } from '@/features/mesa/useMesaView';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import { cn } from '@/shared/utils/cn';

/**
 * Controles del Operador 1 (Reloj).
 *
 * Solo puede tocar el reloj, el periodo, los timeouts y el cierre. La
 * segregacion la impone el servidor; esta vista solo refleja lo que el
 * rol puede hacer.
 *
 * Consola de campo: los botones son grandes, con la accion principal
 * arriba y el cierre separado al final, lejos de los timeouts.
 */
export function ClockControls({ disabled }: { disabled?: boolean }) {
  const snapshot = useLocalSnapshot();
  const sendClock = useMesaStore((s) => s.sendClock);
  const rules = useMesaStore((s) => s.rules);

  const [confirmPeriod, setConfirmPeriod] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [mvpId, setMvpId] = useState<string>('');

  const running = snapshot.clock.isRunning;
  const finished = snapshot.status === 'FINISHED';

  return (
    <div className="space-y-3">
      <Button
        size="xl"
        variant="primary"
        block
        disabled={disabled || finished}
        onClick={() => void sendClock(running ? 'PAUSE' : 'START')}
        icon={running ? <Pause className="h-7 w-7" /> : <Play className="h-7 w-7" />}
      >
        {running ? 'PAUSAR' : 'INICIAR'}
      </Button>

      <div className="grid grid-cols-2 gap-3">
        <Button
          size="lg"
          variant="secondary"
          disabled={disabled || finished}
          onClick={() => void sendClock('TIMEOUT', { teamId: snapshot.homeTeamId })}
          icon={<Zap className="h-5 w-5" />}
        >
          TIMEOUT LOCAL
        </Button>
        <Button
          size="lg"
          variant="secondary"
          disabled={disabled || finished}
          onClick={() => void sendClock('TIMEOUT', { teamId: snapshot.awayTeamId })}
          icon={<Zap className="h-5 w-5" />}
        >
          TIMEOUT VISITANTE
        </Button>
      </div>

      <Button
        size="xl"
        variant="secondary"
        block
        disabled={disabled || finished}
        onClick={() => setConfirmPeriod(true)}
        icon={<Timer className="h-6 w-6" />}
      >
        CAMBIAR PERIODO
      </Button>

      <div className="border-t border-pitch-700 pt-3">
        <Button
          size="xl"
          variant="danger"
          block
          disabled={disabled || finished}
          onClick={() => setConfirmFinish(true)}
          icon={<Trophy className="h-6 w-6" />}
        >
          FINALIZAR PARTIDO
        </Button>
      </div>

      <Modal
        open={confirmPeriod}
        title="Cambiar de periodo"
        description={
          <>
            Se cerrara el {snapshot.clock.period === 1 ? 'primer' : 'segundo'} tiempo y el reloj
            quedara en cero para el periodo {snapshot.clock.period === 1 ? 2 : 3}.
            <br />
            <span className="text-amber-300">Esta accion no se puede deshacer.</span>
          </>
        }
        confirmLabel="Cambiar periodo"
        confirmVariant="warning"
        onClose={() => setConfirmPeriod(false)}
        onConfirm={() => {
          setConfirmPeriod(false);
          void sendClock('SWITCH_PERIOD');
        }}
      />

      <Modal
        open={confirmFinish}
        title="Finalizar partido"
        description="Elige el MVP del partido y confirma. El partido queda cerrado y ya no admite eventos."
        confirmLabel="Finalizar"
        confirmVariant="danger"
        onClose={() => setConfirmFinish(false)}
        onConfirm={() => {
          setConfirmFinish(false);
          void sendClock('FINISH', { mvpPlayerId: mvpId || undefined });
        }}
      >
        <MvpSelect value={mvpId} onChange={setMvpId} />
        <p className="mt-3 text-xs text-ink-300">
          Reglas activas: {rules.halfDurationMinutes} min por tiempo, {rules.timeoutsPerHalf}{' '}
          timeout por equipo.
        </p>
      </Modal>
    </div>
  );
}

/** Selector de MVP: lista de jugadores de ambos equipos. */
export function MvpSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const players = useMesaStore((s) => s.players);

  if (players.length === 0) {
    return (
      <p className="rounded-xl border border-pitch-700 bg-pitch-900 px-3 py-3 text-sm text-ink-300">
        Sin plantilla cargada: se puede finalizar sin MVP.
      </p>
    );
  }

  return (
    <div className="max-h-64 overflow-y-auto rounded-xl border border-pitch-700 bg-pitch-900 p-2">
      <button
        type="button"
        onClick={() => onChange('')}
        className={cn(
          'mb-1 w-full rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
          value === '' ? 'bg-pitch-500/15 text-pitch-300' : 'text-ink-300 hover:bg-pitch-800',
        )}
      >
        Sin MVP
      </button>
      {players.map((p) => (
        <button
          key={p.playerId}
          type="button"
          onClick={() => onChange(p.playerId)}
          className={cn(
            'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
            value === p.playerId ? 'bg-pitch-500/15 text-pitch-300' : 'text-ink-200 hover:bg-pitch-800',
          )}
        >
          <span className="tabular w-7 shrink-0 text-ink-300">{p.jerseyNumber}</span>
          <span className="min-w-0 flex-1 truncate">{p.fullName}</span>
          {p.isGoalkeeper ? <span className="text-xs text-ink-300">Portero</span> : null}
        </button>
      ))}
    </div>
  );
}
