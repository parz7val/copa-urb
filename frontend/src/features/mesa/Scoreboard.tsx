import { AlertTriangle } from 'lucide-react';
import { useLocalSnapshot } from '@/features/mesa/useMesaView';
import { useMesaStore } from '@/features/mesa/store';
import { useClockSkew } from '@/shared/store/clock';
import { LiveClockDisplay } from '@/shared/ui/LiveClockDisplay';
import { Crest } from '@/shared/ui/Crest';
import { Badge, LivePill } from '@/shared/ui/Primitives';
import { cn } from '@/shared/utils/cn';

/**
 * Marcador fijo de la consola.
 *
 * Ocupa la parte superior de la pantalla y no se desplaza: el operador
 * tiene que ver el marcador sin mover la vista. El marcador es el foco de
 * la pantalla (cifras grandes, tinta clara) y el hype verde queda
 * reservado para el estado en vivo.
 */
export function Scoreboard() {
  const snapshot = useLocalSnapshot();
  const homeName = useMesaStore((s) => s.homeTeamName);
  const awayName = useMesaStore((s) => s.awayTeamName);
  const rules = useMesaStore((s) => s.rules);
  const skewMs = useClockSkew((s) => s.skewMs);

  const homeFouls = snapshot.homeFoulsPeriod;
  const awayFouls = snapshot.awayFoulsPeriod;
  const limit = rules.accumulatedFoulsLimit;
  const running = snapshot.clock.isRunning;
  const finished = snapshot.status === 'FINISHED';

  return (
    <section className="sticky top-0 z-30 border-b border-pitch-700 bg-pitch-950/95 backdrop-blur">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-3 py-3 sm:gap-6 sm:px-4">
        <TeamSide
          side="home"
          name={homeName}
          score={snapshot.homeScore}
          fouls={homeFouls}
          timeouts={snapshot.homeTimeoutsPeriod}
          maxTimeouts={rules.timeoutsPerHalf}
          foulLimit={limit}
        />

        <div className="flex flex-col items-center gap-1">
          <LiveClockDisplay
            size="xl"
            clock={{
              isRunning: snapshot.clock.isRunning,
              accumulatedMs: snapshot.clock.accumulatedMs,
              startedAtUtc: snapshot.clock.startedAtUtc,
              clockSkewMs: skewMs,
            }}
          />
          <p className="text-xs text-ink-300">
            {snapshot.clock.period === 2 ? '2° tiempo' : '1° tiempo'}
          </p>
          {finished ? (
            <Badge tone="neutral">Finalizado</Badge>
          ) : running ? (
            <LivePill />
          ) : null}
        </div>

        <TeamSide
          side="away"
          name={awayName}
          score={snapshot.awayScore}
          fouls={awayFouls}
          timeouts={snapshot.awayTimeoutsPeriod}
          maxTimeouts={rules.timeoutsPerHalf}
          foulLimit={limit}
        />
      </div>
    </section>
  );
}

function TeamSide({
  name,
  score,
  fouls,
  timeouts,
  maxTimeouts,
  foulLimit,
  side,
}: {
  name: string;
  score: number;
  fouls: number;
  timeouts: number;
  maxTimeouts: number;
  foulLimit: number;
  side: 'home' | 'away';
}) {
  const foulWarning = fouls >= foulLimit;

  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5">
      <div className="flex w-full min-w-0 items-center justify-center gap-2">
        <Crest name={name} size="sm" />
        <p className="min-w-0 truncate text-sm font-semibold text-ink-100 sm:text-base">
          {name}
        </p>
      </div>

      <p
        data-testid={`score-${side}`}
        className="display tabular text-6xl font-semibold leading-none text-ink-100"
      >
        {score}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-ink-300">
        <span
          className={cn(
            'tabular inline-flex items-center gap-1',
            foulWarning && 'font-medium text-amber-300',
          )}
          title={`Faltas acumuladas del periodo (limite ${foulLimit})`}
        >
          {foulWarning ? <AlertTriangle className="h-3.5 w-3.5" /> : null}
          Faltas {fouls}/{foulLimit}
        </span>
        <span
          className="tabular"
          title={`Timeouts usados del periodo (limite ${maxTimeouts})`}
        >
          Timeouts {timeouts}/{maxTimeouts}
        </span>
      </div>
    </div>
  );
}
