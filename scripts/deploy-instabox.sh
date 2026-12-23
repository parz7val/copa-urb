#!/usr/bin/env bash
#
# Despliegue reproducible de FutsalPro (Copa Inter-Urb) en un box de Instabox.
#
# Que hace, en orden:
#   1. Sube el repositorio al box (solo ficheros versionados por git).
#   2. Cierra cualquier URL publica que quedara y resuelve las URLs de la
#      Tailnet. NO publica ningun puerto: la app solo se ve por la Tailnet,
#      a traves del 'tailscale serve' del box y del Caddy del PC (ADR-006).
#   3. Genera el .env de produccion EN EL BOX (secretos incluidos; nunca se
#      imprimen ni se guardan en esta maquina), incluida la contrasena del
#      admin que usa el seed.
#   4. Levanta el stack: docker compose -f docker-compose.prod.yml up -d --build
#   5. Comprueba /healthz y /readyz de la API y que el web responde.
#
# Es idempotente: se puede volver a ejecutar. Los secretos ya presentes en el
# .env del box se reutilizan (no se regeneran) salvo FORCE_ROTATE_SECRETS=1.
#
# Uso:
#   BOX=mi-box ./scripts/deploy-instabox.sh
#   ./scripts/deploy-instabox.sh mi-box
#
# Variables (todas opcionales salvo BOX):
#   BOX                   nombre o id del box de Instabox (obligatorio)
#   REMOTE_DIR            directorio en el box        (por defecto /data/home/copa-urb)
#   WEB_PORT              puerto del web en el box   (8080)
#   API_PORT              puerto de la API en el box (8081)
#   TAILNET_IP           IP de tailscale0 de la VM. Se detecta sola
#                         (`tailscale ip -4` en el box); solo hace falta
#                         pasarla si la deteccion falla.
#   TAILNET_SERVE_HOST   nombre de la maquina en la Tailnet, que es el 'Host'
#                         que espera el 'tailscale serve' del box (copaurb-box).
#   WEB_URL               URL del web dentro de la Tailnet (http://copaurb.home)
#   API_URL               URL de la API dentro de la Tailnet
#                         (http://api.copaurb.home)
#   VITE_API_URL          URL de la API para el navegador; por defecto, la URL
#                         del web (mismo origen: nginx hace proxy de
#                         /api y /ws). Si se cambia, el script reconstruye.
#   CORS_ORIGINS          por defecto, la URL del web
#   PUBLIC_BASE_URL       por defecto, la URL del web
#   APP_ENV               production
#   SEED_DEMO_DATA        true | false (true): siembra el torneo de ejemplo
#   POSTGRES_USER         copaurb
#   POSTGRES_DB           copaurb
#   POSTGRES_PASSWORD     si no se pasa, se reutiliza la del .env del box o se
#                         genera una aleatoria
#   REDIS_PASSWORD        idem
#   JWT_SECRET            idem (minimo 32 caracteres; si es mas corto se genera)
#   ADMIN_EMAIL           correo del admin que crea el seed (admin@copaurb.local)
#   ADMIN_PASSWORD        contrasena del admin; si no se pasa, se reutiliza la
#                         del .env del box o se genera una aleatoria
#   CAPTAIN_PIN_LENGTH    longitud del PIN de los capitanes (6 por defecto;
#                         admitidos 6, 7 y 8). Si no se pasa, se reutiliza la
#                         del .env del box o se usa 6
#   SEED_CAPTAIN_PIN      PIN de los equipos de demo, con la longitud de
#                         CAPTAIN_PIN_LENGTH; idem
#   FORCE_ROTATE_SECRETS  1 = regenerar los cinco secretos aunque ya existan
#   ALLOW_DIRTY           1 = continuar aunque haya cambios sin commitear
#                         (no se subiran: push solo envia ficheros de git)
#   COMPOSE_TIMEOUT       segundos maximos para el build + up (600)
#
# No imprime ningun secreto.

set -euo pipefail

