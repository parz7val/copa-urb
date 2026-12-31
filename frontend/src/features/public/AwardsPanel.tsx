import type { AwardsResponse } from '@/shared/api/types';
import { EmptyState, Skeleton } from '@/shared/ui/Primitives';
import { Award, Goal, Handshake, Shield } from 'lucide-react';

const CATEGORIES: {
  key: keyof AwardsResponse;
  title: string;
  hint: string;
  icon: React.ReactNode;
}[] = [
  {
    key: 'pichichi',
    title: 'Pichichi',
    hint: 'Mas goles del torneo',
    icon: <Goal className="h-4 w-4" />,
  },
  {
    key: 'vallaMenosVencida',
    title: 'Valla menos vencida',
    hint: 'Portero con menos goles en contra',
    icon: <Shield className="h-4 w-4" />,
  },
  {
    key: 'mvpTorneo',
    title: 'MVP del torneo',
    hint: 'Mejor jugador de la copa',
    icon: <Handshake className="h-4 w-4" />,
  },
];

/** Cuadro de honor del torneo. */
export function AwardsPanel({
  awards,
  loading,
}: {
  awards?: AwardsResponse;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    );
  }

  const total = CATEGORIES.reduce((acc, c) => acc + (awards?.[c.key]?.length ?? 0), 0);

  if (!awards || total === 0) {
    return (
      <EmptyState
        title="Los premios se repartiran al final del torneo"
        hint="Pichichi, valla menos vencida y MVP se anuncian cuando termina la ultima jornada."
        icon={<Award className="h-6 w-6" />}
      />
    );
  }

  return (
    <div className="space-y-7">
      {CATEGORIES.map((cat) => {
        const entries = awards[cat.key] ?? [];
        return (
          <section key={cat.key}>
            <div className="flex items-center gap-2">
              <span className="text-ink-400">{cat.icon}</span>
              <h3 className="font-display text-base font-semibold tracking-wide text-ink-100">
                {cat.title}
              </h3>
              <span className="text-xs text-ink-300">{cat.hint}</span>
            </div>

            {entries.length === 0 ? (
              <p className="mt-2 text-xs text-ink-300">Sin premios asignados.</p>
            ) : (
              <ol className="mt-2 divide-y divide-pitch-800 border-t border-pitch-800">
                {entries.slice(0, 5).map((a, i) => (
                  <li key={`${a.playerId}-${i}`} className="flex items-center gap-3 py-2.5">
                    <span className="tabular w-5 shrink-0 font-display text-base text-ink-300">
                      {a.rank}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink-100">{a.playerName}</span>
                      <span className="block truncate text-xs text-ink-300">{a.teamName}</span>
                    </span>
                    <span className="tabular shrink-0 text-sm font-medium text-ink-200">
                      {a.detail || a.value}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        );
      })}
    </div>
  );
}
