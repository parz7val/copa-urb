import type { ReactNode } from 'react';

/**
 * Marcador de un partido.
 *
 * En pantalla ancha es un tablero de tres columnas con la cifra en el centro.
 * En movil se apila en dos filas con el marcador a la derecha: es el patron
 * de fila de partido y aguanta el zoom de texto sin romper el nombre del
 * equipo.
 */
export function ScoreBoard({
  homeName,
  awayName,
  homeSub,
  awaySub,
  homeScore,
  awayScore,
  caption,
}: {
  homeName: string;
  awayName: string;
  homeSub?: string;
  awaySub?: string;
  homeScore: number;
  awayScore: number;
  caption?: ReactNode;
}) {
  return (
    <>
      <div className="hidden items-center gap-4 sm:flex">
        <div className="min-w-0 flex-1 text-right">
          <p className="text-lg font-semibold break-words text-ink-100">{homeName}</p>
          {homeSub ? <p className="mt-0.5 truncate text-xs text-ink-300">{homeSub}</p> : null}
        </div>

        <div className="shrink-0 text-center">
          <p className="tabular font-display text-5xl font-semibold leading-none text-ink-100">
            {homeScore}
            <span className="mx-2 text-ink-400">-</span>
            {awayScore}
          </p>
          {caption ? <div className="mt-2">{caption}</div> : null}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold break-words text-ink-100">{awayName}</p>
          {awaySub ? <p className="mt-0.5 truncate text-xs text-ink-300">{awaySub}</p> : null}
        </div>
      </div>

      <div className="sm:hidden">
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 text-base font-semibold break-words text-ink-100">
            {homeName}
          </span>
          <span className="tabular shrink-0 font-display text-3xl font-semibold leading-none text-ink-100">
            {homeScore}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="min-w-0 text-base font-semibold break-words text-ink-100">
            {awayName}
          </span>
          <span className="tabular shrink-0 font-display text-3xl font-semibold leading-none text-ink-100">
            {awayScore}
          </span>
        </div>
        {caption ? <div className="mt-3">{caption}</div> : null}
      </div>
    </>
  );
}