log()  { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
info() { printf '    %s\n' "$*"; }
warn() { printf '\033[1;33mAVISO: %s\033[0m\n' "$*" >&2; }
die()  { printf '\033[1;31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }

usage() {
  sed -n '3,60p' "$0" | sed 's/^# \{0,1\}//'
}

# ---------------------------------------------------------------------------
# 0. Comprobaciones previas
# ---------------------------------------------------------------------------
case "${1:-}" in
  -h|--help) usage; exit 0 ;;
esac

BOX="${BOX:-${1:-}}"
[ -n "$BOX" ] || die "falta el nombre del box: BOX=mi-box $0  (o  $0 mi-box)"
command -v instabox >/dev/null 2>&1 || die "no se encuentra el CLI 'instabox' en el PATH"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"
[ -f docker-compose.prod.yml ] || die "no se encuentra docker-compose.prod.yml en $REPO_ROOT"
[ -e .git ] || die "$REPO_ROOT no es un repositorio git (instabox push solo sube ficheros versionados)"

REMOTE_DIR="${REMOTE_DIR:-/data/home/copa-urb}"
WEB_PORT="${WEB_PORT:-8080}"
API_PORT="${API_PORT:-8081}"
# El web y la API se anclan al loopback del box: la entrada a la app la hace
# el 'tailscale serve' del box, que publica el web en la IP de tailscale0.
# Prohibido ligar a 0.0.0.0/:: (ADR-006).
WEB_URL="${WEB_URL:-http://copaurb.home}"
API_URL="${API_URL:-http://api.copaurb.home}"
# Origen adicional permitido: el nombre ts.net de la VM, para quien abra la app
# por esa via en vez de por copaurb.home.
TAILNET_ALT_ORIGIN="${TAILNET_ALT_ORIGIN:-http://copaurb-box.tailaf7ae1.ts.net}"
APP_ENV="${APP_ENV:-production}"
SEED_DEMO_DATA="${SEED_DEMO_DATA:-true}"
POSTGRES_USER="${POSTGRES_USER:-copaurb}"
POSTGRES_DB="${POSTGRES_DB:-copaurb}"
POSTGRES_PORT="${POSTGRES_PORT:-5434}"
REDIS_PORT="${REDIS_PORT:-6380}"
REDIS_DB="${REDIS_DB:-0}"
FORCE_ROTATE_SECRETS="${FORCE_ROTATE_SECRETS:-0}"
ALLOW_DIRTY="${ALLOW_DIRTY:-0}"
COMPOSE_TIMEOUT="${COMPOSE_TIMEOUT:-600}"

# Compose interpola el .env del box: un secreto con $, comillas, espacios o #
# llegaria alterado al contenedor (la contrasena del admin seria otra). Se
# comprueba el alfabeto sin mostrar el valor.
for var in JWT_SECRET ADMIN_PASSWORD REDIS_PASSWORD POSTGRES_PASSWORD; do
  if [ -n "${!var:-}" ] && ! printf '%s' "${!var}" | grep -qE '^[A-Za-z0-9._~+/=-]+$'; then
    die "$var contiene caracteres que el .env del box no transporta bien: usa solo letras, digitos y . _ ~ + / = - (sin espacios, comillas, # ni \$)"
  fi
done
if [ -n "${SEED_CAPTAIN_PIN:-}" ]; then
  if ! printf '%s' "$SEED_CAPTAIN_PIN" | grep -qE '^[0-9]{6,8}$'; then
    die "SEED_CAPTAIN_PIN debe tener entre 6 y 8 digitos numericos"
  fi
  # Si la longitud se indica aqui, el PIN tiene que ajustarse a ella. Si no,
  # la resuelve el box (valor previo del .env) y se comprueba alli.
  if [ -n "${CAPTAIN_PIN_LENGTH:-}" ] && [ "${#SEED_CAPTAIN_PIN}" -ne "$CAPTAIN_PIN_LENGTH" ]; then
    die "SEED_CAPTAIN_PIN debe tener exactamente $CAPTAIN_PIN_LENGTH digitos (CAPTAIN_PIN_LENGTH=$CAPTAIN_PIN_LENGTH)"
  fi
fi
if [ -n "${CAPTAIN_PIN_LENGTH:-}" ] && ! printf '%s' "$CAPTAIN_PIN_LENGTH" | grep -qE '^[6-8]$'; then
  die "CAPTAIN_PIN_LENGTH debe ser un numero entre 6 y 8 (se ha indicado '$CAPTAIN_PIN_LENGTH')"
fi

if [ "$ALLOW_DIRTY" != "1" ] && [ -n "$(git status --porcelain)" ]; then
  git status --short >&2
  die "hay cambios sin commitear: 'instabox push' solo sube los ficheros versionados por git. Commitea primero (o usa ALLOW_DIRTY=1)."
fi

instabox get "$BOX" >/dev/null 2>&1 || die "el box '$BOX' no existe o no tienes acceso (instabox ls)"

# ---------------------------------------------------------------------------
# 1. Subir el repositorio al box
# ---------------------------------------------------------------------------
log "Subiendo el repositorio a $BOX:$REMOTE_DIR"
instabox push -p "$BOX" . "$REMOTE_DIR"
info "ficheros versionados subidos (node_modules, .git y .env no viajan)"

# ---------------------------------------------------------------------------
# 2. Resolver las URLs de la Tailnet (sin publicar puertos)
# ---------------------------------------------------------------------------
# No se usa `instabox port publish`: la app NO se expone a internet, solo a la
# Tailnet (ADR-006). Los contenedores se anclan al loopback del box y la
# entrada la da el 'tailscale serve' del box, que publica el web en la IP de
# tailscale0. El Caddy del PC hace de proxy desde el otro lado.
log "Configurando el acceso por la Tailnet"
info "web: $WEB_URL"
info "api: $API_URL"

# Si quedara una URL publica de un despliegue anterior, se cierra. No es
# critico: si ya no hay ninguna, el comando falla y se ignora.
if instabox port unpublish "$BOX" "$WEB_PORT" >/dev/null 2>&1; then
  info "URL publica del puerto $WEB_PORT cerrada"
else
  info "no habia URL publica publicada para el puerto $WEB_PORT"
fi

# IP de tailscale0 del box: es donde el 'tailscale serve' publica la app.
TAILNET_IP="${TAILNET_IP:-$(instabox exec "$BOX" -- tailscale ip -4 2>/dev/null | tr -d '[:space:]' | head -n 1)}"
# Host que espera el 'tailscale serve' del box: el nombre de la maquina.
TAILNET_SERVE_HOST="${TAILNET_SERVE_HOST:-$(instabox exec "$BOX" -- tailscale status --self --json 2>/dev/null | sed -n 's/.*"DNSName":"\([^"]*\)".*/\1/p' | cut -d. -f1)}"
TAILNET_SERVE_HOST="${TAILNET_SERVE_HOST:-copaurb-box}"
if [ -z "$TAILNET_IP" ]; then
  warn "no se pudo detectar la IP de tailscale0 del box (TAILNET_IP vacio): la comprobacion del proxy se omite"
else
  info "IP de la Tailnet en el box: $TAILNET_IP"
fi

# Por defecto la PWA y la API comparten origen: nginx hace proxy de /api y /ws
# hacia el contenedor api, asi que el navegador solo necesita la URL del web.
VITE_API_URL="${VITE_API_URL:-$WEB_URL}"
CORS_ORIGINS="${CORS_ORIGINS:-$WEB_URL}"
PUBLIC_BASE_URL="${PUBLIC_BASE_URL:-$WEB_URL}"
if [ -n "$API_URL" ] && [ "$CORS_ORIGINS" = "$WEB_URL" ]; then
  CORS_ORIGINS="$WEB_URL,$API_URL"
fi
if [ -n "$TAILNET_ALT_ORIGIN" ] && [ "${CORS_ORIGINS#*,}" != "$CORS_ORIGINS" ] \
   && ! printf '%s' "$CORS_ORIGINS" | grep -qF "$TAILNET_ALT_ORIGIN"; then
  CORS_ORIGINS="$CORS_ORIGINS,$TAILNET_ALT_ORIGIN"
fi

# ---------------------------------------------------------------------------
# 3. Generar el .env de produccion en el box
# ---------------------------------------------------------------------------
# El .env se escribe en el box con un script que viaja por stdin: los secretos
# se generan alli (o se reutilizan los que ya hubiera) y nunca se imprimen.
log "Generando $REMOTE_DIR/.env en el box"

# Solo se exportan las variables que el usuario haya definido aqui; el resto
# las resuelve el script remoto (valor previo del .env o valor por defecto).
prefix="$(printf 'export REMOTE_DIR=%q\n' "$REMOTE_DIR")"
for var in APP_ENV POSTGRES_USER POSTGRES_DB POSTGRES_PASSWORD POSTGRES_PORT \
           REDIS_PASSWORD REDIS_DB REDIS_PORT \
           JWT_SECRET ACCESS_TOKEN_TTL REFRESH_TOKEN_TTL \
           ADMIN_EMAIL ADMIN_PASSWORD CAPTAIN_PIN_LENGTH SEED_CAPTAIN_PIN \
           ARGON_TIME ARGON_MEMORY ARGON_THREADS ARGON_KEYLEN \
           RATE_LIMIT_PUBLIC_PER_MIN RATE_LIMIT_AUTH_PER_MIN \
           CACHE_TTL SHUTDOWN_TIMEOUT CLOCK_TYPE_FALLBACK \
           VITE_API_URL CORS_ORIGINS PUBLIC_BASE_URL \
           WEB_URL API_URL TAILNET_ALT_ORIGIN \
           WEB_PORT API_PORT SEED_DEMO_DATA FORCE_ROTATE_SECRETS; do
  if [ -n "${!var:-}" ]; then
    prefix+="$(printf '\nexport %s=%q' "$var" "${!var}")"
  fi
done

remote_script="$(cat <<'REMOTE_EOF'
set -eu
cd "$REMOTE_DIR"

# Valor previo de una variable en el .env existente (si lo hay).
prev() {
  [ -f .env ] || return 0
  sed -n "s/^$1=//p" .env | tail -n 1
}

# val NOMBRE POR_DEFECTO: variable de entorno > valor previo > por defecto.
val() {
  v=""
  eval "v=\${$1:-}"
  [ -n "$v" ] || v="$(prev "$1")"
  [ -n "$v" ] || v="$2"
  printf '%s' "$v"
}

# Secreto aleatorio en hexadecimal (32 bytes -> 64 caracteres).
gen() { head -c "$1" /dev/urandom | od -An -tx1 | tr -d ' \n'; }

# PIN aleatorio de la longitud indicada (distinto del PIN de desarrollo).
genpin() {
  len="$1"
  mod=1
  i=0
  while [ "$i" -lt "$len" ]; do mod=$((mod * 10)); i=$((i + 1)); done
  # El PIN de desarrollo son 6 digitos ("123456"); con mas longitud se
  # completa con ceros, igual que hace el seed.
  devpin="123456"
  while [ "${#devpin}" -lt "$len" ]; do devpin="${devpin}0"; done
  while :; do
    n="$(od -An -N4 -tu4 /dev/urandom | tr -d ' \n')"
    p="$(printf "%0${len}d" $((n % mod)) 2>/dev/null || true)"
    if [ "${#p}" -eq "$len" ]; then
      case "$p" in
        *[!0-9]*) ;;
        *) if [ "$p" != "$devpin" ]; then printf '%s' "$p"; return 0; fi ;;
      esac
    fi
  done
}

rotate="${FORCE_ROTATE_SECRETS:-0}"

pgpass="$(val POSTGRES_PASSWORD '')"
if [ -z "$pgpass" ] || [ "$rotate" = "1" ]; then pgpass="$(gen 24)"; fi

redispass="$(val REDIS_PASSWORD '')"
if [ -z "$redispass" ] || [ "$rotate" = "1" ]; then redispass="$(gen 24)"; fi

jwt="$(val JWT_SECRET '')"
if [ "${#jwt}" -lt 32 ] || [ "$rotate" = "1" ]; then jwt="$(gen 32)"; fi

# Credenciales del seed: el seed las exige fuera de desarrollo y rechaza las
# de por defecto, asi que aqui se generan si no existen.
admin_email="$(val ADMIN_EMAIL 'admin@copaurb.local')"

adminpass="$(val ADMIN_PASSWORD '')"
if [ -z "$adminpass" ] || [ "$rotate" = "1" ]; then adminpass="$(gen 24)"; fi

pinlen="$(val CAPTAIN_PIN_LENGTH 6)"
case "$pinlen" in
  6|7|8) ;;
  *) echo "ERROR: CAPTAIN_PIN_LENGTH debe ser 6, 7 u 8 (valor en el box: '$pinlen')" >&2; exit 1 ;;
