# Prompt para construir el frontend de FutsalPro

> **Cómo usar este documento:** copia todo el contenido de la sección
> "PROMPT" y entrégalo a un agente de IA (Claude Code, Cursor, etc.) como
> primera instrucción. El prompt es autocontenido: no asume contexto previo.
>
> El contrato de la API incluido aquí fue **verificado contra el backend en
> ejecución**, no copiado de la especificación. Las respuestas JSON son
> literales.

---

## PROMPT

Eres un ingeniero frontend senior. Vas a construir el frontend de
**FutsalPro**, una plataforma web para copas de fútbol 5 (futsal) entre
urbanizaciones. El backend ya existe, está en producción local y funciona:
tu trabajo es la aplicación cliente.

### 1. Contexto del producto

El sistema cubre cinco perfiles sobre la misma plataforma:

1. **Visores (público):** siguen el partido en vivo, la tabla de posiciones,
   el calendario y el cuadro de honor. Sin autenticación.
2. **Jugadores (público):** consultan fichas, estadísticas y estado
   disciplinario.
3. **Capitanes:** canjean un token de invitación, crean su equipo y
   administran la plantilla hasta la fecha límite.
4. **Mesa técnica / Árbitro:** consola operativa en cancha para **dos
   dispositivos simultáneos** (Operador 1: reloj; Operador 2: eventos).
   **Debe funcionar sin conexión a internet.**
5. **Admin:** configura torneos, reglas de futsal, desempates, invitaciones,
   fixture y noticias.

**El requisito más difícil del proyecto es la consola de mesa técnica:**
debe operar en una cancha sin señal, sobre dos tablets a la vez, sin perder
ni duplicar un solo gol. Si esa parte está mal, el producto no sirve.

### 2. Stack (decidido, no negociable)

| Capa | Tecnología |
| :--- | :--- |
| Core | React 19 + TypeScript + Vite |
| Estilos | Tailwind CSS v4 (paleta *dark pitch*) |
| Enrutamiento | React Router v7 |
| Estado servidor | TanStack Query v5 |
| Estado cliente | Zustand (sesión, rol de operador, estado de red) |
| Offline | Dexie.js (IndexedDB) + Workbox (`vite-plugin-pwa`) |
| Formularios | React Hook Form + Zod |

### 3. El backend que vas a consumir

Corre en `http://localhost:8080`. Base de la API: `/api/v1`.

**Formato de respuesta — es estricto, no lo asumas:**

```jsonc
// éxito
{ "data": <payload>, "meta": { "page": { "limit": 20, "offset": 0, "total": 6 } } }

// error
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": { "campo": "..." } } }
```

`data` puede ser un objeto o un array. `meta` solo aparece en listados
paginados. **Siempre** envuelve la respuesta en `data`.

**Códigos de error estables** (úsalos para decidir el mensaje al usuario):

| `error.code` | HTTP | Cuándo |
| :--- | :--- | :--- |
| `VALIDATION_ERROR` | 400 | Campo inválido. `details` trae el campo y la razón. |
| `UNAUTHORIZED` | 401 | Sin token, token expirado o credenciales malas. |
| `FORBIDDEN` | 403 | Autenticado pero sin permiso. |
| `REGISTRATION_CLOSED` | 403 | Pasó la fecha límite de inscripción. |
| `NOT_FOUND` | 404 | Recurso inexistente. |
| `CONFLICT` | 409 | Duplicado (dorsal repetido, nombre de equipo, etc.). |
| `INVALID_STATE` | 422 | Transición de estado no permitida. |
| `RATE_LIMITED` | 429 | Demasiadas peticiones. |

**Autenticación:**

- `POST /auth/login` y `POST /auth/captain/login` devuelven:
  ```json
  { "data": { "accessToken": "eyJ...", "refreshToken": "opaco",
              "tokenType": "Bearer", "expiresIn": 900,
              "role": "ADMIN", "userId": "...", "fullName": "..." } }
  ```
  `expiresIn` es un **número** (segundos). `role` es `ADMIN` | `REFEREE` | `CAPTAIN`.
