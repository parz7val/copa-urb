import { useDeferredValue, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, ShieldAlert } from 'lucide-react';
import { getPlayers, getSchedule } from '@/shared/api/public';
import { EmptyState, Skeleton } from '@/shared/ui/Primitives';
import { Crest } from '@/shared/ui/Crest';
import { cn } from '@/shared/utils/cn';

/**
 * Directorio oficial de jugadores.
 *
 * Busqueda por nombre o dorsal y filtro por equipo. El estado
 * disciplinario (`isSuspended`) se destaca con un aviso escrito, no solo
 * con color.
 */
export function PlayersDirectory({ slug }: { slug: string }) {
  const [search, setSearch] = useState('');
  const [teamId, setTeamId] = useState('');
  const deferredSearch = useDeferredValue(search);

  const schedule = useQuery({
    queryKey: ['schedule', slug],
    queryFn: () => getSchedule(slug),
    enabled: Boolean(slug),
  });

  const players = useQuery({
    queryKey: ['players', slug, teamId, deferredSearch],
    queryFn: () =>
      getPlayers(slug, {
        teamId: teamId || undefined,
        q: deferredSearch || undefined,
        limit: 100,
      }),
    enabled: Boolean(slug),
  });

  const teams = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of schedule.data?.matches ?? []) {
      map.set(m.homeTeam.id, m.homeTeam.name);
      map.set(m.awayTeam.id, m.awayTeam.name);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [schedule.data]);

  const list = players.data?.data.players ?? [];
  const total = players.data?.meta?.page.total ?? list.length;

  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Buscar jugador</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-300" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre o dorsal"
            className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-900 pr-3 pl-9 text-sm text-ink-100 placeholder:text-ink-300 focus:border-pitch-500 focus:outline-none"
          />
        </label>
        <label>
          <span className="sr-only">Filtrar por equipo</span>
          <select
            value={teamId}
            onChange={(e) => setTeamId(e.target.value)}
            className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-900 px-3 text-sm text-ink-200 focus:border-pitch-500 focus:outline-none"
          >
            <option value="">Todos los equipos</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {players.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : list.length === 0 ? (
        <EmptyState title="Ningun jugador coincide con el filtro" />
      ) : (
        <>
          <p className="mb-2 text-xs text-ink-300">
            {total} jugador{total === 1 ? '' : 'es'} en el directorio
          </p>
          <ul className="divide-y divide-pitch-800 border-y border-pitch-800">
            {list.map((p) => (
              <li key={p.playerId} className="flex items-center gap-3 py-3">
                <Crest name={p.teamName} size="md" />

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink-100">{p.fullName}</p>
                  <p className="truncate text-xs text-ink-300">{p.teamName}</p>
                  {p.isSuspended ? (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-rose-300">
                      <ShieldAlert className="h-3 w-3" />
                      Suspendido
                    </p>
                  ) : null}
                </div>

                <dl className="hidden shrink-0 items-center gap-4 sm:flex">
                  <Stat label="PJ" value={p.matchesPlayed} />
                  <Stat label="Goles" value={p.goals} />
                  <Stat label="Ama" value={p.yellowCards} tone={p.yellowCards > 0 ? 'amber' : undefined} />
                  <Stat label="Roja" value={p.redCards} tone={p.redCards > 0 ? 'rose' : undefined} />
                </dl>

                <span className="tabular w-9 shrink-0 text-right font-display text-lg font-semibold text-ink-200">
                  {p.jerseyNumber}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: 'amber' | 'rose';
}) {
  return (
    <div className="text-center">
      <dt className="text-[10px] text-ink-300">{label}</dt>
      <dd
        className={cn(
          'tabular font-display text-base font-semibold',
          tone === 'amber' && 'text-amber-300',
          tone === 'rose' && 'text-rose-300',
          !tone && 'text-ink-200',
        )}
      >
        {value}
      </dd>
    </div>
  );
}
