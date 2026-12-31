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
  /* --- Marca: los cuatro colores de la paleta Coolors --- */
  --color-pitch-600: #36393b;  /* gris pizarra  · borde estandar */
  --color-pitch-500: #62a87c;  /* verde salvia  · relleno de marca */
  --color-pitch-400: #7ee081;  /* verde vivo    · acento de marca */
  --color-pitch-300: #a6e5a8;  /* verde claro  · texto de acento */

  /* --- Superficies: casi negro con matiz verde, para luz nocturna --- */
  --color-pitch-950: #060b09;  /* fondo de pagina */
  --color-pitch-900: #0b1410;  /* fondo de app */
  --color-pitch-850: #0f1a15;  /* superficie elevada */
  --color-pitch-800: #14231c;  /* tarjeta */
  --color-pitch-700: #1b2f26;  /* hover / borde fuerte */

  /* --- Texto: derivaciones del marfil de la marca --- */
  --color-ink-100: #e5e1ee;  /* principal  */
  --color-ink-200: #b3aec0;  /* secundario */
  --color-ink-300: #857f91;  /* terciario / muted */
  --color-ink-400: #635d70;  /* deshabilitado / decorativo */

  /* --- Acento hype (Onefootball): el acento, usado con tiento --- */
  --color-hype-400: #e1ff57;  /* en vivo, foco, la accion clave */
  --color-hype-500: #c9e63c;  /* hover del acento */
  --color-hype-950: #0a0f04;  /* tinta sobre hype-400 */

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

### Que cambio respecto al tema anterior

| Token | Antes | Ahora | Impacto |
| :--- | :--- | :--- | :--- |
| `pitch-600` | `#274235` | `#36393b` | 61 usos como borde: de verde-gris a pizarra. Es el cambio visible del sistema. |
| `pitch-500` | `#3a5a49` | `#62a87c` | 3 usos (`hover:border-pitch-500`): el hover pasa a marcar acento de marca. |
| `pitch-400` | — | `#7ee081` | Nuevo. Sustituye a `emerald-400`. |
| `pitch-300` | — | `#a6e5a8` | Nuevo. Sustituye a `emerald-300` / `emerald-200`. |
| `ink-100..400` | — | `#e5e1ee` … | Nuevo. Sustituyen a `slate-100/200/300/400/500/600/50`. |
| `hype-400/500/950` | — | `#e1ff57` … | Nuevo (2026-12-31). El acento de Onefootball: en vivo, foco y una sola accion por pantalla. |
| `id-pink/orange/blue/purple` | — | `#ff10b8` … | Nuevo (2026-12-31). Color de identidad de un equipo, al estilo del color de camiseta de Onefootball. |

`pitch-950/900/850/800/700` conservan su valor: ya eran coherentes con el tono del producto.

### Luminancias (WCAG) — el ramp tiene que seguir siendo monótono

| Token | L | | Token | L |
| :--- | ---: | --- | :--- | ---: |
| `pitch-950` | 0.0030 | | `pitch-400` | 0.5934 |
| `pitch-900` | 0.0061 | | `pitch-300` | 0.6698 |
| `pitch-850` | 0.0090 | | `ink-400` | 0.1167 |
| `pitch-800` | 0.0143 | | `ink-300` | 0.2221 |
| `pitch-700` | 0.0241 | | `ink-200` | 0.4366 |
| `pitch-600` | 0.0403 | | `ink-100` | 0.7669 |
| `pitch-500` | 0.3207 | | | |

## 3. Como se cambia la paleta (el camino barato)

Cambiar un color son **tres lineas** en `frontend/src/index.css` y nada mas:

```css
/* De sage a un azul de marca, por ejemplo */
--color-pitch-500: #4f8fd0;   /* nuevo color de marca */
```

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
  pitch: { 950:'#060b09', 900:'#0b1410', 850:'#0f1a15', 800:'#14231c', 700:'#1b2f26',
           600:'#36393b', 500:'#62a87c', 400:'#7ee081', 300:'#a6e5a8' },
  ink:  { 100:'#e5e1ee', 200:'#b3aec0', 300:'#857f91', 400:'#635d70' },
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
grep -oE '\-\-color-(pitch|ink)-[0-9]+: ?#[0-9a-f]{6}' dist/assets/index-*.css | sort -u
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
