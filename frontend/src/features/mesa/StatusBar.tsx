import { CloudOff, Radio, RefreshCw, Users } from 'lucide-react';
import { useMesaStore } from '@/features/mesa/store';
import { cn } from '@/shared/utils/cn';

/**
 * Semaforo de sincronizacion.
 *
 * Siempre visible en la consola: el operador tiene que saber en todo
 * momento si lo que ve esta en el servidor o solo en su dispositivo. El
 * estado se lee por la palabra, no solo por el color.
 */
export function SyncBadge() {
  const netStatus = useMesaStore((s) => s.netStatus);
  const wsStatus = useMesaStore((s) => s.wsStatus);
  const pending = useMesaStore((s) => s.pending.length);

  let tone: 'online' | 'offline' | 'syncing';
  let label: string;

  if (netStatus === 'OFFLINE' || (!navigator.onLine && netStatus !== 'SYNCING')) {
    tone = 'offline';
    label = 'Offline (guardado local)';
  } else if (netStatus === 'SYNCING' || pending > 0) {
    tone = 'syncing';
    label = `Sincronizando (${pending} pendientes)`;
  } else if (wsStatus === 'open') {
    tone = 'online';
    label = 'En linea (WS activo)';
  } else {
    tone = 'syncing';
    label = 'Conectando...';
  }

  const styles = {
    online: 'border-pitch-600 bg-pitch-800 text-pitch-300',
    offline: 'border-amber-500/50 bg-amber-500/10 text-amber-200',
    syncing: 'border-sky-500/50 bg-sky-500/10 text-sky-200',
  } as const;

  const Icon = tone === 'offline' ? CloudOff : tone === 'syncing' ? RefreshCw : Radio;

  return (
    <span
      data-testid="sync-badge"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium',
        styles[tone],
      )}
    >
      <Icon className={cn('h-3.5 w-3.5 shrink-0', tone === 'syncing' && 'animate-spin')} />
      {label}
    </span>
  );
}

/**
 * Presencia del otro operador.
 *
 * El backend no difunde mensajes de presencia, asi que la senal se deduce
 * de lo observable: si el rol contrario esta reclamado por otro
 * dispositivo, o si llega una actualizacion de estado que no provino de
 * este dispositivo.
 */
export function PresenceBadge() {
  const role = useMesaStore((s) => s.operatorRole);
  const roleTakenByOther = useMesaStore((s) => s.roleTakenByOther);
  const otherOperatorSeenAt = useMesaStore((s) => s.otherOperatorSeenAt);
  const wsStatus = useMesaStore((s) => s.wsStatus);

  const otherRole = role === 'CLOCK' ? 'EVENTS' : 'CLOCK';
  const otherLabel = otherRole === 'CLOCK' ? 'Reloj' : 'Eventos';

  const recentlyActive =
    otherOperatorSeenAt !== null && Date.now() - otherOperatorSeenAt < 45_000;

  let state: 'connected' | 'busy' | 'unknown';
  if (roleTakenByOther === otherRole) state = 'busy';
  else if (recentlyActive) state = 'connected';
  else state = 'unknown';

  const text = {
    connected: `Operador ${otherLabel} conectado`,
    busy: `Rol ${otherLabel} en otro dispositivo`,
    unknown: `Operador ${otherLabel} sin actividad`,
  }[state];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium',
        state === 'connected' && 'border-pitch-600 bg-pitch-800 text-pitch-300',
        state === 'busy' && 'border-amber-500/40 bg-amber-500/10 text-amber-200',
        state === 'unknown' && 'border-pitch-600 bg-pitch-800 text-ink-200',
      )}
      title={
        wsStatus === 'open'
          ? 'Socket de mesa conectado'
          : 'Socket de mesa desconectado: se opera en local'
      }
    >
      <Users className="h-3.5 w-3.5 shrink-0" />
      {text}
    </span>
  );
}
