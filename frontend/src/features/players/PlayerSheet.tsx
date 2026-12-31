import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { MatchEventType, PlayerStats } from '@/shared/api/types';
import { usePlayerReports, type PlayerReportEvent } from '@/features/players/api';
import { EVENT_LABEL } from '@/features/mesa/acta';
import { Button } from '@/shared/ui/Button';
import { Badge, Skeleton } from '@/shared/ui/Primitives';
import { formatDate } from '@/shared/utils/format';
import { cn } from '@/shared/utils/cn';

/**
 * Ficha de un jugador.
 *
 * Muestra el dorsal y el nombre, las estadisticas agregadas del torneo y
 * lo que la mesa tecnica reporto de el partido a partido: goles, faltas,
 * tarjetas y si fue MVP.
 */
export function PlayerSheet({
  slug,
  player,
  onClose,
}: {
  slug: string;
  player: PlayerStats | null;
  onClose: () => void;
}) {
  const { reports, loading } = usePlayerReports(slug, player);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!player) return;
    // El foco entra en la ficha: quien navega con teclado no se queda atras.
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [player, onClose]);

  if (!player) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Ficha de ${player.fullName}`}
      onClick={onClose}
    >
      <div
        className="surface max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl p-5 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera: dorsal + nombre */}
        <div className="flex items-start gap-4">
          <span
            className={cn(
              'tabular grid h-16 w-16 shrink-0 place-items-center rounded-2xl border-2 bg-pitch-900 text-3xl font-bold text-ink-100',
              player.isSuspended ? 'border-rose-500' : 'border-pitch-400/80',
            )}
          >
            {player.jerseyNumber}
          </span>

          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl leading-tight font-semibold text-ink-100">
              {player.fullName}
            </h2>
            <p className="mt-0.5 text-xs text-ink-300">{player.teamName}</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {player.isCaptain ? <Badge tone="sky">Capitan</Badge> : null}
              {player.isGoalkeeper ? <Badge tone="neutral">Portero</Badge> : null}
              {player.isSuspended ? <Badge tone="rose">Suspendido</Badge> : null}
            </div>
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-ink-300 hover:bg-pitch-700 hover:text-ink-200"
            aria-label="Cerrar ficha"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Estadisticas del torneo */}
        <dl className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-5">
          <StatTile label="Partidos" value={player.matchesPlayed} />
          <StatTile label="Goles" value={player.goals} />
          <StatTile label="Amarillas" value={player.yellowCards} swatch="yellow" />
          <StatTile label="Rojas" value={player.redCards} swatch="red" />
          <StatTile label="MVP" value={player.mvps} />
          {player.isGoalkeeper ? (
            <StatTile label="Goles recibidos" value={player.goalsConceded} />
          ) : null}
        </dl>

        {/* Lo reportado en los partidos */}
        <section className="mt-5">
          <h3 className="font-display text-lg font-semibold text-ink-100">
            Reportado en los partidos
          </h3>

          {loading ? (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : reports.length === 0 ? (
            <p className="mt-2 rounded-xl border border-dashed border-pitch-600 px-4 py-6 text-center text-xs text-ink-300">
              Todavia no hay eventos reportados para este jugador.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {reports.map((r) => (
                <li
                  key={r.matchId}
                  className="rounded-xl border border-pitch-700 bg-pitch-900 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-ink-200">
                      {r.homeName}
                      <span className="tabular mx-1.5 font-semibold text-ink-100">
                        {r.homeScore} – {r.awayScore}
                      </span>
                      {r.awayName}
                    </p>
                    <span className="text-[11px] text-ink-300">
                      {formatDate(r.scheduledAtUtc)}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {r.events.map((e) => (
                      <EventChip key={e.id} event={e} />
                    ))}
                    {r.isMvp ? <Badge tone="hype">MVP del partido</Badge> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="mt-5">
          <Button variant="secondary" size="lg" block onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Tarjeta de estadistica.
 *
 * El valor va siempre en el color de texto del sistema: el color solo lo
 * lleva la muestra de la tarjeta (amarilla o roja), nunca el numero.
 */
function StatTile({
  label,
  value,
  swatch,
}: {
  label: string;
  value: number;
  swatch?: 'yellow' | 'red';
}) {
  return (
    <div className="rounded-xl border border-pitch-700 bg-pitch-900 px-3 py-2.5">
      <dt className="flex items-center gap-1.5 text-[11px] text-ink-300">
        {swatch ? (
          <span
            className={cn(
              'h-2.5 w-2 shrink-0 rounded-[2px]',
              swatch === 'yellow' ? 'bg-amber-400' : 'bg-rose-500',
            )}
            aria-hidden
          />
        ) : null}
        {label}
      </dt>
      <dd className="tabular mt-0.5 font-display text-2xl font-semibold text-ink-100">{value}</dd>
    </div>
  );
}

function EventChip({ event }: { event: PlayerReportEvent }) {
  const voided = Boolean(event.voidedAtUtc);
  const label = EVENT_LABEL[event.eventType] ?? event.eventType;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-pitch-600 bg-pitch-850 px-2 py-0.5 text-[11px] text-ink-200',
        voided && 'text-ink-300 line-through',
      )}
    >
      <EventSwatch type={event.eventType} />
      {label} <span className="tabular">{event.matchMinute}&prime;</span>
      <span className="text-ink-300">{event.period === 2 ? '2°T' : '1°T'}</span>
      {voided ? <span className="text-rose-300 no-underline">Anulado</span> : null}
    </span>
  );
}

function EventSwatch({ type }: { type: MatchEventType }) {
  if (type === 'YELLOW') {
    return <span className="h-2.5 w-2 rounded-[2px] bg-amber-400" aria-hidden />;
  }
  if (type === 'RED') {
    return <span className="h-2.5 w-2 rounded-[2px] bg-rose-500" aria-hidden />;
  }
  if (type === 'GOAL') {
    return <span className="h-2 w-2 rounded-full bg-pitch-400" aria-hidden />;
  }
  return <span className="h-2 w-2 rounded-full bg-ink-400" aria-hidden />;
}
