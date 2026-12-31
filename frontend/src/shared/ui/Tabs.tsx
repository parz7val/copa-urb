import { cn } from '@/shared/utils/cn';

export interface TabItem<T extends string> {
  key: T;
  label: string;
  /** Numero o texto corto a la derecha de la etiqueta. */
  meta?: string | number;
}

/**
 * Tira de pestanas.
 *
 * Subrayado activo y scroll horizontal: es el patron que usan las paginas de
 * torneo, donde las pestanas son la navegacion y no caben en una pantalla
 * estrecha.
 */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
  ariaLabel = 'Secciones',
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (key: T) => void;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'scroll-none -mx-4 flex gap-6 overflow-x-auto border-b border-pitch-700 px-4',
        className,
      )}
    >
      {items.map((item) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.key)}
            className={cn(
              'relative shrink-0 pb-3 text-sm font-medium transition-colors',
              active ? 'text-ink-100' : 'text-ink-300 hover:text-ink-200',
            )}
          >
            {item.label}
            {item.meta !== undefined ? (
              <span className="tabular ml-1.5 text-xs text-ink-300">{item.meta}</span>
            ) : null}
            {active ? (
              <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-hype-300" />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
