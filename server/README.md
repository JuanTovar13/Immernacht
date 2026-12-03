# Servidor en línea de Immernacht

Servidor de salas privadas en Cloudflare Workers + Durable Objects. Cada sala es un
Durable Object que guarda la partida y usa el mismo motor de reglas de la app
(`src/game/digital/engine.ts`) y el mismo bot (`src/game/digital/bot.ts`): el servidor
tira los dados, valida cada jugada y juega los turnos de las máquinas y de los
jugadores desconectados.

## Probar en local

```bash
cd server
npm install
npm run dev          # http://localhost:8787
```

En otra terminal, en la raíz del proyecto, `npm run dev`. La app usa
`http://localhost:8787` si no se configura otra dirección.

## Publicar

1. Crear una cuenta gratis en Cloudflare.
2. En `server/`: `npx wrangler login` (abre el navegador para iniciar sesión) y luego `npm run deploy`.
3. Wrangler muestra la dirección del servidor, algo como `https://immernacht-online.<tu-subdominio>.workers.dev`.
4. La app publicada ya usa `https://immernacht-online.immernacht.workers.dev` (en `src/game/online/conexion.ts`).
   Si el servidor cambia de dirección, actualízala ahí o define `VITE_SERVIDOR_ONLINE` en Vercel.

## Cómo funciona

- `POST /api/salas` crea una sala y devuelve un código de 4 letras.
- `GET /api/salas/:codigo/ws` abre el WebSocket con la sala.
- Los mensajes están en `src/game/online/protocolo.ts` (compartido con la app).
- Las salas sin nadie conectado se borran solas a las 24 h.

## Tiempos (en `src/sala.ts`)

| Constante | Valor | Para qué |
|---|---|---|
| `RITMO_MAQUINA` | 0.9 s | Pausa entre jugadas de las máquinas |
| `ESPERA_DESCONECTADO` | 10 s | Si un jugador se desconecta en su turno, una máquina juega por él |
| `EVENTO_HUMANO` | 30 s | El evento se cierra solo si quien tiene el turno no pulsa Continuar |
| `EVENTO_MAQUINA` | 9 s | Tiempo de lectura de los eventos de las máquinas |

## Cuentas de Google, grupos y podio

El inicio de sesión es opcional. Con él, las partidas en línea terminadas se guardan en una
base de datos D1 y cada grupo de amigos tiene su podio (solo cuentan las partidas en las que
jugaron al menos dos miembros del grupo).

Configuración (una sola vez):

1. En Google Cloud Console crea un **ID de cliente OAuth** de tipo *Aplicación web* con estos
   orígenes autorizados de JavaScript: `https://immernacht.vercel.app` y `http://localhost:5173`.
2. Pon ese ID en `GOOGLE_CLIENT_ID` (`wrangler.jsonc`, sección `vars`) y en la app como
   `VITE_GOOGLE_CLIENT_ID` (archivo `.env.production` en la raíz, o en `.env.local` para desarrollo).
3. Crea la base de datos y sus tablas:
   ```
   npx wrangler d1 create immernacht        # copia el database_id a wrangler.jsonc
   npx wrangler d1 migrations apply immernacht --remote
   ```
4. Crea el secreto que firma las sesiones (cualquier texto largo al azar):
   ```
   npx wrangler secret put SESSION_SECRET
   ```
   En local va en `server/.dev.vars` como `SESSION_SECRET=...` (no se sube al repositorio).
5. `npm run deploy`.
