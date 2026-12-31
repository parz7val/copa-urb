# FutsalPro - Arquitectura e Ingenieria

Plataforma web multi-torneo para organizar y operar la **Copa Inter-Urbanizaciones de Futbol 5**: portal publico para los espectadores, gestion de plantillas para los capitanes de cada urbanizacion, panel de administracion para los organizadores y, en el centro, una **consola de mesa tecnica** que opera un partido real en cancha sin cobertura y sobre **dos tablets simultaneas**. El backend es una API en Go (chi, PostgreSQL, Redis, WebSocket) y el frontend una PWA en React 19 + Vite con modo offline-first; el repositorio incluye ademas la documentacion de arquitectura del sistema y la integracion continua.

---

## 1. La pila

| Capa | Tecnologia | Version en el repo | Donde |
| :--- | :--- | :--- | :--- |
| Lenguaje (API) | Go 1.22+ (el `go.mod` declara `go 1.26.0`) | - | `backend/` |
| HTTP | `chi` v5 | v5.5.0 | `backend/internal/adapters/http` |
| WebSocket | `coder/websocket` | v1.8.15 | `backend/internal/adapters/ws` |
| Base de datos | PostgreSQL 16 + `pgx/v5` (SQL a mano, sin ORM) | v5.13.0 | `backend/internal/adapters/postgres` |
| Cache / Rate limit | Redis 7 (`redis/go-redis/v9`) | v9.24.1 | `backend/internal/adapters/redis` |
| Autenticacion | JWT HS256 (`golang-jwt/jwt/v5`) + Argon2id (`golang.org/x/crypto`) | v5.4.0 / v0.59.0 | `backend/internal/usecase/auth` |
| Migraciones | SQL versionado (`golang-migrate`) | v4.20.1 | `backend/cmd/migrate`, `backend/migrations` |
| Identificadores | `google/uuid` (UUID v4) | v1.6.0 | `backend/internal/adapters/postgres`, `middleware/requestid.go` |
| Tests (API) | `testing` + `testify` | v1.12.1 | `backend/**/*_test.go` |
| Frontend | React 19 + TypeScript + Vite 6 | 19.0 / 5.7 / 6.0.5 | `frontend/src` |
| Enrutamiento | React Router | v7.1.1 | `frontend/src/app` |
| Estilos | Tailwind CSS v4 (paleta *dark pitch*) | 4.0 | `frontend/src/index.css` |
| Estado servidor | TanStack Query | v5.62.7 | `frontend/src/shared/api` |
| Estado cliente | Zustand | v5.0.2 | `frontend/src/shared/store` |
| Offline | Dexie.js (IndexedDB) + Workbox (`vite-plugin-pwa`) | 4.0.10 / 0.21.1 | `frontend/src/shared/offline` |
| Formularios | React Hook Form + Zod | 7.54.2 / 3.24.1 | `frontend/src/features` |
| Tests (PWA) | Vitest + Testing Library + `fake-indexeddb` + Playwright | 3.2.7 | `frontend/src`, `frontend/scripts` |
| Infraestructura local | Docker Compose (Postgres 16 + Redis 7) | - | `backend/deploy/docker-compose.dev.yml` |

---

## 2. Arquitectura del sistema

### 2.1 Recorrido de una peticion y de un partido en vivo

Toda la escritura entra por HTTP y toda la difusion sale por WebSocket: el socket **no acepta comandos**, solo reparte el estado autoritativo. Esa es la razon por la que dos tablets pueden operar a la vez sin pisarse.

```mermaid
flowchart LR
    Visor["Visores publicos"] -->|"GET /api/v1 y WS de torneo"| API
    Capitan["Capitanes"] -->|"JWT de capitan"| API
    Admin["Admin"] -->|"JWT ADMIN"| API
    Op1["Tablet Operador 1 - reloj"] -->|"POST /api/v1/mesa y WS"| API
    Op2["Tablet Operador 2 - eventos"] -->|"POST /api/v1/mesa y WS"| API
    API["API Go - chi + casos de uso"] -->|"pgx v5, SQL"| PG[("PostgreSQL 16")]
    API -->|"cache y rate limit"| RD[("Redis 7")]
    API -->|"bus de eventos"| HUB["Hub WebSocket"]
    HUB -->|"difusion de salas"| Visor
    HUB --> Op1
    HUB --> Op2
```

El recorrido de una peticion de lectura publica es: middleware de `RequestID`, `Logging`, `Recoverer` y `CORS`; rate limit por IP (120 por minuto) resuelto en Redis; handler HTTP; caso de uso; repositorio `pgx`; respuesta con el sobre `{ "data": ..., "meta": ... }`. Las lecturas calientes (tabla de posiciones, agregado de portada) pasan antes por la cache de Redis con TTL corto (`CACHE_TTL`, 5 s por defecto).

El recorrido de un comando de mesa es: `POST /api/v1/mesa/matches/:matchId/...` con JWT de rol `REFEREE` o `ADMIN`; el caso de uso abre una transaccion y bloquea la fila del partido (`SELECT ... FOR UPDATE`); se resuelve el rol efectivo del dispositivo; se aplica la transicion de dominio; se persiste el evento del acta; se incrementa `state_version`; se publica el evento de dominio en el bus en memoria; el hub lo difunde a la sala del partido y a la sala publica del torneo; los clientes descartan cualquier evento con `state_version` menor que el que ya tienen.

### 2.2 Arbol del repositorio

```text
Copa_urb/
├── backend/                     API en Go (chi, PostgreSQL, Redis, WebSocket)
│   ├── cmd/
│   │   ├── api/                 inyeccion de dependencias manual, router, arranque
│   │   ├── migrate/             runner de migraciones (golang-migrate)
│   │   └── seed/                datos de desarrollo idempotentes
│   ├── internal/
│   │   ├── domain/              entidades y reglas puras: tournament, roster,
│   │   │                        match, standings, news, auth, fixture
│   │   ├── usecase/             orquestacion transaccional: auth, captain, roster,
│   │   │                        tournament, fixture, mesa, standings, news, public
│   │   ├── adapters/
│   │   │   ├── http/            handlers por modulo + middleware
│   │   │   ├── postgres/        repositorios que implementan los puertos
│   │   │   ├── redis/           cache y rate limiter
│   │   │   ├── ws/              hub de salas WebSocket
│   │   │   └── bridge/          puentes entre bus de eventos, hub y reglas
│   │   ├── shared/              contract (roles, errores, sobre JSON), events, ports
│   │   ├── platform/            config, logger, clock, idgen
│   │   └── tools/               utilidades de verificacion
│   ├── migrations/              SQL versionado (0001 init, 0002 indices, 0003 idempotencia)
│   ├── deploy/                  docker-compose.dev.yml + plantilla de entorno
│   ├── scripts/                 check-structure.sh (regla anti-monolito)
│   ├── docs/                    briefs por modulo y plan de integracion
│   ├── Dockerfile               imagen de produccion de la API (seccion 8)
│   └── Makefile
├── frontend/                    PWA en React 19 + Vite (TypeScript, Tailwind v4)
│   ├── src/
│   │   ├── app/                 bootstrap, router, guardas por rol
│   │   ├── features/            home, auth, public, players, captain, mesa, admin
│   │   └── shared/              api, ws, offline, store, ui, utils
│   ├── scripts/                 guiones de Playwright (mesa, offline, paginas)
│   ├── vite.config.ts           proxy de /api y /ws + configuracion de Workbox
│   ├── Dockerfile               imagen de produccion de la PWA (seccion 8)
│   └── nginx.conf               SPA fallback + proxy de /api y /ws (seccion 8)
├── scripts/
│   └── deploy-instabox.sh       despliegue en un box de Instabox (seccion 8)
├── docker-compose.prod.yml      stack completo de produccion (seccion 8)
├── .env.example                 variables de produccion (seccion 8)
├── docs/                        arquitectura del sistema + despliegue Tailnet + landing estatico del torneo
└── .github/workflows/ci.yml     integracion continua del backend
```

