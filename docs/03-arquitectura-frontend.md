# 03. Arquitectura Frontend — Copa Inter-Urbanizaciones Futsal

## 1. Enfoque Tecnico y Stack

El frontend es una **Aplicacion Web Progresiva (PWA) Offline-First** construida con **React 19 + TypeScript + Vite + Tailwind CSS**, optimizada para carga instantanea en moviles de espectadores y operacion ininterrumpida en tablets/telefonos de mesa tecnica sin cobertura de red.

| Capa | Tecnologia | Responsabilidad |
| :--- | :--- | :--- |
| **Core UI** | **React 19 + TypeScript + Vite** | Renderizado rapido, tipado estricto compartido con contratos de API |
| **Estilos** | **Tailwind CSS v4** | Sistema visual *dark pitch* (`pitch-950` a `700`), tokens semanticos, diseno tactil responsive |
| **Enrutamiento** | **React Router v7** (o TanStack Router) | Rutas publicas por torneo (`/:slug`), paneles protegidos y *code splitting* por rol |
| **Estado Servidor** | **TanStack Query v5** | Cache declarativo, deduplicacion de peticiones y actualizacion incremental via WebSockets |
| **Estado Cliente / Mesa** | **Zustand** | Sesion activa, rol de operador en mesa (`CLOCK` \| `EVENTS`), estado de conexion y alertas |
| **Persistencia Offline** | **Dexie.js (IndexedDB)** + **Workbox (`vite-plugin-pwa`)** | Cache de App Shell offline, snapshots de partidos y cola transaccional Outbox |
| **Validacion Formularios** | **React Hook Form + Zod** | Validacion inmediata de dorsales, limites de plantilla y configuracion de torneo |

---

## 2. Estructura de Directorios (Feature-Based Architecture)

Se organiza el codigo por **modulos funcionales (features)** para que cada rol evolucione de forma aislada sin acoplar componentes administrativos con la vista publica o la consola de cancha.

```text
frontend/
├── public/
│   └── manifest.webmanifest        # Configuracion PWA instalable en tablets de mesa
├── src/
│   ├── app/                        # Bootstrap, Providers (Query, Router, WS, Sync), Guardias RBAC
│   ├── shared/
│   │   ├── api/                    # Cliente HTTP (fetch wrapper + refresh JWT + clock skew)
│   │   ├── ws/                     # Cliente WebSocket con reconexion exponencial y heartbeat
│   │   ├── offline/                # Dexie DB schema, OutboxProcessor y SyncEngine
│   │   ├── ui/                     # Primitivos reutilizables (Modal, Toast, Badge, ScoreCard)
│   │   └── utils/                  # Formateo MM:SS, calculo local de minuto y helpers
│   └── features/
│       ├── home/                   # Portal Home publico: En Vivo, Proximos Torneos, Noticias y Roles
│       ├── auth/                   # Login Admin/Arbitro y acceso Capitan (token + PIN)
│       ├── admin/                  # Sub-vistas: General/Invites, Reglas Futsal, Disciplina, Fixture, Noticias
│       ├── captain/                # Canje de token, gestor de plantilla, bloqueo por deadline
│       ├── players/                # Directorio oficial, filtros y semaforo disciplinario
│       ├── mesa/                   # Consola Dual (Operador 1 Reloj / Operador 2 Eventos) + Offline
│       └── public/                 # Hero EN VIVO, Tabla de Posiciones, Calendario y Cuadro de Honor
└── vite.config.ts                  # Configuracion Workbox para precache offline de rutas criticas
```

---

## 3. Mapa de Rutas y Control de Acceso

Cada torneo multi-edicion vive bajo un identificador legible (`:slug`, ej. `copa-urb-2026`):

| Ruta | Rol / Acceso | Carga / Estrategia |
| :--- | :--- | :--- |
| `/` | Publico (Portal Home) | Partidos En Vivo, Proximos Torneos, Noticias y Selector/Enrutador de Roles |
| `/noticias` | Publico | Archivo completo de comunicados filtrable por torneo y categoria |
| `/:slug` | Visores (Publico) | Hero En Vivo + Tabla de Posiciones + Feed de Partidos + Premios |
| `/:slug/partidos/:matchId` | Visores (Publico) | Vista compartible de detalle de partido, linea de tiempo y MVP |
| `/:slug/jugadores` | Publico | Directorio Oficial de Jugadores con filtros y estado `ACTIVO`/`SUSPENDIDO` |
| `/:slug/capitan` | Publico -> `CAPTAIN` | Soporta `?invite=TOKEN` en URL; canje de token o login con PIN + gestion de plantilla |
| `/:slug/mesa` | `REFEREE` / `ADMIN` | **PWA Offline-First precacheada**; selector de partido y reclamacion de rol dual |
| `/:slug/admin` | `ADMIN` | Panel maestro con 4 sub-pestanas (General, Reglas Futsal, Disciplina/Desempate, Fixture) |
| `/login` | Publico | Acceso para Administradores y Arbitros |

