import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Clock, MonitorSmartphone, RefreshCw, ShieldCheck } from 'lucide-react';

import { getSchedule } from '@/shared/api/public';
import { useMesaStore } from '@/features/mesa/store';
import { useMesaSocket } from '@/features/mesa/useMesaSocket';
import { Scoreboard } from '@/features/mesa/Scoreboard';
import { ClockControls } from '@/features/mesa/ClockControls';
import { EventControls } from '@/features/mesa/EventControls';
import { ActaPanel } from '@/features/mesa/ActaPanel';
import { PresenceBadge, SyncBadge } from '@/features/mesa/StatusBar';
import { Button } from '@/shared/ui/Button';
import { SmartBack } from '@/shared/ui/SmartBack';
import { Badge, Card, CardHeader, EmptyState, Spinner } from '@/shared/ui/Primitives';
import { useToasts } from '@/shared/ui/Toast';
import { useSession } from '@/shared/store/session';
import type { Role } from '@/shared/api/types';
import { cn } from '@/shared/utils/cn';

/**
 * Consola de mesa tecnica.
 *
 * Modo cancha: sin menu global, el 100% de la pantalla es marcador fijo
 * + estado de red + controles del operador activo + acta.
 *
 * Funciona sin conexion: cada comando se aplica de forma optimista en el
 * dispositivo y se encola en el Outbox. Al volver la red, el lote sale
 * al servidor con idempotencia por `clientMutationId`.
 */
