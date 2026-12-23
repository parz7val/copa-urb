# Despliegue por Tailnet

> **Documento de referencia.** FutsalPro (Copa Inter-Urb) se despliega en una VM
> de la Tailnet y **no se expone a internet**. El proxy es el **Caddy del PC**,
> no nginx ni Instabox.

## 1. Topologia

```text
  navegador (Tailnet)
        │  http://copaurb.home
        ▼
  ┌──────────────────────────────┐
  │  PC  100.102.29.63          │
  │  monitor-caddy  (:80)        │  ← unico proxy del proyecto
  │  dnsmasq      (:53)          │  ← resuelve toda la zona .home
  └──────────────┬───────────────┘
                 │  Tailnet (100.x.x.x)
                 ▼
  ┌──────────────────────────────┐
  │  VM de la Tailnet            │
  │  copaurb-box  100.86.53.58   │
  │  docker: web :8080           │  ← ligado a 100.86.53.58:8080
  │  docker: api :8081           │  ← ligado a 100.86.53.58:8081
  │  docker: postgres, redis     │  ← en 127.0.0.1 (no se exponen)
  └──────────────────────────────┘
```

Nada se publica en `0.0.0.0` ni en el puerto 80/443 del router (ADR-006). El
unico puerto del PC que hace de entrada es el que ya escucha `monitor-caddy` en
la interfaz de Tailscale. Tampoco se usa `instabox port publish`: no hay URL
publica.

## 2. Que se cambio respecto al despliegue publico

| Antes (URL publica de Instabox) | Ahora (Tailnet) |
| --- | --- |
| `instabox port publish` del puerto 8080 | El puerto se liga a `TAILNET_BIND_HOST` (IP de `tailscale0`) |
| Web en `0.0.0.0:8080` | Web en `100.86.53.58:8080` |
| URL `https://<id>.instabox.tech` | URL `http://copaurb.home` (y `http://api.copaurb.home`) |
| `VITE_API_URL` / `CORS_ORIGINS` / `PUBLIC_BASE_URL` con la URL publica | Con las URLs de la Tailnet |
| `demo_url` de la tarjeta del portafolio | Retirado: la demo ya no es publica |

Lo que **no** cambia: el `docker-compose.prod.yml`, el build de las imagenes, el
`.env` en el box, los secretos, las migraciones y el seed.

## 3. El proxy del PC

Las rutas ya existen en el `Caddyfile` de `~/monitor/`:

```caddyfile
http://copaurb.localhost, http://copaurb.home {
	bind 127.0.0.1 ::1 100.102.29.63
	reverse_proxy copaurb-box:8080 {
		header_up Host copaurb-box:8080
	}
}

http://api.copaurb.localhost, http://api.copaurb.home {
	bind 127.0.0.1 ::1 100.102.29.63
	reverse_proxy copaurb-box:8081 {
		header_up Host copaurb-box:8081
	}
}
```

`copaurb-box` es el nombre de la VM en la Tailnet (lo que aparece en
`tailscale status`); resuelve a `100.86.53.58`. `header_up Host` conserva el
nombre de destino, que es lo que espera la app para validar el origen.

Si hay que tocar el Caddyfile:

```bash
# 1. Editar ~/monitor/Caddyfile
# 2. Validar antes de recargar: si el Caddyfile no compila, Caddy no recarga
docker exec monitor-caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile

# 3. Recargar
docker exec monitor-caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
```

### DNS

La zona `.home` la resuelve el dnsmasq del propio PC (toda la zona `.home`
apunta a `100.102.29.63`), asi que `copaurb.home` funciona sin tocar DNS
publico. `dnsmasq` solo escucha en la IP de Tailscale, asi que desde el movil
(que esta en la Tailnet) tambien resuelve. `copaurb.localhost` sirve para el
navegador de la misma maquina.

Si en algun momento hace falta TLS, la via es `tailscale cert` y un dominio
`*.ts.net`, no un dominio propio.

## 4. Secretos y variables del repositorio

En **Settings → Secrets and variables → Actions**:

| Tipo | Nombre | Valor | Para que |
| --- | --- | --- | --- |
| Secret | `INSTABOX_API_KEY` | API key de Instabox | Autenticar `instabox exec --stdin` desde `ubuntu-latest` sin SSH |
| Secret | `JWT_SECRET` | `openssl rand -hex 32` | Firma HS256 |
| Secret | `ADMIN_PASSWORD` | larga y aleatoria | Admin que crea el seed |
| Secret | `POSTGRES_PASSWORD` | sin `+ / =` | Postgres (va dentro de `DATABASE_URL`) |
| Secret | `REDIS_PASSWORD` | aleatoria | Redis |
| Secret | `SEED_CAPTAIN_PIN` | opcional | PIN de los equipos de demo |
| Variable | `INSTABOX_BOX` | `box-42c7a8` | Box destino |
| Variable | `TAILNET_BIND_HOST` | `100.86.53.58` | IP de `tailscale0` donde se ligan el web y la API. El workflow rechaza `0.0.0.0`, `::` y `*` (ADR-006) |
| Variable | `TAILNET_WEB_URL` | `http://copaurb.home` | URL del web dentro de la Tailnet |
| Variable | `TAILNET_API_URL` | `http://api.copaurb.home` | URL de la API dentro de la Tailnet |
| Variable | `CAPTAIN_PIN_LENGTH` | `8` | Longitud del PIN de los capitanes |

## 5. Despliegue

Automatico: cada `push` a `master` dispara el workflow *Desplegar en la
Tailnet* (tambien se puede lanzar a mano desde **Actions**). El flujo es:

1. Valida los secrets y la politica Tailnet (`TAILNET_BIND_HOST` no puede ser
   `0.0.0.0`).
2. Cierra la URL publica que hubiera de despliegues anteriores
   (`instabox port unpublish`).
3. `instabox push` del repositorio al box.
4. Escribe el `.env` **en el box** (los secretos viajan por stdin).
5. `docker compose -f docker-compose.prod.yml up -d --build`.
6. Comprueba `/healthz`, `/readyz` y el web en `TAILNET_BIND_HOST`.

A mano, equivalente:

```bash
TAILNET_BIND_HOST=100.86.53.58 BOX=box-42c7a8 ./scripts/deploy-instabox.sh
```

## 6. Comprobaciones

```bash
# Desde el PC, por la Tailnet
curl -I http://copaurb.home/                 # 200 del web
curl -s http://api.copaurb.home/healthz      # liveness de la API

# En la VM
instabox exec box-42c7a8 -- ss -ltnp | grep -E '8080|8081'
instabox exec box-42c7a8 --cwd /data/home/copa-urb -- docker compose -f docker-compose.prod.yml ps
```

Lo que **no** debe verse: nada escuchando en `0.0.0.0` fuera del loopback, ni
ninguna URL `instabox.tech` de este box.

## 7. Estado y pendientes

- [ ] Desplegar con el workflow y comprobar `http://copaurb.home` desde un
      dispositivo de la Tailnet.
- [ ] Confirmar que la URL publica anterior queda cerrada (`instabox port ls`).
- [ ] Retirar el `demo_url` de la tarjeta del portafolio (lo hace el workflow si
      hay `SUPABASE_ACCESS_TOKEN`).
- [ ] Cerrar la exposicion publica y revisar las credenciales de la VM
      (pendiente general de la infra, `20-machine/extractos/`).
