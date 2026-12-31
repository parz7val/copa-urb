import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import { AppHeader, PageContainer } from '@/app/AppHeader';
import { listAdminTournaments } from '@/shared/api/admin';
import { EmptyState, Skeleton } from '@/shared/ui/Primitives';
import { SmartBack } from '@/shared/ui/SmartBack';
import { GeneralTab } from '@/features/admin/GeneralTab';
import { InvitationsTab } from '@/features/admin/InvitationsTab';
import { FixtureTab } from '@/features/admin/FixtureTab';
import { NewsTab } from '@/features/admin/NewsTab';
import { cn } from '@/shared/utils/cn';

type AdminTab = 'general' | 'invitaciones' | 'fixture' | 'noticias';

const TABS: { key: AdminTab; label: string }[] = [
  { key: 'general', label: 'General' },
  { key: 'invitaciones', label: 'Invitaciones' },
  { key: 'fixture', label: 'Fixture' },
  { key: 'noticias', label: 'Noticias' },
];

/**
 * Panel de administracion del torneo.
 *
 * Una sola tira de pestanas y una sola accion acentuada por pestana: el
 * resto son formularios y listas que se leen de un vistazo.
 */
export function AdminPage() {
  const { slug = '' } = useParams();
  const [tab, setTab] = useState<AdminTab>('general');

  const tournaments = useQuery({
    queryKey: ['admin-tournaments'],
    queryFn: listAdminTournaments,
  });

  const tournament = tournaments.data?.items.find((t) => t.slug === slug);

  return (
    <>
      <AppHeader />
      <PageContainer>
        <SmartBack
          to={`/${slug}`}
          label="Volver al torneo"
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-300 transition-colors hover:text-ink-200"
        />

        <header className="mb-6">
          <h1 className="display text-3xl font-semibold text-ink-100">Administracion</h1>
          <p className="mt-1.5 text-sm text-ink-300">{tournament?.name ?? slug}</p>
        </header>

        <nav aria-label="Secciones del panel" className="mb-6 flex gap-6 overflow-x-auto border-b border-pitch-700">
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'relative shrink-0 pb-3 text-sm font-medium transition-colors',
                  active ? 'text-ink-100' : 'text-ink-300 hover:text-ink-200',
                )}
              >
                {t.label}
                {active ? (
                  <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-hype-400" />
                ) : null}
              </button>
            );
          })}
        </nav>

        {tournaments.isLoading ? (
          <Skeleton className="h-64" />
        ) : !tournament ? (
          <EmptyState title="No encontramos ese torneo" hint="Revisa el identificador." />
        ) : (
          <>
            {tab === 'general' ? <GeneralTab tournament={tournament} /> : null}
            {tab === 'invitaciones' ? <InvitationsTab tournament={tournament} /> : null}
            {tab === 'fixture' ? <FixtureTab tournament={tournament} /> : null}
            {tab === 'noticias' ? <NewsTab tournament={tournament} /> : null}
          </>
        )}
      </PageContainer>
    </>
  );
}
