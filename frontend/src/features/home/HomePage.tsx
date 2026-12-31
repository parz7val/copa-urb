import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Newspaper, Swords } from 'lucide-react';

import { AppHeader, PageContainer } from '@/app/AppHeader';
import { getHome, getSchedule } from '@/shared/api/public';
import type { HomeTournament, LiveMatch, PublicMatch } from '@/shared/api/types';
import { EmptyState, LiveDot, LivePill, Skeleton } from '@/shared/ui/Primitives';
import { ScoreBoard } from '@/shared/ui/ScoreBoard';
import { identityOf } from '@/shared/ui/Crest';
import { formatDate, formatDateTime, formatTime } from '@/shared/utils/format';

/**
 * Portal Home.
 *
 * La pantalla arranca con el partido que importa: el que se esta jugando, o
 * el siguiente que empieza. Despues, los torneos y las noticias. Es el
 * orden de un marcador, no el de una landing.
 */
export function HomePage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['home'],
    queryFn: getHome,
    refetchInterval: 10_000,
  });

  const tournaments = data?.tournaments ?? [];
  const live = data?.liveMatches ?? [];
  const news = data?.news ?? [];

  const liveMatch = live[0] ?? null;
  const focusSlug = tournaments[0]?.slug;

  // Solo hace falta el calendario cuando no hay nadie jugando: el bloque
  // de apertura necesita un partido que mirar.
  const schedule = useQuery({
    queryKey: ['schedule', focusSlug],
    queryFn: () => getSchedule(focusSlug),
    enabled: !liveMatch && Boolean(focusSlug),
    staleTime: 30_000,
  });

  const nextMatch =
    schedule.data?.matches.find((m) => m.status === 'SCHEDULED' && new Date(m.scheduledAtUtc).getTime() > Date.now()) ??
    null;

  return (
    <>
      <AppHeader />
      <PageContainer>
        <h1 className="sr-only">FutsalPro: marcadores en vivo de futsal</h1>

        {isError ? (
          <div className="mb-8 rounded-2xl border border-rose-500/40 bg-rose-500/5 p-4">
            <p className="text-sm text-rose-200">
              No se pudo contactar con el servidor. Revisa la conexion e intentalo de nuevo.
            </p>
          </div>
        ) : null}

        {/* Bloque 1: el partido que manda */}
        <section className="mb-10">
          {isLoading ? (
            <Skeleton className="h-52" />
          ) : liveMatch ? (
            <LiveHero match={liveMatch} />
          ) : nextMatch ? (
            <NextHero slug={focusSlug ?? ''} match={nextMatch} />
          ) : (
            <div className="rounded-2xl border border-pitch-700 bg-pitch-900 px-5 py-8">
              <h2 className="font-display text-2xl font-semibold text-ink-100">
                No hay partidos programados
              </h2>
              <p className="mt-2 max-w-md text-sm text-ink-300">
                Cuando se abra la inscripcion de una copa, aqui aparecera su primer partido.
              </p>
            </div>
          )}
        </section>

        {/* Bloque 2: torneos */}
        <section className="mb-10">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="display text-xl font-semibold text-ink-100">Torneos</h2>
              <p className="mt-1 text-xs text-ink-300">Inscripciones y calendario de cada copa</p>
            </div>
            {tournaments.length > 0 ? (
              <span className="tabular text-xs text-ink-300">{tournaments.length} en total</span>
            ) : null}
          </div>

          {isLoading ? (
            <div className="scroll-none -mx-4 flex gap-3 overflow-x-auto px-4">
              <Skeleton className="h-40 w-64 shrink-0" />
              <Skeleton className="h-40 w-64 shrink-0" />
            </div>
          ) : tournaments.length === 0 ? (
            <EmptyState
              title="Todavia no hay tournaments publicados"
              icon={<Swords className="h-6 w-6" />}
            />
          ) : (
            <div className="scroll-none -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
              {tournaments.map((t) => (
                <TournamentCard key={t.id} tournament={t} />
              ))}
            </div>
          )}
        </section>

        {/* Bloque 3: noticias */}
        <section className="mb-10">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="display text-xl font-semibold text-ink-100">Noticias</h2>
              <p className="mt-1 text-xs text-ink-300">Avisos de jornada, sanciones e inscripciones</p>
            </div>
            <Link to="/noticias" className="text-xs font-medium text-pitch-400 hover:text-pitch-300">
              Archivo completo
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24" />
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : news.length === 0 ? (
            <EmptyState title="Sin noticias publicadas" icon={<Newspaper className="h-6 w-6" />} />
          ) : (
            <ul className="divide-y divide-pitch-800 border-y border-pitch-800">
              {news.map((n, i) => (
                <li key={n.id}>
                  <Link
                    to="/noticias"
                    className="flex flex-col gap-1 py-4 transition-colors hover:bg-pitch-850/50 sm:flex-row sm:items-baseline sm:gap-6"
                  >
                    <div className="flex shrink-0 items-center gap-2 sm:w-32">
                      {n.isPinned ? (
                        <span className="text-[11px] font-medium text-hype-400">Fijada</span>
                      ) : null}
                      <span className="text-[11px] text-ink-300">
                        {n.publishedAtUtc ? formatDate(n.publishedAtUtc) : 'Sin fecha'}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={
                          i === 0
                            ? 'font-display text-lg font-semibold text-ink-100'
                            : 'text-sm font-medium text-ink-100'
                        }
                      >
                        {n.title}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs text-ink-300">{n.summary}</p>
                    </div>
                    <span className="shrink-0 text-[11px] text-ink-300">{n.category}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </PageContainer>
    </>
  );
}

/** Bloque de apertura con el partido en curso. */
function LiveHero({ match }: { match: LiveMatch }) {
  return (
    <Link
      to={`/${match.tournament.slug}/partidos/${match.matchId}`}
      className="block rounded-2xl border border-hype-400/30 bg-pitch-900 p-5 transition-colors hover:border-hype-400/60"
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <span className="truncate text-xs text-ink-300">{match.tournament.name}</span>
        <LivePill />
      </div>

      <ScoreBoard
        homeName={match.homeTeam.name}
        awayName={match.awayTeam.name}
        homeSub={match.homeTeam.urbanization}
        awaySub={match.awayTeam.urbanization}
        homeScore={match.homeScore}
        awayScore={match.awayScore}
        caption={
          <p className="tabular text-xs font-medium text-hype-400 sm:text-sm">
            {match.periodLabel} · {match.clock.display}
          </p>
        }
      />

      <div className="mt-5 flex items-center justify-between border-t border-pitch-800 pt-3">
        <span className="text-xs text-ink-300">
          {match.homeTeam.name} vs {match.awayTeam.name}
        </span>
        <span className="text-xs font-medium text-pitch-400">Ver el acta</span>
      </div>
    </Link>
  );
}

/** Bloque de apertura cuando no hay nadie jugando: el proximo partido. */
function NextHero({ slug, match }: { slug: string; match: PublicMatch }) {
  return (
    <Link
      to={`/${slug}/partidos/${match.id}`}
      className="block rounded-2xl border border-pitch-700 bg-pitch-900 p-5 transition-colors hover:border-pitch-500/60"
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <span className="text-xs text-ink-300">Proximo partido</span>
        <span className="tabular text-xs text-ink-200">{formatDateTime(match.scheduledAtUtc)}</span>
      </div>

      <div className="hidden items-center gap-4 sm:flex">
        <div className="min-w-0 flex-1 text-right">
          <p className="text-lg font-semibold break-words text-ink-100">{match.homeTeam.name}</p>
        </div>

        <p className="tabular shrink-0 font-display text-4xl font-semibold leading-none text-ink-100">
          {formatTime(match.scheduledAtUtc)}
        </p>

        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold break-words text-ink-100">{match.awayTeam.name}</p>
        </div>
      </div>

      <div className="sm:hidden">
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 text-base font-semibold break-words text-ink-100">
            {match.homeTeam.name}
          </span>
          <span className="tabular shrink-0 font-display text-2xl font-semibold leading-none text-ink-100">
            {formatTime(match.scheduledAtUtc)}
          </span>
        </div>
        <div className="mt-2">
          <span className="min-w-0 text-base font-semibold break-words text-ink-100">
            {match.awayTeam.name}
          </span>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2 border-t border-pitch-800 pt-3">
        <LiveDot className="bg-pitch-600" />
        <span className="text-xs text-ink-300">{match.phase}</span>
      </div>
    </Link>
  );
}

/** Tarjeta de torneo: el color de identidad marca el carril izquierdo. */
function TournamentCard({ tournament }: { tournament: HomeTournament }) {
  const id = identityOf(tournament.name);

  return (
    <Link
      to={`/${tournament.slug}`}
      className="flex w-64 shrink-0 flex-col rounded-2xl border border-pitch-700 bg-pitch-900 p-4 transition-colors hover:border-pitch-500/60"
    >
      <div className="mb-3 flex items-start gap-3">
        <span className={`mt-1 h-10 w-1 shrink-0 rounded-full ${id.rail}`} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold leading-tight text-ink-100">
            {tournament.name}
          </p>
          <p className="mt-1 text-xs text-ink-300">{tournament.statusLabel}</p>
        </div>
      </div>

      <dl className="mt-auto space-y-1.5 text-xs">
        <div className="flex items-center justify-between">
          <dt className="text-ink-300">Equipos</dt>
          <dd className="tabular text-ink-100">
            {tournament.registeredTeams}/{tournament.maxTeams}
          </dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-ink-300">Cupos libres</dt>
          <dd className="tabular text-ink-100">{tournament.freeSlots}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-ink-300">Arranca</dt>
          <dd className="tabular text-ink-100">{formatDate(tournament.startsAtUtc)}</dd>
        </div>
      </dl>
    </Link>
  );
}