- Envía `Authorization: Bearer <accessToken>` en cada petición autenticada.
- El access token vive 15 minutos. Renueva con `POST /auth/refresh`
  enviando `{ "refreshToken": "..." }`; devuelve un par nuevo.
- En WebSocket el token va en **query param** (`?token=`), porque los
  navegadores no permiten headers en un handshake WS.

**Endpoints públicos:**

```
GET /api/v1/home
GET /api/v1/news?tournamentSlug=&category=&limit=&offset=
GET /api/v1/tournaments/:slug
GET /api/v1/tournaments/:slug/standings
GET /api/v1/tournaments/:slug/matches
GET /api/v1/tournaments/:slug/matches/:matchId
GET /api/v1/tournaments/:slug/players?teamId=&q=&limit=&offset=
GET /api/v1/tournaments/:slug/players/:playerId/events
GET /api/v1/tournaments/:slug/awards
GET /api/v1/time
```

**Endpoints de capitán** (`CAPTAIN` o `ADMIN`):

```
POST /api/v1/invitations/redeem        (público)
POST /api/v1/auth/captain/login        (público)
GET    /api/v1/captain/team
POST   /api/v1/captain/players
PATCH  /api/v1/captain/players/:playerId
DELETE /api/v1/captain/players/:playerId
```

**Endpoints de admin** (`ADMIN`):

```
POST   /api/v1/admin/tournaments
GET    /api/v1/admin/tournaments
GET    /api/v1/admin/tournaments/:id
PATCH  /api/v1/admin/tournaments/:id/config
POST   /api/v1/admin/tournaments/:id/invitations
GET    /api/v1/admin/tournaments/:id/invitations
POST   /api/v1/admin/tournaments/:id/matches
POST   /api/v1/admin/tournaments/:id/matches/round-robin
GET    /api/v1/admin/tournaments/:id/matches
GET    /api/v1/admin/matches/:matchId
PATCH  /api/v1/admin/matches/:matchId/override
POST   /api/v1/admin/news
PATCH  /api/v1/admin/news/:newsId
DELETE /api/v1/admin/news/:newsId
```

**Endpoints de mesa técnica** (`REFEREE` o `ADMIN`), todos `POST`. Cada
comando identifica su dispositivo con un `deviceId`: puede ir en el body
(campo `deviceId`) o en el header **`X-Device-ID`**. Genera un UUID por
dispositivo y persístelo en `localStorage` para que sobreviva a un
recargue.

```
POST /api/v1/mesa/matches/:matchId/claim
POST /api/v1/mesa/matches/:matchId/clock
POST /api/v1/mesa/matches/:matchId/events
POST /api/v1/mesa/matches/:matchId/events/:eventId/undo
POST /api/v1/mesa/matches/:matchId/sync
```

### 4. Contratos de datos verificados

Estas son respuestas **reales** del backend en ejecución. Programa contra
estas formas exactas.

**`GET /api/v1/home`** — el agregado de portada, tres secciones:

```json
{ "data": {
  "liveMatches": [],
  "tournaments": [{
    "id": "a3ee7d27-...", "slug": "copa-inter-urb-2026",
    "name": "Copa Inter-Urb 2026", "status": "IN_PROGRESS",
    "statusLabel": "EN CURSO",          // ya viene en español, listo para pintar
    "registeredTeams": 4, "maxTeams": 8, "freeSlots": 4,
    "registrationDeadlineUtc": "2027-01-02T17:40:35.196195-04:00",
    "startsAtUtc": "2026-12-04T17:00:00-04:00"
  }],
  "news": [],
  "generatedAtUtc": "2026-12-03T21:57:39.175383511Z"
}}
```

Un `liveMatch` (cuando hay partido en curso) trae: `matchId`,
`tournamentId`, `tournament{id,slug,name}`, `homeTeam`/`awayTeam`
`{id,name,urbanization,colorHex}`, `homeScore`, `awayScore`, `period`,
`periodLabel` (`"1° Tiempo"`), `clock{isRunning,elapsedMs,display,minute}`
y `scoreLabel` (string ya formateado para el hero).