export function MesaPage() {
  const { slug = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const toast = useToasts((s) => s.push);
  const role = useSession((s) => s.role);

  const schedule = useQuery({
    queryKey: ['schedule', slug],
    queryFn: () => getSchedule(slug),
    enabled: Boolean(slug),
    refetchInterval: 30_000,
  });

  const matchId = params.get('match') ?? schedule.data?.liveMatch?.id ?? undefined;
  const init = useMesaStore((s) => s.init);
  const flush = useMesaStore((s) => s.flush);
  const pending = useMesaStore((s) => s.pending.length);
  const netStatus = useMesaStore((s) => s.netStatus);
  const conflicts = useMesaStore((s) => s.conflicts);
  const lastError = useMesaStore((s) => s.lastError);
  const clearError = useMesaStore((s) => s.clearError);

  useMesaSocket(matchId);

  // Al abrir la consola se carga el estado y se intenta vaciar la cola.
  useEffect(() => {
    if (!matchId || !slug) return;
    void init(matchId, slug);
    void flush();
  }, [matchId, slug, init, flush]);

  // La cola se reintenta sola cuando vuelve la red.
  useEffect(() => {
    const onOnline = () => {
      toast({ tone: 'info', title: 'Conexion recuperada', description: 'Sincronizando la cola local.' });
      void flush();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flush, toast]);

  // Red de seguridad: cada 15 s se reintenta si quedo algo pendiente.
  useEffect(() => {
    if (pending === 0) return;
    const id = window.setInterval(() => {
      if (navigator.onLine) void flush();
    }, 15_000);
    return () => window.clearInterval(id);
  }, [pending, flush]);

  const matches = schedule.data?.matches ?? [];
  const selected = useMemo(
    () => matches.find((m) => m.id === matchId),
    [matches, matchId],
  );

  return (
    <div className="flex min-h-dvh flex-col bg-pitch-950">
      {/* Cabecera propia de la consola: la cabecera global no existe aqui. */}
      <header className="border-b border-pitch-700 bg-pitch-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-pitch-500/40 bg-pitch-500/15 text-pitch-400">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="display truncate text-lg font-semibold text-ink-100">FutsalPro</p>
              <p className="truncate text-xs text-ink-300">Mesa tecnica</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <SyncBadge />
            <PresenceBadge />
          </div>
        </div>

        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 border-t border-pitch-800 px-4 py-2">
          <SmartBack
            to={`/${slug}`}
            label="Salir"
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-pitch-600 px-3 text-sm text-ink-200 transition-colors hover:border-pitch-500 hover:text-ink-100"
          />
          <select
            value={matchId ?? ''}
            onChange={(e) => setParams({ match: e.target.value })}
            className="h-11 min-w-0 flex-1 rounded-xl border border-pitch-600 bg-pitch-950 px-3 text-sm text-ink-100 transition-colors focus:border-pitch-500 sm:max-w-md"
            aria-label="Partido en la mesa"
          >
            {matches.length === 0 ? <option value="">Sin partidos</option> : null}
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.homeTeam.name} vs {m.awayTeam.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      {matchId ? <Scoreboard /> : null}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5">
        {schedule.isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : !matchId ? (
          <EmptyState
            title="No hay partidos en este torneo"
            hint="El administrador debe publicar el fixture antes de abrir la mesa."
            icon={<MonitorSmartphone className="h-6 w-6" />}
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
            <div className="space-y-4">
              <OperatorRole />
            </div>

            <Card className="h-fit">
              <CardHeader
                title="Acta en vivo"
                subtitle={selected ? `${selected.homeTeam.name} vs ${selected.awayTeam.name}` : undefined}
                action={
                  pending > 0 ? (
                    <Button size="sm" variant="secondary" onClick={() => void flush()}>
                      <RefreshCw className="h-3.5 w-3.5" /> Sincronizar
                    </Button>
                  ) : null
                }
              />
              <ActaPanel />
            </Card>
          </div>
        )}

        {conflicts.length > 0 ? (
          <Card className="mt-4 border-rose-500/40">
            <CardHeader
              title="Revision manual"
              subtitle="El servidor rechazo estas acciones: no se reintentan solas"
            />
            <ul className="space-y-2">
              {conflicts.map((c) => (
                <li key={c.clientMutationId} className="flex items-start gap-2 text-sm">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span className="text-ink-200">
                    <span className="font-semibold text-rose-200">{c.commandType}</span> — {c.message}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        {lastError ? (
          <Card className="mt-4 border-rose-500/40">
            <div className="flex items-start justify-between gap-3">
              <p className="flex items-start gap-2 text-sm text-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                {lastError}
              </p>
              <button
                type="button"
                onClick={clearError}
                className="shrink-0 rounded-lg px-2 py-1 text-xs text-ink-300 transition-colors hover:bg-pitch-800 hover:text-ink-100"
              >
                Cerrar
              </button>
            </div>
          </Card>
        ) : null}
      </main>

      <footer className="border-t border-pitch-800 px-4 py-3 text-center text-xs text-ink-300">
        Consola de mesa tecnica · dispositivo {useMesaStore.getState().deviceId.slice(0, 8)} ·
        estado {netStatus}
        {role === 'ADMIN' ? ' · sesion admin' : ''}
      </footer>
    </div>
  );
}

/**
 * Selector de rol de operador.
 *
 * La segregacion dual la impone el servidor: un dispositivo que reclama
 * "Reloj" no puede registrar eventos, y viceversa. Si el rol ya esta
 * reclamado por otra tablet, se avisa y se ofrece el modo de respaldo.
 */
function OperatorRole() {
  const operatorRole = useMesaStore((s) => s.operatorRole);
  const roleState = useMesaStore((s) => s.roleState);
  const roleMessage = useMesaStore((s) => s.roleMessage);
  const claim = useMesaStore((s) => s.claim);
  const roleTakenByOther = useMesaStore((s) => s.roleTakenByOther);
  const sessionRole = useSession((s) => s.role);
  const [ackConflict, setAckConflict] = useState(false);

  // El administrador no esta sujeto a la segregacion dual: el servidor le
  // permite operar en ambos roles. Es el modo de un solo dispositivo.
  // (Se usa una funcion para que TypeScript no estreche el tipo del rol.)
  const isAdmin = isAdminRole(sessionRole);

  useEffect(() => {
    if (isAdmin && !operatorRole) void claim('CLOCK');
  }, [isAdmin, operatorRole, claim]);

  if (isAdmin) {
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader
            title="Operador 1 — Reloj"
            subtitle="Sesion de administrador: puede operar en ambos roles"
            action={<Badge tone="purple">Admin</Badge>}
          />
          <ClockControls />
        </Card>
        <Card>
          <CardHeader
            title="Operador 2 — Eventos"
            subtitle="Modo de un solo dispositivo"
          />
          <EventControls />
        </Card>
      </div>
    );
  }

  // Mientras se refresca el snapshot (por ejemplo al llegar un evento por el
  // socket) los controles siguen visibles: el operador nunca ve un salto
  // al selector de rol en plena jugada.
  if (operatorRole && roleState !== 'CONFLICT' && roleState !== 'FORBIDDEN') {
    return (
      <Card>
        <CardHeader
          title={operatorRole === 'CLOCK' ? 'Operador 1 — Reloj' : 'Operador 2 — Eventos'}
          subtitle="Este dispositivo opera con este rol. La otra tablet maneja el resto."
          action={<Badge tone="brand">Activo</Badge>}
        />
        {operatorRole === 'CLOCK' ? <ClockControls /> : <EventControls />}
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title="Elige el rol de este dispositivo"
        subtitle="La mesa separa el reloj y los eventos entre dos operadores"
      />

      {roleMessage ? (
        <p className="mb-4 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {roleMessage}
        </p>
      ) : null}

      {roleTakenByOther && !ackConflict ? (
        <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
          {isAdmin ? (
            <>
              <p className="text-sm text-amber-100">
                El rol {roleTakenByOther === 'CLOCK' ? 'Reloj' : 'Eventos'} ya lo tiene otro
                dispositivo. Tu sesion de administrador no esta sujeta a la segregacion dual:
                puedes operar en los dos roles de todas formas.
              </p>
              <Button
                size="sm"
                variant="secondary"
                className="mt-3"
                onClick={() => setAckConflict(true)}
              >
                Entendido
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm text-amber-100">
                El rol ya lo tiene otro dispositivo. Puedes:
              </p>
              <ul className="mt-2 list-disc pl-5 text-sm text-ink-200">
                <li>
                  Esperar a que la otra tablet libere el rol, o apagar esa tablet y recargar
                  esta.
                </li>
                <li>
                  Activar el modo de un solo dispositivo: la misma tablet opera el reloj y los
                  eventos.
                  <span className="mt-1 block text-amber-200">
                    Este modo requiere una sesion de administrador: el servidor prohibe que un
                    mismo dispositivo alterne entre los dos roles.
                  </span>
                </li>
              </ul>
              <Button
                size="sm"
                variant="secondary"
                className="mt-3"
                onClick={() => setAckConflict(true)}
              >
                Entendido
              </Button>
            </>
          )}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <RoleCard
          icon={<Clock className="h-6 w-6" />}
          title="Operador 1"
          subtitle="Reloj, periodos, timeouts y cierre"
          busy={roleState === 'CLAIMING'}
          onClick={() => void claim('CLOCK')}
        />
        <RoleCard
          icon={<MonitorSmartphone className="h-6 w-6" />}
          title="Operador 2"
          subtitle="Goles, faltas, tarjetas y deshacer"
          busy={roleState === 'CLAIMING'}
          onClick={() => void claim('EVENTS')}
        />
      </div>

      <p className="mt-4 text-xs text-ink-300">
        El servidor es la autoridad: cada comando lleva un identificador unico generado al tocar
        el boton, de modo que un reintento nunca duplica un gol.
      </p>
    </Card>
  );
}

/** `true` si la sesion es de administrador. */
function isAdminRole(role: Role | null): boolean {
  return role === 'ADMIN';
}

function RoleCard({
  icon,
  title,
  subtitle,
  onClick,
  busy,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      data-testid={`role-${title.includes('1') ? 'clock' : 'events'}`}
      className={cn(
        'flex min-h-[88px] flex-col items-start justify-center gap-1.5 rounded-2xl border border-pitch-600 bg-pitch-850 p-4 text-left transition-colors',
        'hover:border-pitch-500 hover:bg-pitch-800 disabled:opacity-50',
      )}
    >
      <span className="flex items-center gap-2 text-lg font-semibold text-ink-100">
        {icon}
        {title}
      </span>
      <span className="text-sm text-ink-300">{subtitle}</span>
    </button>
  );
}
