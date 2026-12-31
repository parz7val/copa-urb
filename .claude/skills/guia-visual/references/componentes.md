# Recetas de componentes

Clases listas para copiar. Todas usan los tokens de `pitch-*`, `ink-*`, `hype-*` e
`id-*`. Los patrones que ya existen en `frontend/src/shared/ui/` son la referencia: cuando
necesites un componente nuevo, copia el primitivo en vez de inventar el JSX.

## 0. Los tonos del badge

```ts
export type BadgeTone = 'neutral' | 'brand' | 'hype' | 'amber' | 'rose' | 'sky' | 'purple';
```

| Tono | Cuando |
| :--- | :--- |
| `neutral` | Rol o etiqueta sin carga semantica |
| `brand` | Confirmado, con la marca |
| `hype` | Lo que esta en juego ahora: en vivo, MVP, la accion clave |
| `amber` / `rose` / `sky` | Aviso, sancion, informativo |
| `purple` | Rol admin (violeta de identidad) |

Un badge sin texto no dice nada: se elimina.

---

## 1. Botones — `shared/ui/Button.tsx`

```ts
const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-pitch-500 text-pitch-950 hover:bg-pitch-400 active:brightness-95',
  accent: 'bg-hype-400 text-hype-950 hover:bg-hype-500 active:brightness-95',
  secondary: 'bg-pitch-800 text-ink-100 hover:bg-pitch-700 border border-pitch-600',
  ghost: 'bg-transparent text-ink-200 hover:bg-pitch-800 hover:text-ink-100',
  danger: 'bg-rose-600 text-white hover:bg-rose-500',
  warning: 'bg-amber-500 text-pitch-950 hover:bg-amber-400',
  success: 'bg-pitch-400 text-pitch-950 hover:brightness-95',
  info: 'bg-sky-600 text-white hover:bg-sky-500',
};
```

| Variante | Cuando | Nota |
| :--- | :--- | :--- |
| `primary` | La accion de marca de la app (iniciar sesion, enviar) | Relleno `pitch-500` + texto `pitch-950` |
| `accent` | **Una sola vez por pantalla**: la accion mas importante | Relleno `hype-400` + texto `hype-950` |
| `secondary` | Accion secundaria, filtros, acciones de tarjeta | Borde `pitch-600` |
| `ghost` | Accion terciaria, icono con etiqueta | Sin borde |
| `success` / `danger` / `warning` / `info` | Estados concretos | |

Tamanos: `sm` 36px · `md` 44px · `lg` 56px · `xl` 72px.
En la consola de mesa, todo lo que se pulsa con el pie o de pie: `lg` o `xl`.

**Regla**: si hay dos botones filled en pantalla, uno es `primary` y el otro `secondary`.
Dos `primary` compiten y el usuario no sabe cual es el principal. Y el `accent` no se
repite: es el acento de la pantalla.

---

## 2. Tarjetas y cabeceras de seccion — `shared/ui/Primitives.tsx`

```tsx
<Card>
  <CardHeader title="Tabla de posiciones" subtitle="Jornada 3" />
  ...
</Card>
```

`CardHeader` es un **titulo de seccion**, no una etiqueta: el texto va en `.display` y
`text-xl`. No hay linea pequeña encima, ni version en caja alta diminuta, ni numero de
seccion. El subtitulo va debajo en `text-xs text-ink-300`.

`Card` aplica `surface rounded-2xl p-4`. Para el elemento vivo del torneo, el borde se
marca de forma permanente: `border-hype-400/30`.

---

## 3. Escudo de equipo — `shared/ui/Crest.tsx`

```tsx
<Crest name={team.name} size="sm" />
<Crest name={team.name} size="md" color={team.colorHex} />
```

No hay imagenes de escudo en el proyecto, asi que se compone con las iniciales en display
sobre el lavado del color de identidad. El texto va siempre en `ink-100` cuando el color
es real, para que el contraste no dependa del color del equipo.

---

## 4. Tira de pestanas — `shared/ui/Tabs.tsx`

```tsx
<Tabs
  items={[{ key: 'partidos', label: 'Partidos' }, { key: 'tabla', label: 'Tabla' }]}
  value={tab}
  onChange={setTab}
/>
```

Subrayado activo en `hype-400` (2px), scroll horizontal en movil. Es el patron de las
paginas de torneo: las pestanas son la navegacion.

---

## 5. Estado en vivo

```tsx
<LivePill />                 {/* punto + "En vivo" */}
<LivePill label="Directo" />
```

`LiveDot` es un punto **solido** en `hype-400`, sin pulso. El brillo es el acento de la
pantalla: no se gasta en una animacion que compite con el marcador de la mesa. El color
nunca va solo: siempre con su palabra.

En la mesa tecnica, el estado en vivo es `LivePill` en `hype-400` sobre `pitch-950`.

---

## 6. Fila de partido — `features/public/MatchRow.tsx`

Tres zonas: tiempo o estado a la izquierda (`w-12`), los dos equipos con su escudo en el
centro, el marcador a la derecha (`w-16`). La fila entera es el enlace: sin insignia de
estado repetido en cada fila y sin flecha.

El marcador usa `.tabular` y `font-display`.

---