### 2.3 Documentacion y integracion continua

| Documento | Contenido |
| :--- | :--- |
| [`docs/01-arquitectura-sistema.md`](docs/01-arquitectura-sistema.md) | Vision general del sistema |
| [`docs/02-arquitectura-backend.md`](docs/02-arquitectura-backend.md) | Arquitectura del backend |
| [`docs/03-arquitectura-frontend.md`](docs/03-arquitectura-frontend.md) | Arquitectura del frontend |
| [`docs/04-base-de-datos.md`](docs/04-base-de-datos.md) | Modelo de datos y migraciones |
| [`docs/DESPLIEGUE-TAILNET.md`](docs/DESPLIEGUE-TAILNET.md) | Despliegue solo por Tailnet: topologia, `tailscale serve` del box, proxy del PC y variables (ADR-006) |
| [`docs/PROMPT-FRONTEND.md`](docs/PROMPT-FRONTEND.md) | Contrato de API verificado + prompt de construccion del frontend |
| [`backend/README.md`](backend/README.md) | Detalle del backend (reglas de construccion, endpoints) |
| [`frontend/README.md`](frontend/README.md) | Detalle del frontend (PWA, offline, estructura) |
| `backend/AGENTS.md` | Contrato de construccion para agentes |

El workflow [`/.github/workflows/ci.yml`](.github/workflows/ci.yml) vive en la **raiz** del repositorio (GitHub solo lee `.github/workflows/` desde ahi). Levanta Postgres 16 y Redis 7 como servicios y, sobre `backend/`, ejecuta el verificador de estructura anti-monolito, `gofmt`, `go vet`, `go build`, los tests con detector de carreras (`go test ./... -race`) y las migraciones. Se dispara en cada `pull_request` y en los pushes a `master`.

`docs/landing/landing-presentacion.html` es una landing page estatica (130 KB, HTML autocontenido que carga Tailwind y las fuentes desde CDN) usada como **presentacion del torneo**: es la maqueta visual del producto, con datos de ejemplo. Se incluye como referencia de diseno y para abrirla en el movil sin depender de la API; **no** es parte de la aplicacion PWA ni se sirve desde ella. No contiene datos reales de jugadores ni claves.

---

## 3. Backend (Go)

### 3.1 Organizacion por capas

El backend sigue una arquitectura limpia con dependencia en un solo sentido: `adapters -> usecase -> domain`. El dominio no importa nada de infraestructura y los modulos de dominio no se importan entre si: se comunican publicando eventos tipados en `internal/shared/events`.

- `cmd/`: tres puntos de entrada. `api` (inyeccion de dependencias manual y *graceful shutdown* con `SHUTDOWN_TIMEOUT`), `migrate` (runner de `golang-migrate`) y `seed` (datos de desarrollo).
- `internal/domain/`: entidades y reglas puras. `match` contiene la maquina de estados del partido, el reloj, el calculo del minuto oficial y las reglas de eventos; `standings` la tabla, los desempates, las sanciones y el cuadro de honor; `tournament` la configuracion y las reglas del torneo; `roster` invitaciones, equipos y jugadores; `news` el editorial; `auth` claims y validacion.
- `internal/usecase/`: orquestacion transaccional. `mesa` es el caso mas denso: reclamo de rol, comandos de reloj, eventos del acta, deshacer, sincronizacion de lotes offline e idempotencia.
- `internal/adapters/`: `http` (handlers por modulo y middleware), `postgres` (repositorios con SQL a mano), `redis` (cache y rate limiter), `ws` (hub de salas) y `bridge` (puentes entre el bus, el hub y las reglas).
- `internal/shared/`: `contract` (roles, `AppError`, sobre JSON), `events` (catalogo de eventos y bus en memoria) y `ports` (interfaces de infraestructura).
- `migrations/`: SQL versionado. Las consultas no viven en una carpeta `sql/` aparte: estan en los repositorios de `internal/adapters/postgres`, y los datos de desarrollo en `cmd/seed`.

Una regla de construccion se verifica de forma mecanica en CI (`backend/scripts/check-structure.sh`): ningun archivo `.go` puede pasar de 400 lineas o 40 KB, ningun directorio de codigo de 25 archivos `.go`, y los archivos de nombre generico (`utils.go`, `handlers.go`...) de 150 lineas. Un archivo es una responsabilidad.

### 3.2 Roles, autenticacion y middleware

| Rol | Quien es | Que puede hacer |
| :--- | :--- | :--- |
| `ADMIN` | Organizadores del torneo | Crear torneos, cambiar reglas, emitir invitaciones, generar el fixture, corregir actas, publicar noticias y operar la mesa en rol `ADMIN` |
| `REFEREE` | Arbitros y mesa tecnica | Reclamar un rol de mesa y operar el partido en vivo |
| `CAPTAIN` | Delegado de cada urbanizacion | Canjear su invitacion, crear el equipo y gestionar la plantilla hasta la fecha limite |
| `PUBLIC` | Visitantes sin sesion | Lectura del portal, tabla, calendario, directorio de jugadores y cuadro de honor |

- **Autenticacion**: access token JWT HS256 con vida de 15 minutos (`ACCESS_TOKEN_TTL`) y refresh token de 720 horas (`REFRESH_TOKEN_TTL`) persistido en `refresh_tokens` con revocacion (`revoked_at_utc`). Las contrasenas de staff y los PIN de capitan se guardan como hash Argon2id con parametros configurables (`ARGON_TIME`, `ARGON_MEMORY`, `ARGON_THREADS`, `ARGON_KEYLEN`).
- **Middleware global**: `RequestID`, `Logging`, `Recoverer` y `CORS`. Las salas de WebSocket van **fuera** de esa cadena: el middleware de logging envuelve el `ResponseWriter` y un `ResponseWriter` envuelto no implementa `http.Hijacker`, que es lo que exige el handshake del upgrade. El handshake valida el `Origin` por su cuenta contra `CORS_ORIGINS`.
- **Rate limit**: ventana fija de 60 s en Redis con `INCR` + `EXPIRE` en pipeline. Las rutas publicas se limitan por IP (120 por minuto, `RATE_LIMIT_PUBLIC_PER_MIN`); las de autenticacion por IP y ruta (5 por minuto, `RATE_LIMIT_AUTH_PER_MIN`) como defensa anti fuerza bruta. Si Redis falla en el momento de la peticion, el limitador deja pasar la peticion en lugar de bloquear al usuario.
- **Salud**: `GET /healthz` (liveness) y `GET /readyz` (readiness, comprueba Postgres y Redis) quedan fuera de `/api/v1` y sin rate limiting.

### 3.3 Endpoints principales

Prefijo `/api/v1`. Sobre de exito `{ "data": ..., "meta": ... }` y de error `{ "error": { "code", "message", "details" } }`.

