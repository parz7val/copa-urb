# Despliegue por Tailnet

> **Documento de referencia.** FutsalPro (Copa Inter-Urb) se despliega en una VM
> de la Tailnet y **no se expone a internet**. La entrada es el
> `tailscale serve` del box; el proxy del PC (Caddy) es la fachada.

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
  │  tailscale serve :8080       │  ← web  -> 127.0.0.1:8080
  │  tailscale serve :8081       │  ← API  -> 127.0.0.1:8081
  │  docker: web :8080           │  ← 127.0.0.1 (loopback)
  │  docker: api :8081           │  ← 127.0.0.1 (loopback)
  │  docker: postgres, redis     │  ← 127.0.0.1 (loopback)
  └──────────────────────────────┘
```

Dos saltos encadenados:

1. **`tailscale serve` del box**: publica el web y la API en la IP de
   `tailscale0` (`100.86.53.58:8080` y `:8081`) y reenvia a
   `127.0.0.1:8080` / `127.0.0.1:8081`.
2. **Caddy del PC** (`~/monitor/Caddyfile`): sirve `copaurb.home` y
   `api.copaurb.home` y reenvia al box.

Los contenedores de la app se anclan a `127.0.0.1`: nada del stack escucha en
`0.0.0.0` ni en el puerto 80/443 del router (ADR-006). Tampoco se usa
`instabox port publish`: no hay URL publica.

### 1.1 Por que no el puerto 80 de la VM

El stack `monitor` de la VM tambien trae un Caddy que escucha en
`100.86.53.58:80` y reenvia al web y a la API. **Ese puerto no sirve como
entrada**: el firewall de la plataforma (cadena `VP-FIREWALL` de nftables del
sandbox) hace `drop` de todo el trafico que entra por `tailscale0` salvo
`22`, `3000`, `8080` y `8081`; por eso `http://100.86.53.58:80/` se queda
colgado. La entrada correcta es `tailscale serve` en `8080`/`8081`.

> La regla que abre el `80` (`nft insert rule ip filter VP-FIREWALL iifname
> tailscale0 tcp dport 80 accept`) se aplico una vez para diagnostico, pero no
> es la via soportada: las reglas las gestiona la plataforma y se pierden al
> reiniciar el sandbox. **No hay que depender de ella.**

### 1.2 El `Host` importa

El `tailscale serve` del box enruta **por `Host`**: solo atiende el nombre de
la maquina (`copaurb-box` o `copaurb-box.tailaf7ae1.ts.net`). Una peticion
con `Host: 100.86.53.58` recibe un `404`. Por eso el Caddy del PC hace
`header_up Host copaurb-box`.

## 2. Que se cambio respecto al despliegue publico

| Antes (URL publica de Instabox) | Ahora (Tailnet) |
| --- | --- |
| `instabox port publish` del puerto 8080 | Ningun puerto publicado: se cierra el que hubiera |
| web en `0.0.0.0:8080` | web en `127.0.0.1:8080`, publicado por `tailscale serve` |
| URL `https://<id>.instabox.tech` | `http://copaurb.home` (y `http://copaurb-box.tailaf7ae1.ts.net`) |
| `VITE_API_URL` / `CORS_ORIGINS` / `PUBLIC_BASE_URL` con la URL publica | Con las URLs de la Tailnet |
| `demo_url` de la tarjeta del portafolio | Retirado: la demo ya no es publica |

Lo que **no** cambia: el `docker-compose.prod.yml`, el build de las imagenes, el
`.env` en el box, los secretos, las migraciones y el seed.

## 3. El `tailscale serve` del box (obligatorio)

Es lo que expone la app en la Tailnet. El box lo trae configurado:

```bash
instabox exec box-42c7a8 -- tailscale serve status
# http://copaurb-box:8080 -> / proxy http://127.0.0.1:8080
# http://copaurb-box:8081 -> / proxy http://127.0.0.1:8081
```

Si no estuviera (box recien creado, por ejemplo), se crea en el box:

