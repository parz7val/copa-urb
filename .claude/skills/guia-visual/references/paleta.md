# Paleta — escalas completas y contraste

Referencia exhaustiva de la paleta de Copa Urb / FutsalPro. La paleta base son cinco
colores; superficies y tonos intermedios son derivaciones deliberadas.

## 1. Paleta base

| # | Hex | HSL | Nombre | Rol |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `#000000` | `hsl(0 0% 0%)` | Negro | Fondo de pagina |
| 2 | `#e6e8e6` | `hsl(120 4% 91%)` | Alabaster-grey | Texto principal / tinta sobre acento |
| 3 | `#ced0ce` | `hsl(120 2% 81%)` | Dust-grey | Texto secundario |
| 4 | `#9fb8ad` | `hsl(154 15% 67%)` | Ash-grey | Color de marca: relleno de la accion principal |
| 5 | `#0a369d` | `hsl(222 88% 33%)` | Egyptian-blue | Acento: en vivo, foco y la accion clave |

## 2. Escala de superficies — `pitch-*`

De mas oscuro a mas claro. Parten del negro puro y levantan en grises neutros muy suaves
(sin tinte de color) para luz nocturna.

| Token | Hex | L (WCAG) | Rol |
| :--- | :--- | ---: | :--- |
| `pitch-950` | `#000000` | 0.0000 | Fondo de pagina, barras sticky, cabeceras |
| `pitch-900` | `#0b0d0c` | 0.0039 | Fondo de app / canvas |
| `pitch-850` | `#121514` | 0.0072 | Superficie elevada (sheet, popover) |
| `pitch-800` | `#181c1a` | 0.0110 | Tarjetas, chips, filas de tabla |
| `pitch-700` | `#232926` | 0.0208 | Hover de superficie, borde fuerte |
| `pitch-600` | `#3b423f` | 0.0519 | Neutro: borde estandar y separador |

### Derivar un tono nuevo

No se inventan hex sueltos en componentes. Un tono se obtiene mezclando con `color-mix`
en oklab:

```css
/* Un borde que se ve sobre pitch-900 */
border-color: color-mix(in oklab, var(--color-pitch-600) 70%, transparent);
```

Si el tono nuevo se usa en mas de un sitio, se declara en `@theme` con su rol.

## 3. Escala de marca — `pitch-500` … `pitch-300`

| Token | Hex | L (WCAG) | Rol |
| :--- | :--- | ---: | :--- |
| `pitch-500` | `#9fb8ad` | 0.4467 | Ash-grey: relleno primario, borde de acento |
| `pitch-400` | `#b9cec5` | 0.5849 | Ash claro: hover del principal, exito |
| `pitch-300` | `#d3e2dc` | 0.7341 | Texto de acento sobre fondo oscuro |

## 4. Escala de texto — `ink-*`

| Token | Hex | L (WCAG) | Rol |
| :--- | :--- | ---: | :--- |
| `ink-100` | `#e6e8e6` | 0.8025 | Alabaster-grey: titulos, texto principal, cifras |
| `ink-200` | `#ced0ce` | 0.6269 | Dust-grey: texto secundario, descripciones |
| `ink-300` | `#959995` | 0.3134 | Texto terciario, metadatos, placeholders |
| `ink-400` | `#666b67` | 0.1432 | Deshabilitado, decorativo, separadores |

`ink-400` da 3.6:1 sobre `pitch-900`: **no sirve para texto que porte informacion**.
Solo para iconos decorativos, guiones de hueco vacio y elementos deshabilitados. El texto
atenuado —metadatos, captions, placeholders— es `ink-300` (6.8:1 sobre `pitch-900`).

## 5. El acento — `hype-*`

| Token | Hex | L (WCAG) | Rol |
| :--- | :--- | ---: | :--- |
| `hype-400` | `#0a369d` | 0.0514 | Egyptian-blue: relleno solido del acento (boton clave, en vivo, foco). Texto `hype-950` |
| `hype-500` | `#1247c4` | 0.0862 | Hover del relleno del acento |
| `hype-300` | `#8fb1ff` | 0.4450 | Tinte claro del acento para texto, bordes, tintes, punto en vivo y subrayado sobre oscuro |
| `hype-950` | `#e6e8e6` | 0.8025 | Tinta sobre `hype-400` (alabaster, 8.4:1) |

Como texto sobre fondo oscuro, `hype-400` da solo 1.9:1 sobre `pitch-900`: por eso el
texto, los bordes y los tintes del acento usan `hype-300` (9.2:1 sobre `pitch-900`).
Regla: **una vez por pantalla**; nunca como fondo de una seccion entera.

## 6. Estados semanticos

Reservados. Nunca se usan como decoracion y nunca sustituyen a la marca.