**`GET /api/v1/time`** — para calcular el desfase de reloj:

```json
{ "data": { "server_time_utc": "2026-12-03T21:57:39.209764464Z",
            "unix_ms": 1796335059209 } }
```

Ojo: este endpoint usa **snake_case**, el resto usa camelCase. Es
intencional (contrato de reloj del servidor).

**`GET /api/v1/tournaments/:slug`** — configuración completa del torneo:

```json
{ "data": {
  "id": "...", "slug": "copa-inter-urb-2026", "name": "Copa Inter-Urb 2026",
  "status": "IN_PROGRESS", "createdByUserId": "...",
  "maxTeams": 8, "minPlayers": 5, "maxPlayers": 12,
  "registrationDeadlineUtc": "2027-01-02T21:40:35Z",
  "halfDurationMinutes": 15, "clockType": "STOPPAGE",
  "timeoutsPerHalf": 1, "accumulatedFoulsLimit": 5,
  "yellowCardsSuspension": 2, "redCardPenaltyMinutes": 2,
  "tiebreakers": ["GOAL_DIFF","GOALS_FOR","HEAD_TO_HEAD","FAIR_PLAY"],
  "createdAtUtc": "...", "updatedAtUtc": "..."
}}
```

**`GET /api/v1/tournaments/:slug/standings`**:

```json
{ "data": {
  "tournamentName": "Copa Inter-Urb 2026",
  "tiebreakers": ["GOAL_DIFF","GOALS_FOR","HEAD_TO_HEAD","FAIR_PLAY"],
  "rows": [{ "position": 1, "teamId": "...", "teamName": "Altos del Pinar",
             "played": 0, "won": 0, "drawn": 0, "lost": 0,
             "goalsFor": 0, "goalsAgainst": 0, "goalDiff": 0,
             "points": 0, "fairPlayPoints": 0 }]
}}
```

`tiebreakers` viene en el orden en que se aplicaron los criterios: muéstralo
al usuario para que entienda por qué un equipo está encima de otro.

**`GET /api/v1/tournaments/:slug/matches`**:

```json
{ "data": {
  "tournamentId": "...", "tournamentName": "Copa Inter-Urb 2026",
  "slug": "copa-inter-urb-2026",
  "liveMatch": null,
  "matches": [{
    "id": "7cc6c84b-...", "tournamentId": "...", "phase": "REGULAR",
    "scheduledAtUtc": "2026-12-04T21:00:00Z", "status": "SCHEDULED",
    "homeTeam": { "id": "...", "name": "Los Olivos FC" },
    "awayTeam": { "id": "...", "name": "Altos del Pinar" },
    "homeScore": 0, "awayScore": 0,
    "clockPeriod": 1, "clockIsRunning": false,
    "clockAccumulatedMs": 0, "stateVersion": 3
  }]
}}
```

`liveMatch` es el partido `LIVE` destacado, o `null` si no hay ninguno.

**`GET /api/v1/tournaments/:slug/matches/:matchId`**:

```json
{ "data": {
  "match": { /* misma forma que arriba */ },
  "events": [{
    "id": "...", "eventType": "GOAL", "teamId": "...", "playerId": "...",
    "period": 1, "matchMinute": 8, "elapsedMsInPeriod": 450000,
    "metadata": { "foulLimitReached": false },
    "voidedAtUtc": null
  }]
}}
```

Los eventos anulados tienen `voidedAtUtc` no nulo: **píntalos tachados, no
los ocultes** (el "Deshacer" deja rastro de auditoría).

**`GET /api/v1/tournaments/:slug/players`**:

```json
{ "data": { "players": [{
  "playerId": "...", "fullName": "Capitan Ana Torres",
  "teamId": "...", "teamName": "Villa Verde", "jerseyNumber": 10,
  "matchesPlayed": 0, "goals": 0, "yellowCards": 0, "redCards": 0,
  "mvps": 0, "goalsConceded": 0,
  "isGoalkeeper": false, "isCaptain": true, "isSuspended": false
}]},
  "meta": { "page": { "limit": 50, "offset": 0, "total": 28 } } }
```

