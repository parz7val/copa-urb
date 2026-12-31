---
name: guia-visual
description: Guia visual y paleta de marca de Copa Urb / FutsalPro. Definicion de tokens de color (familias pitch-*, ink-*, hype-* e id-*), escala dark pitch, acento hype, roles semanticos, contraste accesible, tipografia, radios, tamano tactil y recetas de componentes. Usar al crear o revisar UI en frontend/src (botones, badges, tarjetas, tablas, estados en vivo, formularios, cronometro), al elegir colores, al anadir un componente nuevo, o cuando se pida "paleta", "colores", "tema", "guia visual", "estilos", "branding" o "accesibilidad de contraste".
---

# Guia visual — Copa Urb / FutsalPro

Sistema visual **"Cobalt nocturno"**: fondo negro y superficies grises neutras para
legibilidad bajo luz nocturna y en exteriores, **ash-grey** (`#9fb8ad`) como color de marca
y **azul egipcio** (`#0a369d`) como acento escaso: lo vivo, el foco y una sola accion por
pantalla.

La estructura de pantallas sigue el lenguaje de Onefootball: una sola pieza focal por
pantalla, barra inferior de destinos en movil, tira de pestanas con subrayado, listas de
partidos con escudos y marcador, y el estado "en vivo" inconfundible.

Fuente de verdad de la paleta: la paleta base de cinco colores
`#000000`, `#e6e8e6`, `#ced0ce`, `#9fb8ad`, `#0a369d` (negro, alabaster-grey, dust-grey,
ash-grey, egyptian-blue) y sus derivaciones para superficies, textos y tintes.

## 1. Los colores de marca

| Color | Hex | Token | Rol unico |
| :--- | :--- | :--- | :--- |
| Negro | `#000000` | `pitch-950` | Fondo de pagina y barras fijas |
| Alabaster-grey | `#e6e8e6` | `ink-100` / `hype-950` | Texto principal y tinta sobre el azul egipcio |
| Dust-grey | `#ced0ce` | `ink-200` | Texto secundario y descripciones |
| Ash-grey | `#9fb8ad` | `pitch-500` | Color de marca: relleno de la accion principal |
| Egyptian-blue | `#0a369d` | `hype-400` | **El acento**: en vivo, foco y la accion clave |

## 2. El acento azul (egyptian-blue)

| Token | Hex | Rol |
| :--- | :--- | :--- |
| `hype-400` | `#0a369d` | **El relleno del acento**: boton clave, en vivo, foco. Lleva texto `hype-950` (alabaster, 8.4:1) |
| `hype-500` | `#1247c4` | Hover del relleno (6.3:1 con `hype-950`) |
| `hype-300` | `#8fb1ff` | **El acento sobre oscuro**: texto, bordes, tintes, punto en vivo y subrayado (9.2:1 sobre `pitch-900`) |
| `hype-950` | `#e6e8e6` | Tinta sobre `hype-400` |

Regla dura: **un acento por pantalla**. El azul marca una sola cosa a la vez. Si la
pantalla entera esta en azul, nada esta destacado. Nunca se usa como fondo de una seccion
entera ni como relleno grande. El `hype-400` puro solo se usa como relleno solido (con
texto `hype-950`); sobre superficies oscuras, texto, bordes y tintes van en `hype-300`.

## 3. La paleta de identidad

Onefootball identifica a cada club con el color de su camiseta. Aqui no hay escudos ni
fotos, asi que cada equipo recibe un color estable derivado de su nombre
(`identityOf()` en `shared/ui/Crest.tsx`), y cuando el backend trae el color real del
equipo (`colorHex`), ese se usa como lavado del escudo.

| Token | Hex | Tinta sobre oscuro |
| :--- | :--- | :--- |
| `id-pink` | `#ff10b8` | `id-pink-ink` `#ff7ad9` |
| `id-orange` | `#ff7800` | `id-orange-ink` `#ffa45c` |
| `id-blue` | `#2d3ef1` | `id-blue-ink` `#97a2ff` |
| `id-purple` | `#9600ff` | `id-purple-ink` | `#cf8bff` |

El color de identidad va como **lavado, borde o carril**. Nunca es el unico portador de
informacion: el nombre del equipo va siempre al lado.

## 4. Familias de tokens

Definidas en `frontend/src/index.css` dentro de `@theme` (Tailwind v4, config CSS-first).
**Solo se usan estos tokens. Jamas hex sueltos ni las clases `slate-*` / `emerald-*` de
Tailwind.**

