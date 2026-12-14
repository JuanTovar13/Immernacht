/* ============================================================
   Altar del Eclipse (D1): ofrendas de Esquirlas a cambio de objetos
   estéticos, Ecos por los repetidos, canje y lo que se lleva equipado.

   El azar se tira aquí, nunca en la app. Cobrar y mover la piedad es
   una sola instrucción condicionada al estado leído: si otra ofrenda
   de la misma cuenta se coló en medio, no se cobra y se pide repetir.

   GET  /api/altar                         → EstadoAltar
   POST /api/altar/ofrenda   { cantidad }   → { resultados, estado }  (cantidad 1 o 10)
   POST /api/altar/canjear   { id }         → { estado }
   POST /api/altar/equipar   { tipo, id }   → { estado }  (id null: quitar)
   ============================================================ */
import {
  ECOS_REPETIDO,
  OBJETO_POR_ID,
  PRECIO_DIEZ,
  PRECIO_ECOS,
  PRECIO_OFRENDA,
  objetoAlAzar,
  tirarRareza,
  type EstadoAltar,
  type Piedad,
  type ResultadoOfrenda,
  TIPOS_EQUIPABLES,
  type Equipado,
  type TipoEquipable,
} from "../../src/game/objetos";
import { ErrorApi } from "./cuentas";

/** Número al azar en [0, 1) con el generador criptográfico. */
function azar(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 2 ** 32;
}

interface FilaAltar {
  esquirlas: number;
  ecos: number;
  sin_epico: number;
  sin_legendario: number;
  icono: string | null;
  marco: string | null;
  dado: string | null;
  tarjeta: string | null;
  tablero: string | null;
  fichas: string | null;
}

async function filaDe(db: D1Database, yo: string): Promise<FilaAltar> {
  const f = await db
    .prepare("SELECT esquirlas, ecos, sin_epico, sin_legendario, icono, marco, dado, tarjeta, tablero, fichas FROM usuarios WHERE id = ?")
    .bind(yo)
    .first<FilaAltar>();
  if (!f) throw new ErrorApi(401, "Inicia sesión de nuevo.");
  return f;
}

/** Los emotes del Altar que tiene una cuenta. */
export async function emotesDe(db: D1Database, yo: string): Promise<string[]> {
  return (await objetosDe(db, yo)).filter((id) => OBJETO_POR_ID[id]?.tipo === "emote");
}

async function objetosDe(db: D1Database, yo: string): Promise<string[]> {
  const { results } = await db.prepare("SELECT objeto FROM objetos WHERE usuario_id = ? ORDER BY fecha").bind(yo).all<{ objeto: string }>();
  // Solo los que siguen en el catálogo.
  return results.map((r) => r.objeto).filter((id) => OBJETO_POR_ID[id]);
}

export async function estadoAltar(db: D1Database, yo: string): Promise<EstadoAltar> {
  const [f, objetos] = await Promise.all([filaDe(db, yo), objetosDe(db, yo)]);
  return {
    esquirlas: f.esquirlas ?? 0,
    ecos: f.ecos ?? 0,
    piedad: { sinEpico: f.sin_epico ?? 0, sinLegendario: f.sin_legendario ?? 0 },
    objetos,
    equipado: Object.fromEntries(TIPOS_EQUIPABLES.map((t) => [t, f[t] ?? null])) as Equipado,
  };
}


