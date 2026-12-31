import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import { AppHeader, PageContainer } from '@/app/AppHeader';
import { getSchedule, getStandings, getTournament, getAwards } from '@/shared/api/public';
import type { PublicMatch } from '@/shared/api/types';
import { EmptyState, LivePill, Skeleton } from '@/shared/ui/Primitives';
import { identityOf } from '@/shared/ui/Crest';
import { SmartBack } from '@/shared/ui/SmartBack';
import { LiveClockDisplay } from '@/shared/ui/LiveClockDisplay';
import { Tabs } from '@/shared/ui/Tabs';
import { ScoreBoard } from '@/shared/ui/ScoreBoard';
import { StandingsTable } from '@/features/public/StandingsTable';
import { AwardsPanel } from '@/features/public/AwardsPanel';
import { PlayersExplorer } from '@/features/players/PlayersExplorer';
import { MatchRow } from '@/features/public/MatchRow';
import { usePublicLiveUpdates } from '@/features/public/useLiveSocket';
import { useClockSkew } from '@/shared/store/clock';

type TabKey = 'partidos' | 'tabla' | 'planteles' | 'premios';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'partidos', label: 'Partidos' },
  { key: 'tabla', label: 'Tabla' },
  { key: 'planteles', label: 'Planteles' },
  { key: 'premios', label: 'Premios' },
];

/**
 * Pagina publica del torneo.
 *
 * Cabecera con el color de identidad del torneo, una tira de pestanas y el
 * contenido de la seccion activa. El espectador nunca ve controles de mesa
 * ni de administracion.
 */
export function TournamentPage() {
  const { slug = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as TabKey | null) ?? 'partidos';

  usePublicLiveUpdates(slug);

  const tournament = useQuery({
    queryKey: ['tournament', slug],
    queryFn: () => getTournament(slug),
    enabled: Boolean(slug),
  });

  const schedule = useQuery({
    queryKey: ['schedule', slug],
    queryFn: () => getSchedule(slug),
    enabled: Boolean(slug),
    refetchInterval: 10_000,
  });

  const id = identityOf(tournament.data?.name ?? slug);

  return (
    <>
      <AppHeader />
      <PageContainer>
        <SmartBack
          to="/"
          label="Volver al inicio"
          className="mb-4 text-xs text-ink-300 hover:text-ink-200"
        />

        <header className="mb-6">
          <div className="flex items-start gap-4">
            <span className={`mt-1.5 h-12 w-1.5 shrink-0 rounded-full ${id.rail}`} aria-hidden />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-2xl font-semibold leading-tight break-words text-ink-100 sm:text-3xl">
                {tournament.data?.name ?? slug}
              </h1>
              {tournament.data ? (
                <p className="mt-1 text-xs text-ink-300">
                  {tournament.data.status === 'IN_PROGRESS'
                    ? 'En curso'
                    : tournament.data.status === 'OPEN'
                      ? 'Inscripciones abiertas'
                      : tournament.data.status === 'FINISHED'
                        ? 'Finalizado'
                        : 'Borrador'}
                </p>
              ) : null}
            </div>
          </div>

          {tournament.data ? (
            <dl className="mt-5 grid max-w-md grid-cols-1 gap-x-6 gap-y-2 border-t border-pitch-800 pt-4 text-xs sm:grid-cols-2">
              <div className="flex items-center justify-between">
                <dt className="text-ink-300">Tiempo por mitad</dt>
                <dd className="tabular text-ink-100">{tournament.data.halfDurationMinutes} min</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink-300">Timeouts por mitad</dt>
                <dd className="tabular text-ink-100">{tournament.data.timeoutsPerHalf}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink-300">Faltas acumuladas</dt>
                <dd className="tabular text-ink-100">{tournament.data.accumulatedFoulsLimit}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink-300">Jugadores por equipo</dt>
                <dd className="tabular text-ink-100">
                  {tournament.data.minPlayers}-{tournament.data.maxPlayers}
                </dd>
              </div>
            </dl>
          ) : null}
        </header>

        <Tabs
          items={TABS}
          value={tab}
          onChange={(key) => setParams({ tab: key })}
          ariaLabel="Secciones del torneo"
          className="mb-6"
        />

        {tab === 'partidos' ? <MatchesTab slug={slug} schedule={schedule} /> : null}
        {tab === 'tabla' ? <StandingsTab slug={slug} /> : null}
        {tab === 'planteles' ? <PlayersTab slug={slug} /> : null}
        {tab === 'premios' ? <AwardsTab slug={slug} /> : null}
      </PageContainer>
    </>
  );
}