## 7. Cifras que no deben bailar

Cronometro, marcador y dorsales: siempre `.tabular`.

```tsx
<span className="tabular font-display text-5xl font-semibold text-ink-100">
  {homeScore}<span className="mx-2 text-ink-400">-</span>{awayScore}
</span>
```

Un digito que cambia de ancho (1 -> 0) desplaza el resto de la linea. En la mesa, con dos
tablets mirando a la vez, eso se lee como un error de marcador.

---

## 8. Modales — `shared/ui/Modal.tsx`

Fondo del overlay: `bg-black/70 backdrop-blur-sm`. Superficie: `surface rounded-2xl p-5
shadow-2xl`. La sombra es la unica excepcion a "sin sombras": el modal flota sobre el
contenido.

El boton de cerrar: `rounded-lg p-1 text-ink-300 hover:bg-pitch-700 hover:text-ink-100`.

---

## 9. Inputs y formularios

```tsx
<input
  className="h-11 w-full rounded-lg border border-pitch-600 bg-pitch-900 px-3 text-sm
             text-ink-100 placeholder:text-ink-300
             focus:border-pitch-500 focus:outline-none"
/>
```

| Estado | Borde | Texto |
| :--- | :--- | :--- |
| Reposo | `border-pitch-600` | `text-ink-100` |
| Foco | `focus:border-pitch-500` + `outline` global `hype-400` | `text-ink-100` |
| Error | `border-rose-500` | `text-rose-300` en el mensaje, debajo del campo |
| Deshabilitado | `border-pitch-700` `opacity-50` | `text-ink-400` |

El mensaje de error va **debajo** del campo, en `text-xs text-rose-300`, y el campo lleva
`aria-invalid`. El error nunca se comunica solo con color.

Todo campo lleva etiqueta: `<label>` con `sr-only` o visible. Un `select` de filtro
lleva `id` + label.

---

## 10. Tablas

```tsx
<thead className="border-b border-pitch-700 text-[11px] text-ink-300">
<tbody className="divide-y divide-pitch-800">
  <tr className="hover:bg-pitch-850/60">
```

- Cabecera: `text-[11px] text-ink-300`, **sin caja alta ni tracking**: una etiqueta de
  tabla pequena no es un rotulo de club.
- Cifras: `.tabular`.
- En movil se ocultan las columnas secundarias (`hidden sm:table-cell`), no se apila todo.

---

## 11. Estados vacios, de carga y de error

```tsx
// Vacio
<EmptyState title="No hay partidos programados" hint="El calendario se publica al cerrar el sorte." icon={<Swords className="h-6 w-6" />} />

// Carga
<Skeleton className="h-14" />
```

El borde discontinuo (`border-dashed`) es la senal de "aun no hay nada aqui", distinta del
borde solido de un contenedor con contenido.

---

## 12. Marca y logo

```tsx
<span className="grid h-8 w-8 place-items-center rounded-lg border border-pitch-500/40 bg-pitch-500/15 text-pitch-400">
  <ShieldCheck className="h-4 w-4" />
</span>
<span className="display text-lg font-semibold text-ink-100">
  Futsal<span className="text-pitch-400">Pro</span>
</span>
```

La marca aparece con `pitch-500/15` de fondo y `pitch-400` de glifo: el icono se lee como
marca, no como un boton pulsable (no lleva `border` ni `hover`).

---

## 13. Cabecera y barras fijas

```tsx
<header className="sticky top-0 z-40 border-b border-pitch-700 bg-pitch-950/90 backdrop-blur">
```

- Fondo: `pitch-950` al 90% + `backdrop-blur` para que el contenido que pasa por debajo
  siga siendo legible.
- Borde inferior: `pitch-700` (mas fuerte que `pitch-600` porque separa dos planos).

La barra inferior de destinos (movil) va fija abajo, con el destino activo en
`text-hype-400` y el resto en `text-ink-300`. Los destinos son Inicio, Torneo (si hay),
Noticias y Acceso o Mesa segun la sesion.

---

## 14. Checklist al anadir un componente

1. ¿Que superficie es? `pitch-950` (pagina) / `900` (vista) / `800` (tarjeta) / `700` (hover).
2. ¿Que borde? `pitch-600` (normal) / `pitch-700` (fuerte) / `pitch-500` (acento) / `hype-400/30` (vivo).
3. ¿Que texto? `ink-100` (principal) / `ink-200` (secundario) / `ink-300` (atenuado).
4. ¿Hace falta acento? **Uno solo** por pantalla: `hype-400`.
5. ¿Las cifras van con `.tabular`?
6. ¿El contraste de cada par texto/fondo es >= 4.5:1 (o >= 3:1 si es texto grande)?
7. ¿El estado se entiende **sin** color? (texto, icono o forma)
8. ¿Hay una etiqueta pequena en caja alta sobre un titulo? Quitarla.
9. ¿Hay tres tarjetas iguales en fila? Romper la rejilla.
10. ¿El control que se pulsa mide al menos 44px? En mesa, 56px o mas.
11. ¿Se ve el foco? No se anula el `outline` sin sustituirlo.
12. ¿Hay un hex suelto o un `slate-*` / `emerald-*`? Eso es un fallo automatico.