esac

pin="$(val SEED_CAPTAIN_PIN '')"
if [ -n "$pin" ] && [ "${#pin}" -ne "$pinlen" ]; then
  echo "ERROR: SEED_CAPTAIN_PIN debe tener exactamente $pinlen digitos (CAPTAIN_PIN_LENGTH=$pinlen)" >&2
  exit 1
fi
if [ -z "$pin" ] || [ "$rotate" = "1" ]; then pin="$(genpin "$pinlen")"; fi

pguser="$(val POSTGRES_USER copaurb)"
pgdb="$(val POSTGRES_DB copaurb)"

umask 077
cat > .env <<ENV_EOF
# Generado por scripts/deploy-instabox.sh el $(date -u +%Y-%m-%dT%H:%M:%SZ).
# NO subir a git. Regenerar el fichero no cambia los secretos existentes.

# --- PostgreSQL ---
POSTGRES_USER=${pguser}
POSTGRES_PASSWORD=${pgpass}
POSTGRES_DB=${pgdb}
DATABASE_URL=postgres://${pguser}:${pgpass}@postgres:5432/${pgdb}?sslmode=disable
POSTGRES_PORT=$(val POSTGRES_PORT 5434)

# --- Redis ---
REDIS_ADDR=redis:6379
REDIS_PASSWORD=${redispass}
REDIS_DB=$(val REDIS_DB 0)
REDIS_PORT=$(val REDIS_PORT 6380)

