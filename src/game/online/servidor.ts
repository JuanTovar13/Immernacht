/** Servidor publicado en Cloudflare (ver server/README.md). */
const SERVIDOR_PUBLICADO = "https://immernacht-online.immernacht.workers.dev";

/**
 * Dirección del servidor: en desarrollo el local (`npm run dev` en server/), en la app
 * publicada el de Cloudflare. Se puede cambiar con la variable VITE_SERVIDOR_ONLINE.
 */
export const SERVIDOR =
  (import.meta.env.VITE_SERVIDOR_ONLINE as string | undefined)?.replace(/\/$/, "") ??
  (import.meta.env.DEV ? "http://localhost:8787" : SERVIDOR_PUBLICADO);