`frontend/src/index.css` es el **unico** fichero donde vive la paleta.

**`pitch-*` — superficies y marca** (de mas oscuro a mas claro)

| Token | Hex | Uso |
| :--- | :--- | :--- |
| `pitch-950` | `#000000` | Fondo de pagina, barras sticky, cabeceras |
| `pitch-900` | `#0b0d0c` | Fondo de app / canvas |
| `pitch-850` | `#121514` | Superficie elevada (sheet, popover) |
| `pitch-800` | `#181c1a` | Tarjeta |
| `pitch-700` | `#232926` | Hover de superficie, borde fuerte |
| `pitch-600` | `#3b423f` | Neutro: borde estandar y separador |
| `pitch-500` | `#9fb8ad` | Marca (ash-grey): relleno de la accion principal |
| `pitch-400` | `#b9cec5` | Marca clara: hover del principal, exito |
| `pitch-300` | `#d3e2dc` | Texto de acento sobre fondo oscuro |

**`ink-*` — texto**

| Token | Hex | Uso | Contraste sobre `pitch-900` |
| :--- | :--- | :--- | :--- |
| `ink-100` | `#e6e8e6` | Titulos, texto principal, cifras | 15.8:1 |
| `ink-200` | `#ced0ce` | Texto secundario, descripciones | 12.6:1 |
| `ink-300` | `#959995` | Texto terciario, metadatos, placeholders | 6.8:1 |
| `ink-400` | `#666b67` | Deshabilitado, decorativo, separadores | 3.6:1 |

**Estados semanticos** (reservados, nunca decoracion): `amber-*` advertencia, `rose-*`
error y sancion, `sky-*` informativo y rol arbitro. El tono `purple` de `Badge` usa el
violeta de identidad (`id-purple`).

## 5. Reglas

1. **Nada de hex.** Si hace falta un color, sale de una de las familias. Un color nuevo se
   anade a `@theme` con su rol, no en un componente.
2. **Contraste minimo**: 4.5:1 para texto normal, 3:1 para texto grande (>=18.66px o
   >=14px bold), bordes de componentes interactivos y elementos de interfaz. Nunca texto
   de estado sobre el color de marca: `pitch-500`, `pitch-400` y `hype-400` llevan
   texto `pitch-950` / `hype-950`. Sobre oscuro, el acento en texto o borde es `hype-300`.
3. **Un acento por pantalla.** `hype-400`/`hype-300` marcan *una* accion o *un* estado
   activo. `pitch-500`/`pitch-400` son la marca, no el acento.
4. **Sin etiquetas por encima de un titulo.** No hay *eyebrows*, ni linea pequena en caja
   alta sobre un `h1`, ni numeros de seccion. El titulo nombra su seccion.
5. **Sin insignias por doquier.** Un badge solo si aporta: un estado, un rol, una
   sancion. Y siempre lleva texto: un badge verde que no dice "En vivo" no aporta nada.
6. **Sin flechas ni vinetas decorativas.** No "Ver todas →", no `ChevronRight` en cada
   fila. Una fila que es enlace se nota porque toda la fila es pulsable.
7. **Sin tríos de tarjetas.** Tres tarjetas iguales en fila no son una composicion: cada
   seccion tiene un punto focal y el resto se ordena alrededor.
8. **Sin gradientes, sin brillo, sin sombra.** La profundidad viene del color de superficie
   y de un borde de 1px. `shadow-2xl` solo para modales.
9. **Foco visible**: `outline: 2px solid` en `hype-300` (ya global en `index.css`). No
   se elimina el `outline` sin sustituirlo.
10. **Numeros que no bailan**: todo numero de cronometro, marcador o dorsal usa la utilidad
    `.tabular`. Un digito que cambia de ancho rompe la lectura en cancha.
11. **Solo tema oscuro.** `color-scheme: dark` esta activo; no se ofrece tema claro.
12. **Respeta `prefers-reduced-motion`** (ya global): sin transiciones propias.
13. **`ink-400` no es un gris de texto.** Da 3.6:1 sobre `pitch-900`: sirve para iconos
    decorativos, guiones de hueco vacio y elementos deshabilitados, **nunca para texto que
    porte informacion** — ni metadatos, ni captions, ni placeholders. Para eso, `ink-300`.

## 6. Reglas de forma

**Radios**: `rounded-lg` (8px) controles, `rounded-xl` (12px) bloques, `rounded-2xl`
(16px) tarjetas y modales, `rounded-full` pills y avatares. Un solo radio por nivel.

