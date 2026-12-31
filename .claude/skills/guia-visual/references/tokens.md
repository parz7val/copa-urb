# Tokens — definicion, cambio de paleta y comprobaciones

## 1. Regla de oro

**`frontend/src/index.css` es el unico fichero donde vive la paleta.** El codigo usa
tokens (`pitch-*`, `ink-*`, `hype-*`, `id-*`), nunca valores literales. Cambiar los colores de la aplicacion
consiste en editar el bloque `@theme` de ese fichero y nada mas.

Por eso el codigo nunca debe contener un hex. Un hex en un componente es un color que se
escapa del control central y hay que devolverlo al tema.

## 2. Bloque `@theme` (estado actual)

Tailwind v4 es *config-first*: no hay `tailwind.config.js`. Todo se declara en
`frontend/src/index.css` dentro de `@theme`.

```css
@import 'tailwindcss';

@theme {
  /* --- Marca: ash-grey y sus claros --- */
  --color-pitch-600: #3b423f;  /* neutro        · borde estandar */
  --color-pitch-500: #9fb8ad;  /* ash-grey      · relleno de marca */
  --color-pitch-400: #b9cec5;  /* ash claro     · hover / exito */
  --color-pitch-300: #d3e2dc;  /* ash mas claro · texto de acento */

  /* --- Superficies: negro y grises neutros, para luz nocturna --- */
  --color-pitch-950: #000000;  /* negro · fondo de pagina */
  --color-pitch-900: #0b0d0c;  /* fondo de app */
  --color-pitch-850: #121514;  /* superficie elevada */
  --color-pitch-800: #181c1a;  /* tarjeta */
  --color-pitch-700: #232926;  /* hover / borde fuerte */

  /* --- Texto: derivaciones de alabaster-grey y dust-grey --- */
  --color-ink-100: #e6e8e6;  /* alabaster-grey · principal */
  --color-ink-200: #ced0ce;  /* dust-grey      · secundario */
  --color-ink-300: #959995;  /* terciario / muted */
  --color-ink-400: #666b67;  /* deshabilitado / decorativo */

  /* --- Acento: egyptian-blue, el resalte escaso --- */
  --color-hype-400: #0a369d;  /* azul egipcio · relleno: boton, en vivo, foco */
  --color-hype-500: #1247c4;  /* hover del relleno */
  --color-hype-300: #8fb1ff;  /* texto, bordes, tintes y puntos sobre oscuro */
  --color-hype-950: #e6e8e6;  /* alabaster · tinta sobre hype-400 */

  /* --- Identidad: paleta hype secundaria de Onefootball --- */
  --color-id-pink: #ff10b8;      --color-id-pink-ink: #ff7ad9;
  --color-id-orange: #ff7800;    --color-id-orange-ink: #ffa45c;
  --color-id-blue: #2d3ef1;      --color-id-blue-ink: #97a2ff;
  --color-id-purple: #9600ff;    --color-id-purple-ink: #cf8bff;

  /* --- Tipografia --- */
  --font-display: 'Barlow Condensed', 'Familjen Grotesk', system-ui, sans-serif;
  --font-sans: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  --font-mono: ui-monospace, 'SFMono-Regular', 'JetBrains Mono', Menlo, monospace;
}
```

### Cambio de paleta (2026-12-31) — de verdes a ash-grey + azul egipcio

| Token | Antes | Ahora | Impacto |
| :--- | :--- | :--- | :--- |
| `pitch-950..700` | verdes casi negros | `#000000` … `#232926` | Superficies neutras derivadas del negro. |
| `pitch-600` | `#36393b` | `#3b423f` | Borde estandar neutro. |
| `pitch-500` | `#62a87c` | `#9fb8ad` | Ash-grey: relleno de marca. |
| `pitch-400` | `#7ee081` | `#b9cec5` | Ash claro: hover del principal y exito. |
| `pitch-300` | `#a6e5a8` | `#d3e2dc` | Texto de acento. |
| `ink-100..400` | marfil lavanda / grises violetas | `#e6e8e6`, `#ced0ce`, `#959995`, `#666b67` | Alabaster-grey, dust-grey y derivados. |
| `hype-400` | `#e1ff57` | `#0a369d` | Egyptian-blue: relleno del acento. |
| `hype-500` | `#c9e63c` | `#1247c4` | Hover del relleno. |
| `hype-300` | — | `#8fb1ff` | Nuevo: texto, bordes, tintes, LiveDot y subrayado del acento sobre oscuro. |
| `hype-950` | `#0a0f04` | `#e6e8e6` | Alabaster: tinta sobre `hype-400`. |
| `id-pink/orange/blue/purple` | sin cambios | `#ff10b8` … | Color de identidad de un equipo. |

