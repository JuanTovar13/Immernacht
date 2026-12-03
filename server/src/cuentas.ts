/* ============================================================
   Cuentas de Google, grupos de amigos y podio (Cloudflare D1).

   Inicio de sesión: el navegador obtiene de Google un "ID token" (JWT firmado
   por Google) y lo manda aquí. Se comprueba la firma con las claves públicas de
   Google y se entrega un token de sesión propio, firmado con SESSION_SECRET.

   POST /api/cuenta/google        { credential }  → { token, usuario }
   GET  /api/cuenta               → { usuario, grupos }
   POST /api/cuenta/nombre        { nombre }       → { usuario }
   POST /api/grupos               { nombre }       → { grupo }
   POST /api/grupos/unirse        { codigo }       → { grupo }
   POST /api/grupos/:id/salir                      → { ok }
   GET  /api/grupos/:id/podio                      → PodioGrupo
   ============================================================ */
import {
  ALFABETO_CODIGO,
  LARGO_CODIGO_GRUPO,
  MAX_GRUPOS_POR_USUARIO,
  MAX_NOMBRE_GRUPO,
  type FilaPodio,
  type GrupoResumen,
  type PodioGrupo,
  type Usuario,
} from "../../src/game/online/protocolo";

export interface EnvCuentas {
  DB: D1Database;
  /** ID de cliente OAuth de Google (el mismo que usa la app web). */
  GOOGLE_CLIENT_ID: string;
  /** Secreto para firmar las sesiones (wrangler secret put SESSION_SECRET). */
  SESSION_SECRET: string;
}

/** Una sesión dura 60 días; al volver a entrar con Google se renueva. */
const DURACION_SESION = 60 * 24 * 60 * 60 * 1000;

/* ---------------- Utilidades ---------------- */

const texto = new TextEncoder();

function b64url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const b of arr) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function desdeB64url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

const jsonDe = <T>(s: string): T => JSON.parse(new TextDecoder().decode(desdeB64url(s))) as T;