| Codigo | HTTP | Cuando |
| :--- | :--- | :--- |
| `VALIDATION_ERROR` | 400 | Campo invalido (`details` trae campo y razon) |
| `UNAUTHORIZED` | 401 | Sin token, token expirado o credenciales malas |
| `FORBIDDEN` | 403 | Autenticado pero sin permiso |
| `REGISTRATION_CLOSED` | 403 | Paso la fecha limite de inscripcion |
| `NOT_FOUND` | 404 | Recurso inexistente |
| `CONFLICT` | 409 | Duplicado (dorsal repetido, nombre de equipo, rol de mesa ya reclamado) |
| `INVALID_STATE` | 422 | Transicion de estado no permitida |
| `RATE_LIMITED` | 429 | Demasiadas peticiones |

**Publico**

```text
GET  /api/v1/home                                  # agregado de portada
GET  /api/v1/news?tournamentSlug=&category=&limit=&offset=
GET  /api/v1/tournaments/:slug
GET  /api/v1/tournaments/:slug/standings
GET  /api/v1/tournaments/:slug/matches
GET  /api/v1/tournaments/:slug/matches/:matchId
GET  /api/v1/tournaments/:slug/players?teamId=&q=&limit=&offset=
GET  /api/v1/tournaments/:slug/awards
GET  /api/v1/time                                  # reloj autoritativo (skew)
```

**Autenticacion y capitanes**

```text
POST   /api/v1/invitations/redeem       (publico)
POST   /api/v1/auth/login               (publico)
POST   /api/v1/auth/refresh             (publico)
POST   /api/v1/auth/captain/login       (publico)
GET    /api/v1/captain/team
POST   /api/v1/captain/players
PATCH  /api/v1/captain/players/:playerId
DELETE /api/v1/captain/players/:playerId
```

`POST /auth/login` y `POST /auth/captain/login` devuelven `{ "data": { "accessToken", "refreshToken", "tokenType": "Bearer", "expiresIn", "role", "userId", "fullName" } }`. El access token se renueva con `POST /auth/refresh`. En WebSocket el token va en **query param** (`?token=`), porque el navegador no permite cabeceras en el handshake.

**Administracion (`ADMIN`)**

```text
POST   /api/v1/admin/tournaments
PATCH  /api/v1/admin/tournaments/:id/config
POST   /api/v1/admin/tournaments/:id/invitations
GET    /api/v1/admin/tournaments/:id/invitations
POST   /api/v1/admin/tournaments/:id/matches
POST   /api/v1/admin/tournaments/:id/matches/round-robin
PATCH  /api/v1/admin/matches/:matchId/override
POST   /api/v1/admin/news
PATCH  /api/v1/admin/news/:newsId
DELETE /api/v1/admin/news/:newsId
```

**Mesa tecnica (`REFEREE` o `ADMIN`)**

```text
POST /api/v1/mesa/matches/:matchId/claim
POST /api/v1/mesa/matches/:matchId/clock
POST /api/v1/mesa/matches/:matchId/events
POST /api/v1/mesa/matches/:matchId/events/:eventId/undo
POST /api/v1/mesa/matches/:matchId/sync
```

**WebSocket e infraestructura**

```text
WS /ws/tournaments/:slug/public    # visores, solo lectura
WS /ws/matches/:matchId/mesa       # mesa tecnica, requiere JWT
GET /healthz                       # liveness
GET /readyz                        # readiness: Postgres y Redis
```

El **contrato completo y verificado contra el backend en ejecucion** (con las respuestas JSON literales) esta en **[`docs/PROMPT-FRONTEND.md`](docs/PROMPT-FRONTEND.md)**, que es ademas el prompt autocontenido con el que se construyo el frontend. Los resumenes por modulo estan en `backend/docs/BRIEFS.md` y `backend/docs/INTEGRACION.md`.

### 3.4 Modelo de datos

Once tablas en PostgreSQL, creadas por tres migraciones (`0001_init`, `0002_indexes`, `0003_match_events_mutation_unique`). Toda entidad de negocio cuelga de un `tournament_id` y las reglas del torneo se leen de su configuracion.

| Tabla | Clave | Para que |
| :--- | :--- | :--- |
| `users` | `id` | Staff: admins y arbitros, con hash Argon2id |
| `refresh_tokens` | `id` | Refresh tokens revocables por `revoked_at_utc` |
| `tournaments` | `id`, `slug` | Configuracion: `half_duration_minutes`, `clock_type` (`RUNNING` / `STOPPAGE`), `timeouts_per_half`, `accumulated_fouls_limit`, tarjetas, `registration_deadline_utc` y el orden de desempates (`GOAL_DIFF`, `GOALS_FOR`, `HEAD_TO_HEAD`, `FAIR_PLAY`) |
| `tournament_staff` | `(tournament_id, user_id)` | Asignacion de personal con rol `ADMIN` o `REFEREE` |
| `invitations` | `id`, `token` | Invitacion por urbanizacion (`AVAILABLE`, `REDEEMED`, `REVOKED`) |
| `teams` | `id` | Equipo, urbanizacion, color y credenciales del capitan (`access_code`, `captain_pin_hash`) |
| `players` | `id` | Plantilla: dorsal unico por equipo, portero, capitan unico por plantilla (indice unico parcial) |
| `matches` | `id` | Partido: marcador, faltas y timeouts por periodo, reloj (`clock_period`, `clock_is_running`, `clock_started_at_utc`, `clock_accumulated_ms`), `state_version` y los dispositivos que tienen reclamado cada rol de mesa |
| `match_events` | `id` | Acta: `GOAL`, `YELLOW`, `RED`, `FOUL`, `TIMEOUT`, `PERIOD_SWITCH`, `ADMIN_OVERRIDE`, con minuto, periodo, `client_mutation_id` y anulacion logica (`voided_at_utc`) |
| `processed_mutations` | `client_mutation_id` | Registro de idempotencia: cada mutacion offline se aplica una sola vez (`APPLIED`, `REJECTED_CONFLICT`, `REJECTED_MATCH_FINISHED`) |
| `news_posts` | `id` | Noticias y comunicados del portal |

La integridad se apoya en el motor, no solo en la aplicacion: claves foraneas compuestas `(id, tournament_id)` para que un jugador no pueda jugar en un equipo de otro torneo, `CHECK` para el estado del partido y la coherencia del reloj, indice unico parcial sobre `match_events.client_mutation_id` para que una mutacion reenviada nunca inserte dos eventos, e indices sobre las consultas calientes (calendario por torneo, eventos activos por partido, estadisticas por torneo, invitaciones disponibles).

---

## 4. Frontend (PWA)

### 4.1 Estado y datos

- **TanStack Query v5** para el estado de servidor: lecturas publicas, tabla, calendario, directorio de jugadores y noticias, con invalidacion dirigida cuando llega un evento por WebSocket.
- **Zustand** para el estado local: sesion (access token y rol), desfase de reloj del dispositivo y el store de la consola de mesa (snapshot del servidor, cola pendiente, estado de red, conflictos).
- **React Hook Form + Zod** en los formularios de login, canje de invitacion, plantilla del capitan y paneles de administracion: el esquema es la unica fuente de validacion.
- **Cliente HTTP propio** (`shared/api/client.ts`) que renueva el access token de forma transparente ante un 401 y traduce el sobre de error del backend a mensajes legibles (`friendlyError`).
- **Rutas protegidas por rol** (`RequireRole`) y carga diferida de las zonas operativas: el visor publico no descarga el codigo de la consola de mesa ni del panel de administracion.
- **WebSocket** (`shared/ws/client.ts`): reconexion automatica, normalizacion del sobre (el backend lo serializa en `snake_case`; el cliente acepta ambas variantes) y descarte de eventos con `state_version` antiguo.

