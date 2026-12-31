import type { StandingsResponse } from '@/shared/api/types';
import { Crest } from '@/shared/ui/Crest';
import { tiebreakerLabel } from '@/shared/utils/format';
import { cn } from '@/shared/utils/cn';

/**
 * Tabla de posiciones.
 *
 * Se muestra el orden en que se aplicaron los criterios de desempate: es
 * la unica forma de que el usuario entienda por que un equipo esta encima
 * de otro con los mismos puntos.
 */
export function StandingsTable({ standings }: { standings?: StandingsResponse }) {
  if (!standings || standings.rows.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-ink-300">
        Todavia no hay resultados: la tabla se arma cuando se juega la primera jornada.
      </p>
    );
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="border-b border-pitch-700 text-[11px] text-ink-300">
              <th className="w-8 py-2 pr-2 text-left font-medium">#</th>
              <th className="py-2 pr-2 text-left font-medium">Equipo</th>
              <th className="py-2 pr-2 text-center font-medium">PJ</th>
              <th className="py-2 pr-2 text-center font-medium">G</th>
              <th className="py-2 pr-2 text-center font-medium">E</th>
              <th className="py-2 pr-2 text-center font-medium">P</th>
              <th className="hidden py-2 pr-2 text-center font-medium sm:table-cell">GF</th>
              <th className="hidden py-2 pr-2 text-center font-medium sm:table-cell">GC</th>
              <th className="py-2 pr-2 text-center font-medium">DG</th>
              <th className="hidden py-2 pr-2 text-center font-medium md:table-cell">FP</th>
              <th className="py-2 text-center font-medium">Pts</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-pitch-800">
            {standings.rows.map((row) => (
              <tr key={row.teamId} className="transition-colors hover:bg-pitch-850/60">
                <td className="py-2.5 pr-2">
                  <span className="tabular font-display text-base font-semibold text-ink-300">
                    {row.position}
                  </span>
                </td>
                <td className="py-2.5 pr-2">
                  <div className="flex items-center gap-2">
                    <Crest name={row.teamName} size="sm" />
                    <span className="truncate font-medium text-ink-100">{row.teamName}</span>
                  </div>
                </td>
                <td className="tabular py-2.5 pr-2 text-center text-ink-200">{row.played}</td>
                <td className="tabular py-2.5 pr-2 text-center text-ink-200">{row.won}</td>
                <td className="tabular py-2.5 pr-2 text-center text-ink-200">{row.drawn}</td>
                <td className="tabular py-2.5 pr-2 text-center text-ink-200">{row.lost}</td>
                <td className="tabular hidden py-2.5 pr-2 text-center text-ink-200 sm:table-cell">
                  {row.goalsFor}
                </td>
                <td className="tabular hidden py-2.5 pr-2 text-center text-ink-200 sm:table-cell">
                  {row.goalsAgainst}
                </td>
                <td
                  className={cn(
                    'tabular py-2.5 pr-2 text-center',
                    row.goalDiff > 0
                      ? 'text-pitch-300'
                      : row.goalDiff < 0
                        ? 'text-rose-300'
                        : 'text-ink-200',
                  )}
                >
                  {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                </td>
                <td className="tabular hidden py-2.5 pr-2 text-center text-ink-300 md:table-cell">
                  {row.fairPlayPoints}
                </td>
                <td className="tabular py-2.5 text-center font-display text-lg font-semibold text-ink-100">
                  {row.points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-ink-300">
        Desempate, en orden: {standings.tiebreakers.map((t) => tiebreakerLabel(t)).join(' · ')}
      </p>
    </>
  );
}
