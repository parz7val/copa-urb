import { Link } from 'react-router-dom';
import type { PublicMatch } from '@/shared/api/types';
import { Crest } from '@/shared/ui/Crest';
import { LiveDot } from '@/shared/ui/Primitives';
import { formatTime } from '@/shared/utils/format';

/**
 * Fila de partido.
 *
 * El tiempo o el estado va a la izquierda, los dos equipos en el centro con
 * su escudo y el marcador a la derecha. Sin insignia de estado ni flecha:
 * la fila entera es el enlace.
 */
export function MatchRow({ slug, match }: { slug: string; match: PublicMatch }) {
  const live = match.status === 'LIVE' || match.status === 'PAUSED';
  const played = match.status === 'FINISHED';

  return (
    <Link
      to={`/${slug}/partidos/${match.id}`}
      className="flex items-center gap-3 px-1 py-3 transition-colors hover:bg-pitch-850/70"
    >
      <div className="w-12 shrink-0 text-center">
        {live ? (
          <span className="inline-flex items-center justify-center gap-1 text-[11px] font-semibold text-hype-300">
            <LiveDot />
            Directo
          </span>
        ) : played ? (
          <span className="text-[11px] text-ink-300">Final</span>
        ) : (
          <span className="tabular text-xs text-ink-200">{formatTime(match.scheduledAtUtc)}</span>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center gap-2">
          <Crest name={match.homeTeam.name} size="sm" />
          <span className="truncate text-sm font-medium text-ink-100">{match.homeTeam.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <Crest name={match.awayTeam.name} size="sm" />
          <span className="truncate text-sm font-medium text-ink-100">{match.awayTeam.name}</span>
        </div>
      </div>

      <div className="w-16 shrink-0 text-right">
        {live || played ? (
          <span className="tabular font-display text-xl font-semibold text-ink-100">
            {match.homeScore}
            <span className="mx-1 text-ink-400">-</span>
            {match.awayScore}
          </span>
        ) : (
          <span className="truncate text-[11px] text-ink-300">{match.phase}</span>
        )}
      </div>
    </Link>
  );
}
