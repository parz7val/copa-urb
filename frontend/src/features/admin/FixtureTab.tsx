import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, RefreshCw, Wrench } from 'lucide-react';
import {
  createAdminMatch,
  generateRoundRobin,
  listAdminMatches,
  overrideMatch,
} from '@/shared/api/admin';
import { getPlayers } from '@/shared/api/public';
import type { Tournament } from '@/shared/api/types';
import { Button } from '@/shared/ui/Button';
import { Badge, Card, CardHeader, EmptyState, Spinner } from '@/shared/ui/Primitives';
import { useToasts } from '@/shared/ui/Toast';
import { formatDateTime, matchStatusLabel } from '@/shared/utils/format';
import { Field, inputClass } from '@/features/admin/GeneralTab';
import { fromDateTimeLocal, toDateTimeLocal } from '@/shared/utils/format';

/** Fixture del torneo: alta manual, round-robin y correccion de actas. */
export function FixtureTab({ tournament }: { tournament: Tournament }) {
  const queryClient = useQueryClient();
  const toast = useToasts((s) => s.push);

  const [homeTeamId, setHomeTeamId] = useState('');
  const [awayTeamId, setAwayTeamId] = useState('');
  const [scheduledAt, setScheduledAt] = useState(() => toDateTimeLocal(new Date().toISOString()));
  const [phase, setPhase] = useState('REGULAR');
  const [rrStart, setRrStart] = useState(() => toDateTimeLocal(new Date().toISOString()));
  const [rrInterval, setRrInterval] = useState('1440');
  const [override, setOverride] = useState<{ id: string; home: string; away: string } | null>(null);

  const matches = useQuery({
    queryKey: ['admin-matches', tournament.id],
    queryFn: () => listAdminMatches(tournament.id),
  });

  const players = useQuery({
    queryKey: ['players', tournament.slug, '', ''],
    queryFn: () => getPlayers(tournament.slug, { limit: 200 }),
  });

  const teams = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of players.data?.data.players ?? []) {
      map.set(p.teamId, p.teamName);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [players.data]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-matches', tournament.id] });
    void queryClient.invalidateQueries({ queryKey: ['schedule', tournament.slug] });
  };

  const create = useMutation({
    mutationFn: () =>
      createAdminMatch(tournament.id, {
        phase,
        scheduledAtUtc: fromDateTimeLocal(scheduledAt),
        homeTeamId,
        awayTeamId,
      }),
    onSuccess: () => {
      toast({ tone: 'success', title: 'Partido creado' });
      invalidate();
    },
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'No se pudo crear el partido',
        description: err instanceof Error ? err.message : undefined,
      }),
  });

  const roundRobin = useMutation({
    mutationFn: () =>
      generateRoundRobin(tournament.id, {
        phase,
        startsAtUtc: fromDateTimeLocal(rrStart),
        roundIntervalMinutes: Number(rrInterval),
      }),
    onSuccess: (res) => {
      toast({
        tone: 'success',
        title: `${res.created} partidos generados`,
        description: 'Se han creado los cruces que faltaban.',
      });
      invalidate();
    },
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'No se pudo generar el round-robin',
        description: err instanceof Error ? err.message : undefined,
      }),
  });

  const applyOverride = useMutation({
    mutationFn: () =>
      overrideMatch(override!.id, {
        homeScore: Number(override!.home),
        awayScore: Number(override!.away),
        reason: 'Correccion administrativa',
      }),
    onSuccess: () => {
      toast({ tone: 'success', title: 'Acta corregida' });
      setOverride(null);
      invalidate();
    },
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'No se pudo corregir el acta',
        description: err instanceof Error ? err.message : undefined,
      }),
  });

  const items = matches.data?.items ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Alta manual de partido" subtitle="Programa un encuentro puntual" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Local">
            <select
              value={homeTeamId}
              onChange={(e) => setHomeTeamId(e.target.value)}
              className={inputClass}
            >
              <option value="">Selecciona</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Visitante">
            <select
              value={awayTeamId}
              onChange={(e) => setAwayTeamId(e.target.value)}
              className={inputClass}
            >
              <option value="">Selecciona</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Fecha y hora">
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Fase">
            <input
              value={phase}
              onChange={(e) => setPhase(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            onClick={() => create.mutate()}
            disabled={create.isPending || !homeTeamId || !awayTeamId || homeTeamId === awayTeamId}
          >
            <CalendarPlus className="h-4 w-4" /> Crear partido
          </Button>
          {homeTeamId && awayTeamId && homeTeamId === awayTeamId ? (
            <span className="text-sm text-amber-300">
              Local y visitante no pueden ser el mismo equipo.
            </span>
          ) : null}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Round-robin"
          subtitle="Genera automaticamente los cruces que faltan en la fecha"
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Inicio">
            <input
              type="datetime-local"
              value={rrStart}
              onChange={(e) => setRrStart(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Minutos entre rondas">
            <input
              type="number"
              value={rrInterval}
              onChange={(e) => setRrInterval(e.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="flex items-end">
            <Button variant="secondary" onClick={() => roundRobin.mutate()} disabled={roundRobin.isPending}>
              <RefreshCw className="h-4 w-4" /> Generar cruces
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Partidos" subtitle={`${items.length} partidos`} />
        {matches.isLoading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : items.length === 0 ? (
          <EmptyState title="No hay partidos programados" />
        ) : (
          <ul className="divide-y divide-pitch-800">
            {items.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-ink-300">
                    {formatDateTime(m.scheduledAtUtc)} · {phaseLabel(m.phase)}
                  </p>
                  <p className="mt-0.5 truncate text-sm text-ink-100">
                    <span className="display tabular text-lg font-semibold text-ink-100">
                      {m.homeScore} - {m.awayScore}
                    </span>{' '}
                    <span className="text-ink-300">
                      · {m.clockPeriod === 2 ? '2°' : '1°'} tiempo
                    </span>
                  </p>
                </div>
                <Badge tone={m.status === 'LIVE' ? 'hype' : 'neutral'}>
                  {matchStatusLabel(m.status)}
                </Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setOverride({
                      id: m.id,
                      home: String(m.homeScore),
                      away: String(m.awayScore),
                    })
                  }
                >
                  <Wrench className="h-3.5 w-3.5" /> Corregir
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {override ? (
        <Card className="border-rose-500/40">
          <CardHeader
            title="Correccion administrativa del acta"
            subtitle="Reescribe el resultado oficial del partido"
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Goles local">
              <input
                type="number"
                value={override.home}
                onChange={(e) => setOverride({ ...override, home: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Goles visitante">
              <input
                type="number"
                value={override.away}
                onChange={(e) => setOverride({ ...override, away: e.target.value })}
                className={inputClass}
              />
            </Field>
            <div className="flex items-end gap-2">
              <Button variant="danger" onClick={() => applyOverride.mutate()} disabled={applyOverride.isPending}>
                Aplicar
              </Button>
              <Button variant="ghost" onClick={() => setOverride(null)}>
                Cancelar
              </Button>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

/** "REGULAR" -> "Regular". */
function phaseLabel(phase: string): string {
  if (!phase) return phase;
  return phase.charAt(0).toUpperCase() + phase.slice(1).toLowerCase();
}
