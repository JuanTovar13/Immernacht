/* ============================================================
   Cuentas de Google, grupos de amigos y podio (Cloudflare D1).

   Inicio de sesión: el navegador obtiene de Google un "ID token" (JWT firmado
   por Google) y lo manda aquí. Se comprueba la firma con las claves públicas de
   Google y se entrega un token de sesión propio, firmado con SESSION_SECRET.

   También hay cuentas con usuario y contraseña (contraseña cifrada con PBKDF2).

   POST /api/cuenta/google        { credential }  → { token, usuario }
   POST /api/cuenta/registro      { usuario, clave } → { token, usuario }
   POST /api/cuenta/entrar        { usuario, clave } → { token, usuario }
   POST /api/cuenta/clave         { actual, nueva }  → { ok, token } (cierra las demás sesiones)
   POST /api/cuenta/borrar        { clave | credential, confirmacion } → { ok }
   GET  /api/cuenta               → { usuario, grupos }
   POST /api/cuenta/nombre        { nombre }       → { usuario }
   POST /api/cuenta/perfil        { nombre?, lema?, raza? } → { usuario }
   POST /api/cuenta/foto          { imagen (data URL) } → { usuario }
   POST /api/cuenta/foto/quitar                    → { usuario }
   GET  /api/fotos/:id            → la imagen (ver servirFoto)
   GET  /api/perfil/:id           → PerfilPublico
   GET  /api/amigos               → ListaAmigos
   POST /api/amigos/solicitar     { id }           → { relacion }
   POST /api/amigos/responder     { id, aceptar }  → { relacion }
   POST /api/amigos/quitar        { id }           → { ok }
   POST /api/grupos               { nombre }       → { grupo }
   POST /api/grupos/unirse        { codigo }       → { grupo }
   POST /api/grupos/:id/salir                      → { ok }
   GET  /api/grupos/:id/podio                      → PodioGrupo
   /api/logros…                                    → ver logros.ts
   ============================================================ */
import {
  ALFABETO_CODIGO,
  LARGO_CODIGO_GRUPO,
  FRASE_BORRAR,
  MAX_AMIGOS,
  MAX_CLAVE,
  MAX_FOTO,
  MAX_GRUPOS_POR_USUARIO,
  MAX_LEMA,
  MAX_NOMBRE_GRUPO,
  MIN_CLAVE,
  USUARIO_VALIDO,
  type FilaPodio,
  type GrupoResumen,
  type ListaAmigos,
  type PerfilBreve,
  type PerfilPublico,
  type PodioGrupo,
  type RelacionAmistad,
  type Usuario,
} from "../../src/game/online/protocolo";
import { ORDEN_RAZAS, type RazaId } from "../../src/game/types";
import { apiLogros, vitrinaDe } from "./logros";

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

/** `version`: la versión de sesiones de la cuenta (sube al cambiar la contraseña). */
async function crearSesion(usuarioId: string, secreto: string, version: number): Promise<string> {
  const datos = b64url(texto.encode(JSON.stringify({ u: usuarioId, s: version, exp: Date.now() + DURACION_SESION })));
  const firma = await crypto.subtle.sign("HMAC", await claveSesion(secreto), texto.encode(datos));
  return `${datos}.${b64url(firma)}`;
}

/**
 * Devuelve el id de la cuenta si el token es válido y no caducó; si no, null.
 * Con `db`, además comprueba que la cuenta siga existiendo y que la sesión no se haya
 * cerrado al cambiar la contraseña.
 */