async function ofrendar(db: D1Database, yo: string, cantidad: 1 | 10): Promise<{ resultados: ResultadoOfrenda[]; estado: EstadoAltar }> {
  const precio = cantidad === 10 ? PRECIO_DIEZ : PRECIO_OFRENDA;
  const [f, tengo] = await Promise.all([filaDe(db, yo), objetosDe(db, yo)]);
  if ((f.esquirlas ?? 0) < precio) throw new ErrorApi(400, "No tienes suficientes Esquirlas.");

  const antes: Piedad = { sinEpico: f.sin_epico ?? 0, sinLegendario: f.sin_legendario ?? 0 };
  let piedad = antes;
  const mios = new Set(tengo);
  const resultados: ResultadoOfrenda[] = [];
  for (let i = 0; i < cantidad; i++) {
    const t = tirarRareza(piedad, azar);
    piedad = t.piedad;
    const objeto = objetoAlAzar(t.rareza, azar);
    const repetido = mios.has(objeto.id);
    mios.add(objeto.id);
    resultados.push({ objeto: objeto.id, rareza: t.rareza, repetido, ecos: repetido ? ECOS_REPETIDO[t.rareza] : 0 });
  }
  const ecos = resultados.reduce((s, r) => s + r.ecos, 0);

  // Cobra solo si nada cambió desde que se leyó (otra ofrenda simultánea usaría la misma piedad).
  const cobro = await db
    .prepare(
      `UPDATE usuarios SET esquirlas = esquirlas - ?1, ecos = ecos + ?2, sin_epico = ?3, sin_legendario = ?4
       WHERE id = ?5 AND esquirlas >= ?1 AND sin_epico = ?6 AND sin_legendario = ?7`,
    )
    .bind(precio, ecos, piedad.sinEpico, piedad.sinLegendario, yo, antes.sinEpico, antes.sinLegendario)
    .run();
  if (!cobro.meta.changes) throw new ErrorApi(409, "El Altar estaba ocupado con otra ofrenda. Intenta de nuevo.");

  const ahora = Date.now();
  await db.batch([
    ...resultados
      .filter((r) => !r.repetido)
      .map((r) => db.prepare("INSERT OR IGNORE INTO objetos (usuario_id, objeto, fecha) VALUES (?, ?, ?)").bind(yo, r.objeto, ahora)),
    ...resultados.map((r) =>
      db.prepare("INSERT INTO ofrendas (usuario_id, objeto, rareza, repetido, fecha) VALUES (?, ?, ?, ?, ?)").bind(yo, r.objeto, r.rareza, r.repetido ? 1 : 0, ahora),
    ),
  ]);
  return { resultados, estado: await estadoAltar(db, yo) };
}

async function canjear(db: D1Database, yo: string, id: string): Promise<EstadoAltar> {
  const o = OBJETO_POR_ID[id];
  if (!o) throw new ErrorApi(404, "Ese objeto no existe.");
  const precio = PRECIO_ECOS[o.rareza];
  const r = await db
    .prepare(
      `UPDATE usuarios SET ecos = ecos - ?1
       WHERE id = ?2 AND ecos >= ?1 AND NOT EXISTS (SELECT 1 FROM objetos WHERE usuario_id = ?2 AND objeto = ?3)`,
    )
    .bind(precio, yo, id)
    .run();
  if (!r.meta.changes) {
    const f = await filaDe(db, yo);
    if ((f.ecos ?? 0) < precio) throw new ErrorApi(400, "No tienes suficientes Ecos.");
    throw new ErrorApi(400, "Ya tienes ese objeto.");
  }
  await db.prepare("INSERT OR IGNORE INTO objetos (usuario_id, objeto, fecha) VALUES (?, ?, ?)").bind(yo, id, Date.now()).run();
  return estadoAltar(db, yo);
}

async function equipar(db: D1Database, yo: string, tipo: unknown, id: unknown): Promise<EstadoAltar> {
  if (!(TIPOS_EQUIPABLES as unknown[]).includes(tipo)) throw new ErrorApi(400, "Tipo de objeto no válido.");
  if (id !== null) {
    const o = typeof id === "string" ? OBJETO_POR_ID[id] : undefined;
    if (!o || o.tipo !== tipo) throw new ErrorApi(400, "Ese objeto no es de ese tipo.");
    const lo = await db.prepare("SELECT 1 AS x FROM objetos WHERE usuario_id = ? AND objeto = ?").bind(yo, o.id).first();
    if (!lo) throw new ErrorApi(403, "Todavía no tienes ese objeto.");
  }
  // La columna se llama igual que el tipo (y el tipo ya se comprobó contra la lista fija).
  await db.prepare(`UPDATE usuarios SET ${tipo as TipoEquipable} = ? WHERE id = ?`).bind(id, yo).run();
  return estadoAltar(db, yo);
}

export async function apiAltar(db: D1Database, yo: string, ruta: string, metodo: string, cuerpo: () => Promise<Record<string, unknown>>): Promise<unknown | null> {
  if (ruta === "/api/altar" && metodo === "GET") return estadoAltar(db, yo);

  if (ruta === "/api/altar/ofrenda" && metodo === "POST") {
    const n = (await cuerpo()).cantidad;
    if (n !== 1 && n !== 10) throw new ErrorApi(400, "Se ofrenda de a 1 o de a 10.");
    return ofrendar(db, yo, n);
  }

  if (ruta === "/api/altar/canjear" && metodo === "POST") {
    const id = (await cuerpo()).id;
    return { estado: await canjear(db, yo, typeof id === "string" ? id : "") };
  }

  if (ruta === "/api/altar/equipar" && metodo === "POST") {
    const d = await cuerpo();
    return { estado: await equipar(db, yo, d.tipo, d.id ?? null) };
  }

  return null;
}
