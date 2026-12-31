import type { ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { KeyRound, LogOut, Newspaper, ShieldCheck, Trophy, User } from 'lucide-react';
import { useSession } from '@/shared/store/session';
import { Badge } from '@/shared/ui/Primitives';
import { cn } from '@/shared/utils/cn';

const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Admin',
  REFEREE: 'Árbitro',
  CAPTAIN: 'Capitán',
};

/**
 * Marca de la aplicacion.
 *
 * El nombre va en display condensado, como el rotulo de un club, y al lado
 * el escudo de la aplicacion.
 */
function Brand({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2">
      <span className="grid h-8 w-8 place-items-center rounded-lg border border-pitch-500/40 bg-pitch-500/15 text-pitch-400">
        <ShieldCheck className="h-4 w-4" />
      </span>
      <span className="display text-lg font-semibold text-ink-100">
        Futsal<span className="text-pitch-400">Pro</span>
      </span>
    </Link>
  );
}

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
}

function BottomNav({ items }: { items: NavItem[] }) {
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Navegacion principal"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-pitch-700 bg-pitch-950/95 backdrop-blur md:hidden"
    >
      <ul className="flex items-stretch">
        {items.map((item) => {
          const active =
            item.to === '/'
              ? pathname === '/'
              : pathname === item.to || pathname.startsWith(`${item.to}/`);
          return (
            <li key={item.to} className="flex-1">
              <Link
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium transition-colors',
                  active ? 'text-hype-400' : 'text-ink-300 hover:text-ink-200',
                )}
              >
                {item.icon}
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Cabecera global.
 *
 * Barra superior en todas las pantallas y barra inferior en el movil, con
 * los destinos principales. El espectador nunca ve pestañas de Admin o de
 * Mesa: el acceso a los roles operativos es un boton discreto.
 */
export function AppHeader({
  compact = false,
  bottomNav = true,
}: {
  compact?: boolean;
  /** La barra inferior se oculta en las zonas operativas. */
  bottomNav?: boolean;
}) {
  const { role, fullName, clear } = useSession();
  const { pathname } = useLocation();
  const { slug } = useParams();
  const inMesa = pathname.endsWith('/mesa');

  if (inMesa) return null;

  const items: NavItem[] = [
    { to: '/', label: 'Inicio', icon: <ShieldCheck className="h-5 w-5" /> },
  ];
  if (slug) {
    items.push({ to: `/${slug}`, label: 'Torneo', icon: <Trophy className="h-5 w-5" /> });
  }
  items.push({ to: '/noticias', label: 'Noticias', icon: <Newspaper className="h-5 w-5" /> });

  if (role === 'REFEREE' || role === 'ADMIN') {
    items.push({
      to: slug ? `/${slug}/mesa` : '/',
      label: 'Mesa',
      icon: <User className="h-5 w-5" />,
    });
  } else {
    items.push({ to: '/login', label: 'Acceso', icon: <KeyRound className="h-5 w-5" /> });
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-pitch-700 bg-pitch-950/90 backdrop-blur">
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-hype-400 focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-hype-950"
        >
          Saltar al contenido
        </a>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Brand />

          <nav aria-label="Secciones" className="hidden items-center gap-5 md:flex">
            <Link
              to="/"
              className={cn(
                'text-sm font-medium transition-colors',
                pathname === '/' ? 'text-ink-100' : 'text-ink-300 hover:text-ink-200',
              )}
            >
              Inicio
            </Link>
            {slug ? (
              <Link
                to={`/${slug}`}
                className={cn(
                  'text-sm font-medium transition-colors',
                  pathname === `/${slug}` ? 'text-ink-100' : 'text-ink-300 hover:text-ink-200',
                )}
              >
                Torneo
              </Link>
            ) : null}
            <Link
              to="/noticias"
              className={cn(
                'text-sm font-medium transition-colors',
                pathname.startsWith('/noticias') ? 'text-ink-100' : 'text-ink-300 hover:text-ink-200',
              )}
            >
              Noticias
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            {role ? (
              <Badge tone={role === 'ADMIN' ? 'sky' : role === 'REFEREE' ? 'brand' : 'neutral'}>
                {ROLE_LABEL[role] ?? role}
                {fullName ? ` · ${fullName}` : ''}
              </Badge>
            ) : null}

            {!compact ? (
              <Link
                to="/login"
                className="hidden items-center gap-1.5 rounded-lg border border-pitch-600 px-3 py-1.5 text-xs font-medium text-ink-200 transition-colors hover:border-pitch-500 hover:text-ink-100 md:inline-flex"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Acceder
              </Link>
            ) : null}

            {role ? (
              <button
                type="button"
                onClick={clear}
                className="rounded-lg p-2 text-ink-300 hover:bg-pitch-800 hover:text-ink-100"
                aria-label="Cerrar sesion"
                title="Cerrar sesion"
              >
                <LogOut className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {bottomNav ? <BottomNav items={items} /> : null}
    </>
  );
}

/** Contenedor de pagina con ancho comodo. */
export function PageContainer({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <main id="contenido" className={cn('mx-auto w-full max-w-6xl px-4 pt-6 pb-24 md:pb-16', className)}>
      {children}
    </main>
  );
}
