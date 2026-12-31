import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Link2, Plus } from 'lucide-react';
import { generateInvitation, listInvitations } from '@/shared/api/admin';
import type { Tournament } from '@/shared/api/types';
import { Button } from '@/shared/ui/Button';
import { Badge, Card, CardHeader, EmptyState, Spinner } from '@/shared/ui/Primitives';
import { useToasts } from '@/shared/ui/Toast';
import { formatDateTime } from '@/shared/utils/format';
import { Field, inputClass } from '@/features/admin/GeneralTab';

/**
 * Invitaciones por urbanizacion.
 *
 * El enlace para compartir es `/:slug/capitan?invite=TOKEN`: el capitan
 * lo abre, canjea el token y define su equipo.
 */
export function InvitationsTab({ tournament }: { tournament: Tournament }) {
  const queryClient = useQueryClient();
  const toast = useToasts((s) => s.push);
  const [urbanization, setUrbanization] = useState('');

  const invitations = useQuery({
    queryKey: ['invitations', tournament.id],
    queryFn: () => listInvitations(tournament.id),
  });

  const generate = useMutation({
    mutationFn: () => generateInvitation(tournament.id, urbanization),
    onSuccess: (inv) => {
      setUrbanization('');
      toast({
        tone: 'success',
        title: 'Invitacion generada',
        description: `Token ${inv.token} para ${inv.urbanization}`,
      });
      void queryClient.invalidateQueries({ queryKey: ['invitations', tournament.id] });
    },
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'No se pudo generar la invitacion',
        description: err instanceof Error ? err.message : undefined,
      }),
  });

  const copyLink = async (token: string) => {
    const url = `${window.location.origin}/${tournament.slug}/capitan?invite=${token}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ tone: 'success', title: 'Enlace copiado', description: url });
    } catch {
      toast({ tone: 'warning', title: 'Copia manual', description: url });
    }
  };

  const items = invitations.data?.items ?? [];

  return (
    <Card>
      <CardHeader
        title="Invitaciones"
        subtitle="Un token por urbanizacion para que el capitan registre su equipo"
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Field label="Urbanizacion">
            <input
              value={urbanization}
              onChange={(e) => setUrbanization(e.target.value)}
              placeholder="Bosque Norte"
              className={`${inputClass} placeholder:text-ink-300`}
            />
          </Field>
        </div>
        <Button
          variant="primary"
          onClick={() => generate.mutate()}
          disabled={generate.isPending || urbanization.trim().length < 2}
        >
          <Plus className="h-4 w-4" /> Generar token
        </Button>
      </div>

      {invitations.isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : items.length === 0 ? (
        <EmptyState title="Todavia no hay invitaciones" />
      ) : (
        <ul className="divide-y divide-pitch-800">
          {items.map((inv) => (
            <li key={inv.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-100">{inv.urbanization}</p>
                <p className="mt-0.5 truncate font-mono text-xs text-ink-300">{inv.token}</p>
                <p className="mt-0.5 text-xs text-ink-300">
                  Creada {formatDateTime(inv.createdAtUtc)}
                  {inv.redeemedAtUtc ? ` · canjeada ${formatDateTime(inv.redeemedAtUtc)}` : ''}
                </p>
              </div>

              <Badge tone={statusTone(inv.status)}>{statusLabel(inv.status)}</Badge>

              <Button size="sm" variant="secondary" onClick={() => void copyLink(inv.token)}>
                <Link2 className="h-3.5 w-3.5" /> Enlace
              </Button>
              <button
                type="button"
                onClick={() =>
                  void navigator.clipboard?.writeText(
                    `${window.location.origin}/${tournament.slug}/capitan?invite=${inv.token}`,
                  )
                }
                className="rounded-lg p-2 text-ink-300 transition-colors hover:bg-pitch-800 hover:text-ink-100"
                title="Copiar enlace"
                aria-label={`Copiar enlace de ${inv.urbanization}`}
              >
                <Copy className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Estado de la invitacion, en palabras. */
function statusLabel(status: string): string {
  switch (status) {
    case 'AVAILABLE':
      return 'Disponible';
    case 'REDEEMED':
      return 'Canjeada';
    case 'REVOKED':
      return 'Revocada';
    default:
      return status;
  }
}

function statusTone(status: string): 'brand' | 'sky' | 'rose' | 'neutral' {
  switch (status) {
    case 'AVAILABLE':
      return 'brand';
    case 'REDEEMED':
      return 'sky';
    case 'REVOKED':
      return 'rose';
    default:
      return 'neutral';
  }
}