`isSuspended` es el semáforo disciplinario: destácalo visualmente.

**`GET /api/v1/tournaments/:slug/awards`**:

```json
{ "data": { "pichichi": [], "vallaMenosVencida": [], "mvpTorneo": [] } }
```

**`GET /api/v1/captain/team`** (con token de capitán):

```json
{ "data": {
  "team": { "id": "...", "tournamentId": "...", "name": "Los Olivos FC",
            "urbanization": "Los Olivos", "colorHex": "#10b981",
            "captainName": "Carlos Mendez", "accessCode": "OLIVOS" },
  "players": [{ "id": "...", "teamId": "...", "fullName": "Portero Carlos Mendez",
                "jerseyNumber": 1, "isGoalkeeper": true, "isCaptain": false }]
}}
```

**`GET /api/v1/admin/tournaments/:id/invitations`**:

```json
{ "data": { "items": [{
  "id": "...", "token": "INV-PRUEBA-URB-DD3059B8",
  "urbanization": "Prueba Urb", "status": "AVAILABLE",
  "createdAtUtc": "2026-12-03T21:53:59Z"
}]}}
```

Un token `REDEEMED` trae además `redeemedAtUtc`. El enlace de invitación
para compartir es `/:slug/capitan?invite=<token>`.

### 5. La consola de mesa técnica — el núcleo

**Modelo de reloj: NO es un contador.** El servidor solo guarda
transiciones de estado. Nunca envíes ticks. El tiempo mostrado se **deriva**:

```ts
const elapsedMs = clock.isRunning
  ? clock.accumulatedMs + (Date.now() + clockSkewMs - new Date(clock.startedAtUtc).getTime())
  : clock.accumulatedMs;
```

`clockSkewMs` = `serverNow - Date.now()` medido contra `GET /api/v1/time`
al iniciar sesión y al reconectar el WebSocket. Sin esta corrección, una
tablet con el reloj desajustado muestra un minuto equivocado.

**Aísla el re-render:** monta el `setInterval` (250 ms) solo dentro de un
componente hoja `<LiveClockDisplay />`, con `font-variant-numeric:
tabular-nums`. Si el intervalo vive en un componente padre, toda la consola
se re-renderiza 4 veces por segundo y los botones táctiles se sienten
lentos.

**Los cinco comandos de reloj** (`POST /mesa/matches/:id/clock`):

```json
{ "command": "START", "clientMutationId": "<uuid>", "operatorRole": "CLOCK",
  "deviceId": "<uuid>", "clientOccurredAtMs": 1796335059209,
  "localMatchElapsedMs": 450000,
  "teamId": "(solo TIMEOUT)", "mvpPlayerId": "(solo FINISH)" }
```

`command` ∈ `START` · `PAUSE` · `SWITCH_PERIOD` · `TIMEOUT` · `FINISH`

**Los cuatro eventos** (`POST /mesa/matches/:id/events`):

```json
{ "eventType": "GOAL", "clientMutationId": "<uuid>", "operatorRole": "EVENTS",
  "deviceId": "<uuid>", "clientOccurredAtMs": 1796335059209,
  "localMatchElapsedMs": 450000,
  "teamId": "<requerido>", "playerId": "<opcional>" }
```

`eventType` ∈ `GOAL` · `FOUL` · `YELLOW` · `RED`

**Deshacer** (`POST /mesa/matches/:id/events/:eventId/undo`) — anulación
lógica, no borrado. El backend marca `voidedAtUtc` y recalcula el marcador.

**Reclamar rol** (`POST /mesa/matches/:id/claim`):
`{ "operatorRole": "CLOCK" | "EVENTS", "deviceId": "<uuid>" }`.
Un rol ya reclamado por **otro** dispositivo devuelve `CONFLICT` (409):
en ese caso muestra un aviso y ofrece el modo de respaldo de un solo
dispositivo.

