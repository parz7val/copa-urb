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
  │  monitor-caddy  (:80)        │  ← proxy del PC
  │  dnsmasq      (:53)          │  ← resuelve toda la zona .home
  └──────────────┬───────────────┘
                 │  Tailnet (100.x.x.x)
                 ▼
  ┌──────────────────────────────┐
  │  VM de la Tailnet            │
  │  copaurb-box  100.86.53.58   │
  │  caddy         :8080         │  ← proxy de la VM (bind 100.86.53.58)
  │  docker: web :8080           │  ← 127.0.0.1 (loopback)
  │  docker: api :8081           │  ← 127.0.0.1 (loopback)
  │  docker: postgres, redis     │  ← 127.0.0.1 (loopback)
  └──────────────────────────────┘
```

Dos proxies encadenados:

1. **Caddy de la VM** (`/opt/monitor/caddy/Caddyfile` en la VM): escucha en la
   IP de `tailscale0` (`100.86.53.58:8080`) y reenvia al web
   (`127.0.0.1:8080`); `/healthz` va a la API (`127.0.0.1:8081`).
2. **Caddy del PC** (`~/monitor/Caddyfile`): sirve `copaurb.home` y reenvia a
   `copaurb-box:8080`, es decir, al proxy de la VM.

Los contenedores de la app se anclan a `127.0.0.1`: nada del stack escucha en
`0.0.0.0` ni en el puerto 80/443 del router (ADR-006). Tampoco se usa
`instabox port publish`: no hay URL publica.

## 2. Que se cambio respecto al despliegue publico

| Antes (URL publica de Instabox) | Ahora (Tailnet) |
| --- | --- |
| `instabox port publish` del puerto 8080 | Ningun puerto publicado: se cierra el que hubiera |
| web en `0.0.0.0:8080` | web en `127.0.0.1:8080`, publicada por el proxy de la VM |
| URL `https://<id>.instabox.tech` | `http://copaurb.home` (y `http://copaurb-box.tailaf7ae1.ts.net`) |
| `VITE_API_URL` / `CORS_ORIGINS` / `PUBLIC_BASE_URL` con la URL publica | Con las URLs de la Tailnet |
| `demo_url` de la tarjeta del portafolio | Retirado: la demo ya no es publica |

Lo que **no** cambia: el `docker-compose.prod.yml`, el build de las imagenes, el
`.env` en el box, los secretos, las migraciones y el seed.

## 3. Los proxies

### 3.1 El de la VM (obligatorio)

Es el que expone la app en la Tailnet. En `copaurb-box`, el stack `monitor`
(Caddy + beszel) trae esta configuracion en
`/opt/monitor/caddy/Caddyfile`:

```caddyfile
http://copaurb-box, http://copaurb-box.tailaf7ae1.ts.net, http://100.86.53.58 {
	bind 100.86.53.58
	...
	handle /healthz {
		reverse_proxy 127.0.0.1:8081
	}
	handle {
		reverse_proxy 127.0.0.1:8080
	}
}
```

El `bind 100.86.53.58` es la clave: el proxy solo escucha en la interfaz de
Tailscale, nunca en todas las interfaces.

### 3.2 El del PC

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
nombre de destino, que es lo que espera la app.

Si hay que tocar el Caddyfile:

```bash
# 1. Editar ~/monitor/Caddyfile
# 2. Validar antes de recargar: si el Caddyfile no compila, Caddy no recarga
docker exec monitor-caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile

# 3. Recargar
docker exec monitor-caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
```

### 3.3 DNS

La zona `.home` la resuelve el dnsmasq del propio PC (toda la zona `.home`
apunta a `100.102.29.63`), asi que `copaurb.home` funciona sin tocar DNS
publico. `dnsmasq` solo escucha en la IP de Tailscale, asi que desde el movil
(que esta en la Tailnet) tambien resuelve. `copaurb.localhost` sirve para el
navegador de la misma maquina.

Quien no use el DNS del PC puede entrar por el nombre `ts.net` de la VM
(`http://copaurb-box.tailaf7ae1.ts.net`), que resuelve cualquier dispositivo de
la Tailnet por MagicDNS. Por eso ese origen esta en `CORS_ORIGINS`.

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
| Variable | `TAILNET_WEB_URL` | `http://copaurb.home` | URL del web dentro de la Tailnet |
| Variable | `TAILNET_API_URL` | `http://api.copaurb.home` | URL de la API dentro de la Tailnet |
| Variable | `TAILNET_ALT_ORIGIN` | `http://copaurb-box.tailaf7ae1.ts.net` | Origen adicional en `CORS_ORIGINS` |
| Variable | `CAPTAIN_PIN_LENGTH` | `8` | Longitud del PIN de los capitanes |

## 5. Despliegue

Automatico: cada `push` a `master` dispara el workflow *Desplegar en la
Tailnet* (tambien se puede lanzar a mano desde **Actions**). El flujo es:

1. Valida los secrets.
2. Cierra la URL publica que hubiera de despliegues anteriores
   (`instabox port unpublish`).
3. Detecta la IP de `tailscale0` del box y comprueba que el proxy de la VM
   escucha en ella.
4. `instabox push` del repositorio al box.
5. Escribe el `.env` **en el box** (los secretos viajan por stdin).
6. `docker compose -f docker-compose.prod.yml up -d --build`.
7. Comprueba `/healthz`, `/readyz`, el web en el loopback y la entrada por la
   Tailnet, y que nada escuche en `0.0.0.0`.

A mano, equivalente:

```bash
BOX=box-42c7a8 ./scripts/deploy-instabox.sh
```

## 6. Comprobaciones

```bash
# Desde el PC, por la Tailnet
curl -I http://copaurb.home/                 # 200 del web
curl -s http://api.copaurb.home/healthz      # liveness de la API

# En la VM
instabox exec box-42c7a8 -- ss -ltn | grep -E '8080|8081'
instabox exec box-42c7a8 --cwd /data/home/copa-urb -- docker compose -f docker-compose.prod.yml ps
```

Lo que **no** debe verse: nada del stack escuchando en `0.0.0.0`, ni ninguna
URL `instabox.tech` de este box (`instabox port ls box-42c7a8`).

## 7. Estado y pendientes

- [ ] Desplegar con el workflow y comprobar `http://copaurb.home` desde un
      dispositivo de la Tailnet.
- [ ] Confirmar que la URL publica anterior queda cerrada (`instabox port ls`).
- [ ] Retirar el `demo_url` de la tarjeta del portafolio (lo hace el workflow si
      hay `SUPABASE_ACCESS_TOKEN`).
- [ ] Cerrar la exposicion publica y revisar las credenciales de la VM
      (pendiente general de la infra, `20-machine/extractos/`).