# --- Aplicacion ---
APP_ENV=$(val APP_ENV production)
HTTP_ADDR=:8080
PUBLIC_BASE_URL=$(val PUBLIC_BASE_URL '')
API_PORT=$(val API_PORT 8081)

# --- Autenticacion ---
JWT_SECRET=${jwt}
ACCESS_TOKEN_TTL=$(val ACCESS_TOKEN_TTL 15m)
REFRESH_TOKEN_TTL=$(val REFRESH_TOKEN_TTL 720h)

# --- Argon2id ---
ARGON_TIME=$(val ARGON_TIME 1)
ARGON_MEMORY=$(val ARGON_MEMORY 65536)
ARGON_THREADS=$(val ARGON_THREADS 4)
ARGON_KEYLEN=$(val ARGON_KEYLEN 32)

# --- Rate limiting ---
RATE_LIMIT_PUBLIC_PER_MIN=$(val RATE_LIMIT_PUBLIC_PER_MIN 120)
RATE_LIMIT_AUTH_PER_MIN=$(val RATE_LIMIT_AUTH_PER_MIN 5)

# --- Cache y ciclo de vida ---
CACHE_TTL=$(val CACHE_TTL 5s)
SHUTDOWN_TIMEOUT=$(val SHUTDOWN_TIMEOUT 15s)
CLOCK_TYPE_FALLBACK=$(val CLOCK_TYPE_FALLBACK STOPPAGE)