export class ErrorApi extends Error {
  constructor(
    public status: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

/* ---------------- Google ---------------- */

interface ClavesGoogle {
  claves: (JsonWebKey & { kid: string })[];
  hasta: number;
}
let cacheClaves: ClavesGoogle | null = null;

async function clavesGoogle(): Promise<ClavesGoogle["claves"]> {
  if (cacheClaves && cacheClaves.hasta > Date.now()) return cacheClaves.claves;
  const r = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  if (!r.ok) throw new ErrorApi(502, "No se pudo contactar con Google.");
  const { keys } = (await r.json()) as { keys: ClavesGoogle["claves"] };
  const edad = Number(/max-age=(\d+)/.exec(r.headers.get("cache-control") ?? "")?.[1] ?? 3600);
  cacheClaves = { claves: keys, hasta: Date.now() + edad * 1000 };
  return keys;
}

interface DatosGoogle {
  sub: string;
  nombre: string;
  foto: string | null;
}

/** Comprueba un ID token de Google y devuelve la cuenta. */
async function verificarGoogle(credencial: string, clientId: string): Promise<DatosGoogle> {
  const partes = credencial.split(".");
  if (partes.length !== 3) throw new ErrorApi(401, "Credencial no válida.");
  const [h, c, firma] = partes;
  const cabecera = jsonDe<{ alg: string; kid: string }>(h);
  if (cabecera.alg !== "RS256") throw new ErrorApi(401, "Credencial no válida.");

  let jwk = (await clavesGoogle()).find((k) => k.kid === cabecera.kid);
  if (!jwk) {
    cacheClaves = null; // Google rotó sus claves
    jwk = (await clavesGoogle()).find((k) => k.kid === cabecera.kid);
  }
  if (!jwk) throw new ErrorApi(401, "Credencial no válida.");
  const clave = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", clave, desdeB64url(firma), texto.encode(`${h}.${c}`));
  if (!ok) throw new ErrorApi(401, "Credencial no válida.");

  const d = jsonDe<{ iss: string; aud: string; exp: number; sub: string; name?: string; given_name?: string; picture?: string }>(c);
  if (d.iss !== "accounts.google.com" && d.iss !== "https://accounts.google.com") throw new ErrorApi(401, "Credencial no válida.");
  if (d.aud !== clientId) throw new ErrorApi(401, "Credencial no válida.");
  if (d.exp * 1000 < Date.now()) throw new ErrorApi(401, "La credencial caducó, vuelve a intentarlo.");
  return { sub: d.sub, nombre: (d.given_name || d.name || "Jugador").slice(0, 20), foto: d.picture ?? null };
}

/* ---------------- Sesiones propias ---------------- */

async function claveSesion(secreto: string) {
  return crypto.subtle.importKey("raw", texto.encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function crearSesion(usuarioId: string, secreto: string): Promise<string> {
  const datos = b64url(texto.encode(JSON.stringify({ u: usuarioId, exp: Date.now() + DURACION_SESION })));
  const firma = await crypto.subtle.sign("HMAC", await claveSesion(secreto), texto.encode(datos));
  return `${datos}.${b64url(firma)}`;
}

/** Devuelve el id de la cuenta si el token es válido y no caducó; si no, null. */
export async function leerSesion(token: string | null | undefined, secreto: string): Promise<string | null> {
  if (!token || typeof token !== "string" || token.length > 512 || !secreto) return null;
  const [datos, firma] = token.split(".");
  if (!datos || !firma) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await claveSesion(secreto), desdeB64url(firma), texto.encode(datos));
    if (!ok) return null;
    const { u, exp } = jsonDe<{ u: string; exp: number }>(datos);
    return typeof u === "string" && exp > Date.now() ? u : null;
  } catch {
    return null;
  }
}

/* ---------------- Base de datos ---------------- */

async function usuarioPorId(db: D1Database, id: string): Promise<Usuario | null> {
  return db.prepare("SELECT id, nombre, foto FROM usuarios WHERE id = ?").bind(id).first<Usuario>();
}

async function gruposDe(db: D1Database, usuarioId: string): Promise<GrupoResumen[]> {
  const { results } = await db
    .prepare(
      `SELECT g.id, g.nombre, g.codigo, (SELECT COUNT(*) FROM miembros x WHERE x.grupo_id = g.id) AS miembros
       FROM grupos g JOIN miembros m ON m.grupo_id = g.id
       WHERE m.usuario_id = ? ORDER BY m.desde`,
    )
    .bind(usuarioId)
    .all<GrupoResumen>();
  return results;
}

function codigoAlAzar(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(LARGO_CODIGO_GRUPO));
  return [...bytes].map((b) => ALFABETO_CODIGO[b % ALFABETO_CODIGO.length]).join("");
}

/**
 * Guarda una partida en línea terminada. `participantes`: las cuentas que la jugaron
 * (con la raza de cada una). No hace nada si no jugó ninguna cuenta.
 */
export async function registrarPartida(
  db: D1Database,
  sala: string,
  ganador: string,
  participantes: { usuarioId: string; raza: string }[],
): Promise<void> {
  if (!participantes.length) return;
  const id = crypto.randomUUID();
  const stmts = [db.prepare("INSERT INTO partidas (id, sala, ganador_raza, terminada) VALUES (?, ?, ?, ?)").bind(id, sala, ganador, Date.now())];
  for (const p of participantes) {
    stmts.push(
      db
        .prepare("INSERT OR IGNORE INTO participantes (partida_id, usuario_id, raza, gano) VALUES (?, ?, ?, ?)")
        .bind(id, p.usuarioId, p.raza, p.raza === ganador ? 1 : 0),
    );
  }
  await db.batch(stmts);
}

/* ---------------- API ---------------- */

async function cuerpo<T>(req: Request): Promise<Partial<T>> {
  try {
    return (await req.json()) as Partial<T>;
  } catch {
    return {};
  }
}

async function exigirSesion(req: Request, env: EnvCuentas): Promise<string> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  const id = await leerSesion(token, env.SESSION_SECRET);
  if (!id) throw new ErrorApi(401, "Inicia sesión de nuevo.");
  return id;
}