export async function leerSesion(token: string | null | undefined, secreto: string, db?: D1Database): Promise<string | null> {
  if (!token || typeof token !== "string" || token.length > 512 || !secreto) return null;
  const [datos, firma] = token.split(".");
  if (!datos || !firma) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await claveSesion(secreto), desdeB64url(firma), texto.encode(datos));
    if (!ok) return null;
    const { u, s, exp } = jsonDe<{ u: string; s?: number; exp: number }>(datos);
    if (typeof u !== "string" || !(exp > Date.now())) return null;
    if (!db) return u;
    const fila = await db.prepare("SELECT sesion FROM usuarios WHERE id = ?").bind(u).first<{ sesion: number }>();
    return fila && fila.sesion === (s ?? 0) ? u : null;
  } catch {
    return null;
  }
}

/* ---------------- Contraseñas ---------------- */

/** El máximo de iteraciones de PBKDF2 que admite Cloudflare Workers. */
const ITERACIONES = 100_000;
/** Intentos fallidos seguidos antes de bloquear la cuenta un rato. */
const MAX_FALLOS = 5;
const BLOQUEO = 5 * 60 * 1000;

async function derivar(clave: string, sal: Uint8Array, iteraciones: number): Promise<Uint8Array> {
  const base = await crypto.subtle.importKey("raw", texto.encode(clave), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iteraciones }, base, 256));
}