---

## 4. Diseno por Modulos Funcionales (Portal Home + 5 Roles)

### 4.0 Modulo `home` (Portal General para Todos)
Punto de entrada unico (`/`) pensado para orientar a cualquier usuario en menos de 5 segundos:
- **Bloque 1 — En Vivo Ahora:** muestra los partidos `LIVE` activos entre todos los torneos con marcador en tiempo real y enlace directo al detalle o tabla del torneo.
- **Bloque 2 — Proximos Torneos y Acceso Rapido:** lista los torneos en estado `OPEN` e `IN_PROGRESS` con fecha de cierre de inscripciones y botones directos a **Ver Tabla**, **Calendario / En Vivo** y **Directorio de Jugadores**.
- **Bloque 3 — Noticias y Comunicados:** ultimas novedades fijadas y recientes (avisos de jornada, sanciones, apertura de inscripciones, campeones) con filtro rapido y vista completa en `/noticias`.
- **Bloque 4 — Enrutador por Rol:** tarjetas o selector de entrada clara para **Visores**, **Jugadores**, **Capitanes** (canje de token `?invite=` o acceso con codigo + PIN), **Arbitro / Mesa** y **Admin**.

### 4.1 Modulo `admin`
Replica y extiende las 4 sub-pestanas del prototipo (mas gestion de Noticias) con carga diferida (*lazy loading*):
- **General y Equipos:** edicion de nombre, `maxTeams`, `minPlayers`, `maxPlayers`, `registrationDeadline` (en zona horaria local convertida a UTC al guardar) y generador de tokens con copia directa de enlace `?invite=TOKEN`.
- **Reglas Futsal:** `halfDurationMinutes`, `clockType` (`RUNNING` | `STOPPAGE`), `timeoutsPerHalf`, `accumulatedFoulsLimit`.
- **Disciplina y Desempate:** `yellowCardsSuspension`, `redCardPenaltyMinutes` y lista reordenable de criterios (`GOAL_DIFF`, `GOALS_FOR`, `HEAD_TO_HEAD`, `FAIR_PLAY`).
- **Fixture y Actas:** formulario manual, disparador de Round-Robin para cruces faltantes y modal de correccion administrativa de actas.
- **Noticias y Comunicados:** editor simple (titulo, categoria, resumen, cuerpo Markdown, fijar arriba, publicar/borrador).

### 4.2 Modulo `captain`
- **Onboarding por Token:** si la URL trae `?invite=INV-BOSQUE-26`, precarga el token en el formulario de canje. Al canjear, el capitan define su equipo, color, nombre y PIN de acceso.
- **Gestion de Plantilla:** alta/edicion/baja de jugadores con validacion local + servidor de dorsal unico y tope maximo.
- **Bloqueo por Fecha Limite:** evalua `serverNow >= registrationDeadline` mostrando el banner de cierre y deshabilitando controles de edicion (la validacion real se impone en el backend).

### 4.3 Modulo `players`
- Busqueda instantanea por nombre o dorsal (`useDeferredValue` / debounce) y filtro por equipo.
- Tarjetas con metricas (`Goles`, `Amarillas`, `Rojas`, `MVPs`), proximo partido y distintivo visual `SUSPENDIDO` (borde rojo) vs `ACTIVO`.

### 4.4 Modulo `mesa` (Consola Dual Offline-First)
Es el componente mas critico del sistema y se divide en tres piezas:
1. **Selector de Modo Operativo:**
   - **Operador 1 (Reloj):** botones tactiles amplios para `Iniciar / Pausar Cronometro`, `Cambiar Periodo (1/2)`, `Timeout Local / Visitante` y `Finalizar Partido` (abre modal con seleccion obligatoria de MVP).
   - **Operador 2 (Eventos):** tarjetas simetricas Local/Visitante con botones grandes (`+ GOL`, `+ FALTA ACUM.`, `Tarjeta Amarilla`, `Tarjeta Roja`), modal de seleccion rapida de jugador por dorsal y linea de tiempo en vivo con boton `Deshacer`.
   - **Modo Unico (Respaldo):** permite que un solo dispositivo alterne entre ambas vistas si en una cancha no hay segundo operador disponible.
2. **Indicador de Presencia Dual:** muestra si el otro operador (`Reloj` o `Eventos`) esta conectado en vivo al mismo partido via WebSocket.
3. **Semaforo de Sincronizacion:** banner persistente con tres estados: `EN LINEA (WS ACTIVO)`, `OFFLINE (GUARDADO LOCAL)` y `SINCRONIZANDO (N PENDIENTES)`.

