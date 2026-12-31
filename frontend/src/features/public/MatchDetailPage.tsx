import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CircleDot, Goal, Square } from 'lucide-react';

import { AppHeader, PageContainer } from '@/app/AppHeader';
import { getMatchDetail, getPlayers } from '@/shared/api/public';
import type { MatchEventType, PublicMatchEvent } from '@/shared/api/types';
import { EmptyState, LiveDot, LivePill, Skeleton } from '@/shared/ui/Primitives';
import { ScoreBoard } from '@/shared/ui/ScoreBoard';
import { SmartBack } from '@/shared/ui/SmartBack';
import { LiveClockDisplay } from '@/shared/ui/LiveClockDisplay';
import { useClockSkew } from '@/shared/store/clock';
import { usePublicLiveUpdates } from '@/features/public/useLiveSocket';
import { formatDateTime } from '@/shared/utils/format';

const EVENT_ICON: Record<MatchEventType, typeof Goal> = {
  GOAL: Goal,
  FOUL: CircleDot,
  YELLOW: Square,
  RED: Square,
};

const EVENT_LABEL: Record<MatchEventType, string> = {
  GOAL: 'Gol',
  FOUL: 'Falta',
  YELLOW: 'Tarjeta amarilla',
  RED: 'Tarjeta roja',
};

/** Detalle compartible de un partido: marcador, linea de tiempo y MVP. */
export function MatchDetailPage() {
  const { slug = '', matchId = '' } = useParams();
  const skewMs = useClockSkew((s) => s.skewMs);

  usePublicLiveUpdates(slug);

  const detail = useQuery({
    queryKey: ['match', slug, matchId],
    queryFn: () => getMatchDetail(slug, matchId),
    enabled: Boolean(slug && matchId),
    refetchInterval: 10_000,
  });

  const players = useQuery({
    queryKey: ['players', slug, '', ''],
    queryFn: () => getPlayers(slug, { limit: 200 }),
    enabled: Boolean(slug),
  });

  const match = detail.data?.match;
  const events = detail.data?.events ?? [];
  const playerName = (id?: string) =>
    id ? players.data?.data.players.find((p) => p.playerId === id)?.fullName : undefined;

  const mvp = match?.mvpPlayerId ? playerName(match.mvpPlayerId) : undefined;
  const live = match?.status === 'LIVE' || match?.status === 'PAUSED';

  return (
    <>
      <AppHeader />
      <PageContainer className="max-w-3xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <SmartBack to={`/${slug}`} label="Volver al torneo" className="text-xs text-ink-300 hover:text-ink-200" />
          <button
            type="button"
            onClick={() => void navigator.clipboard?.writeText(window.location.href)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-pitch-600 px-3 py-1.5 text-xs text-ink-200 hover:text-ink-100"
          >
            Compartir enlace
          </button>
        </div>

        {detail.isLoading ? (
          <Skeleton className="h-64" />
        ) : !match ? (
          <EmptyState title="No encontramos ese partido" hint="El enlace puede haber cambiado." />
        ) : (
          <div className="space-y-8">
            {/* Marcador */}
            <section className="rounded-2xl border border-pitch-700 bg-pitch-900 p-5">
              <div className="mb-5 flex items-center justify-between gap-3">
                <span className="truncate text-xs text-ink-300">{match.phase}</span>
                {live ? (
                  <LivePill />
                ) : (
                  <span className="text-xs text-ink-300">{formatDateTime(match.scheduledAtUtc)}</span>
                )}
              </div>

              <ScoreBoard
                homeName={match.homeTeam.name}
                awayName={match.awayTeam.name}
                homeScore={match.homeScore}
                awayScore={match.awayScore}
                caption={
                  live ? (
                    <LiveClockDisplay
                      size="md"
                      clock={{
                        isRunning: match.clockIsRunning,
                        accumulatedMs: match.clockAccumulatedMs,
                        startedAtUtc: match.clockStartedAtUtc,
                        clockSkewMs: skewMs,
                      }}
                    />
                  ) : undefined
                }
              />
            </section>

            {/* MVP */}
            {mvp ? (
              <section className="rounded-2xl border border-hype-400/30 bg-hype-400/5 px-4 py-3">
                <div className="flex items-center gap-3">
                  <LiveDot />
                  <p className="text-sm text-ink-100">
                    <span className="font-medium text-hype-400">MVP</span> {mvp}
                  </p>
                </div>
              </section>
            ) : null}

            {/* Acta */}
            <section>
              <h2 className="display text-xl font-semibold text-ink-100">Acta del partido</h2>
              {events.length === 0 ? (
                <p className="mt-3 text-sm text-ink-300">
                  Todavia no hay eventos registrados en este partido.
                </p>
              ) : (
                <ol className="mt-4 divide-y divide-pitch-800 border-y border-pitch-800">
                  {events.map((e) => (
                    <EventRow key={e.id} event={e} playerName={playerName(e.playerId)} />
                  ))}
                </ol>
              )}
            </section>
          </div>
        )}
      </PageContainer>
    </>
  );
}

/** Una linea del acta. */
function EventRow({ event, playerName }: { event: PublicMatchEvent; playerName?: string }) {
  const Icon = EVENT_ICON[event.eventType] ?? CircleDot;
  const voided = Boolean(event.voidedAtUtc);

  const accent =
    event.eventType === 'GOAL'
      ? 'text-pitch-300'
      : event.eventType === 'RED'
        ? 'text-rose-300'
        : event.eventType === 'YELLOW'
          ? 'text-amber-300'
          : 'text-ink-300';

  return (
    <li className={`flex items-center gap-3 py-3 ${voided ? 'opacity-50' : ''}`}>
      <span className={`tabular w-10 shrink-0 text-sm font-medium ${accent}`}>
        {event.matchMinute}'
      </span>
      <Icon className={`h-4 w-4 shrink-0 ${accent}`} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-ink-100">
          {playerName ?? event.teamName ?? EVENT_LABEL[event.eventType]}
        </span>
        <span className="block truncate text-xs text-ink-300">
          {event.teamName ? `${event.teamName} · ` : ''}
          {EVENT_LABEL[event.eventType]}
          {voided ? ' · anulado' : ''}
        </span>
      </span>
    </li>
  );
}