async function cifrarClave(clave: string): Promise<string> {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITERACIONES}$${b64url(sal)}$${b64url(await derivar(clave, sal, ITERACIONES))}`;
}

async function claveCorrecta(clave: string, guardada: string): Promise<boolean> {
  const [tipo, it, sal, hash] = guardada.split("$");
  if (tipo !== "pbkdf2" || !sal || !hash) return false;
  const obtenido = await derivar(clave, desdeB64url(sal), Number(it));
  const esperado = desdeB64url(hash);
  if (obtenido.length !== esperado.length) return false;
  let dif = 0;
  for (let i = 0; i < obtenido.length; i++) dif |= obtenido[i] ^ esperado[i];
  return dif === 0;
}

/** Un usuario que no existe tarda lo mismo que una contraseña equivocada (no delata qué usuarios hay). */
const CLAVE_FALSA = "pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

function validarClave(clave: unknown): string {
  if (typeof clave !== "string" || clave.length < MIN_CLAVE) throw new ErrorApi(400, `La contraseña debe tener al menos ${MIN_CLAVE} caracteres.`);
  if (clave.length > MAX_CLAVE) throw new ErrorApi(400, "La contraseña es demasiado larga.");
  return clave;
}

/* ---------------- Base de datos ---------------- */

/** La foto que se muestra: la subida desde la app (si hay) o la de Google. */
const FOTO_SQL = (u: string) => `CASE WHEN ${u}.foto_version IS NOT NULL THEN '/api/fotos/' || ${u}.id || '?v=' || ${u}.foto_version ELSE ${u}.foto END`;
const BREVE_SQL = (u: string) => `${u}.id AS id, ${u}.nombre AS nombre, ${FOTO_SQL(u)} AS foto`;

const razaValida = (r: unknown): RazaId | null => (ORDEN_RAZAS as readonly unknown[]).includes(r) ? (r as RazaId) : null;

async function usuarioPorId(db: D1Database, id: string): Promise<Usuario | null> {
  const f = await db
    .prepare(`SELECT ${BREVE_SQL("u")}, u.lema AS lema, u.raza AS raza, u.usuario AS usuario, u.foto_version AS v, u.esquirlas AS esquirlas FROM usuarios u WHERE u.id = ?`)
    .bind(id)
    .first<PerfilBreve & { lema: string | null; raza: string | null; usuario: string | null; v: number | null; esquirlas: number }>();
  if (!f) return null;
  return { id: f.id, nombre: f.nombre, foto: f.foto, lema: f.lema, raza: razaValida(f.raza), usuario: f.usuario, fotoPropia: f.v != null, esquirlas: f.esquirlas ?? 0 };
}

async function relacion(db: D1Database, yo: string | null, otro: string): Promise<RelacionAmistad> {
  if (!yo) return null;
  if (yo === otro) return "yo";
  const r = await db
    .prepare(
      `SELECT (SELECT 1 FROM amistades WHERE a = ?1 AND b = ?2) AS amigo,
              (SELECT 1 FROM solicitudes WHERE de = ?1 AND para = ?2) AS enviada,
              (SELECT 1 FROM solicitudes WHERE de = ?2 AND para = ?1) AS recibida`,
    )
    .bind(yo, otro)
    .first<{ amigo: number | null; enviada: number | null; recibida: number | null }>();
  return r?.amigo ? "amigo" : r?.enviada ? "enviada" : r?.recibida ? "recibida" : null;
}

async function listaAmigos(db: D1Database, yo: string): Promise<ListaAmigos> {
  const [amigos, recibidas, enviadas] = await db.batch<PerfilBreve>([
    db.prepare(`SELECT ${BREVE_SQL("u")} FROM amistades x JOIN usuarios u ON u.id = x.b WHERE x.a = ? ORDER BY u.nombre COLLATE NOCASE`).bind(yo),
    db.prepare(`SELECT ${BREVE_SQL("u")} FROM solicitudes s JOIN usuarios u ON u.id = s.de WHERE s.para = ? ORDER BY s.creada DESC`).bind(yo),
    db.prepare(`SELECT ${BREVE_SQL("u")} FROM solicitudes s JOIN usuarios u ON u.id = s.para WHERE s.de = ? ORDER BY s.creada DESC`).bind(yo),
  ]);
  return { amigos: amigos.results, recibidas: recibidas.results, enviadas: enviadas.results };
}

/** Deja a los dos como amigos y borra las solicitudes entre ellos. */
async function hacerAmigos(db: D1Database, a: string, b: string) {
  const ahora = Date.now();
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO amistades (a, b, desde) VALUES (?, ?, ?)").bind(a, b, ahora),
    db.prepare("INSERT OR IGNORE INTO amistades (a, b, desde) VALUES (?, ?, ?)").bind(b, a, ahora),
    db.prepare("DELETE FROM solicitudes WHERE (de = ?1 AND para = ?2) OR (de = ?2 AND para = ?1)").bind(a, b),
  ]);
}

/** Perfiles breves de varias cuentas (para los hitos de una partida en línea). */
export async function perfilesDe(db: D1Database, ids: string[]): Promise<PerfilBreve[]> {
  if (!ids.length) return [];
  const { results } = await db
    .prepare(`SELECT ${BREVE_SQL("u")} FROM usuarios u WHERE u.id IN (${ids.map(() => "?").join(",")})`)
    .bind(...ids)
    .all<PerfilBreve>();
  return results;
}

/** Las fotos de perfil subidas desde la app. La URL lleva la versión, así que se guardan en caché para siempre. */
export async function servirFoto(db: D1Database, id: string, cabeceras: Record<string, string>): Promise<Response> {
  const f = await db.prepare("SELECT tipo, datos FROM fotos WHERE usuario_id = ?").bind(id).first<{ tipo: string; datos: ArrayBuffer }>();
  if (!f) return new Response("No encontrado", { status: 404, headers: cabeceras });
  return new Response(new Uint8Array(f.datos), {
    headers: {
      ...cabeceras,
      "Content-Type": f.tipo,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Comprueba que la imagen sea de verdad un JPEG, PNG o WebP (por sus primeros bytes). */
function leerImagen(dataUrl: unknown): { tipo: string; datos: Uint8Array } {
  const m = typeof dataUrl === "string" ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl) : null;
  if (!m) throw new ErrorApi(400, "La imagen no es válida.");
  let datos: Uint8Array;
  try {
    datos = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  } catch {
    throw new ErrorApi(400, "La imagen no es válida.");
  }
  if (datos.length > MAX_FOTO) throw new ErrorApi(413, "La imagen es demasiado grande.");
  const empieza = (...b: number[]) => b.every((x, i) => datos[i] === x);
  const ok =
    (m[1] === "image/jpeg" && empieza(0xff, 0xd8, 0xff)) ||
    (m[1] === "image/png" && empieza(0x89, 0x50, 0x4e, 0x47)) ||
    (m[1] === "image/webp" && empieza(0x52, 0x49, 0x46, 0x46) && datos[8] === 0x57 && datos[9] === 0x45);
  if (!ok) throw new ErrorApi(400, "La imagen no es válida.");
  return { tipo: m[1], datos };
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
 * (con la raza de cada una y si la abandonaron). `humanos`: personas que la empezaron.
 * No hace nada si no jugó ninguna cuenta.
 */
export async function registrarPartida(
  db: D1Database,
  sala: string,
  ganador: string,
  participantes: { usuarioId: string; raza: string; abandono: boolean }[],
  humanos: number,
): Promise<void> {
  if (!participantes.length) return;
  const id = crypto.randomUUID();
  const stmts = [db.prepare("INSERT INTO partidas (id, sala, ganador_raza, terminada, humanos) VALUES (?, ?, ?, ?, ?)").bind(id, sala, ganador, Date.now(), humanos)];
  for (const p of participantes) {
    stmts.push(
      db
        // Si la cuenta se borró durante la partida, simplemente no se guarda.
        .prepare("INSERT OR IGNORE INTO participantes (partida_id, usuario_id, raza, gano, abandono) SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM usuarios WHERE id = ?2)")
        .bind(id, p.usuarioId, p.raza, p.raza === ganador ? 1 : 0, p.abandono ? 1 : 0),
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

/** La cuenta de quien llama, o null si no trae sesión válida. */
async function sesionOpcional(req: Request, env: EnvCuentas): Promise<string | null> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  return leerSesion(token, env.SESSION_SECRET, env.DB);
}

async function exigirSesion(req: Request, env: EnvCuentas): Promise<string> {
  const id = await sesionOpcional(req, env);
  if (!id) throw new ErrorApi(401, "Inicia sesión de nuevo.");
  return id;
}

/** Sesión nueva para la cuenta (con sus datos). */
async function entrar(db: D1Database, id: string, secreto: string) {
  const fila = await db.prepare("SELECT sesion FROM usuarios WHERE id = ?").bind(id).first<{ sesion: number }>();
  return { token: await crearSesion(id, secreto, fila?.sesion ?? 0), usuario: await usuarioPorId(db, id) };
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
    return entrar(db, g.sub, env.SESSION_SECRET);
  }

  if (ruta === "/api/cuenta/registro" && req.method === "POST") {
    if (!env.SESSION_SECRET) throw new ErrorApi(503, "El inicio de sesión no está configurado.");
    const d = await cuerpo<{ usuario: string; clave: string }>(req);
    const usuario = String(d.usuario ?? "").trim().toLowerCase();
    if (!USUARIO_VALIDO.test(usuario)) throw new ErrorApi(400, "El usuario debe tener de 3 a 20 letras, números, puntos o guiones bajos (sin espacios ni tildes).");
    const clave = validarClave(d.clave);
    const id = `u-${crypto.randomUUID()}`;
    try {
      await db
        .prepare("INSERT INTO usuarios (id, nombre, foto, creado, usuario, clave) VALUES (?, ?, NULL, ?, ?, ?)")
        .bind(id, usuario.slice(0, 20), Date.now(), usuario, await cifrarClave(clave))
        .run();
    } catch {
      throw new ErrorApi(409, "Ese usuario ya existe. Elige otro.");
    }
    return entrar(db, id, env.SESSION_SECRET);
  }

  if (ruta === "/api/cuenta/entrar" && req.method === "POST") {
    if (!env.SESSION_SECRET) throw new ErrorApi(503, "El inicio de sesión no está configurado.");
    const d = await cuerpo<{ usuario: string; clave: string }>(req);
    const usuario = String(d.usuario ?? "").trim().toLowerCase();
    const clave = typeof d.clave === "string" ? d.clave.slice(0, MAX_CLAVE) : "";
    const fila = await db
      .prepare("SELECT id, clave, fallos, bloqueada_hasta FROM usuarios WHERE usuario = ?")
      .bind(usuario)
      .first<{ id: string; clave: string; fallos: number; bloqueada_hasta: number }>();
    const ahora = Date.now();
    if (fila && fila.bloqueada_hasta > ahora) {
      const min = Math.ceil((fila.bloqueada_hasta - ahora) / 60000);
      throw new ErrorApi(429, `Demasiados intentos. Espera ${min === 1 ? "1 minuto" : `${min} minutos`} y vuelve a probar.`);
    }
    const ok = await claveCorrecta(clave, fila?.clave ?? CLAVE_FALSA);
    if (!fila || !ok) {
      if (fila) {
        const fallos = fila.fallos + 1;
        await db
          .prepare("UPDATE usuarios SET fallos = ?, bloqueada_hasta = ? WHERE id = ?")
          .bind(fallos >= MAX_FALLOS ? 0 : fallos, fallos >= MAX_FALLOS ? ahora + BLOQUEO : 0, fila.id)
          .run();
      }
      throw new ErrorApi(401, "Usuario o contraseña incorrectos.");
    }
    if (fila.fallos) await db.prepare("UPDATE usuarios SET fallos = 0 WHERE id = ?").bind(fila.id).run();
    return entrar(db, fila.id, env.SESSION_SECRET);
  }

  if (ruta === "/api/cuenta/clave" && req.method === "POST") {
    const yo = await exigirSesion(req, env);
    const d = await cuerpo<{ actual: string; nueva: string }>(req);
    const fila = await db.prepare("SELECT clave FROM usuarios WHERE id = ?").bind(yo).first<{ clave: string | null }>();
    if (!fila?.clave) throw new ErrorApi(400, "Tu cuenta entra con Google: no tiene contraseña.");
    if (!(await claveCorrecta(typeof d.actual === "string" ? d.actual.slice(0, MAX_CLAVE) : "", fila.clave))) {
      throw new ErrorApi(403, "La contraseña actual no es correcta.");
    }
    // Sube la versión de sesiones: las de otros dispositivos quedan cerradas; este recibe una nueva.
    await db.prepare("UPDATE usuarios SET clave = ?, sesion = sesion + 1 WHERE id = ?").bind(await cifrarClave(validarClave(d.nueva)), yo).run();
    return { ok: true, token: (await entrar(db, yo, env.SESSION_SECRET)).token };
  }

  if (ruta === "/api/cuenta/borrar" && req.method === "POST") {
    const yo = await exigirSesion(req, env);
    const d = await cuerpo<{ clave: string; credential: string; confirmacion: string }>(req);
    if (d.confirmacion !== FRASE_BORRAR) throw new ErrorApi(400, `Escribe «${FRASE_BORRAR}» para confirmar.`);
    // Hay que demostrar otra vez que eres tú: con la contraseña, o volviendo a entrar con Google.
    const fila = await db.prepare("SELECT clave FROM usuarios WHERE id = ?").bind(yo).first<{ clave: string | null }>();
    if (!fila) throw new ErrorApi(401, "Inicia sesión de nuevo.");
    if (fila.clave) {
      if (!(await claveCorrecta(typeof d.clave === "string" ? d.clave.slice(0, MAX_CLAVE) : "", fila.clave))) {
        throw new ErrorApi(403, "La contraseña no es correcta.");
      }
    } else {
      if (typeof d.credential !== "string") throw new ErrorApi(403, "Confirma con tu cuenta de Google.");
      const g = await verificarGoogle(d.credential, env.GOOGLE_CLIENT_ID).catch((e) => {
        throw e instanceof ErrorApi ? new ErrorApi(403, e.message) : new ErrorApi(403, "Credencial no válida.");
      });
      if (g.sub !== yo) throw new ErrorApi(403, "Esa no es la cuenta de Google con la que entraste.");
    }
    await db.batch([
      db.prepare("DELETE FROM fotos WHERE usuario_id = ?").bind(yo),
      db.prepare("DELETE FROM amistades WHERE a = ?1 OR b = ?1").bind(yo),
      db.prepare("DELETE FROM solicitudes WHERE de = ?1 OR para = ?1").bind(yo),
      db.prepare("DELETE FROM participantes WHERE usuario_id = ?").bind(yo),
      db.prepare("DELETE FROM logros WHERE usuario_id = ?").bind(yo),
      db.prepare("DELETE FROM contadores WHERE usuario_id = ?").bind(yo),
      db.prepare("DELETE FROM miembros WHERE usuario_id = ?").bind(yo),
      // Sus grupos pasan al miembro más antiguo; los que quedan sin nadie se borran.
      db
        .prepare(
          `UPDATE grupos SET creador = (SELECT usuario_id FROM miembros WHERE grupo_id = grupos.id ORDER BY desde LIMIT 1)
           WHERE creador = ?1 AND EXISTS (SELECT 1 FROM miembros WHERE grupo_id = grupos.id)`,
        )
        .bind(yo),
      db.prepare("DELETE FROM grupos WHERE NOT EXISTS (SELECT 1 FROM miembros WHERE grupo_id = grupos.id)"),
      db.prepare("DELETE FROM usuarios WHERE id = ?").bind(yo),
    ]);
    return { ok: true };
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

  if (ruta === "/api/cuenta/perfil" && req.method === "POST") {
    const yo = await exigirSesion(req, env);
    const d = await cuerpo<{ nombre: string; lema: string | null; raza: string | null }>(req);
    const sets: string[] = [];
    const vals: unknown[] = [];
    if (d.nombre !== undefined) {
      const nombre = String(d.nombre ?? "").trim().slice(0, 20);
      if (!nombre) throw new ErrorApi(400, "Escribe un nombre.");
      sets.push("nombre = ?");
      vals.push(nombre);
    }
    if (d.lema !== undefined) {
      sets.push("lema = ?");
      vals.push(String(d.lema ?? "").trim().slice(0, MAX_LEMA) || null);
    }
    if (d.raza !== undefined) {
      sets.push("raza = ?");
      vals.push(razaValida(d.raza));
    }
    if (sets.length) await db.prepare(`UPDATE usuarios SET ${sets.join(", ")} WHERE id = ?`).bind(...vals, yo).run();
    return { usuario: await usuarioPorId(db, yo) };
  }

  if (ruta === "/api/cuenta/foto" && req.method === "POST") {
    const yo = await exigirSesion(req, env);
    const { tipo, datos } = leerImagen((await cuerpo<{ imagen: string }>(req)).imagen);
    await db.batch([
      db.prepare("INSERT INTO fotos (usuario_id, tipo, datos) VALUES (?, ?, ?) ON CONFLICT(usuario_id) DO UPDATE SET tipo = excluded.tipo, datos = excluded.datos").bind(yo, tipo, datos),
      db.prepare("UPDATE usuarios SET foto_version = ? WHERE id = ?").bind(Date.now(), yo),
    ]);
    return { usuario: await usuarioPorId(db, yo) };
  }

  if (ruta === "/api/cuenta/foto/quitar" && req.method === "POST") {
    const yo = await exigirSesion(req, env);
    await db.batch([
      db.prepare("DELETE FROM fotos WHERE usuario_id = ?").bind(yo),
      db.prepare("UPDATE usuarios SET foto_version = NULL WHERE id = ?").bind(yo),
    ]);
    return { usuario: await usuarioPorId(db, yo) };
  }

  const perfil = ruta.match(/^\/api\/perfil\/([\w-]{1,64})$/);
  if (perfil && req.method === "GET") {
    const yo = await sesionOpcional(req, env);
    const f = await db
      .prepare(
        `SELECT ${BREVE_SQL("u")}, u.lema AS lema, u.raza AS raza,
                (SELECT COUNT(*) FROM participantes WHERE usuario_id = u.id) AS partidas,
                (SELECT COALESCE(SUM(gano), 0) FROM participantes WHERE usuario_id = u.id) AS victorias
         FROM usuarios u WHERE u.id = ?`,
      )
      .bind(perfil[1])
      .first<Omit<PerfilPublico, "relacion" | "raza" | "vitrina" | "logros"> & { raza: string | null }>();
    if (!f) throw new ErrorApi(404, "Ese jugador no existe.");
    return { ...f, raza: razaValida(f.raza), relacion: await relacion(db, yo, f.id), ...(await vitrinaDe(db, f.id)) } satisfies PerfilPublico;
  }

  if (ruta === "/api/logros" || ruta.startsWith("/api/logros/")) {
    const yo = await exigirSesion(req, env);
    return apiLogros(db, yo, ruta, req.method, () => cuerpo<Record<string, unknown>>(req) as Promise<Record<string, unknown>>);
  }

  if (ruta === "/api/amigos" && req.method === "GET") {
    return listaAmigos(db, await exigirSesion(req, env));
  }

  if (ruta === "/api/amigos/solicitar" && req.method === "POST") {
    const yo = await exigirSesion(req, env);
    const otro = String((await cuerpo<{ id: string }>(req)).id ?? "");
    if (otro === yo) throw new ErrorApi(400, "No puedes enviarte una solicitud a ti.");
    if (!(await db.prepare("SELECT 1 AS x FROM usuarios WHERE id = ?").bind(otro).first())) throw new ErrorApi(404, "Ese jugador no existe.");
    const actual = await relacion(db, yo, otro);
    if (actual === "amigo" || actual === "enviada") return { relacion: actual };
    // Si el otro ya te la había enviado, quedan como amigos sin más.
    if (actual === "recibida") {
      await hacerAmigos(db, yo, otro);
      return { relacion: "amigo" };
    }
    const cuenta = await db.prepare("SELECT COUNT(*) AS n FROM amistades WHERE a = ?").bind(yo).first<{ n: number }>();
    if ((cuenta?.n ?? 0) >= MAX_AMIGOS) throw new ErrorApi(400, `Puedes tener ${MAX_AMIGOS} amigos como máximo.`);
    await db.prepare("INSERT OR IGNORE INTO solicitudes (de, para, creada) VALUES (?, ?, ?)").bind(yo, otro, Date.now()).run();
    return { relacion: "enviada" };
  }

  if (ruta === "/api/amigos/responder" && req.method === "POST") {
    const yo = await exigirSesion(req, env);
    const d = await cuerpo<{ id: string; aceptar: boolean }>(req);
    const otro = String(d.id ?? "");
    if ((await relacion(db, yo, otro)) !== "recibida") return { relacion: await relacion(db, yo, otro) };
    if (d.aceptar === true) {
      await hacerAmigos(db, yo, otro);
      return { relacion: "amigo" };
    }
    await db.prepare("DELETE FROM solicitudes WHERE de = ? AND para = ?").bind(otro, yo).run();
    return { relacion: null };
  }

  if (ruta === "/api/amigos/quitar" && req.method === "POST") {
    const yo = await exigirSesion(req, env);
    const otro = String((await cuerpo<{ id: string }>(req)).id ?? "");
    // Quita la amistad o cancela la solicitud enviada.
    await db.batch([
      db.prepare("DELETE FROM amistades WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)").bind(yo, otro),
      db.prepare("DELETE FROM solicitudes WHERE de = ? AND para = ?").bind(yo, otro),
    ]);
    return { ok: true };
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
         SELECT ${BREVE_SQL("u")},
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