### 4.5 Modulo `public` (Visores)
- Suscripcion automatica al canal WS `/ws/tournaments/:slug/public`.
- Actualiza sin recarga completa el marcador destacado, las faltas acumuladas (con alerta visual si alcanza el limite), los ultimos eventos, la tabla de posiciones y el cuadro de honor.
- Si el WebSocket se desconecta en un telefono movil con senal inestable, degrada automaticamente a *polling* ligero cada 10 segundos hasta restablecer el socket.

---

## 5. Arquitectura Offline-First e IndexedDB (Dexie.js)

Para garantizar operacion cero-perdidas en canchas sin internet:

```mermaid
flowchart LR
    UI["Accion Arbitro (ej. + GOL / Pausar Reloj)"] --> Mut["Genera client_mutation_id (UUID)"]
    Mut --> IDB_Snap["1. Aplica Optimistic Update en Snapshot Local (IndexedDB)"]
    Mut --> IDB_Out["2. Guarda Comando en Cola Outbox (IndexedDB)"]
    IDB_Snap --> Render["UI React inmediata (<16ms)"]
    IDB_Out --> CheckNet{"Red + WS disponibles?"}
    CheckNet -->|Si| Send["Envia por WS / POST /sync"]
    CheckNet -->|No| Wait["Permanece en Outbox (pendiente)"]
    Wait -->|Evento online / reconexion WS| Send
    Send -->|ACK Servidor| Clean["Marca mutacion como SYNCED y reconcilia Snapshot"]
```

### Esquema Logico de IndexedDB (Cliente)
1. `match_snapshots`: copia local completa de los partidos asignados a la jornada actual (equipos, plantillas, reglas del torneo, marcador, estado del reloj y eventos), permitiendo abrir la app en frio sin internet.
2. `outbox_mutations`: cola FIFO ordenada por `sequence_num` local con:
   - `client_mutation_id` (PK)
   - `match_id`, `operator_role`, `command_type`, `payload`
   - `client_occurred_at_ms`, `local_elapsed_ms`
   - `status`: `PENDING` | `IN_FLIGHT` | `SYNCED` | `CONFLICT`
   - `retry_count`
3. `sync_meta`: almacena `clock_skew_ms` (diferencia entre reloj del dispositivo y `/api/v1/time`) y `last_synced_at`.

### Regla de Desconexion Dual
- Mientras haya red, cada comando de Operador 1 y Operador 2 viaja de inmediato al servidor y se refleja en ambos dispositivos en <100 ms.
- Si una tablet pierde red, sigue operando sobre su `match_snapshot` local y encolando en `outbox_mutations`. Al volver la red, envia el lote a `POST /mesa/matches/:id/sync`; el servidor reconcilia en orden, aplica idempotencia y devuelve el snapshot canonico unificado a ambos dispositivos.

---

## 6. Precision del Cronometro sin Re-renders Costosos

Siguiendo la estrategia del prototipo HTML (`setInterval` de 250 ms aislado):
- **Calculo sin deriva:** el tiempo mostrado se deriva de la formula pura:
  `elapsedMs = clock.isRunning ? clock.accumulatedMs + (Date.now() + clockSkewMs - clock.startedAtMs) : clock.accumulatedMs`.
- **Aislamiento de renderizado:** el hook `useMatchClock(clockState)` solo se monta dentro del componente hoja `<LiveClockDisplay />` usando `font-variant-numeric: tabular-nums` (`JetBrains Mono`), evitando que la tabla de eventos, tarjetas de jugadores o botones tactiles se re-rendericen 4 veces por segundo.
- **Correccion de desfase (`clockSkewMs`):** al iniciar sesion y al reconectar WS, el cliente consulta `/api/v1/time` para compensar relojes desajustados en tablets o telefonos.

---

## 7. Sistema de Diseno y Ergonomia en Cancha

- **Paleta y Contraste:** fondo oscuro de alto contraste (`pitch-950` `#000000` a `pitch-900` `#0b0d0c`) con ash-grey `#9fb8ad` como marca y azul egipcio `#0a369d` como acento para legibilidad tanto bajo luz nocturna de cancha como en exteriores, con acentos semanticos consistentes:
  - `emerald`: en vivo, goles, acciones confirmadas.
  - `amber`: reloj, alertas de faltas cercanas al limite, tarjetas amarillas.
  - `rose`: tiro libre sin barrera, tarjetas rojas, suspensiones, bloqueo de inscripcion.
  - `sky`: capitanes y programacion.
  - `purple`: MVP y cuadro de honor.