En componentes, `text-hype-400` → `text-hype-300`, los tintes/bordes `hype-400/N` →
`hype-300/N` y los indicadores solidos (`LiveDot`, subrayado de pestana) → `bg-hype-300`.
El `bg-hype-400` con `text-hype-950` se mantiene para el boton de acento.

### Luminancias (WCAG) — el ramp tiene que seguir siendo monótono

| Token | L | | Token | L |
| :--- | ---: | --- | :--- | ---: |
| `pitch-950` | 0.0000 | | `pitch-400` | 0.5849 |
| `pitch-900` | 0.0039 | | `pitch-300` | 0.7341 |
| `pitch-850` | 0.0072 | | `ink-400` | 0.1432 |
| `pitch-800` | 0.0110 | | `ink-300` | 0.3134 |
| `pitch-700` | 0.0208 | | `ink-200` | 0.6269 |
| `pitch-600` | 0.0519 | | `ink-100` | 0.8025 |
| `pitch-500` | 0.4467 | | `hype-300` | 0.4450 |
| `hype-400` | 0.0514 | | `hype-950` | 0.8025 |

## 3. Como se cambia la paleta (el camino barato)

Cambiar un color son **tres lineas** en `frontend/src/index.css` y nada mas:

```css
/* Cambiar el relleno de marca */
--color-pitch-500: #9fb8ad;   /* nuevo color de marca */
```

Si se cambia el acento (`hype-400`), revisar tambien `hype-300` (tinte claro para texto
y bordes sobre oscuro), `hype-500` (hover del relleno) y `hype-950` (tinta sobre el
relleno), y mantener los contrastes de `references/paleta.md`.

Despues:

1. Revisar el contraste del nuevo valor contra `pitch-900` (ver la matriz de
   `references/paleta.md`). Si baja de 4.5:1 como texto, no sirve como texto.
2. `npm run build` y comprobar que el CSS emitido contiene el valor nuevo:
   `grep -oE '\-\-color-pitch-500: ?#[0-9a-f]{6}' frontend/dist/assets/index-*.css`

No hay que tocar ningun componente, porque ninguno contiene un color literal.

Si el cambio afecta a un color **semantico** (un estado, no la marca), hay que revisar
ademas las recetas de `references/componentes.md`: por ejemplo, cambiar `pitch-400` afecta
al punto de "en vivo", al foco global y al hover del boton principal, y esos tres van
juntos por diseno.

## 4. La landing usa los mismos tokens

`docs/landing/landing-presentacion.html` es una maqueta estatica con su propio Tailwind
(CDN). Para que no diverja de la aplicacion, su bloque `tailwind.config` replica los
mismos valores:

```js
colors: {
  pitch: { 950:'#000000', 900:'#0b0d0c', 850:'#121514', 800:'#181c1a', 700:'#232926',
           600:'#3b423f', 500:'#9fb8ad', 400:'#b9cec5', 300:'#d3e2dc' },
  ink:   { 100:'#e6e8e6', 200:'#ced0ce', 300:'#959995', 400:'#666b67' },
  hype:  { 400:'#0a369d', 500:'#1247c4', 300:'#8fb1ff', 950:'#e6e8e6' },
}
```

Cuando cambie la paleta hay que replicar el cambio aqui. Si se olvida, la presentacion
comercial y el producto real muestran marcas distintas.

