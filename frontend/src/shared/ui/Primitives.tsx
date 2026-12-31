import type { ReactNode } from 'react';
import { cn } from '@/shared/utils/cn';

/** Tarjeta base de la aplicacion. */
export function Card({
  children,
  className,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article' | 'li';
}) {
  return <Tag className={cn('surface rounded-2xl p-4', className)}>{children}</Tag>;
}

/**
 * Titulo de seccion.
 *
 * El titulo nombra la seccion y nada mas: no hay etiqueta por encima, ni
 * version en caja alta pequena, ni numero. El texto que acompaña va debajo
 * en tono terciario.
 */
export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-4 flex items-end justify-between gap-4', className)}>
      <div className="min-w-0">
        <h2 className="display text-xl font-semibold text-ink-100">{title}</h2>
        {subtitle ? <p className="mt-1 text-xs text-ink-300">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export type BadgeTone = 'neutral' | 'brand' | 'hype' | 'amber' | 'rose' | 'sky' | 'purple';

const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-pitch-700/60 text-ink-200 border-pitch-600',
  brand: 'bg-pitch-500/15 text-pitch-300 border-pitch-500/40',
  hype: 'bg-hype-300/15 text-hype-300 border-hype-300/40',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  rose: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  sky: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  purple: 'bg-id-purple/15 text-id-purple-ink border-id-purple/45',
};

/**
 * Etiqueta.
 *
 * Solo se usa cuando aporta algo: un estado, un rol, una sanction. Un badge
 * sin texto no dice nada y se queda fuera.
 */
export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * Punto de "en vivo".
 *
 * El hype verde es la unica senal de directo de la aplicacion. Es un punto
 * solido: el pulso animado se lleva la atencion por debajo del resto y en la
 * mesa compite con el marcador.
 */
export function LiveDot({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block h-2 w-2 shrink-0 rounded-full bg-hype-300', className)}
    />
  );
}

/** Punto de directo con su texto: el color nunca va solo. */
export function LivePill({ label = 'En vivo', className }: { label?: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-semibold text-hype-300',
        className,
      )}
    >
      <LiveDot />
      {label}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={cn('h-5 w-5 animate-spin text-ink-300', className)}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

export function EmptyState({
  title,
  hint,
  icon,
  action,
}: {
  title: string;
  hint?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-pitch-700 px-6 py-12 text-center">
      {icon ? <div className="text-ink-400">{icon}</div> : null}
      <p className="text-sm font-medium text-ink-200">{title}</p>
      {hint ? <p className="max-w-sm text-xs text-ink-300">{hint}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

/** Skeleton de carga. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-pitch-800', className)} />;
}

/**
 * Cifra con su etiqueta.
 *
 * Se usa en la ficha de un torneo o de un jugador: el numero manda y la
 * palabra va debajo, no al lado, para que la vista se pueda escanear de
 * arriba abajo.
 */
export function Stat({
  value,
  label,
  className,
  tone,
}: {
  value: ReactNode;
  label: string;
  className?: string;
  tone?: 'default' | 'hype';
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <p
        className={cn(
          'tabular font-display text-2xl font-semibold leading-none',
          tone === 'hype' ? 'text-hype-300' : 'text-ink-100',
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-xs text-ink-300">{label}</p>
    </div>
  );
}

/** Separador fino entre bloques de una lista. */
export function Rule({ className }: { className?: string }) {
  return <div className={cn('h-px w-full bg-pitch-700', className)} />;
}