### 4.2 Modo offline

El service worker lo genera Workbox a traves de `vite-plugin-pwa` y solo se activa en el build de produccion (`devOptions.enabled: false`). Su configuracion:

- Precarga de todo el bundle estatico (`js`, `css`, `html`, `svg`, `png`, `woff2`) y `navigateFallback` a `index.html`, con excepcion de `/api/` y `/ws/`.
- Lecturas `GET /api/v1/` con estrategia `NetworkFirst`, timeout de red de 4 s, hasta 200 entradas y 24 horas de retencion: sin red, el portal muestra la ultima respuesta conocida.

La parte que si es una decision de producto es la cola de escritura, implementada con Dexie.js sobre IndexedDB (`shared/offline/`):

| Tabla IndexedDB | Clave primaria | Contenido |
| :--- | :--- | :--- |
| `match_snapshots` | `matchId` | Copia local del partido y de su acta, para abrir la consola en frio sin red |
| `outbox_mutations` | `clientMutationId` | Cola FIFO de comandos pendientes (`PENDING`, `IN_FLIGHT`, `SYNCED`, `CONFLICT`) con `sequenceNum`, rol de operador y momento en que se toco el boton |
| `sync_meta` | `key` | Desfase de reloj y metadatos de sincronizacion |

Cuando no hay red, la consola sigue operando: cada comando se guarda **antes** de intentar enviarlo, se aplica sobre una copia local del snapshot (`overlay.ts`, que replica el efecto de un gol, una falta o una pausa del reloj) y la interfaz responde al instante. Al volver la red, la cola se envia en orden a `POST /api/v1/mesa/matches/:matchId/sync`; un rechazo no rompe el lote, se muestra para revision manual y no se reintenta solo.

Sin conexion queda disponible lo ya cargado: la consola de un partido cuyo snapshot esta en IndexedDB (reloj, marcador, acta y botones de operador) y las lecturas publicas cacheadas por el service worker. Lo que no: el resto de vistas que no se hayan abierto nunca, el login y cualquier confirmacion del servidor.

### 4.3 Estructura por features

```text
frontend/src/
├── app/            bootstrap, router, guardas por rol, cabecera global
├── shared/
│   ├── api/        cliente HTTP (refresh de token), contratos tipados, errores
│   ├── ws/         cliente WebSocket con reconexion y normalizacion de eventos
│   ├── offline/    esquema Dexie, outbox y overlay optimista
│   ├── store/      sesion (Zustand) y desfase de reloj
│   ├── ui/         primitivas (boton, modal, reloj en vivo, avisos)
│   └── utils/      formula del reloj, formato, UUID
└── features/
    ├── home/       portal publico: en vivo, torneos, noticias, acceso por rol
    ├── auth/       login de staff y de capitan
    ├── public/     torneo, detalle de partido, archivo de noticias
    ├── players/    directorio con filtros y semaforo disciplinario
    ├── captain/    canje de invitacion y gestion de plantilla
    ├── mesa/       consola dual offline-first
    └── admin/      general, invitaciones, fixture y noticias
```

### 4.4 Paleta y guia visual

El sistema visual es *dark nocturno*: fondo negro y superficies grises neutras para legibilidad bajo luz nocturna y en exteriores, ash-grey como color de marca y azul egipcio como acento escaso reservado para lo que esta en directo.

Paleta base:

```css
/* CSS HEX */
--black: #000000;
--alabaster-grey: #e6e8e6;
--dust-grey: #ced0ce;
--ash-grey: #9fb8ad;
--egyptian-blue: #0a369d;
```

Los cinco colores base son tokens del tema de Tailwind v4:

| Hex | Token | Rol |
| :--- | :--- | :--- |
| `#000000` | `pitch-950` | Negro: fondo de pagina |
| `#e6e8e6` | `ink-100` / `hype-950` | Alabaster-grey: texto principal y tinta sobre el azul |
| `#ced0ce` | `ink-200` | Dust-grey: texto secundario |
| `#9fb8ad` | `pitch-500` | Ash-grey: color de marca, relleno de la accion principal |
| `#0a369d` | `hype-400` | Egyptian-blue: acento (en vivo, foco, accion clave) |

**`frontend/src/index.css` es el unico punto de control de la paleta.** El bloque `@theme` define las familias `pitch-*` (superficies y marca), `ink-*` (texto) y `hype-*` (acento); el codigo solo usa tokens, nunca valores literales ni las clases `slate-*` / `emerald-*` del tema anterior. Cambiar los colores de la aplicacion se hace ahi y en ningun otro sitio.

La guia completa — roles de cada token, matriz de contraste WCAG, tipografia, radios, tamano tactil y recetas de componentes — vive en la skill `.claude/skills/guia-visual/` (ver `SKILL.md` y `references/`), junto con un visor de la paleta en `assets/paleta.html`.

---

## 5. Consola de mesa tecnica

Es la pieza diferencial: la misma PWA que sirve el portal publico se convierte, en `/:slug/mesa`, en la herramienta con la que dos personas operan un partido real en cancha.

### 5.1 Dos tablets, dos roles, un solo camino de escritura

Cada tablet genera un `deviceId` estable y reclama un rol al entrar (`POST /api/v1/mesa/matches/:matchId/claim`):

| Rol | Comandos | Que muta |
| :--- | :--- | :--- |
| `CLOCK` (Operador 1) | `START`, `PAUSE`, `SWITCH_PERIOD`, `TIMEOUT`, `FINISH` | Reloj, periodo, timeouts, cierre del partido |
| `EVENTS` (Operador 2) | `GOAL`, `FOUL`, `YELLOW`, `RED`, `UNDO` | Acta: marcador, faltas acumuladas, tarjetas |
| `ADMIN` | Todos | Solo con sesion de administrador |

La segregacion la impone el servidor, en el dominio (`match.AuthorizeCommand` y `usecase/mesa/roles.go`), no la interfaz: un dispositivo que tiene reclamado `CLOCK` recibe `FORBIDDEN` si intenta registrar un gol, y un rol ya reclamado por otra tablet devuelve `CONFLICT` (409). Los comandos viajan por HTTP POST y el WebSocket solo difunde estado, de modo que no hay dos caminos de escritura para la misma accion. `state_version` ordena los eventos: cada comando incrementa la version y cada cliente descarta lo que llega con una version anterior.

### 5.2 El reloj no es un contador

El servidor no envia ticks. Solo persisten y se transmiten transiciones (`period`, `is_running`, `started_at_utc`, `accumulated_ms`), y cada cliente deriva el tiempo localmente:

```ts
const elapsedMs = clock.isRunning
  ? clock.accumulatedMs + (Date.now() + clockSkewMs - new Date(clock.startedAtUtc).getTime())
  : clock.accumulatedMs;
```