- **Areas Tactiles:** botones de Operador 1 y Operador 2 con altura minima de `56px-72px` en movil/tablet y confirmacion en 1-2 toques para evitar errores de dedo en tiempo real.

---

## 8. Principios UX/UI y Wireframes por Rol

Para garantizar una experiencia facil de navegar e intuitiva —especialmente para **Visores** en movil y **Arbitro / Mesa** en cancha— se aplican cuatro reglas de diseno obligatorias:

1. **Separacion entre vista publica y herramientas operativas:** el espectador no ve pestanas ni formularios de Admin o Mesa en su barra principal. El acceso de Capitanes, Arbitro y Admin vive en un boton discreto de *"Acceso Roles"* en el header y en el bloque de enrutamiento del Home (`/`).
2. **Navegacion plana para Visores (maximo 3 pestanas en torneo):** dentro de `/:slug`, el menu inferior/superior se limita a `En Vivo y Partidos`, `Tabla y Premios` y `Jugadores`, con regreso en 1 toque al Home (`/`).
3. **Modo Cancha sin distracciones en `/:slug/mesa`:** oculta el menu global del sitio; dedica el 100% de la pantalla al marcador fijo superior, indicador de red/presencia dual y controles grandes del operador activo.
4. **Flujo de maximo 2 toques + Red de seguridad:** registrar gol o tarjeta toma exactamente 2 toques (`+ GOL` -> dorsal); las acciones irreversibles (`Cambiar Periodo`, `Finalizar Partido`) piden confirmacion modal y siempre existe `Deshacer` visible en el acta en vivo.

### 8.1 Wireframe: Portal Home (`/`)

```text
+-----------------------------------------------------------------------+
| [Logo] FutsalPro Copa Urb.      [Inicio] [Noticias]   [Acceso Roles v]|
+-----------------------------------------------------------------------+
| EN VIVO AHORA (Hero / Carrusel Multi-Torneo)                          |
|  [● EN VIVO] Copa 2026 • 1° Tiempo 08:12 • Los Olivos 2 - 1 Pinar     |
|  [Ver Partido]  [Ir a Tabla del Torneo]                               |
+-----------------------------------------------------------------------+
| PROXIMOS TORNEOS Y ACTIVOS                                            |
| +---------------------------------+ +-------------------------------+ |
| | Copa Inter-Urb 2026 [EN CURSO]  | | Copa Nocturna [INSCRIPCIONES] | |
| | 4/8 equipos • Inicia 17:00      | | Cierre: 10 Dic • 3 cupos      | |
| | [Tabla] [Partidos] [Jugadores]  | | [Ver Info] [Inscribir Equipo] | |
| +---------------------------------+ +-------------------------------+ |
+-----------------------------------------------------------------------+
| NOTICIAS Y COMUNICADOS                              [Ver todas ->]    |
|  [FIJADO] Reglamento de faltas acumuladas y sanciones Copa 2026       |
|  [AVISO]  Cambio de horario Jornada 2 por lluvia                      |
+-----------------------------------------------------------------------+
| ACCESO RAPIDO POR ROL                                                 |
| [Visor / Publico] [Jugadores] [Capitan (Token/PIN)] [Mesa] [Admin]    |
+-----------------------------------------------------------------------+
```

### 8.2 Wireframe: Consola Dual Arbitro / Mesa (`/:slug/mesa`)

```text
+-----------------------------------------------------------------------+
| <- Salir   Partido: Los Olivos vs Pinar [v]   [● ONLINE | Par: OK]    |
+-----------------------------------------------------------------------+
|   LOS OLIVOS FC          1° TIEMPO              ALTOS DEL PINAR       |
|   Faltas: 3/5            2  :  1                Faltas: 5/5 [ALERTA]  |
|                          [ 08:12 ]              TIRO SIN BARRERA      |
+-----------------------------------------------------------------------+
|      [ Operador 1: Reloj ]        |    [ Operador 2: Eventos ]        |
+-----------------------------------------------------------------------+
| Vista Operador 2 (Tactil >= 56px):                                    |
| +-------------------------------+ +---------------------------------+ |
| | LOCAL: Los Olivos             | | VISITANTE: Altos del Pinar      | |
| | [  + GOL  ] [ + FALTA ACUM. ] | | [  + GOL  ] [ + FALTA ACUM. ]   | |
| | [ Amarilla ] [   Roja   ]     | | [ Amarilla ] [   Roja   ]       | |
| +-------------------------------+ +---------------------------------+ |
| Acta en Vivo (Ultimos eventos):                                       |
|  08' Gol - Carlos Mendez (#10) • Los Olivos             [ Deshacer ]  |
+-----------------------------------------------------------------------+
```