/** Atiende /api/cuenta… y /api/grupos…; devuelve null si la ruta no es de aquí. */
export async function apiCuentas(req: Request, env: EnvCuentas, ruta: string): Promise<unknown | null> {
  const db = env.DB;

  if (ruta === "/api/cuenta/google" && req.method === "POST") {
    if (!env.GOOGLE_CLIENT_ID || !env.SESSION_SECRET) throw new ErrorApi(503, "El inicio de sesión no está configurado.");
    const { credential } = await cuerpo<{ credential: string }>(req);
    if (typeof credential !== "string") throw new ErrorApi(400, "Falta la credencial.");
    // Una credencial mal formada (no es un JWT legible) también es "no válida", no un error del servidor.
    const g = await verificarGoogle(credential, env.GOOGLE_CLIENT_ID).catch((e) => {
      throw e instanceof ErrorApi ? e : new ErrorApi(401, "Credencial no válida.");
    });
    // La primera vez se crea con el nombre de Google; después se respeta el que haya elegido.
    await db
      .prepare("INSERT INTO usuarios (id, nombre, foto, creado) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET foto = excluded.foto")
      .bind(g.sub, g.nombre, g.foto, Date.now())
      .run();
    return { token: await crearSesion(g.sub, env.SESSION_SECRET), usuario: await usuarioPorId(db, g.sub) };
  }

  if (ruta === "/api/cuenta" && req.method === "GET") {
    const yo = await exigirSesion(req, env);
    const usuario = await usuarioPorId(db, yo);
    if (!usuario) throw new ErrorApi(401, "Inicia sesión de nuevo.");
    return { usuario, grupos: await gruposDe(db, yo) };
  }

  if (ruta === "/api/cuenta/nombre" && req.method === "POST") {
    const yo = await exigirSesion(req, env);
    const nombre = String((await cuerpo<{ nombre: string }>(req)).nombre ?? "").trim().slice(0, 20);
    if (!nombre) throw new ErrorApi(400, "Escribe un nombre.");
    await db.prepare("UPDATE usuarios SET nombre = ? WHERE id = ?").bind(nombre, yo).run();
    return { usuario: await usuarioPorId(db, yo) };
  }

  if (ruta === "/api/grupos" && req.method === "POST") {
    const yo = await exigirSesion(req, env);
    const nombre = String((await cuerpo<{ nombre: string }>(req)).nombre ?? "").trim().slice(0, MAX_NOMBRE_GRUPO);
    if (!nombre) throw new ErrorApi(400, "Ponle un nombre al grupo.");
    if ((await gruposDe(db, yo)).length >= MAX_GRUPOS_POR_USUARIO) throw new ErrorApi(400, `Puedes estar en ${MAX_GRUPOS_POR_USUARIO} grupos como máximo.`);
    const id = crypto.randomUUID();
    for (let intento = 0; intento < 6; intento++) {
      const codigo = codigoAlAzar();
      try {
        await db.batch([
          db.prepare("INSERT INTO grupos (id, nombre, codigo, creador, creado) VALUES (?, ?, ?, ?, ?)").bind(id, nombre, codigo, yo, Date.now()),
          db.prepare("INSERT INTO miembros (grupo_id, usuario_id, desde) VALUES (?, ?, ?)").bind(id, yo, Date.now()),
        ]);
        return { grupo: { id, nombre, codigo, miembros: 1 } satisfies GrupoResumen };
      } catch {
        /* código repetido: se prueba otro */
      }
    }
    throw new ErrorApi(503, "No se pudo crear el grupo, intenta de nuevo.");
  }

  if (ruta === "/api/grupos/unirse" && req.method === "POST") {
    const yo = await exigirSesion(req, env);
    const codigo = String((await cuerpo<{ codigo: string }>(req)).codigo ?? "").trim().toUpperCase();
    const grupo = await db.prepare("SELECT id FROM grupos WHERE codigo = ?").bind(codigo).first<{ id: string }>();
    if (!grupo) throw new ErrorApi(404, "No hay ningún grupo con ese código.");
    const mios = await gruposDe(db, yo);
    if (!mios.some((g) => g.id === grupo.id)) {
      if (mios.length >= MAX_GRUPOS_POR_USUARIO) throw new ErrorApi(400, `Puedes estar en ${MAX_GRUPOS_POR_USUARIO} grupos como máximo.`);
      await db.prepare("INSERT OR IGNORE INTO miembros (grupo_id, usuario_id, desde) VALUES (?, ?, ?)").bind(grupo.id, yo, Date.now()).run();
    }
    return { grupo: (await gruposDe(db, yo)).find((g) => g.id === grupo.id) };
  }

  const salir = ruta.match(/^\/api\/grupos\/([\w-]+)\/salir$/);
  if (salir && req.method === "POST") {
    const yo = await exigirSesion(req, env);
    await db.prepare("DELETE FROM miembros WHERE grupo_id = ? AND usuario_id = ?").bind(salir[1], yo).run();
    // Un grupo sin nadie se borra.
    await db.prepare("DELETE FROM grupos WHERE id = ? AND NOT EXISTS (SELECT 1 FROM miembros WHERE grupo_id = ?)").bind(salir[1], salir[1]).run();
    return { ok: true };
  }

  const podio = ruta.match(/^\/api\/grupos\/([\w-]+)\/podio$/);
  if (podio && req.method === "GET") {
    const yo = await exigirSesion(req, env);
    const grupo = (await gruposDe(db, yo)).find((g) => g.id === podio[1]);
    if (!grupo) throw new ErrorApi(404, "No eres miembro de ese grupo.");
    // Solo cuentan las partidas en las que jugaron al menos dos miembros del grupo.
    const { results } = await db
      .prepare(
        `WITH m AS (SELECT usuario_id FROM miembros WHERE grupo_id = ?1),
              entre AS (
                SELECT partida_id FROM participantes
                WHERE usuario_id IN (SELECT usuario_id FROM m)
                GROUP BY partida_id HAVING COUNT(*) >= 2
              )
         SELECT u.id, u.nombre, u.foto,
                COUNT(pa.partida_id) AS partidas,
                COALESCE(SUM(pa.gano), 0) AS victorias
         FROM m JOIN usuarios u ON u.id = m.usuario_id
         LEFT JOIN participantes pa ON pa.usuario_id = m.usuario_id AND pa.partida_id IN (SELECT partida_id FROM entre)
         GROUP BY u.id
         ORDER BY victorias DESC, (partidas = 0), partidas ASC, u.nombre COLLATE NOCASE`,
      )
      .bind(grupo.id)
      .all<FilaPodio>();
    return { grupo, filas: results } satisfies PodioGrupo;
  }

  return null;
}