**Segregación dual — el servidor la impone, tú la reflejas:**

| Rol del dispositivo | Puede | No puede |
| :--- | :--- | :--- |
| `CLOCK` | reloj, periodo, timeout, cierre | registrar goles/tarjetas |
| `EVENTS` | goles, faltas, tarjetas, deshacer | tocar el reloj |

Excepción: con `clockType: "STOPPAGE"`, un `FOUL` o `TIMEOUT` detiene el
reloj automáticamente en la misma transacción. El frontend no tiene que
hacer nada especial, pero sí debe reflejar que el reloj se detuvo.

**Idempotencia — obligatoria para el modo offline:**

Cada comando lleva un `clientMutationId` (UUID v4) que generas **al tocar el
botón**, no al enviarlo. Si la red falla y reintentas, el servidor reconoce
ese id y aplica el efecto **exactamente una vez**. Si generas el id al
enviar, un reintento duplicará el gol.

**Sincronización por lotes** (`POST /mesa/matches/:id/sync`):

```json
{ "mutations": [{
  "clientMutationId": "<uuid>", "command": "GOAL", "operatorRole": "EVENTS",
  "deviceId": "<uuid>", "clientOccurredAtMs": 1796335059209,
  "localMatchElapsedMs": 450000,
  "teamId": "...", "playerId": "...", "eventId": "...", "mvpPlayerId": "..."
}]}
```

Respuesta: `{ "data": { "results": [{ "clientMutationId": "...",
"status": "APPLIED" | "REJECTED_CONFLICT" | "REJECTED_MATCH_FINISHED",
"stateVersion": 12 }] } }`

**Un `REJECTED_*` no rompe el lote.** Muéstralo al operador para revisión
manual; no lo reintentes automáticamente.

**Respuesta de cada comando de mesa** — trae el snapshot canónico:

```json
{ "data": {
  "match": {
    "matchId": "...", "tournamentId": "...", "status": "LIVE",
    "stateVersion": 12,
    "homeTeamId": "...", "awayTeamId": "...",
    "homeScore": 2, "awayScore": 1,
    "homeFoulsPeriod": 3, "awayFoulsPeriod": 5,
    "homeTimeoutsPeriod": 0, "awayTimeoutsPeriod": 1,
    "mvpPlayerId": null,
    "clock": { "period": 1, "isRunning": true,
               "startedAtUtc": "2026-12-03T21:57:39Z",
               "accumulatedMs": 450000, "elapsedMs": 455000,
               "serverNowUtc": "2026-12-03T21:57:39.2Z" }
  },
  "event": { "eventId": "...", "eventType": "GOAL", "teamId": "...",
             "playerId": "...", "period": 1, "matchMinute": 8,
             "elapsedMsInPeriod": 450000, "metadata": {}, "voidedAtUtc": null },
  "applied": true, "duplicate": false, "stateVersion": 12
}}
```

`applied: false` + `duplicate: true` significa que el servidor ya había
procesado esa mutación: no es un error, es idempotencia funcionando.

### 6. WebSocket

Dos salas:

```
WS /ws/tournaments/:slug/public     solo lectura, sin auth (visores)
WS /ws/matches/:matchId/mesa?token=<jwt>   requiere REFEREE o ADMIN
```

El servidor **no** acepta comandos por WebSocket: los comandos viajan por
HTTP POST y el socket solo difunde el estado autoritativo. Eso evita dos
caminos de escritura para la misma acción.

Formato de cada mensaje:

```json
{ "type": "MATCH_SCORE_UPDATED", "topic": "match",
  "tournamentId": "...", "matchId": "...", "stateVersion": 12,
  "payload": { }, "occurredAt": "2026-12-03T21:57:39Z" }
```