# --- CORS / WebSocket ---
CORS_ORIGINS=$(val CORS_ORIGINS '')

# --- Frontend ---
VITE_API_URL=$(val VITE_API_URL '')
WEB_PORT=$(val WEB_PORT 8080)
# URLs dentro de la Tailnet (las usa el proxy del PC).
WEB_URL=$(val WEB_URL 'http://copaurb.home')
API_URL=$(val API_URL 'http://api.copaurb.home')

# --- Datos de demostracion ---
SEED_DEMO_DATA=$(val SEED_DEMO_DATA true)
# Credenciales que usa el seed (el admin y los capitanes de los equipos de
# demo). No se muestran: para entrar como admin, define ADMIN_PASSWORD aqui o
# en el entorno antes de desplegar, o rota con FORCE_ROTATE_SECRETS=1.
ADMIN_EMAIL=${admin_email}
ADMIN_PASSWORD=${adminpass}
SEED_CAPTAIN_PIN=${pin}
# Longitud del PIN de los capitanes: la leen la API y el seed del box.
CAPTAIN_PIN_LENGTH=${pinlen}
ENV_EOF
chmod 600 .env
echo "    .env escrito ($(wc -l < .env) lineas, permisos 600); secretos no mostrados"
REMOTE_EOF
)"

printf '%s\n%s\n' "$prefix" "$remote_script" \
  | instabox exec "$BOX" --stdin -- bash -s

