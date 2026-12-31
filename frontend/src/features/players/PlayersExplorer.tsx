import { useState } from 'react';
import { LayoutGrid, List } from 'lucide-react';
import { PitchRoster } from '@/features/players/PitchRoster';
import { PlayersDirectory } from '@/features/players/PlayersDirectory';
import { cn } from '@/shared/utils/cn';

type View = 'pitch' | 'list';

/**
 * Directorio de jugadores con dos vistas.
 *
 * La vista por defecto es la cancha: la plantilla de cada equipo con su
 * formacion y sus suplentes. La lista sigue disponible para buscar por
 * nombre o dorsal y filtrar por equipo.
 */
export function PlayersExplorer({
  slug,
  defaultView = 'pitch',
}: {
  slug: string;
  defaultView?: View;
}) {
  const [view, setView] = useState<View>(defaultView);

  return (
    <div>
      <div className="mb-5 flex justify-end">
        <div
          className="inline-flex rounded-lg border border-pitch-700 bg-pitch-900 p-1"
          role="group"
          aria-label="Vista del directorio"
        >
          <ViewButton
            active={view === 'pitch'}
            onClick={() => setView('pitch')}
            icon={<LayoutGrid className="h-3.5 w-3.5" />}
          >
            Cancha
          </ViewButton>
          <ViewButton
            active={view === 'list'}
            onClick={() => setView('list')}
            icon={<List className="h-3.5 w-3.5" />}
          >
            Lista
          </ViewButton>
        </div>
      </div>

      {view === 'pitch' ? <PitchRoster slug={slug} /> : <PlayersDirectory slug={slug} />}
    </div>
  );
}

function ViewButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
        active ? 'bg-pitch-700 text-ink-100' : 'text-ink-300 hover:text-ink-200',
      )}
    >
      {icon}
      {children}
    </button>
  );
}
