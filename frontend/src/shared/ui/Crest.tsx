import { cn } from '@/shared/utils/cn';

/**
 * Identidad visual de un equipo o torneo.
 *
 * Onefootball identifica cada club con el color de su camiseta. Aqui no hay
 * escudos ni fotos, asi que cada nombre recibe un color estable derivado de
 * su texto: el mismo equipo conserva su color en la tabla, en la cabecera
 * del torneo y en cada partido.
 *
 * El color va como lavado (fondo suave) y como borde. Nunca como unico
 * portador de informacion: el nombre siempre esta al lado.
 */
export type IdentityKey = 'sage' | 'pink' | 'orange' | 'blue' | 'purple';

export interface Identity {
  key: IdentityKey;
  /** Lavado de fondo del color de identidad. */
  wash: string;
  /** Borde del color de identidad. */
  edge: string;
  /** Tinta legible sobre fondo oscuro. */
  text: string;
  /** Rail solido del color de identidad. */
  rail: string;
}

const IDENTITIES: Record<IdentityKey, Identity> = {
  sage: {
    key: 'sage',
    wash: 'bg-pitch-500/12',
    edge: 'border-pitch-500/45',
    text: 'text-pitch-300',
    rail: 'bg-pitch-500',
  },
  pink: {
    key: 'pink',
    wash: 'bg-id-pink/12',
    edge: 'border-id-pink/45',
    text: 'text-id-pink-ink',
    rail: 'bg-id-pink',
  },
  orange: {
    key: 'orange',
    wash: 'bg-id-orange/12',
    edge: 'border-id-orange/45',
    text: 'text-id-orange-ink',
    rail: 'bg-id-orange',
  },
  blue: {
    key: 'blue',
    wash: 'bg-id-blue/20',
    edge: 'border-id-blue/55',
    text: 'text-id-blue-ink',
    rail: 'bg-id-blue',
  },
  purple: {
    key: 'purple',
    wash: 'bg-id-purple/15',
    edge: 'border-id-purple/50',
    text: 'text-id-purple-ink',
    rail: 'bg-id-purple',
  },
};

const ORDER: IdentityKey[] = ['sage', 'pink', 'orange', 'blue', 'purple'];

/** Color de identidad de un nombre: estable entre sesiones y maquinas. */
export function identityOf(name: string): Identity {
  const s = (name ?? '').trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return IDENTITIES[ORDER[hash % ORDER.length]];
}

/** Palabras que no aportan identidad: "Los Killers FC" -> "LK". */
const NOISE = new Set([
  'de', 'del', 'la', 'el', 'los', 'las', 'un', 'una',
  'club', 'fc', 'cf', 'cd', 'sd', 'ad', 'atletico', 'atletica',
  'futbol', 'fútbol', 'copa', 'equipo', 'deportivo',
]);

/** Iniciales de un nombre de equipo. */
export function monogram(name: string): string {
  const words = (name ?? '')
    .split(/[\s._/-]+/)
    .filter(Boolean)
    .filter((w) => !NOISE.has(w.toLowerCase()));
  const source = words.length ? words : (name ?? '').split(/\s+/).filter(Boolean);
  const letters = source
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  return letters || (name ?? '').slice(0, 2).toUpperCase();
}

const CREST_SIZES = {
  sm: 'h-7 w-7 rounded-md text-[11px]',
  md: 'h-9 w-9 rounded-lg text-xs',
  lg: 'h-12 w-12 rounded-xl text-base',
  xl: 'h-16 w-16 rounded-2xl text-2xl',
} as const;

/**
 * Escudo de equipo.
 *
 * No hay imagenes de escudo en el proyecto, asi que se compone: iniciales
 * en display sobre el lavado del color de identidad. Es decorativo, asi que
 * va marcado como tal y el nombre vive al lado.
 */
export function Crest({
  name,
  size = 'md',
  className,
  color,
}: {
  name: string;
  size?: keyof typeof CREST_SIZES;
  className?: string;
  /** Color de camiseta del equipo: solo tiñe el fondo, nunca el texto. */
  color?: string | null;
}) {
  const id = identityOf(name);
  return (
    <span
      aria-hidden
      style={color ? { backgroundColor: color + '26', borderColor: color + '80' } : undefined}
      className={cn(
        'inline-grid shrink-0 place-items-center border font-display font-semibold tracking-wide uppercase',
        color ? 'text-ink-100' : cn(id.wash, id.edge, id.text),
        CREST_SIZES[size],
        className,
      )}
    >
      {monogram(name)}
    </span>
  );
}