| Estado | Token | Hex | Uso |
| :--- | :--- | :--- | :--- |
| Advertencia | `amber-500` | `#f59e0b` | Tiempo agotado, aviso previo |
| Error / sancion | `rose-500` | `#f43f5e` | Error, expulsion, amonestado |
| Informativo | `sky-500` | `#0ea5e9` | Rol arbitro, aviso neutral |
| Admin | `id-purple` | `#9600ff` | Rol admin |

Sus variantes de badge siguen el patron
`bg-<color>/15 text-<color>-300 border-<color>/40` que ya usa `Primitives.tsx`.

## 7. Paleta de identidad (Onefootball)

| Token | Hex | Tinta sobre oscuro | Rol |
| :--- | :--- | :--- | :--- |
| `id-pink` | `#ff10b8` | `id-pink-ink` `#ff7ad9` | Lavado, borde o carril de un equipo |
| `id-orange` | `#ff7800` | `id-orange-ink` `#ffa45c` | idem |
| `id-blue` | `#2d3ef1` | `id-blue-ink` `#97a2ff` | idem |
| `id-purple` | `#9600ff` | `id-purple-ink` `#cf8bff` | idem, y rol admin en `Badge` |

El color de equipo llega del backend (`colorHex`) o se deriva del nombre con
`identityOf()`. Sirve como lavado, borde o carril, nunca como unico portador de
informacion.

## 8. Matriz de contraste (WCAG 2.1)

Ratio = (L1 + 0.05) / (L2 + 0.05). `AAA` >= 7, `AA` >= 4.5, `AA g` >= 3 (texto grande/UI).

### Texto sobre superficies

| | `pitch-950` | `pitch-900` | `pitch-800` | `pitch-700` | `pitch-600` |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `ink-100` | 17.05 | 15.83 | 13.98 | 12.04 | 8.37 |
| `ink-200` | 13.54 | 12.57 | 11.10 | 9.56 | 6.65 |
| `ink-300` | 7.27 | 6.75 | 5.96 | 5.13 | 3.57 |
| `ink-400` | 3.86 | 3.59 | 3.17 | 2.73 | 1.90 |
| `pitch-300` | 15.68 | 14.56 | 12.86 | 11.07 | 7.70 |
| `pitch-400` | 12.70 | 11.79 | 10.41 | 8.96 | 6.23 |
| `pitch-500` | 9.93 | 9.22 | 8.14 | 7.01 | 4.88 |
| `hype-300` | 9.90 | 9.19 | 8.12 | 6.99 | 4.86 |

### Texto sobre rellenos

| Relleno | Texto | Ratio |
| :--- | :--- | ---: |
| `pitch-500` | `pitch-950` | 9.93 |
| `pitch-400` | `pitch-950` | 12.70 |
| `pitch-300` | `pitch-950` | 15.68 |
| `hype-400` | `hype-950` | 8.41 |
| `hype-500` | `hype-950` | 6.26 |

### Reglas que salen de la matriz

1. **Nunca texto de marca sobre relleno de marca**: si el relleno es `pitch-*`, el texto
   es `pitch-950`; si el relleno es `hype-400`/`hype-500`, el texto es `hype-950`.
2. **`hype-400` no se usa como texto sobre oscuro** (1.9:1): para texto, bordes, tintes e
   indicadores sobre superficies oscuras va `hype-300`.
3. **`ink-400` es decorativo**: 3.6:1 como maximo, y solo sobre `pitch-950`/`pitch-900`.
4. **Un borde de `pitch-600` sobre `pitch-950` da ~1.9:1**: separa visualmente, pero no
   basta si es el unico indicador de que un elemento es pulsable.

## 9. Foco

```css
:focus-visible {
  outline: 2px solid var(--color-hype-300);
  outline-offset: 2px;
}
```

`hype-300` se distingue de cualquier superficie y de cualquier relleno. Los inputs pueden
usar ademas `focus:border-pitch-500`, pero el `outline` global no se elimina.

## 10. Tipografia

Dos familias, autoalojadas en `frontend/public/fonts/` con su licencia OFL al lado
(`OFL-BarlowCondensed.txt`, `OFL-InstrumentSans.txt`). Se sirven desde `/fonts`, asi que
la PWA funciona sin red.

| Familia | Uso | Notas |
| :--- | :--- | :--- |
| Barlow Condensed | Titulares, nombre de equipo, marcador grande | Caja alta con la clase `.display`; el rotulo de club |
| Instrument Sans | Cuerpo, metadatos, botones, tablas | Sustituye a la pila del sistema |

`Inter` esta descartado a proposito. Tampoco se usa mono para etiquetas: el mono queda por
el cronometro de la mesa, donde la cifra es el dato.
