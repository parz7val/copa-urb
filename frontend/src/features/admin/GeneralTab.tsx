import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Save } from 'lucide-react';
import { updateTournamentConfig } from '@/shared/api/admin';
import type { Tournament, Tiebreaker } from '@/shared/api/types';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader } from '@/shared/ui/Primitives';
import { useToasts } from '@/shared/ui/Toast';
import { fromDateTimeLocal, tiebreakerLabel, toDateTimeLocal } from '@/shared/utils/format';

const TIEBREAKERS: Tiebreaker[] = ['GOAL_DIFF', 'GOALS_FOR', 'HEAD_TO_HEAD', 'FAIR_PLAY'];

/** Estilo unico de los campos del panel: el mismo borde y la misma altura. */
export const inputClass =
  'h-11 w-full rounded-xl border border-pitch-600 bg-pitch-950 px-3 text-sm text-ink-100 transition-colors focus:border-pitch-500';

/**
 * Configuracion general del torneo: equipos, reglas de futsal,
 * disciplina y orden de desempates.
 */
export function GeneralTab({ tournament }: { tournament: Tournament }) {
  const queryClient = useQueryClient();
  const toast = useToasts((s) => s.push);
  const [form, setForm] = useState(() => toForm(tournament));

  useEffect(() => {
    setForm(toForm(tournament));
  }, [tournament]);

  const save = useMutation({
    mutationFn: () =>
      updateTournamentConfig(tournament.id, {
        name: form.name,
        slug: form.slug,
        status: form.status,
        maxTeams: Number(form.maxTeams),
        minPlayers: Number(form.minPlayers),
        maxPlayers: Number(form.maxPlayers),
        registrationDeadlineUtc: fromDateTimeLocal(form.deadline),
        halfDurationMinutes: Number(form.halfDurationMinutes),
        clockType: form.clockType,
        timeoutsPerHalf: Number(form.timeoutsPerHalf),
        accumulatedFoulsLimit: Number(form.accumulatedFoulsLimit),
        yellowCardsSuspension: Number(form.yellowCardsSuspension),
        redCardPenaltyMinutes: Number(form.redCardPenaltyMinutes),
        tiebreakers: form.tiebreakers,
      }),
    onSuccess: () => {
      toast({ tone: 'success', title: 'Configuracion guardada' });
      void queryClient.invalidateQueries({ queryKey: ['admin-tournaments'] });
      void queryClient.invalidateQueries({ queryKey: ['tournament', tournament.slug] });
    },
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'No se pudo guardar',
        description: err instanceof Error ? err.message : undefined,
      }),
  });

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const move = (index: number, delta: number) => {
    const next = [...form.tiebreakers];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    set('tiebreakers', next);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Torneo" subtitle="Identidad y plazas" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nombre">
              <input
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Slug">
              <input
                value={form.slug}
                onChange={(e) => set('slug', e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Estado">
              <select
                value={form.status}
                onChange={(e) => set('status', e.target.value)}
                className={inputClass}
              >
                <option value="DRAFT">Borrador</option>
                <option value="OPEN">Inscripciones abiertas</option>
                <option value="IN_PROGRESS">En curso</option>
                <option value="FINISHED">Finalizado</option>
              </select>
            </Field>
            <Field label="Cierre de inscripciones">
              <input
                type="datetime-local"
                value={form.deadline}
                onChange={(e) => set('deadline', e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Equipos maximos">
              <input
                type="number"
                value={form.maxTeams}
                onChange={(e) => set('maxTeams', e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Jugadores minimos">
              <input
                type="number"
                value={form.minPlayers}
                onChange={(e) => set('minPlayers', e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Jugadores maximos">
              <input
                type="number"
                value={form.maxPlayers}
                onChange={(e) => set('maxPlayers', e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Reglas de futsal" subtitle="Reloj, tiempos y faltas" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Minutos por tiempo">
              <input
                type="number"
                value={form.halfDurationMinutes}
                onChange={(e) => set('halfDurationMinutes', e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Tipo de reloj">
              <select
                value={form.clockType}
                onChange={(e) => set('clockType', e.target.value)}
                className={inputClass}
              >
                <option value="RUNNING">Cronometrado</option>
                <option value="STOPPAGE">Con paradas</option>
              </select>
            </Field>
            <Field label="Timeouts por tiempo">
              <input
                type="number"
                value={form.timeoutsPerHalf}
                onChange={(e) => set('timeoutsPerHalf', e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Limite de faltas acumuladas">
              <input
                type="number"
                value={form.accumulatedFoulsLimit}
                onChange={(e) => set('accumulatedFoulsLimit', e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Suspendidos por tarjetas amarillas">
              <input
                type="number"
                value={form.yellowCardsSuspension}
                onChange={(e) => set('yellowCardsSuspension', e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Minutos de castigo por roja">
              <input
                type="number"
                value={form.redCardPenaltyMinutes}
                onChange={(e) => set('redCardPenaltyMinutes', e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Criterios de desempate"
          subtitle="El orden importa: se aplican de arriba abajo"
        />
        <ul className="space-y-2">
          {form.tiebreakers.map((t, i) => (
            <li
              key={t}
              className="flex items-center gap-3 rounded-xl bg-pitch-850 px-3 py-2.5"
            >
              <span className="tabular w-5 text-sm text-ink-300">{i + 1}</span>
              <span className="flex-1 text-sm text-ink-100">{tiebreakerLabel(t)}</span>
              <button
                type="button"
                onClick={() => move(i, -1)}
                disabled={i === 0}
                className="rounded-lg p-2 text-ink-300 transition-colors hover:bg-pitch-800 hover:text-ink-100 disabled:opacity-30"
                aria-label={`Subir ${tiebreakerLabel(t)}`}
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => move(i, 1)}
                disabled={i === form.tiebreakers.length - 1}
                className="rounded-lg p-2 text-ink-300 transition-colors hover:bg-pitch-800 hover:text-ink-100 disabled:opacity-30"
                aria-label={`Bajar ${tiebreakerLabel(t)}`}
              >
                <ArrowDown className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-ink-300">
          Criterios disponibles: {TIEBREAKERS.map((t) => tiebreakerLabel(t)).join(', ')}.
        </p>
      </Card>

      <div className="flex justify-end border-t border-pitch-700 pt-4">
        <Button variant="primary" size="lg" onClick={() => save.mutate()} disabled={save.isPending}>
          <Save className="h-4 w-4" /> {save.isPending ? 'Guardando...' : 'Guardar configuracion'}
        </Button>
      </div>
    </div>
  );
}

interface FormState {
  name: string;
  slug: string;
  status: string;
  deadline: string;
  maxTeams: string;
  minPlayers: string;
  maxPlayers: string;
  halfDurationMinutes: string;
  clockType: string;
  timeoutsPerHalf: string;
  accumulatedFoulsLimit: string;
  yellowCardsSuspension: string;
  redCardPenaltyMinutes: string;
  tiebreakers: Tiebreaker[];
}

function toForm(t: Tournament): FormState {
  return {
    name: t.name,
    slug: t.slug,
    status: t.status,
    deadline: toDateTimeLocal(t.registrationDeadlineUtc),
    maxTeams: String(t.maxTeams),
    minPlayers: String(t.minPlayers),
    maxPlayers: String(t.maxPlayers),
    halfDurationMinutes: String(t.halfDurationMinutes),
    clockType: t.clockType,
    timeoutsPerHalf: String(t.timeoutsPerHalf),
    accumulatedFoulsLimit: String(t.accumulatedFoulsLimit),
    yellowCardsSuspension: String(t.yellowCardsSuspension),
    redCardPenaltyMinutes: String(t.redCardPenaltyMinutes),
    tiebreakers: [...t.tiebreakers],
  };
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-ink-200">{label}</span>
      {children}
    </label>
  );
}