Tipos: `MATCH_STARTED` · `MATCH_SCORE_UPDATED` · `MATCH_CLOCK_SYNC` ·
`MATCH_EVENT_ADDED` · `MATCH_EVENT_VOIDED` · `MATCH_FINISHED` ·
`STANDINGS_INVALIDATED` · `NEWS_PUBLISHED` · `TOURNAMENT_UPDATED`

`stateVersion` es un contador monótono por partido: **si recibes un evento
con `stateVersion` menor al que ya tienes, descártalo** (llegó fuera de
orden).

Ante `STANDINGS_INVALIDATED`, invalida la query de standings de ese torneo.

Heartbeat: el servidor hace ping cada 25 s. Reconecta con backoff
exponencial. Si el socket no vuelve en 10 s, degrada a polling ligero
cada 10 s sobre los endpoints REST.

El handshake valida el `Origin`: el backend acepta los orígenes de
`CORS_ORIGINS` (por defecto `http://localhost:5173`). Si el PWA corre en
otro puerto, hay que añadirlo a esa variable.

### 7. Offline-first: el Outbox

Para que la mesa técnica funcione en una cancha sin señal:

1. Al tocar un botón, genera `clientMutationId` (UUID v4).
2. **Aplica el cambio de forma optimista** en el snapshot local
   (IndexedDB) y re-renderiza en menos de 16 ms.
3. Encola el comando en `outbox_mutations` (FIFO por `sequence_num`).
4. Si hay red, envíalo. Si no, queda pendiente.
5. Al volver la red (evento `online` o reconexión WS), envía el lote a
   `POST /mesa/matches/:id/sync` en orden.
6. Marca cada mutación `SYNCED` y reconcilia con el snapshot canónico que
   devuelve el servidor.

Esquema de IndexedDB sugerido:

```
match_snapshots    — copia local completa de los partidos de la jornada
outbox_mutations   — cola: client_mutation_id (PK), match_id, operator_role,
                     command_type, payload, client_occurred_at_ms,
                     local_elapsed_ms, status, retry_count
sync_meta          — clock_skew_ms, last_synced_at
```

`status` ∈ `PENDING` · `IN_FLIGHT` · `SYNCED` · `CONFLICT`

**Semáforo de sincronización siempre visible en la consola:** `EN LÍNEA
(WS ACTIVO)` · `OFFLINE (GUARDADO LOCAL)` · `SINCRONIZANDO (N PENDIENTES)`.

### 8. Rutas del frontend

| Ruta | Acceso | Notas |
| :--- | :--- | :--- |
| `/` | público | Portal Home: en vivo, torneos, noticias, selector de rol |
| `/noticias` | público | Archivo filtrable por torneo y categoría |
| `/:slug` | público | Hero en vivo + tabla + feed de partidos + premios |
| `/:slug/partidos/:matchId` | público | Detalle compartible, línea de tiempo, MVP |
| `/:slug/jugadores` | público | Directorio con filtros y semáforo disciplinario |
| `/:slug/capitan` | público → `CAPTAIN` | Soporta `?invite=TOKEN` |
| `/:slug/mesa` | `REFEREE` / `ADMIN` | Consola dual, **precacheada para offline** |
| `/:slug/admin` | `ADMIN` | Panel con sub-pestañas |
| `/login` | público | Admin y árbitros |

### 9. Reglas de UX obligatorias

1. **Separación público/operativo:** el espectador nunca ve pestañas de
   Admin o Mesa en su barra. El acceso a roles vive en un botón discreto
   "Acceso Roles" del header y en el bloque de enrutamiento del Home.
2. **Navegación plana para visores:** dentro de `/:slug`, máximo 3 pestañas
   — `En Vivo y Partidos`, `Tabla y Premios`, `Jugadores` — y regreso en un
   toque al Home.
3. **Modo cancha sin distracciones:** en `/:slug/mesa` se oculta el menú
   global; el 100% de la pantalla es marcador fijo superior + indicador de
   red/presencia dual + controles grandes del operador activo.
4. **Máximo 2 toques + red de seguridad:** registrar un gol son exactamente
   2 toques (`+ GOL` → dorsal). Las acciones irreversibles (`Cambiar
   Periodo`, `Finalizar Partido`) piden confirmación modal, y `Deshacer`
   siempre está visible en el acta en vivo.

