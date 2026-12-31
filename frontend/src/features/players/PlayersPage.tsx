import { useParams } from 'react-router-dom';
import { AppHeader, PageContainer } from '@/app/AppHeader';
import { PlayersExplorer } from '@/features/players/PlayersExplorer';
import { SmartBack } from '@/shared/ui/SmartBack';

/** Pagina del directorio de jugadores: la cancha de cada equipo. */
export function PlayersPage() {
  const { slug = '' } = useParams();

  return (
    <>
      <AppHeader />
      <PageContainer className="max-w-4xl">
        <SmartBack
          to={`/${slug}`}
          label="Volver al torneo"
          className="mb-4 text-xs text-ink-300 hover:text-ink-200"
        />

        <header className="mb-6">
          <h1 className="font-display text-2xl font-semibold break-words text-ink-100 sm:text-3xl">Planteles</h1>
          <p className="mt-1 text-sm text-ink-300">
            Toca una ficha para ver lo que se reporto de ese jugador en los partidos.
          </p>
        </header>

        <PlayersExplorer slug={slug} />
      </PageContainer>
    </>
  );
}
