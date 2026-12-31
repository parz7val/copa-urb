import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock, Plus, Trash2, UserCheck } from 'lucide-react';

import { AppHeader, PageContainer } from '@/app/AppHeader';
import {
  createCaptainPlayer,
  deleteCaptainPlayer,
  getCaptainTeam,
  redeemInvitation,
  updateCaptainPlayer,
} from '@/shared/api/captain';
import { loginCaptain } from '@/shared/api/auth';
import { friendlyError } from '@/shared/api/errors';
import { useSession } from '@/shared/store/session';
import { useServerNow } from '@/shared/utils/useServerNow';
import { Button } from '@/shared/ui/Button';
import { Badge, Card, CardHeader, EmptyState, Spinner } from '@/shared/ui/Primitives';
import { SmartBack } from '@/shared/ui/SmartBack';
import { useToasts } from '@/shared/ui/Toast';
import { formatDateTime } from '@/shared/utils/format';
import type { CaptainRoster } from '@/shared/api/types';

const redeemSchema = z.object({
  token: z.string().min(3, 'Ingresa el token de invitacion'),
  teamName: z.string().min(2, 'Ingresa el nombre del equipo'),
  urbanization: z.string().min(2, 'Ingresa la urbanizacion'),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color hexadecimal (ej. #9fb8ad)'),
  captainName: z.string().min(2, 'Ingresa el nombre del capitan'),
  captainPin: z.string().regex(/^\d{6,8}$/, 'El PIN tiene entre 6 y 8 digitos'),
});

const playerSchema = z.object({
  fullName: z.string().min(2, 'Ingresa el nombre completo'),
  jerseyNumber: z.coerce
    .number()
    .int('El dorsal es un numero entero')
    .min(1, 'Dorsal desde 1')
    .max(99, 'Dorsal maximo 99'),
  isGoalkeeper: z.boolean(),
});

type RedeemForm = z.infer<typeof redeemSchema>;
type PlayerForm = z.infer<typeof playerSchema>;

/**
 * Zona de capitan.
 *
 * Tres estados: canje de invitacion, alta de equipo con PIN y gestion de
 * plantilla. El bloqueo por fecha limite se muestra como aviso y desactiva
 * los controles (la validacion real la impone el backend).
 */
export function CaptainPage() {
  const { slug = '' } = useParams();
  const [params] = useSearchParams();
  const inviteToken = params.get('invite') ?? '';

  const { role, setSession } = useSession();
  const isCaptain = role === 'CAPTAIN';
  const isAdmin = role === 'ADMIN';

  const team = useQuery({
    queryKey: ['captain-team'],
    queryFn: getCaptainTeam,
    enabled: isCaptain,
  });

  const serverNow = useServerNow();
  const deadline = team.data?.registrationDeadlineUtc
    ? new Date(team.data.registrationDeadlineUtc).getTime()
    : null;
  const closed = deadline !== null && serverNow >= deadline;

  if (!isCaptain) {
    return (
      <>
        <AppHeader />
        <PageContainer className="max-w-lg">
          {isAdmin ? (
            <Card>
              <CardHeader
                title="Zona de capitan"
                subtitle="Esta area es para el capitan de un equipo"
              />
              <p className="text-sm text-ink-300">
                Tu sesion es de administrador: no tiene equipo asociado, asi que no puede ver ni
                editar una plantilla. Cada capitan gestiona la suya con su codigo y su PIN.
              </p>
              <Link to={`/${slug}/admin`} className="mt-4 inline-block">
                <Button variant="secondary">Ir al panel de administracion</Button>
              </Link>
            </Card>
          ) : (
            <RedeemPanel
              slug={slug}
              inviteToken={inviteToken}
              onAuthenticated={(accessTokenValue, teamId) =>
                setSession({
                  accessToken: accessTokenValue,
                  role: 'CAPTAIN',
                  teamId,
                  tournamentId: team.data?.team.tournamentId ?? null,
                })
              }
            />
          )}
        </PageContainer>
      </>
    );
  }

  return (
    <>
      <AppHeader />
      <PageContainer className="max-w-3xl">
        <SmartBack to={`/${slug}`} label="Volver al torneo" className="mb-3 text-xs text-ink-300 hover:text-ink-200" />

        {team.isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : !team.data ? (
          <EmptyState title="No pudimos cargar tu plantilla" />
        ) : (
          <div className="space-y-4">
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-semibold text-ink-100">{team.data.team.name}</h1>
                  <p className="text-xs text-ink-300">
                    {team.data.team.urbanization} · codigo{' '}
                    <span className="font-semibold text-ink-200">
                      {team.data.team.accessCode}
                    </span>
                  </p>
                </div>
                <Badge tone={closed ? 'rose' : 'brand'}>
                  {closed ? 'Inscripciones cerradas' : 'Inscripciones abiertas'}
                </Badge>
              </div>

              {closed ? (
                <p className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                  El plazo de inscripcion cerro el{' '}
                  {formatDateTime(team.data.registrationDeadlineUtc)}. La plantilla ya no puede
                  editarse.
                </p>
              ) : (
                <p className="mt-3 text-xs text-ink-300">
                  Cierre de inscripciones: {formatDateTime(team.data.registrationDeadlineUtc)}
                </p>
              )}
            </Card>

            <RosterPanel
              roster={team.data}
              closed={closed}
              onChanged={() => void team.refetch()}
            />
          </div>
        )}
      </PageContainer>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Canje de invitacion                                                 */
/* ------------------------------------------------------------------ */

function RedeemPanel({
  slug,
  inviteToken,
  onAuthenticated,
}: {
  slug: string;
  inviteToken: string;
  onAuthenticated: (accessToken: string, teamId: string) => void;
}) {
  const [step, setStep] = useState<'redeem' | 'pin'>(inviteToken ? 'redeem' : 'redeem');
  const [credentials, setCredentials] = useState<{ accessCode: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToasts((s) => s.push);

  const form = useForm<RedeemForm>({
    resolver: zodResolver(redeemSchema),
    defaultValues: {
      token: inviteToken,
      teamName: '',
      urbanization: '',
      colorHex: '#9fb8ad',
      captainName: '',
      captainPin: '',
    },
  });

  const pinForm = useForm<{ pin: string }>({
    resolver: zodResolver(z.object({ pin: z.string().regex(/^\d{6,8}$/, 'El PIN tiene entre 6 y 8 digitos') })),
    defaultValues: { pin: '' },
  });

  const redeem = useMutation({
    mutationFn: redeemInvitation,
    onSuccess: async (res) => {
      setCredentials({ accessCode: res.accessCode });
      setStep('pin');
      toast({
        tone: 'success',
        title: `Equipo ${res.teamName} registrado`,
        description: `Tu codigo de acceso es ${res.accessCode}. Ahora confirma tu PIN.`,
      });
    },
    onError: (err) =>
      setError(friendlyError(err, 'No se pudo canjear la invitacion')),
  });

  const pinLogin = useMutation({
    mutationFn: loginCaptain,
    onSuccess: (res) => onAuthenticated(res.accessToken, res.teamId),
    onError: (err) =>
      setError(friendlyError(err, 'PIN incorrecto o codigo invalido')),
  });

  if (step === 'pin' && credentials) {
    return (
      <Card>
        <CardHeader
          title="Confirma tu PIN"
          subtitle={`Codigo de equipo: ${credentials.accessCode}`}
        />
        {error ? (
          <p className="mb-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        ) : null}
        <form
          onSubmit={pinForm.handleSubmit((v) =>
            pinLogin.mutate({ accessCode: credentials.accessCode, pin: v.pin }),
          )}
          className="space-y-3"
        >
          <input
            inputMode="numeric"
            maxLength={8}
            placeholder="PIN de 6 a 8 digitos"
            {...pinForm.register('pin')}
            className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-950 px-3 text-sm text-ink-100 focus:border-pitch-500 focus:outline-none"
          />
          <Button type="submit" variant="primary" size="lg" block disabled={pinLogin.isPending}>
            <UserCheck className="h-4 w-4" /> Entrar como capitan
          </Button>
        </form>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title="Registra tu equipo"
        subtitle="Canjea la invitacion que recibiste del administrador"
      />
      {error ? (
        <p className="mb-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      ) : null}
      <form
        onSubmit={form.handleSubmit((v) => redeem.mutate(v))}
        className="space-y-3"
      >
        <FormField label="Token de invitacion" error={form.formState.errors.token?.message}>
          <input
            {...form.register('token')}
            placeholder="INV-..."
            className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-950 px-3 text-sm text-ink-100 placeholder:text-ink-300 focus:border-pitch-500 focus:outline-none"
          />
        </FormField>
        <FormField label="Nombre del equipo" error={form.formState.errors.teamName?.message}>
          <input
            {...form.register('teamName')}
            className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-950 px-3 text-sm text-ink-100 focus:border-pitch-500 focus:outline-none"
          />
        </FormField>
        <FormField label="Urbanizacion" error={form.formState.errors.urbanization?.message}>
          <input
            {...form.register('urbanization')}
            className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-950 px-3 text-sm text-ink-100 focus:border-pitch-500 focus:outline-none"
          />
        </FormField>
        <FormField label="Color del equipo" error={form.formState.errors.colorHex?.message}>
          <input
            type="color"
            {...form.register('colorHex')}
            className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-950 px-2 text-sm text-ink-100 focus:border-pitch-500 focus:outline-none"
          />
        </FormField>
        <FormField label="Nombre del capitan" error={form.formState.errors.captainName?.message}>
          <input
            {...form.register('captainName')}
            className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-950 px-3 text-sm text-ink-100 focus:border-pitch-500 focus:outline-none"
          />
        </FormField>
        <FormField label="PIN de 6 a 8 digitos" error={form.formState.errors.captainPin?.message}>
          <input
            inputMode="numeric"
            maxLength={8}
            {...form.register('captainPin')}
            className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-950 px-3 text-sm text-ink-100 focus:border-pitch-500 focus:outline-none"
          />
        </FormField>
        <Button type="submit" variant="primary" size="lg" block disabled={redeem.isPending}>
          <Plus className="h-4 w-4" /> {redeem.isPending ? 'Registrando...' : 'Registrar equipo'}
        </Button>
        <p className="text-center text-[11px] text-ink-300">
          Ya tienes equipo?{' '}
          <a href={`/${slug}/capitan`} className="text-pitch-400 hover:text-pitch-300">
            Entra con tu codigo y PIN
          </a>
          .
        </p>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Gestion de plantilla                                                */
/* ------------------------------------------------------------------ */

function RosterPanel({
  roster,
  closed,
  onChanged,
}: {
  roster: CaptainRoster;
  closed: boolean;
  onChanged: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToasts((s) => s.push);
  const [showForm, setShowForm] = useState(false);

  const usedNumbers = useMemo(
    () => new Set(roster.players.map((p) => p.jerseyNumber)),
    [roster.players],
  );

  const form = useForm<PlayerForm>({
    resolver: zodResolver(playerSchema),
    defaultValues: { fullName: '', jerseyNumber: 1, isGoalkeeper: false },
  });

  const create = useMutation({
    mutationFn: createCaptainPlayer,
    onSuccess: () => {
      toast({ tone: 'success', title: 'Jugador inscrito' });
      form.reset();
      setShowForm(false);
      onChanged();
    },
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'No se pudo inscribir',
        description: friendlyError(err),
      }),
  });

  const remove = useMutation({
    mutationFn: deleteCaptainPlayer,
    onSuccess: () => {
      toast({ tone: 'success', title: 'Jugador dado de baja' });
      void queryClient.invalidateQueries({ queryKey: ['captain-team'] });
      onChanged();
    },
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'No se pudo dar de baja',
        description: friendlyError(err),
      }),
  });

  const toggleCaptain = useMutation({
    mutationFn: ({ id, isCaptain: value }: { id: string; isCaptain: boolean }) =>
      updateCaptainPlayer(id, { isCaptain: value }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['captain-team'] }),
  });

  const full = roster.players.length >= roster.maxPlayers;
  const minReached = roster.players.length >= roster.minPlayers;

  return (
    <Card>
      <CardHeader
        title="Plantilla"
        subtitle={`${roster.players.length} de ${roster.maxPlayers} jugadores · minimo ${roster.minPlayers}`}
        action={
          !closed && !showForm ? (
            <Button size="sm" variant="primary" onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4" /> Inscribir
            </Button>
          ) : null
        }
      />

      {!minReached && !closed ? (
        <p className="mb-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          Todavia faltan {roster.minPlayers - roster.players.length} jugadores para el minimo
          reglamentario.
        </p>
      ) : null}

      {showForm && !closed ? (
        <form
          onSubmit={form.handleSubmit((v) => create.mutate(v))}
          className="mb-4 space-y-3 rounded-xl border border-pitch-700 bg-pitch-950 p-3"
        >
          <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
            <FormField label="Nombre completo" error={form.formState.errors.fullName?.message}>
              <input
                {...form.register('fullName')}
                className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-900 px-3 text-sm text-ink-100 focus:border-pitch-500 focus:outline-none"
              />
            </FormField>
            <FormField label="Dorsal" error={form.formState.errors.jerseyNumber?.message}>
              <input
                type="number"
                {...form.register('jerseyNumber')}
                className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-900 px-3 text-sm text-ink-100 focus:border-pitch-500 focus:outline-none"
              />
            </FormField>
          </div>

          {usedNumbers.has(Number(form.watch('jerseyNumber'))) ? (
            <p className="text-[11px] text-amber-300">Ese dorsal ya esta en la plantilla.</p>
          ) : null}

          <label className="flex items-center gap-2 text-xs text-ink-200">
            <input type="checkbox" {...form.register('isGoalkeeper')} className="h-4 w-4" />
            Es portero
          </label>

          <div className="flex gap-2">
            <Button type="submit" variant="primary" disabled={create.isPending || full}>
              {create.isPending ? 'Inscribiendo...' : 'Inscribir jugador'}
            </Button>
            <Button variant="ghost" onClick={() => setShowForm(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      ) : null}

      {roster.players.length === 0 ? (
        <EmptyState title="Todavia no hay jugadores inscritos" />
      ) : (
        <ul className="divide-y divide-pitch-800">
          {roster.players.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2.5">
              <span className="tabular grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-pitch-700 text-sm font-bold text-ink-200">
                {p.jerseyNumber}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-100">{p.fullName}</p>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {p.isCaptain ? <Badge tone="sky">Capitan</Badge> : null}
                  {p.isGoalkeeper ? <Badge tone="neutral">Portero</Badge> : null}
                </div>
              </div>
              {!closed ? (
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      toggleCaptain.mutate({ id: p.id, isCaptain: !p.isCaptain })
                    }
                    className="rounded-lg p-2 text-ink-300 hover:bg-pitch-800 hover:text-sky-300"
                    title={p.isCaptain ? 'Quitar capitania' : 'Transferir capitania'}
                  >
                    <UserCheck className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove.mutate(p.id)}
                    className="rounded-lg p-2 text-ink-300 hover:bg-pitch-800 hover:text-rose-300"
                    title="Dar de baja"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function FormField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-ink-300">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-[11px] text-rose-300">{error}</span> : null}
    </label>
  );
}