# ---------------------------------------------------------------------------
# 4. Levantar el stack
# ---------------------------------------------------------------------------
log "Levantando el stack (docker compose up -d --build)"
info "la primera vez tarda varios minutos (build de Go y de la PWA)"
set +e
instabox exec "$BOX" --cwd "$REMOTE_DIR" --timeout "$COMPOSE_TIMEOUT" \
  -- docker compose -f docker-compose.prod.yml up -d --build
up_status=$?
set -e
if [ "$up_status" -eq 124 ]; then
  warn "el build supero los ${COMPOSE_TIMEOUT}s y exec lo corto. El despliegue NO es completo."
  warn "Reejecuta el script (es idempotente) o sigue por SSH:"
  warn "  instabox ssh $BOX -- 'cd $REMOTE_DIR && docker compose -f docker-compose.prod.yml up -d --build'"
  exit 1
elif [ "$up_status" -ne 0 ]; then
  die "docker compose up fallo (codigo $up_status). Diagnostico en el box:"
  instabox exec "$BOX" --cwd "$REMOTE_DIR" -- docker compose -f docker-compose.prod.yml ps || true
  instabox exec "$BOX" --cwd "$REMOTE_DIR" -- docker compose -f docker-compose.prod.yml logs --tail 40 || true
  exit 1
fi

# ---------------------------------------------------------------------------
# 5. Verificacion
# ---------------------------------------------------------------------------
log "Verificando el despliegue"
check() { # check NOMBRE URL
  if instabox exec "$BOX" -- curl -fsS --max-time 10 "$2" >/dev/null 2>&1; then
    info "OK   $1 -> $2"
  else
    warn "FALLO $1 -> $2"
    return 1
  fi
}

check_host() { # check_host NOMBRE URL HOST
  if instabox exec "$BOX" -- curl -fsS --max-time 10 -H "Host: $3" "$2" >/dev/null 2>&1; then
    info "OK   $1 -> $2 (Host: $3)"
  else
    warn "FALLO $1 -> $2 (Host: $3)"
    return 1
  fi
}

failed=0
# El web y la API estan anclados al loopback del box: se comprueban ahi.
check "api liveness " "http://127.0.0.1:${API_PORT}/healthz" || failed=1
check "api readiness" "http://127.0.0.1:${API_PORT}/readyz"  || failed=1
check "web (nginx)  " "http://127.0.0.1:${WEB_PORT}/"        || failed=1

# Y el punto de entrada de la Tailnet (el 'tailscale serve' del box) tiene
# que responder: sin el, la app es inalcanzable desde fuera del box. El serve
# enruta por 'Host', asi que hay que enviar el nombre de la maquina.
if [ -n "$TAILNET_IP" ]; then
  check_host "web por la Tailnet" "http://${TAILNET_IP}:${WEB_PORT}/" "$TAILNET_SERVE_HOST" || failed=1
  check_host "api por la Tailnet" "http://${TAILNET_IP}:${API_PORT}/healthz" "$TAILNET_SERVE_HOST" || failed=1
fi

if [ "$failed" -ne 0 ]; then
  warn "alguna comprobacion fallo. Estado y logs en el box:"
  instabox exec "$BOX" --cwd "$REMOTE_DIR" -- docker compose -f docker-compose.prod.yml ps || true
  instabox exec "$BOX" --cwd "$REMOTE_DIR" -- docker compose -f docker-compose.prod.yml logs --tail 40 || true
fi

log "Despliegue terminado"
info "PWA (Tailnet):      $WEB_URL"
info "API en el navegador: $VITE_API_URL"
info "API (Tailnet):      $API_URL"
info "Entrada por la Tailnet: ${TAILNET_IP:-<sin IP de Tailnet detectada>}:${WEB_PORT} (Host: ${TAILNET_SERVE_HOST})"
info "Logs:      instabox exec $BOX --cwd $REMOTE_DIR -- docker compose -f docker-compose.prod.yml logs -f"
info "Redeploy:  BOX=$BOX ./scripts/deploy-instabox.sh"
[ "$failed" -eq 0 ] || exit 1