## 5. Migracion desde el tema anterior (ya aplicada)

El codigo usaba `slate-*` (274 usos) y `emerald-*` (113 usos) de Tailwind: un gris
azulado que choca con el tono verde del producto, y un verde saturado que no es el verde de
la marca. Se sustituyeron por los tokens semanticos.

### Tabla de equivalencias aplicada

| Legacy | Nuevo | Nota |
| :--- | :--- | :--- |
| `text-slate-50` | `text-ink-100` | Cifras grandes (marcador, dorsal) |
| `text-slate-100` | `text-ink-100` | Titulos y texto principal |
| `text-slate-200` | `text-ink-200` | Titulos de tarjeta |
| `text-slate-300` | `text-ink-200` | Texto secundario |
| `text-slate-400` | `text-ink-300` | Texto terciario |
| `text-slate-500` | `text-ink-300` | Metadatos, iconos inertes, placeholders |
| `text-slate-600` | `text-ink-400` | Deshabilitado / decorativo |
| `bg-slate-400` | `bg-ink-400` | Punto decorativo (marcador de evento) |
| `bg-slate-400/20` | `bg-pitch-700` | Fila resaltada de tabla |
| `bg-emerald-500` | `bg-pitch-500` | Relleno principal |
| `bg-emerald-400` | `bg-pitch-400` | Relleno hover / vivo |
| `bg-emerald-600` | `bg-pitch-500` | Boton de exito |
| `bg-emerald-500/5,10,15,20` | `bg-pitch-500/5,10,15,20` | Tinte de badge |
| `text-emerald-100/200/300` | `text-pitch-300` | Texto de acento sobre fondo oscuro |
| `text-emerald-400` | `text-pitch-400` | Acento (logo, icono) |
| `border-emerald-500` | `border-pitch-500` | Borde de acento |
| `border-emerald-400` | `border-pitch-400` | Borde de acento fuerte |
| `border-emerald-300` | `border-pitch-400` | Borde en hover de grupo |
| `border-emerald-400/70,80` | `border-pitch-400/70,80` | Tintes |
| `focus:border-emerald-500` | `focus:border-pitch-500` | Foco de input |
| `outline: emerald-400` (en `index.css`) | `outline: pitch-400` | Foco global |

`text-white` **no** se sustituyo: sus cuatro usos estan sobre rellenos saturados
(`rose-600`, `sky-600`, `rose-500`), donde el blanco da mas contraste que el marfil.

El tono del badge `emerald` se renombro a `brand` (11 usos): el nombre ya no miente.

### Script de sustitucion (por si hay que repetirla)

Desde `frontend/`:

```bash
perl -pi -e '
  s/\bborder-emerald-300\b/border-pitch-400/g;
  s/\bbg-slate-400\/20\b/bg-pitch-700/g;
  s/\bbg-slate-400\b/bg-ink-400/g;
  s/\bslate-50\b/ink-100/g;
  s/\bslate-100\b/ink-100/g;
  s/\bslate-200\b/ink-200/g;
  s/\bslate-300\b/ink-200/g;
  s/\bslate-400\b/ink-300/g;
  s/\bslate-500\b/ink-400/g;
  s/\bslate-600\b/ink-400/g;
  s/\bemerald-100\b/pitch-300/g;
  s/\bemerald-200\b/pitch-300/g;
  s/\bemerald-300\b/pitch-300/g;
  s/\bemerald-400\b/pitch-400/g;
  s/\bemerald-500\b/pitch-500/g;
  s/\bemerald-600\b/pitch-500/g;
' $(grep -rl --include=*.tsx --include=*.ts -E "slate-[0-9]|emerald-[0-9]" src)
```

Ojo con el orden: `slate-50` antes que `slate-500` y `bg-slate-400/20` antes que
`bg-slate-400`. Sin los limites `\b`, un patron se come a otro.

### Casos que el script no puede resolver

- **Pares colapsados.** `slate-200` y `slate-300` van ambos a `ink-200`, y `emerald-300`
  a `pitch-300`: hay combinaciones donde el estado base y el hover se quedan en el mismo
  color y el hover deja de verse. Se detectan buscando un `hover:` que repita el color
  base, y se corrigen a mano.
