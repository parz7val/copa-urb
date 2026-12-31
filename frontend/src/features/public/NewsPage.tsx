import { lazy, Suspense, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Newspaper } from 'lucide-react';

import { AppHeader, PageContainer } from '@/app/AppHeader';
import { getHome, getNews } from '@/shared/api/public';
import { EmptyState, Skeleton } from '@/shared/ui/Primitives';
import { formatDate } from '@/shared/utils/format';

// El renderizador de Markdown pesa: se carga solo cuando hay una noticia
// con cuerpo que mostrar.
const Markdown = lazy(() => import('react-markdown'));

/** Archivo de noticias filtrable por torneo y categoria. */
export function NewsPage() {
  const [tournamentSlug, setTournamentSlug] = useState('');
  const [category, setCategory] = useState('');

  const home = useQuery({ queryKey: ['home'], queryFn: getHome });

  const news = useQuery({
    queryKey: ['news', tournamentSlug, category],
    queryFn: () =>
      getNews({
        tournamentSlug: tournamentSlug || undefined,
        category: category || undefined,
        limit: 50,
      }),
  });

  const items = news.data?.data ?? [];
  const categories = useMemo(
    () => [...new Set(items.map((n) => n.category).filter(Boolean))],
    [items],
  );

  return (
    <>
      <AppHeader />
      <PageContainer className="max-w-3xl">
        <header className="mb-6">
          <h1 className="font-display text-2xl font-semibold break-words text-ink-100 sm:text-3xl">Noticias</h1>
          <p className="mt-1 text-sm text-ink-300">
            Avisos de jornada, sanciones, apertura de inscripciones y champions.
          </p>
        </header>

        <div className="mb-6 flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor="filtro-torneo">
            Torneo
          </label>
          <select
            id="filtro-torneo"
            value={tournamentSlug}
            onChange={(e) => setTournamentSlug(e.target.value)}
            className="h-12 rounded-lg border border-pitch-600 bg-pitch-900 px-3 text-sm text-ink-200 focus:border-pitch-500 focus:outline-none sm:flex-1"
          >
            <option value="">Todos los torneos</option>
            {(home.data?.tournaments ?? []).map((t) => (
              <option key={t.id} value={t.slug}>
                {t.name}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="filtro-categoria">
            Categoria
          </label>
          <select
            id="filtro-categoria"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-12 rounded-lg border border-pitch-600 bg-pitch-900 px-3 text-sm text-ink-200 focus:border-pitch-500 focus:outline-none"
          >
            <option value="">Todas las categorias</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {news.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState title="No hay noticias con esos filtros" icon={<Newspaper className="h-6 w-6" />} />
        ) : (
          <ul className="space-y-8">
            {items.map((n, i) => (
              <li key={n.id} className="border-b border-pitch-800 pb-6 last:border-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {n.isPinned ? (
                    <span className="text-[11px] font-medium text-hype-300">Fijada</span>
                  ) : null}
                  <span className="text-[11px] text-ink-300">
                    {n.publishedAtUtc ? formatDate(n.publishedAtUtc) : 'Sin fecha'}
                  </span>
                  <span className="text-[11px] text-ink-300">{n.category}</span>
                </div>

                <h2
                  className={
                    i === 0
                      ? 'mt-2 font-display text-2xl font-semibold leading-tight text-ink-100'
                      : 'mt-2 text-lg font-semibold leading-snug text-ink-100'
                  }
                >
                  {n.title}
                </h2>
                <p className="mt-1.5 text-sm text-ink-300">{n.summary}</p>

                {n.bodyMd ? (
                  <div className="mt-3 text-sm leading-relaxed text-ink-200 [&_a]:text-pitch-400 [&_li]:ml-4 [&_p]:mb-2 [&_ul]:list-disc">
                    <Suspense fallback={<Skeleton className="h-16 w-full" />}>
                      <Markdown>{n.bodyMd}</Markdown>
                    </Suspense>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </PageContainer>
    </>
  );
}
