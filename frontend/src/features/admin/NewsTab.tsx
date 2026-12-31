import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Newspaper, Pin, Plus, Trash2 } from 'lucide-react';
import { createNews, deleteNews, updateNews } from '@/shared/api/admin';
import { getNews } from '@/shared/api/public';
import type { Tournament } from '@/shared/api/types';
import { Button } from '@/shared/ui/Button';
import { Badge, Card, CardHeader, EmptyState } from '@/shared/ui/Primitives';
import { useToasts } from '@/shared/ui/Toast';
import { formatDateTime } from '@/shared/utils/format';
import { Field, inputClass } from '@/features/admin/GeneralTab';

/** Noticias y comunicados del torneo. */
export function NewsTab({ tournament }: { tournament: Tournament }) {
  const queryClient = useQueryClient();
  const toast = useToasts((s) => s.push);

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [bodyMd, setBodyMd] = useState('');
  const [category, setCategory] = useState('COMUNICADO');
  const [pinned, setPinned] = useState(false);

  const news = useQuery({
    queryKey: ['news', tournament.slug, ''],
    queryFn: () => getNews({ tournamentSlug: tournament.slug, limit: 100 }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['news'] });
    void queryClient.invalidateQueries({ queryKey: ['home'] });
  };

  const create = useMutation({
    mutationFn: () =>
      createNews({
        tournamentSlug: tournament.slug,
        title,
        category,
        summary,
        bodyMd,
        isPinned: pinned,
        isPublished: true,
      }),
    onSuccess: () => {
      toast({ tone: 'success', title: 'Noticia publicada' });
      setTitle('');
      setSummary('');
      setBodyMd('');
      setPinned(false);
      invalidate();
    },
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'No se pudo publicar',
        description: err instanceof Error ? err.message : undefined,
      }),
  });

  const toggle = useMutation({
    mutationFn: ({ id, published }: { id: string; published: boolean }) =>
      updateNews(id, { isPublished: published }),
    onSuccess: invalidate,
  });

  const pin = useMutation({
    mutationFn: ({ id, isPinned: value }: { id: string; isPinned: boolean }) =>
      updateNews(id, { isPinned: value }),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: deleteNews,
    onSuccess: () => {
      toast({ tone: 'success', title: 'Noticia eliminada' });
      invalidate();
    },
  });

  const items = news.data?.data ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Publicar noticia" subtitle="Markdown permitido en el cuerpo" />
        <div className="space-y-3">
          <Field label="Titulo">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Resumen">
              <input
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Categoria">
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Cuerpo (Markdown)">
            <textarea
              value={bodyMd}
              onChange={(e) => setBodyMd(e.target.value)}
              rows={6}
              className={`${inputClass} h-auto py-2.5`}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm text-ink-200">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="h-4 w-4"
            />
            Fijar arriba
          </label>
          <Button
            variant="primary"
            onClick={() => create.mutate()}
            disabled={create.isPending || title.trim().length < 3}
          >
            <Plus className="h-4 w-4" /> Publicar
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader title="Publicadas" subtitle={`${items.length} noticias`} />
        {items.length === 0 ? (
          <EmptyState title="Sin noticias publicadas" icon={<Newspaper className="h-6 w-6" />} />
        ) : (
          <ul className="divide-y divide-pitch-800">
            {items.map((n) => (
              <li key={n.id} className="flex flex-wrap items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="text-xs text-ink-300">{categoryLabel(n.category)}</span>
                    {n.isPinned ? (
                      <span className="inline-flex items-center gap-1 text-xs text-ink-200">
                        <Pin className="h-3 w-3" /> Fijada
                      </span>
                    ) : null}
                    <Badge tone={n.isPublished ? 'brand' : 'neutral'}>
                      {n.isPublished ? 'Publicada' : 'Borrador'}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium text-ink-100">{n.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-ink-300">{n.summary}</p>
                  <p className="mt-1 text-xs text-ink-300">
                    {formatDateTime(n.publishedAtUtc ?? n.createdAtUtc)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => pin.mutate({ id: n.id, isPinned: !n.isPinned })}
                    className="rounded-lg p-2 text-ink-300 transition-colors hover:bg-pitch-800 hover:text-ink-100"
                    title={n.isPinned ? 'Quitar de fijadas' : 'Fijar arriba'}
                    aria-label={n.isPinned ? `Quitar ${n.title} de fijadas` : `Fijar ${n.title}`}
                  >
                    <Pin className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggle.mutate({ id: n.id, published: !n.isPublished })}
                    className="rounded-lg px-2 py-2 text-xs text-ink-300 transition-colors hover:bg-pitch-800 hover:text-ink-100"
                  >
                    {n.isPublished ? 'Despublicar' : 'Publicar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove.mutate(n.id)}
                    className="rounded-lg p-2 text-ink-300 transition-colors hover:bg-pitch-800 hover:text-rose-300"
                    title="Eliminar"
                    aria-label={`Eliminar ${n.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/** "COMUNICADO" -> "Comunicado". */
function categoryLabel(category: string): string {
  if (!category) return category;
  return category.charAt(0).toUpperCase() + category.slice(1).toLowerCase();
}
