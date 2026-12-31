import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, type ButtonVariant } from '@/shared/ui/Button';
import { cn } from '@/shared/utils/cn';

const LINK_CLASS = 'text-xs text-ink-300 transition-colors hover:text-ink-200';

/**
 * `true` si en el historial de esta pestaña hay una pagina anterior de la app.
 *
 * React Router guarda un indice (`idx`) en el estado de cada entrada del
 * historial: la primera pagina de la app vale 0 y cada navegacion interna lo
 * incrementa. Con indice mayor que cero, `navigate(-1)` devuelve al usuario a
 * la pagina de la que vino. Con indice cero (entrada directa, enlace
 * compartido o pestana nueva) volver atras lo sacaria de la app.
 */
export function useCanGoBack(): boolean {
  const location = useLocation();

  return useMemo(() => {
    const idx = (window.history.state as { idx?: unknown } | null)?.idx;
    return typeof idx === 'number' && idx > 0;
  }, [location.key]);
}

export interface SmartBackState {
  canGoBack: boolean;
  /** "Volver" si vuelve por el historial; la etiqueta de destino si no. */
  label: string;
  goBack: () => void;
}

/**
 * Logica del boton de volver inteligente.
 *
 * Si el usuario llego desde otra pagina de la app, vuelve a esa pagina (con
 * su pestana y su posicion de scroll). Si entro directo, va al destino de
 * respaldo reemplazando la entrada actual, para que el boton de atras del
 * navegador no lo devuelva a esta pagina en bucle.
 */
export function useSmartBack(to: string, fallbackLabel: string): SmartBackState {
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();

  return {
    canGoBack,
    label: canGoBack ? 'Volver' : fallbackLabel,
    goBack: () => {
      if (canGoBack) {
        navigate(-1);
        return;
      }
      navigate(to, { replace: true });
      window.scrollTo({ top: 0 });
    },
  };
}

export interface SmartBackProps {
  /** Destino de respaldo cuando no hay historial de la app. */
  to: string;
  /** Etiqueta en ese caso: "Volver al torneo", "Volver al inicio", "Salir". */
  label: string;
  /** `link` es el enlace de texto de las paginas; `button`, un boton. */
  variant?: 'link' | 'button';
  /** Estilo del boton cuando `variant` es `button`. */
  buttonVariant?: ButtonVariant;
  /** Clases del enlace (reemplazan las de por defecto). */
  className?: string;
}

/**
 * Boton de volver.
 *
 * En lugar de un enlace fijo a la pagina padre, decide a donde ir segun de
 * donde vino el usuario.
 */
export function SmartBack({
  to,
  label,
  variant = 'link',
  buttonVariant = 'secondary',
  className,
}: SmartBackProps) {
  const back = useSmartBack(to, label);

  if (variant === 'button') {
    return (
      <Button
        variant={buttonVariant}
        onClick={back.goBack}
        icon={<ArrowLeft className="h-4 w-4" />}
        title={back.canGoBack ? 'Volver a la pagina anterior' : label}
      >
        {back.label}
      </Button>
    );
  }

  return (
    <button
      type="button"
      onClick={back.goBack}
      className={cn('inline-flex min-h-11 items-center gap-1.5', className ?? LINK_CLASS)}
      title={back.canGoBack ? 'Volver a la pagina anterior' : label}
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      {back.label}
    </button>
  );
}