function MatchesTab({
  slug,
  schedule,
}: {
  slug: string;
  schedule: ReturnType<typeof useQuery<Awaited<ReturnType<typeof getSchedule>>, Error>>;
}) {
  const skewMs = useClockSkew((s) => s.skewMs);
  const data = schedule.data;

  const groups = useMemo(() => groupByPhase((data?.matches ?? []).filter((m) => m.id !== data?.liveMatch?.id)), [data]);

  if (schedule.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const live = data?.liveMatch ?? null;

  return (
    <div className="space-y-8">
      {live ? <LiveMatchCard slug={slug} match={live} skewMs={skewMs} /> : null}

      {groups.length === 0 ? (
        <EmptyState
          title="No hay partidos programados"
          hint="El calendario se publica cuando la organizacion cierra el sorte de la copa."
        />
      ) : (
        groups.map((group) => (
          <section key={group.phase}>
            <h3 className="mb-1 font-display text-base font-semibold tracking-wide text-ink-200">
              {group.phase}
            </h3>
            <ul className="divide-y divide-pitch-800 border-t border-pitch-800">
              {group.matches.map((m) => (
                <li key={m.id}>
                  <MatchRow slug={slug} match={m} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

/** Agrupa los partidos por fase, conservando el orden del calendario. */
function groupByPhase(matches: PublicMatch[]): { phase: string; matches: PublicMatch[] }[] {
  const groups: { phase: string; matches: PublicMatch[] }[] = [];
  for (const m of matches) {
    const last = groups[groups.length - 1];
    if (last && last.phase === m.phase) {
      last.matches.push(m);
    } else {
      groups.push({ phase: m.phase, matches: [m] });
    }
  }
  return groups;
}

/** Partido en curso: marcador grande, reloj real y acceso al acta. */
function LiveMatchCard({
  slug,
  match,
  skewMs,
}: {
  slug: string;
  match: PublicMatch;
  skewMs: number;
}) {
  return (
    <div className="rounded-2xl border border-hype-300/30 bg-pitch-900 p-5">
      <div className="mb-5 flex items-center justify-between gap-3">
        <LivePill />
        <LiveClockDisplay
          size="md"
          clock={{
            isRunning: match.clockIsRunning,
            accumulatedMs: match.clockAccumulatedMs,
            startedAtUtc: match.clockStartedAtUtc,
            clockSkewMs: skewMs,
          }}
        />
      </div>

      <ScoreBoard
        homeName={match.homeTeam.name}
        awayName={match.awayTeam.name}
        homeScore={match.homeScore}
        awayScore={match.awayScore}
      />

      <div className="mt-5 flex items-center justify-between border-t border-pitch-800 pt-3">
        <span className="text-xs text-ink-300">
          {match.clockPeriod === 2 ? 'Segundo tiempo' : 'Primer tiempo'}
        </span>
        <Link to={`/${slug}/partidos/${match.id}`} className="text-xs font-medium text-pitch-400 hover:text-pitch-300">
          Ver el acta
        </Link>
      </div>
    </div>
  );
}

function StandingsTab({ slug }: { slug: string }) {
  const standings = useQuery({
    queryKey: ['standings', slug],
    queryFn: () => getStandings(slug),
    enabled: Boolean(slug),
  });

  if (standings.isLoading) return <Skeleton className="h-72" />;

  return <StandingsTable standings={standings.data} />;
}

function PlayersTab({ slug }: { slug: string }) {
  return <PlayersExplorer slug={slug} />;
}

function AwardsTab({ slug }: { slug: string }) {
  const awards = useQuery({
    queryKey: ['awards', slug],
    queryFn: () => getAwards(slug),
    enabled: Boolean(slug),
  });

  return <AwardsPanel awards={awards.data} loading={awards.isLoading} />;
}