`clockSkewMs` se mide contra `GET /api/v1/time` al iniciar sesion y en cada reconexion del WebSocket, al estilo NTP: sin esa correccion, una tablet con el reloj desajustado muestra el minuto equivocado. El `setInterval` de 250 ms vive solo dentro del componente hoja `<LiveClockDisplay />`, para que el resto de la consola no se re-renderice cuatro veces por segundo. Con `clock_type = STOPPAGE` una falta o un timeout detienen el reloj en la misma transaccion; con `RUNNING` el tiempo sigue.

### 5.3 Idempotencia: la garantia de que un gol no se duplica

Cada comando lleva un `clientMutationId` (UUID v4) que se genera **al tocar el boton**, no al enviarlo. Si la red falla, el comando queda en el outbox y se reenvia con el mismo identificador; el servidor lo aplica exactamente una vez, con tres barreras: la clave primaria de `processed_mutations`, el indice unico parcial sobre `match_events.client_mutation_id` y la respuesta previa que se devuelve cuando la mutacion ya fue procesada. El lote de `sync` se ordena por el momento local en que ocurrio cada mutacion, y una mutacion tardia sobre un partido ya cerrado se marca `REJECTED_MATCH_FINISHED` sin romper el resto del lote. El *Deshacer* es una anulacion logica (`voided_at_utc`), nunca un borrado: el acta conserva la historia.

```mermaid
sequenceDiagram
    participant Op1 as Tablet 1 - reloj
    participant Op2 as Tablet 2 - eventos
    participant API as API Go y Hub WS
    participant Vis as Visores
    Op1->>API: POST /mesa/matches/:id/clock START
    API-->>Op1: 200 con state_version N+1
    API-->>Op2: WS MATCH_CLOCK_SYNC
    API-->>Vis: WS MATCH_CLOCK_SYNC
    Op2->>API: POST /mesa/matches/:id/events GOAL
    API-->>Op2: 200 con state_version N+2
    API-->>Vis: WS MATCH_SCORE_UPDATED
    Note over Op2,API: Sin cobertura: la mutacion queda en el outbox de IndexedDB
    Op2->>API: POST /mesa/matches/:id/sync con el lote ordenado
    API-->>Op2: Resultado por mutacion, sin duplicar
    API-->>Vis: WS MATCH_EVENT_ADDED
```

El semaforo de la consola refleja el estado real: `EN LINEA (WS ACTIVO)`, `SINCRONIZANDO (N PENDIENTES)` u `OFFLINE (GUARDADO LOCAL)`. La prueba de referencia del producto es `frontend/scripts/e2e-mesa.mjs`: registra un gol con red, corta la red, registra dos mas, restaura la conexion y comprueba contra la API que el servidor tiene **exactamente** tres goles en el acta, ni uno de mas ni uno de menos, y que reenviar la misma mutacion no la duplica.

---

## 6. Puesta en marcha

### 6.1 Requisitos

- Docker + Docker Compose
- Go 1.22 o superior (el `go.mod` pide la toolchain 1.26; con `GOTOOLCHAIN=auto` Go la descarga sola)
- Node.js 20 o superior (probado con 24) y npm

### 6.2 Infraestructura: PostgreSQL + Redis

El compose vive en `backend/deploy/docker-compose.dev.yml`. Levanta **solo** dos servicios (Postgres 16 y Redis 7), con los puertos mapeados a **5433** (Postgres) y **6380** (Redis) para no chocar con los demas proyectos de la maquina:

```bash
cd backend
docker compose -f deploy/docker-compose.dev.yml up -d
```

Desde la raiz del repo el comando equivalente es:

```bash
docker compose -f backend/deploy/docker-compose.dev.yml up -d
```

Los contenedores se llaman `copaurb-postgres` y `copaurb-redis`. Los datos de Postgres viven en el volumen Docker `copaurb-pgdata`.

Comprobar que estan en pie:

```bash
docker ps --filter name=copaurb
# copaurb-postgres   Up (healthy)   0.0.0.0:5433->5432/tcp
# copaurb-redis      Up (healthy)   0.0.0.0:6380->6379/tcp
```

### 6.3 Configuracion (variables de entorno)

**No se versiona ningun `.env`**: estan en `.gitignore`. Lo que si se versiona son las plantillas con los **nombres** de las variables:

| Plantilla | Para que sirve |
| :--- | :--- |
| `backend/.env.example` | Listado canonico de variables del backend, **sin valores** |
| `backend/deploy/.env.example` | Mismas variables con los valores de desarrollo por defecto |
| `frontend/.env.example` | Variables del frontend (Vite) |

```bash
# Backend
cp backend/.env.example backend/.env      # y rellena DATABASE_URL y JWT_SECRET
# o, para arrancar rapido en local:
cp backend/deploy/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env.local
```

Variables del backend (todas leidas por `backend/internal/platform/config/config.go`):

| Variable | Obligatoria | Para que |
| :--- | :--- | :--- |
| `APP_ENV` | no (`development`) | `development` \| `production` |
| `HTTP_ADDR` | no (`:8080`) | Direccion de escucha de la API |
| `PUBLIC_BASE_URL` | no | URL usada en los enlaces que genera la API |
| `DATABASE_URL` | **si** | Cadena de conexion a PostgreSQL |
| `REDIS_ADDR` | no (vacio) | `host:puerto` de Redis |
| `REDIS_PASSWORD` | no | Contrasena de Redis |
| `REDIS_DB` | no (`0`) | Base logica de Redis |
| `JWT_SECRET` | **si** | Secreto HS256, minimo 32 caracteres |
| `ACCESS_TOKEN_TTL` | no (`15m`) | Vida del access token |
| `REFRESH_TOKEN_TTL` | no (`720h`) | Vida del refresh token |
| `ARGON_TIME` / `ARGON_MEMORY` / `ARGON_THREADS` / `ARGON_KEYLEN` | no | Parametros de Argon2id |
| `RATE_LIMIT_PUBLIC_PER_MIN` | no (`120`) | Limite de peticiones publicas por minuto |
| `RATE_LIMIT_AUTH_PER_MIN` | no (`5`) | Limite de peticiones de autenticacion por minuto |
| `CACHE_TTL` | no (`5s`) | TTL de la cache de lecturas publicas |
| `SHUTDOWN_TIMEOUT` | no (`15s`) | Timeout del *graceful shutdown* |
| `CLOCK_TYPE_FALLBACK` | no (`STOPPAGE`) | Fallback del reloj de partido sin senal |
| `CORS_ORIGINS` | no (`http://localhost:5173`) | Lista separada por comas de origenes permitidos (CORS **y** validacion del `Origin` del WebSocket) |

Variables del frontend (prefijo `VITE_`, van embebidas en el bundle):

| Variable | Para que |
| :--- | :--- |
| `VITE_API_URL` | URL base de la API que llama el navegador (p. ej. `http://localhost:8080`) |
| `VITE_API_PROXY_TARGET` | Target del proxy de Vite en desarrollo (por defecto `http://localhost:8080`) |