**Ergonomía en cancha:** botones de operador con altura mínima de 56–72 px
en móvil/tablet. Fondo oscuro de alto contraste (`#000000` a `#0b0d0c`) con ash-grey `#9fb8ad` de marca y azul egipcio `#0a369d` de acento, para
legibilidad bajo luz nocturna y en exteriores. Acentos semánticos:
`emerald` en vivo/goles/confirmado · `amber` reloj/alertas de faltas/tarjeta
amarilla · `rose` tarjeta roja/suspensiones/bloqueo · `sky` capitanes ·
`purple` MVP y cuadro de honor.

**Presencia dual:** muestra si el otro operador (Reloj o Eventos) está
conectado al mismo partido.

**Bloqueo por fecha límite:** en `/:slug/capitan`, si
`serverNow >= registrationDeadlineUtc`, muestra el banner de cierre y
deshabilita la edición. La validación real la impone el backend
(`REGISTRATION_CLOSED`); la del frontend es solo para no ofrecer un botón
que va a fallar.

### 10. Cómo verificar contra el backend real

El backend corre con datos de prueba sembrados: 1 torneo
(`copa-inter-urb-2026`), 4 equipos, 28 jugadores, 6 partidos.

```bash
# el backend debe estar en http://localhost:8080
curl -s localhost:8080/healthz
curl -s localhost:8080/api/v1/home
curl -s localhost:8080/api/v1/tournaments/copa-inter-urb-2026/standings
```

Credenciales de desarrollo:

- Admin: `admin@copaurb.local` / `admin-dev-2026`
- Capitán: código `OLIVOS` + PIN `123456` (también `PINAR`, `VERDE`, `ROSAL`)

Para probar el modo offline de la consola: usa las DevTools del navegador
→ Network → *Offline*, registra varios goles, y vuelve a *Online*. El
marcador debe quedar correcto y sin duplicados.

### 11. Entregables y criterio de calidad

- Tipos TypeScript para **cada** contrato de la sección 4. Nada de `any`.
- Cliente HTTP con refresh automático del token ante un 401.
- Un hook `useMatchClock(clockState)` que encapsule la fórmula del reloj.
- El Outbox con idempotencia verificable.
- La consola de mesa funciona sin red (pruébala, no lo asumas).

**Prioridad de construcción sugerida:** (1) capa de API tipada + reloj;
(2) consola de mesa técnica con offline; (3) vistas públicas; (4) capitán;
(5) admin. La consola de mesa es lo que hace o rompe el producto: constrúyela
y pruébala con red caída antes de invertir en las demás vistas.

Reporta al terminar: qué construiste, qué verificaste contra el backend real
y qué quedó pendiente.

---

## FIN DEL PROMPT

---

## Notas para quien entrega este prompt (no copiar al agente)

**Verificado al momento de escribirlo** (2026-12-03):

- Todas las respuestas JSON de la sección 4 son literales, capturadas del
  backend en ejecución contra Postgres 16 y Redis 7.
- El handshake WebSocket devuelve `101 Switching Protocols` con el Origin
  del PWA.
- Los 4 endpoints que faltaban (invitaciones admin, calendario público) ya
  están implementados y montados.

**Lo que el prompt deja deliberadamente abierto** para que el agente decida:

- El sistema de diseño concreto (componentes, tokens) más allá de la paleta.
- La librería de iconos y el cliente de Markdown para las noticias.
- La estrategia de pruebas del frontend.

**Dos acoplamientos del backend que conviene conocer** (no bloquean, pero
son útiles si algo falla):

- `GET /tournaments/:slug/matches` resuelve los nombres de equipo a través
  del cálculo de standings. Si un torneo tuviera `tiebreakers` inválidos,
  ese endpoint devolvería 500.
- El test de integración de `tournament` deja filas en la base real. No
  afecta al frontend, pero explica datos huérfanos en desarrollo.
