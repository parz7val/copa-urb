import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/utils/cn';

export type ButtonVariant =
  | 'primary'
  | 'accent'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'warning'
  | 'success'
  | 'info';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';

const VARIANTS: Record<ButtonVariant, string> = {
  // Marca: verde salvia con tinta de la propia superficie.
  primary: 'bg-pitch-500 text-pitch-950 hover:bg-pitch-400 active:brightness-95',
  // Acento hype: la accion mas importante de la pantalla. Una sola vez.
  accent: 'bg-hype-400 text-hype-950 hover:bg-hype-500 active:brightness-95',
  secondary: 'bg-pitch-800 text-ink-100 hover:bg-pitch-700 border border-pitch-600',
  ghost: 'bg-transparent text-ink-200 hover:bg-pitch-800 hover:text-ink-100',
  danger: 'bg-rose-600 text-white hover:bg-rose-500',
  warning: 'bg-amber-500 text-pitch-950 hover:bg-amber-400',
  success: 'bg-pitch-400 text-pitch-950 hover:brightness-95',
  info: 'bg-sky-600 text-white hover:bg-sky-500',
};

const SIZES: Record<ButtonSize, string> = {
  // En cancha los botones tactiles miden 56-72 px de alto.
  sm: 'h-9 px-3 text-sm rounded-lg gap-1.5',
  md: 'h-11 px-4 text-sm rounded-lg gap-2',
  lg: 'h-14 px-5 text-base rounded-xl gap-2',
  xl: 'h-[72px] px-6 text-lg rounded-2xl gap-3 font-semibold',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  block?: boolean;
  'data-testid'?: string;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  block,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-40',
        'select-none touch-manipulation',
        VARIANTS[variant],
        SIZES[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