```bash
instabox exec box-42c7a8 -- tailscale serve --bg --http=8080 http://127.0.0.1:8080
instabox exec box-42c7a8 -- tailscale serve --bg --http=8081 http://127.0.0.1:8081
```

La comprobacion de que la entrada funciona (con el `Host` correcto):

```bash
instabox exec box-42c7a8 -- curl -fsS -H "Host: copaurb-box" http://100.86.53.58:8080/
instabox exec box-42c7a8 -- curl -fsS -H "Host: copaurb-box" http://100.86.53.58:8081/healthz
```

## 4. El proxy del PC

Las rutas ya existen en el `Caddyfile` de `~/monitor/`:

```caddyfile
http://copaurb.localhost, http://copaurb.home {
	bind 127.0.0.1 ::1 100.102.29.63
	reverse_proxy 100.86.53.58:8080 {
		header_up Host copaurb-box
	}
}

http://api.copaurb.localhost, http://api.copaurb.home {
	bind 127.0.0.1 ::1 100.102.29.63
	reverse_proxy 100.86.53.58:8081 {
		header_up Host copaurb-box
	}
}
```

`header_up Host copaurb-box` es obligatorio: sin el, el `tailscale serve` del
box devuelve `404`.

Si hay que tocar el Caddyfile:

```bash
# 1. Editar ~/monitor/Caddyfile
# 2. Validar antes de recargar: si el Caddyfile no compila, Caddy no recarga
docker exec monitor-caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile

# 3. Recargar
docker exec monitor-caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
```

Si el usuario no tiene acceso al socket de Docker, se recarga por la API de
administracion de Caddy (en `127.0.0.1:2019`):

```bash
curl -X POST "http://127.0.0.1:2019/load" \
  -H "Content-Type: text/caddyfile" \
  --data-binary @/home/parz7val/monitor/Caddyfile
```

### 4.1 DNS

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

## 5. Secretos y variables del repositorio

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

## 6. Despliegue

Automatico: cada `push` a `master` dispara el workflow *Desplegar en la
Tailnet* (tambien se puede lanzar a mano desde **Actions**). El flujo es:

1. Valida los secrets.
2. Cierra la URL publica que hubiera de despliegues anteriores
   (`instabox port unpublish`).
3. Detecta la IP de `tailscale0` del box y el nombre de la maquina, y comprueba
   que el `tailscale serve` publica el puerto del web.
4. `instabox push` del repositorio al box.
5. Escribe el `.env` **en el box** (los secretos viajan por stdin).
6. `docker compose -f docker-compose.prod.yml up -d --build`.
7. Comprueba `/healthz`, `/readyz`, el web en el loopback, la entrada por la
   Tailnet (con el `Host` que espera el serve) y que nada escuche en
   `0.0.0.0`.

A mano, equivalente:

```bash
BOX=box-42c7a8 ./scripts/deploy-instabox.sh
```

## 7. Comprobaciones

```bash
# Desde el PC, por la Tailnet
curl -I http://copaurb.home/                 # 200 del web
curl -s http://api.copaurb.home/healthz      # liveness de la API

# En la VM
instabox exec box-42c7a8 -- tailscale serve status
instabox exec box-42c7a8 -- ss -ltn | grep -E '8080|8081'
instabox exec box-42c7a8 --cwd /data/home/copa-urb -- docker compose -f docker-compose.prod.yml ps
```

Lo que **no** debe verse: nada del stack escuchando en `0.0.0.0`, ni ninguna
URL `instabox.tech` de este box (`instabox port ls box-42c7a8`).

## 8. Estado y pendientes

- [x] Entrada por la Tailnet funcionando: `http://copaurb.home` responde 200 y
      `http://api.copaurb.home/healthz` responde `{"data":{"status":"ok"}}`.
- [x] Sin exposicion publica (`instabox port ls` -> `ports: []`).
- [x] `demo_url` de la tarjeta del portafolio retirado (lo hace el workflow si
      hay `SUPABASE_ACCESS_TOKEN`).
- [ ] Cerrar la exposicion publica y revisar las credenciales de la VM
      (pendiente general de la infra, `20-machine/extractos/`).
