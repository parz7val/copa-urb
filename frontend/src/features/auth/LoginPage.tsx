import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, ShieldCheck, Users } from 'lucide-react';
import { AppHeader, PageContainer } from '@/app/AppHeader';
import { loginCaptain, loginStaff } from '@/shared/api/auth';
import { friendlyError } from '@/shared/api/errors';
import { useSession } from '@/shared/store/session';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader } from '@/shared/ui/Primitives';
import { useToasts } from '@/shared/ui/Toast';
import { cn } from '@/shared/utils/cn';

const staffSchema = z.object({
  email: z.string().min(1, 'Ingresa tu correo').email('Correo no valido'),
  password: z.string().min(1, 'Ingresa tu contrasena'),
});

const captainSchema = z.object({
  accessCode: z.string().min(1, 'Ingresa el codigo de equipo'),
  pin: z.string().regex(/^\d{6,8}$/, 'El PIN tiene entre 6 y 8 digitos'),
});

type StaffForm = z.infer<typeof staffSchema>;
type CaptainForm = z.infer<typeof captainSchema>;

type Mode = 'staff' | 'captain';

/**
 * Acceso a la plataforma.
 *
 * Dos puertas: la de staff (admin y arbitros) y la de capitan (codigo de
 * equipo + PIN). El capitan tambien puede entrar con el token de
 * invitacion.
 */
export function LoginPage() {
  const [mode, setMode] = useState<Mode>('staff');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const setSession = useSession((s) => s.setSession);
  const toast = useToasts((s) => s.push);

  const from = (location.state as { from?: string } | null)?.from;

  const staffForm = useForm<StaffForm>({
    resolver: zodResolver(staffSchema),
    defaultValues: { email: '', password: '' },
  });

  const captainForm = useForm<CaptainForm>({
    resolver: zodResolver(captainSchema),
    defaultValues: { accessCode: '', pin: '' },
  });

  const onStaffSubmit = async (values: StaffForm) => {
    setError(null);
    setLoading(true);
    try {
      const res = await loginStaff(values.email, values.password);
      setSession({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken ?? null,
        role: res.role,
        userId: res.userId ?? null,
        fullName: res.fullName ?? null,
        expiresAt: Date.now() + res.expiresIn * 1000,
      });
      toast({ tone: 'success', title: `Sesion iniciada como ${res.role}` });
      navigate(from ?? '/', { replace: true });
    } catch (err) {
      setError(friendlyError(err, 'No se pudo iniciar sesion. Intentalo de nuevo.'));
    } finally {
      setLoading(false);
    }
  };

  const onCaptainSubmit = async (values: CaptainForm) => {
    setError(null);
    setLoading(true);
    try {
      const res = await loginCaptain({ accessCode: values.accessCode, pin: values.pin });
      setSession({
        accessToken: res.accessToken,
        refreshToken: null,
        role: 'CAPTAIN',
        teamId: res.teamId,
        tournamentId: res.tournamentId,
        teamName: res.teamName,
        expiresAt: Date.now() + (res.expiresIn ?? 900) * 1000,
      });
      toast({ tone: 'success', title: `Sesion iniciada: ${res.teamName}` });
      // La zona de capitan vive bajo el slug del torneo: se vuelve al
      // origen de la sesion o al portal.
      navigate(from ?? '/', { replace: true });
    } catch (err) {
      setError(friendlyError(err, 'No se pudo iniciar sesion de capitan.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AppHeader />
      <PageContainer className="max-w-md">
        <Card>
          <CardHeader
            title="Acceso a la plataforma"
            subtitle="Administradores, arbitros y capitanes"
          />

          <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-pitch-700 bg-pitch-950 p-1">
            <ModeButton active={mode === 'staff'} onClick={() => setMode('staff')} icon={<ShieldCheck />}>
              Staff
            </ModeButton>
            <ModeButton
              active={mode === 'captain'}
              onClick={() => setMode('captain')}
              icon={<Users />}
            >
              Capitan
            </ModeButton>
          </div>

          {error ? (
            <p className="mb-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          ) : null}

          {mode === 'staff' ? (
            <form onSubmit={staffForm.handleSubmit(onStaffSubmit)} className="space-y-3">
              <Field label="Correo" error={staffForm.formState.errors.email?.message}>
                <input
                  type="email"
                  autoComplete="username"
                  {...staffForm.register('email')}
                  className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-950 px-3 text-sm text-ink-100 focus:border-pitch-500 focus:outline-none"
                />
              </Field>
              <Field label="Contrasena" error={staffForm.formState.errors.password?.message}>
                <input
                  type="password"
                  autoComplete="current-password"
                  {...staffForm.register('password')}
                  className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-950 px-3 text-sm text-ink-100 focus:border-pitch-500 focus:outline-none"
                />
              </Field>
              <Button type="submit" variant="accent" size="lg" block disabled={loading}>
                <KeyRound className="h-4 w-4" />
                {loading ? 'Entrando...' : 'Entrar'}
              </Button>
            </form>
          ) : (
            <form onSubmit={captainForm.handleSubmit(onCaptainSubmit)} className="space-y-3">
              <Field label="Codigo de equipo" error={captainForm.formState.errors.accessCode?.message}>
                <input
                  autoComplete="off"
                  placeholder="OLIVOS"
                  {...captainForm.register('accessCode')}
                  className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-950 px-3 text-sm uppercase text-ink-100 placeholder:text-ink-300 focus:border-pitch-500 focus:outline-none"
                />
              </Field>
              <Field label="PIN de 6 a 8 digitos" error={captainForm.formState.errors.pin?.message}>
                <input
                  inputMode="numeric"
                  maxLength={8}
                  autoComplete="one-time-code"
                  {...captainForm.register('pin')}
                  className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-950 px-3 text-sm text-ink-100 focus:border-pitch-500 focus:outline-none"
                />
              </Field>
              <Button type="submit" variant="accent" size="lg" block disabled={loading}>
                <KeyRound className="h-4 w-4" />
                {loading ? 'Entrando...' : 'Entrar como capitan'}
              </Button>
              <p className="text-center text-[11px] text-ink-300">
                Si recieniste una invitacion, canjeala primero desde la{' '}
                <Link to="/" className="text-pitch-400 hover:text-pitch-300">
                  pagina del torneo
                </Link>
                .
              </p>
            </form>
          )}
        </Card>
      </PageContainer>
    </>
  );
}

function ModeButton({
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
      className={cn(
        'flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
        active ? 'bg-pitch-700 text-ink-100' : 'text-ink-300 hover:text-ink-200',
        '[&>svg]:h-4 [&>svg]:w-4',
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-ink-200">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-[11px] text-rose-300">{error}</span> : null}
    </label>
  );
}