> **Secretos**: ninguna clave real (Resend, Supabase, JWT, tokens de admin) esta en el repositorio. El seed ya no lleva contrasenas en el codigo: las lee del entorno (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SEED_CAPTAIN_PIN`, ver 6.4) y fuera de desarrollo las exige. Solo quedan los valores por defecto de desarrollo y los marcadores de ejemplo de los `.env.example`.

### 6.4 Migraciones y datos de desarrollo

```bash
cd backend
set -a && . ./.env && set +a     # exporta DATABASE_URL, JWT_SECRET, etc.
go run ./cmd/migrate up
```

Tambien existe el atajo `make migrate-up` (desde `backend/`). `backend/cmd/seed` siembra un entorno de desarrollo idempotente:

```bash
cd backend
set -a && . ./.env && set +a
go run ./cmd/seed
```

- **Admin**: el correo de `ADMIN_EMAIL` (por defecto `admin@copaurb.local`) con la contrasena de `ADMIN_PASSWORD`.
- **Capitanes de los 4 equipos de demo**: el PIN de `SEED_CAPTAIN_PIN`.
- Torneo: `copa-inter-urb-2026` ("Copa Inter-Urb 2026"), 4 equipos, primera jornada.

En desarrollo (`APP_ENV=development`, el valor por defecto) valen los valores de
por defecto si no se definen: `admin-dev-2026` y `123456`. **Fuera de desarrollo
el seed falla** si `ADMIN_PASSWORD` o `SEED_CAPTAIN_PIN` no vienen del entorno o
si coinciden con los de desarrollo (estan en el repositorio), y tambien si
conservan el marcador `<<CAMBIAR>>` de `.env.example`: no crea un admin con una
contrasena publica. El seed es idempotente y sincroniza las credenciales: si el
admin (o un equipo) ya existe con otra contrasena, actualiza el hash, asi que
cambiar la variable y volver a sembrar rota la credencial.

### 6.5 Levantar la API

```bash
cd backend
set -a && . ./.env && set +a
go run ./cmd/api                 # en :8080
```

O compilando el binario (mas ligero en RAM para un servidor que queda en segundo plano):

```bash
cd backend
go build -o bin/api ./cmd/api
set -a && . ./.env && set +a
setsid nohup ./bin/api > /tmp/copaurb-backend.log 2>&1 < /dev/null &
```

> **El binario no se versiona.** Antes habia un `backend/api` compilado y commiteado (16 MB) que era un artefacto de build, no codigo fuente: ya no esta en el repositorio y esta en el `.gitignore` (`/backend/api` y `bin/`). Si alguna vez hace falta en `backend/api`, se compila con `cd backend && go build -o api ./cmd/api` (o `make build`, que deja el binario en `backend/bin/api`).

Endpoints de infraestructura:

- `GET /healthz` → liveness (200)
- `GET /readyz` → readiness; comprueba Postgres y Redis (`{"data":{"checks":{"postgres":{"status":"up"},"redis":{"status":"up"}},"status":"ok"}}`)

### 6.6 Levantar el frontend (PWA)

```bash
cd frontend
npm install
npm run dev                      # http://localhost:5173
```

En segundo plano:

```bash
cd frontend
setsid nohup npm run dev > /tmp/copaurb-frontend.log 2>&1 < /dev/null &
```

Otros scripts: `npm run build` (build de produccion + service worker), `npm test` (Vitest), `npm run typecheck` (`tsc -b`), `npm run e2e:*` (guiones de Playwright).

### 6.7 Parar todo

```bash
# API
pkill -f 'backend/bin/api'          # o: pkill -f 'copaurb.*bin/api'
# Frontend
pkill -f 'vite'                     # proceso npm run dev
# Infraestructura
docker compose -f backend/deploy/docker-compose.dev.yml down
# o, si quieres borrar tambien el volumen de datos:
docker compose -f backend/deploy/docker-compose.dev.yml down -v
```

### 6.8 Uso desde el movil (LAN)

La PWA se sirve en `http://192.168.0.60:5173/`. Para que el navegador del movil alcance la API y el WebSocket, el backend debe permitir ese origen:

```bash
# en backend/.env
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://192.168.0.60:5173
```

y el frontend debe apuntar a la API por la IP de la LAN (no a `localhost`, que en el movil es el propio telefono):

```bash
# en frontend/.env.local
VITE_API_URL=http://192.168.0.60:8080
```

---

## 7. Decisiones tecnicas y limites

### 7.1 Principios de dominio

1. **Multi-torneo nativo.** Toda entidad pertenece a un `tournament_id`; ninguna regla (duracion, limite de faltas, tarjetas, desempates) esta quemada en el codigo: se lee de la configuracion del torneo.
2. **Event sourcing ligero.** El marcador deriva de eventos atomicos e inmutables; el *Deshacer* es anulacion logica (`voided_at_utc`), nunca borrado.
3. **Reloj autoritativo.** Solo se persisten transiciones de estado; el cliente calcula el tiempo localmente con correccion de desfase (`GET /api/v1/time`).
4. **Segregacion dual.** Operador 1 (reloj) y Operador 2 (eventos) operan sobre comandos disjuntos: no hay carrera entre las dos tablets.
5. **Idempotencia.** Todo comando lleva `client_mutation_id`; el backend garantiza aplicacion exactamente una vez al reconectar tras perder senal.

### 7.2 Que aporta cada pieza

| Pieza | Que resuelve |
| :--- | :--- |
| WebSocket (`coder/websocket`) | Difusion en tiempo real sin polling: un gol llega a los visores y a la otra tablet en el mismo instante en que se confirma el comando. El hub mantiene salas en memoria por torneo (`/ws/tournaments/:slug/public`, solo lectura) y por partido (`/ws/matches/:matchId/mesa`, con JWT), con un buffer de 64 mensajes por cliente: un cliente lento se desconecta en lugar de frenar al resto |
| Redis 7 | Cache de las lecturas calientes (tabla de posiciones y agregado de portada) con TTL corto e invalidacion por prefijo cuando ocurre un evento de partido, y rate limiting de ventana fija compartido por todas las rutas. Es lo que permite que la tabla no se recalcule en cada visita durante la jornada |
| Modo offline-first (Dexie + Workbox) | La cancha no tiene cobertura: la consola sigue operando sobre el snapshot local, encola cada comando y lo sincroniza en orden al volver la red, sin duplicar efectos. El service worker sirve el shell de la aplicacion y la ultima respuesta conocida de las lecturas publicas |
| PostgreSQL + SQL a mano | Integridad transaccional del acta: el comando, el evento y el incremento de `state_version` ocurren en la misma transaccion, con la fila del partido bloqueada. Sin ORM: las consultas son explicitas y los indices estan pensados para las lecturas del portal |
| `pgx/v5` | Driver con pool de conexiones y soporte nativo de tipos de PostgreSQL, sin la capa de abstraccion de `database/sql` |
| Argon2id + JWT HS256 | Contrasenas de staff y PIN de capitan resistentes a fuerza bruta, y sesiones sin estado en el servidor, con refresh tokens revocables para cerrar sesion de verdad |

### 7.3 Limites conocidos

- **Una sola instancia.** El bus de eventos (`internal/shared/events`) es en memoria y el hub de WebSocket tambien. La interfaz `events.Publisher` esta pensada para un respaldo de Redis PubSub en multi-instancia, pero ese respaldo no esta implementado: hoy la API no escala horizontalmente.
- **Redis es obligatorio en el arranque.** `buildInfra` hace `PING` al abrir la conexion y, si falla, la API no levanta y responde 503. En tiempo de peticion, en cambio, el rate limiter deja pasar el trafico si Redis cae.
- **Los roles de mesa no se liberan.** Un dispositivo que reclama `CLOCK` queda atado a ese rol para el partido. Operar con una sola tablet solo es posible entrando como administrador.
- **El token del WebSocket viaja en la query.** Es una limitacion del navegador (no admite cabeceras en el handshake); a cambio, el token puede aparecer en logs de proxies.
- **El modo offline solo existe en el build de produccion.** El service worker esta desactivado en `npm run dev` (`devOptions.enabled: false`), y la primera carga de cada vista necesita red.
- **La sesion de capitan no tiene refresh token.** `POST /auth/captain/login` devuelve solo access token; la sesion se reestablece con un nuevo login.
- **El rate limit de autenticacion es de 5 por minuto y por IP.** Ejecutar los guiones de Playwright seguidos puede devolver `RATE_LIMITED`.
- **Queda un artefacto de build versionado.** `backend/seed` (14,6 MB) es un binario compilado que sigue en el repositorio, a diferencia de `backend/api`, que ya se dejo de versionar.

---

## 8. Despliegue en contenedor

El stack completo (Postgres, Redis, API y PWA) se levanta con un solo
`docker compose` y se despliega en un box de Instabox con un script. No hace
falta instalar Go ni Node en la maquina de destino: las imagenes se
construyen dentro de Docker.

El despliegue **no se expone a internet**: el web y la API se anclan a
`127.0.0.1` en la VM y el acceso es por la Tailnet, a traves del
`tailscale serve` del box y del Caddy del PC (ADR-006). El detalle esta en
[`docs/DESPLIEGUE-TAILNET.md`](docs/DESPLIEGUE-TAILNET.md).

### 8.1 Ficheros

| Fichero | Que hace |
| :--- | :--- |
| `backend/Dockerfile` | Multi-stage: compila `api`, `migrate` y `seed` con `golang:1.26-alpine` (`CGO_ENABLED=0`) y los copia a un `alpine:3.21` con usuario no root, puerto 8080 y `HEALTHCHECK` contra `/healthz` |
| `frontend/Dockerfile` | Multi-stage: `node:22-alpine` hace `npm ci` + `vite build` con `ARG VITE_API_URL`; `nginx:1.27-alpine` sirve `dist/` en el puerto 80 |
| `frontend/nginx.conf` | Fallback a `index.html` (SPA), `Cache-Control: no-store` para los assets con hash, el service worker y el manifiesto, y proxy de `/api` y `/ws` hacia el contenedor `api` |
| `docker-compose.prod.yml` | Los cinco servicios (`postgres`, `redis`, `migrate`, `api`, `web`), red y volumenes con nombre, `restart: unless-stopped` |
| `.env.example` | Todas las variables de produccion, con un comentario de que es cada una |
| `backend/.dockerignore`, `frontend/.dockerignore` | Excluyen `bin/`, `.git`, `node_modules`, `dist` y cualquier `.env*` del contexto de build |
| `scripts/deploy-instabox.sh` | Despliegue reproducible en un box de Instabox |
| `.github/workflows/deploy-instabox.yml` | El mismo despliegue desde GitHub Actions, con los secretos en GitHub Secrets (seccion 8.4) |

Las migraciones SQL van embebidas en el binario (`go:embed`), asi que la
imagen no necesita montar `backend/migrations`.

### 8.2 En local

```bash
cp .env.example .env          # y sustituye los marcadores <<CAMBIAR...>>
docker compose -f docker-compose.prod.yml config            # valida el fichero
docker compose -f docker-compose.prod.yml up -d --build     # construye y levanta
```

Puertos en el host: **8080** web, **8081** API, **5434** Postgres, **6380**
Redis (los dos ultimos solo para depurar). Se pueden cambiar con `WEB_PORT`,
`API_PORT`, `POSTGRES_PORT` y `REDIS_PORT` en el `.env`.

El web y la API se anclan a `127.0.0.1`, igual que Postgres y Redis: nada
del stack escucha en `0.0.0.0` (ADR-006). En la VM, el `tailscale serve` del
box publica el web y la API en la IP de `tailscale0` y de ahi se llega desde la
Tailnet.

Orden de arranque: `postgres` y `redis` (healthy) → `migrate` (aplica las
migraciones y, si `SEED_DEMO_DATA=true`, siembra el torneo de ejemplo) → `api`
(healthy) → `web`. El servicio `migrate` es de un solo uso (`restart: "no"`);
si falla, la API no arranca y el error se ve en
`docker compose -f docker-compose.prod.yml logs migrate`.

Como el `.env` de ejemplo trae `APP_ENV=production`, el seed **exige**
`ADMIN_PASSWORD` y `SEED_CAPTAIN_PIN` (y rechaza `admin-dev-2026`, `123456` y
los marcadores `<<CAMBIAR>>`): si no los rellenas, `migrate` falla con un error
claro y la API no arranca. Es a proposito: no se levanta una demo con la
contrasena del repositorio.

`VITE_API_URL` se hornea en el bundle de la PWA durante el build, asi que
**cambiar la URL de la API obliga a reconstruir la imagen del web** (`up -d
--build`), no basta con reiniciar el contenedor. El `.env` y el `.env.local`
del frontend no entran en la imagen (`.dockerignore`): la URL sale siempre
del `--build-arg`.

### 8.3 En un box de Instabox (solo Tailnet)

```bash
BOX=mi-box ./scripts/deploy-instabox.sh
```

El script (idempotente, se puede repetir) hace lo siguiente:

1. `instabox push` del repositorio al box (solo ficheros versionados por git).
2. Cierra cualquier URL publica que quedara (`instabox port unpublish`), detecta
   la IP de `tailscale0` del box y resuelve las URLs de la Tailnet. **No publica
   ningun puerto**: el web y la API quedan en el loopback y el acceso es por la
   Tailnet.
3. Genera el `.env` de produccion **en el box**: reutiliza los secretos que ya
   hubiera y, si no existen, los genera alli mismo (contrasenas de Postgres y
   Redis, un `JWT_SECRET` de 64 caracteres, la contrasena del admin
   `ADMIN_PASSWORD` y el PIN de los equipos de demo `SEED_CAPTAIN_PIN`). Nunca
   imprime secretos: para entrar como admin hay que pasar `ADMIN_PASSWORD` por
   entorno al desplegar, o rotarla con `FORCE_ROTATE_SECRETS=1` (el seed
   actualiza el hash del admin en la siguiente siembra).
4. `instabox exec` con `docker compose -f docker-compose.prod.yml up -d --build`.
5. Comprueba `/healthz`, `/readyz` y el web en la IP de la Tailnet (con el
   `Host` que espera el `tailscale serve`), y muestra las URLs.

El acceso es `http://copaurb.home` (y `http://api.copaurb.home` para la API
directa): las resuelve el dnsmasq del PC y las sirve el Caddy del PC, que hace
de proxy hacia el `tailscale serve` del box, que a su vez reenvia al web.

Por defecto la PWA y la API comparten origen: `VITE_API_URL` es la URL del web
y nginx hace proxy de `/api` y `/ws` hacia la API. Para llamar a la API
directamente desde el navegador:

```bash
VITE_API_URL=http://api.copaurb.home BOX=mi-box ./scripts/deploy-instabox.sh
```

Otras variables utiles del script: `REMOTE_DIR`, `WEB_PORT`, `API_PORT`,
`SEED_DEMO_DATA`, `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `JWT_SECRET`,
`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SEED_CAPTAIN_PIN`,
`FORCE_ROTATE_SECRETS=1` (regenera los secretos) y `ALLOW_DIRTY=1`. La lista
completa esta en la cabecera del propio script.

Los secretos que se le pasan al script solo pueden llevar letras, digitos y
`. _ ~ + / = -` (sin espacios, comillas, `#` ni `$`): compose interpola el
`.env` y un valor con esos caracteres llegaria alterado al contenedor.

### 8.4 Desde GitHub Actions

`.github/workflows/deploy-instabox.yml` hace el mismo despliegue en cada `push`
a `master` y a mano (`workflow_dispatch`), desde un runner de GitHub con el CLI
de instabox (`npm i -g instabox@latest`) y `INSTABOX_API_KEY`. El `.env` se
escribe **en el box** con los valores de los secrets; ninguno se imprime en los
logs.

Secrets que hay que crear en el repositorio (**Settings > Secrets and variables
> Actions > New repository secret**):

| Secret | Para que |
| :--- | :--- |
| `INSTABOX_API_KEY` | Clave de API de Instabox (dashboard > API keys); el CLI la usa sin navegador |
| `JWT_SECRET` | Firma HS256, minimo 32 caracteres (`openssl rand -hex 32`) |
| `ADMIN_PASSWORD` | Contrasena del admin que crea el seed; larga y aleatoria, nunca `admin-dev-2026` |
| `POSTGRES_PASSWORD` | Contrasena de Postgres (solo letras, digitos y `. _ ~ -`: va dentro de `DATABASE_URL`) |
| `REDIS_PASSWORD` | Contrasena de Redis |
| `SUPABASE_ACCESS_TOKEN` | Opcional: PAT de Supabase para retirar el `demo_url` de la tarjeta 10 del portafolio |
| `SEED_CAPTAIN_PIN` | Opcional: PIN de los equipos de demo, con la longitud de `CAPTAIN_PIN_LENGTH`; si no esta, se genera uno aleatorio en el box |

Variables opcionales (pestana **Variables**): `INSTABOX_BOX` (nombre o id del
box; por defecto `box-42c7a8`), `ADMIN_EMAIL` (por defecto
`admin@copaurb.local`), `CAPTAIN_PIN_LENGTH` (longitud del PIN de los
capitanes: 6 por defecto, admitidos 6, 7 y 8), `TAILNET_WEB_URL` (por
defecto `http://copaurb.home`), `TAILNET_API_URL` (por defecto
`http://api.copaurb.home`) y `TAILNET_ALT_ORIGIN` (origen adicional en
`CORS_ORIGINS`; por defecto `http://copaurb-box.tailaf7ae1.ts.net`).

El workflow comprueba que los secrets existen y tienen el formato esperado
(sin mostrar su valor), cierra la URL publica que hubiera, comprueba que el
`tailscale serve` del box publica el web, sube el repo, escribe el `.env`
en el box, levanta `docker compose -f docker-compose.prod.yml up -d --build` y
comprueba `/healthz`, `/readyz`, el web y la entrada por la Tailnet (y que nada
escuche en `0.0.0.0`). Para desplegar a mano: pestana **Actions** > *Desplegar
en la Tailnet* > **Run workflow**.

Un box pausado se despierta solo con `push`/`exec`. En el plan gratuito, tras
una pausa por limite de tiempo puede haber un enfriamiento de varios minutos:
el workflow falla con el error del CLI y basta con reejecutarlo (es
idempotente).

### 8.5 Variables

Todas estan documentadas en `.env.example`. Las que hay que tocar si o si:

| Variable | Para que |
| :--- | :--- |
| `POSTGRES_PASSWORD` | Contrasena de Postgres (obligatoria; vacia = el contenedor no arranca) |
| `DATABASE_URL` | Cadena de conexion de la API; debe apuntar a `postgres:5432` y llevar la misma contrasena |
| `REDIS_PASSWORD` | Contrasena de Redis (obligatoria; la API la usa para conectar) |
| `JWT_SECRET` | Firma HS256; obligatorio y de al menos 32 caracteres (`openssl rand -hex 32`) |
| `CORS_ORIGINS` | Origenes permitidos, separados por comas (la URL del web dentro de la Tailnet) |
| `PUBLIC_BASE_URL` | URL (dentro de la Tailnet) con la que se alcanzan los enlaces que genera la API |
| `WEB_URL`, `API_URL` | URLs del web y de la API dentro de la Tailnet |
| `VITE_API_URL` | URL de la API que usa el navegador; se hornea en el bundle |
| `SEED_DEMO_DATA` | `true` siembra el torneo de ejemplo; `false` deja la base vacia |
| `APP_ENV` | `production` en el despliegue: hace que el seed exija las credenciales |
| `ADMIN_EMAIL` | Correo del admin que crea el seed (no es un secreto) |
| `ADMIN_PASSWORD` | Contrasena del admin; obligatoria con `APP_ENV=production` |
| `SEED_CAPTAIN_PIN` | PIN de los capitanes de los equipos de demo, con la longitud de `CAPTAIN_PIN_LENGTH`; obligatorio con `APP_ENV=production` |
| `CAPTAIN_PIN_LENGTH` | Longitud del PIN de los capitanes: 6 (por defecto), 7 u 8. La API exige exactamente esa longitud |

`SEED_DEMO_DATA=true` crea el admin con `ADMIN_EMAIL` / `ADMIN_PASSWORD` y los
cuatro equipos de ejemplo con `SEED_CAPTAIN_PIN`. Las credenciales salen del
entorno: el seed no crea ningun admin con la contrasena de desarrollo fuera de
desarrollo. Si se cambia `ADMIN_EMAIL` en un despliegue ya sembrado, se crea
otro admin y el anterior sigue existiendo.

### 8.6 Verificacion

```bash
curl -fsS http://localhost:8081/healthz     # liveness: el proceso responde
curl -fsS http://localhost:8081/readyz      # readiness: Postgres y Redis OK
curl -fsS http://localhost:8081/api/v1/tournaments/copa-inter-urb-2026
curl -fsSI http://localhost:8080/           # web (nginx) -> 200
```

En el box, los mismos `curl` contra el loopback y el estado del stack:

```bash
instabox exec mi-box -- curl -fsS http://127.0.0.1:8081/readyz
instabox exec mi-box --cwd /data/home/copa-urb -- docker compose -f docker-compose.prod.yml ps
instabox exec mi-box --cwd /data/home/copa-urb -- docker compose -f docker-compose.prod.yml logs -f api
```

Y desde el PC, por la Tailnet (el Caddy hace de proxy):

```bash
curl -I http://copaurb.home/               # web
curl -s http://api.copaurb.home/healthz    # API
```

Y la entrada de la VM en la Tailnet, desde el propio box (el `tailscale serve`
enruta por `Host`, asi que hay que enviar el nombre de la maquina):

```bash
instabox exec mi-box -- tailscale serve status
instabox exec mi-box -- curl -fsS -H "Host: copaurb-box" http://100.86.53.58:8080/
```

---

## 9. Creditos y licencia

FutsalPro se desarrollo para la **Copa Inter-Urbanizaciones de Futbol 5**, un torneo de futbol 5 entre urbanizaciones: portal publico para los vecinos, plantillas para los capitanes, panel para los organizadores y consola de mesa tecnica para los arbitros.

Licencia MIT — ver el fichero [`LICENSE`](LICENSE) (Copyright (c) 2026 Wilmer Lynch). El proyecto original no traia ninguna licencia ni ninguna referencia a ella en el codigo o en los README, asi que se ha elegido MIT como la mas permisiva y compatible con el uso previsto del repositorio.