**Tipografia**: dos familias, servidas desde `/fonts` con su licencia OFL al lado.

| Familia | Uso | Token |
| :--- | :--- | :--- |
| Barlow Condensed | Titulares, nombres de equipo, marcador grande | clase `.display` (caja alta, tracking cerrado) |
| Instrument Sans | Todo lo demas: cuerpo, metadatos, botones | `font-sans` (por defecto) |

La clase `.display` es el unico sitio donde se permite la caja alta: un rotulo de club.
Nunca en etiquetas pequenas ni en cabeceras de tabla.

Escala: `text-xs` (12) metadatos, `text-sm` (14) cuerpo, `text-base` (16) subtitulos,
`text-lg`/`text-xl` titulos, `text-2xl`+ cifras. Los badges usan `text-[11px]`.

**Tactil**: en la consola de mesa el operador va de pie, con guantes y a oscuras. Botones de
accion `size="lg"` (56px) o `size="xl"` (72px). Nunca por debajo de 44px un control que
se pulsa durante el partido.

**Espaciado**: multiplos de 4px; `gap-2` entre controles relacionados, `gap-3`/`gap-4`
entre bloques. Las tarjetas usan `p-4`, las superficies `p-5`.

**Sombras**: casi ninguna. La profundidad viene del color de superficie y del borde
(`border-pitch-600`), no de `shadow-*`.

## 7. Decision: que uso para este fondo

| Necesito | Token |
| :--- | :--- |
| Fondo de pagina / barra fija | `bg-pitch-950` |
| Fondo de la vista | `bg-pitch-900` |
| Tarjeta, chip, fila | `bg-pitch-800` |
| Hover de tarjeta | `bg-pitch-700` |
| Borde estandar | `border-pitch-600` |
| Borde de acento (seleccion, foco suave) | `border-pitch-500` |
| Relleno de boton principal | `bg-pitch-500` + `text-pitch-950` |
| Hover del principal | `bg-pitch-400` + `text-pitch-950` |
| **Acento de la pantalla** (la accion clave) | `bg-hype-400` + `text-hype-950` |
| **Estado en vivo** (texto, borde, tinte, punto) | `text-hype-300`, `border-hype-300/30`, `bg-hype-300/15`, `bg-hype-300` |
| Color de un equipo | `identityOf(nombre)` o `colorHex` del backend |
| Texto normal | `text-ink-100` / `text-ink-200` |
| Texto atenuado | `text-ink-300` |
| Superficie de vidrio (overlay, header) | clase `.surface` |

## 8. Como se trabaja

**Antes de escribir JSX**: decide el rol (superficie / texto / marca / acento / estado /
identidad) y busca el token en la tabla. Si no existe, defineslo en `@theme` y lo
documentas aqui.

**Al revisar**: busca hex sueltos, `slate-*`, `emerald-*`, gradientes, `bg-white`/
`text-black`, etiquetas en caja alta sobre titulos, insignias sin texto y trios de
tarjetas. Cada uno es una violacion. Comprueba ademas que el contraste de los pares nuevo
sea >= 4.5:1 (texto) o >= 3:1 (bordes).

**Al anadir un componente**: copia el primitivo de `frontend/src/shared/ui/` en vez de
inventar uno. Los primitivos (`Button`, `Badge`, `Card`, `CardHeader`, `Tabs`,
`Crest`, `LiveDot`, `LivePill`, `Stat`, `Rule`, `Modal`, `Toast`) ya tienen el
sistema aplicado.

Detalles adicionales:
- `references/paleta.md` — escalas completas, matriz de contraste, el bloque Coolors para el README.
- `references/componentes.md` — recetas listas para copiar de cada patron de UI.
- `references/tokens.md` — el bloque `@theme` exacto, como se cambia la paleta en tres lineas,
  y la tabla de migracion desde el tema viejo.

## 9. Contexto del producto

Copa Inter-Urbanizaciones de Futbol 5. Tres audiencias con necesidades distintas, y el
sistema tiene que servir a las tres:

- **Espectador** (movil, de pie, poca luz): contraste alto, texto grande, un solo acento.
- **Capitan** (movil, formulario de plantilla): estados de validacion claros, sin color
  como unico indicador.
- **Mesa tecnica** (tablet, a oscuras, de pie, sin cobertura): contraste maximo, botones
  enormes, nada que dependa del color solo, todo el estado visible de un vistazo.

En la mesa, el `hype-300` con el punto `LiveDot` es la senal de "esto esta en vivo": no hay
otro lugar donde se use ese azul.