- **Tonos con nombre.** `BadgeTone` incluia `'emerald'`; el nombre de un identificador no
  lo cambia un script de clases. Renombrar a mano.
- **Gris de texto que no es gris de texto.** `slate-500` es el gris de metadatos del tema
  viejo, pero a 3.9:1 sobre `pitch-900` tampoco cumplia AA. Mapeado a `ink-400` (2.97:1)
  quedaba todavia peor: 43 usos de texto informative por debajo del minimo. La correccion
  es `slate-500` → **`ink-300`** (4.9:1), dejando `ink-400` para lo decorativo y lo
  deshabilitado, que es lo unico que puede sostener 2.97:1 sin incumplir.
- **Textos sobre superficies de color.** `text-white` se conserva: sus usos estan sobre
  rellenos saturados (`rose-600`, `sky-500`), donde el blanco da mas contraste que el
  marfil de la marca.

### Comprobacion de contraste (la que de verdad importa)

Un mapeo correcto sobre el papel puede fallar en el navegador. El metodo fiable es medir
el DOM renderizado: para cada nodo de texto, leer su color computado, composed con su
alpha, y compararlo con el fondo efectivo (el primer ancestro con fondo opaco). El umbral
es 4.5:1, o 3:1 para texto grande (>=18.66px, o >=14px en negrita).

```bash
# Version estatica: pares declarados en el mismo className
# Version real: rastreador DOM con Playwright sobre la app en marcha
```

La version estatica sirve para detectar la mayoria; la version DOM es la que cierra el
caso, porque ve el fondo real (herencias, opacidades, tintes) en vez de suponerlo.

## 6. Comprobaciones

```bash
# 1. No debe quedar ningun color legacy
grep -rn "slate-[0-9]\|emerald-[0-9]" frontend/src frontend/index.html \
  docs/landing/landing-presentacion.html || echo "OK: sin legacy"

# 2. No debe quedar ningun hex fuera del tema
grep -rnE "#[0-9a-fA-F]{3,8}\b" frontend/src --include=*.tsx \
  | grep -v index.css || echo "OK: sin hex en componentes"

# Excepcion: el color que elige el capitan para su equipo es DATO, no tema.
# Aparece en CaptainPage.tsx como valor por defecto y como ejemplo del formulario.

# 3. Foco global en el color de marca
grep -n "outline" frontend/src/index.css

# 4. Compila, pasa los tests y el CSS emitido lleva los tokens
cd frontend && npx tsc -b && npm test && npm run build
grep -oE '\-\-color-(pitch|ink|hype)-[0-9]+: ?#[0-9a-f]{6}' dist/assets/index-*.css | sort -u
```

> `npm run typecheck` esta roto de origen: el flag `--noEmit false` choca con
> `allowImportingTsExtensions` en `tsconfig.app.json`, y ademas emite `.js` dentro de `src/`.
> Usar `npx tsc -b` (sin flags), que es lo que ejecuta el build.

## 7. Ficheros que tocan el tema

| Fichero | Que controla |
| :--- | :--- |
| `frontend/src/index.css` | `@theme` (tokens), `@layer base` (fondo, foco, scrollbar, `.tabular`), `@layer utilities` (`.surface`, `.safe-bottom`), `prefers-reduced-motion` |
| `frontend/index.html` | `bg-pitch-950 text-ink-100` en el `<body>` |
| `frontend/src/shared/ui/Primitives.tsx` | `Card`, `CardHeader`, `Badge` (+ `TONES`), `LiveDot`, `Spinner`, `EmptyState`, `Skeleton` |
| `frontend/src/shared/ui/Button.tsx` | `VARIANTS` y `SIZES` |
| `frontend/src/shared/ui/Modal.tsx` | Superficie y overlay |
| `frontend/src/shared/ui/Toast.tsx` | Notificaciones |
| `docs/landing/landing-presentacion.html` | Replica de los tokens para la presentacion |
