/* ============================================================
   Logros, Esquirlas Lunares y castigo por abandonos (D1).

   Todo se calcula aquí: la app solo muestra lo que el servidor dice.
   Los logros que salen de lo guardado (partidas, victorias, amigos,
   grupos…) se revisan cada vez que el jugador mira sus logros o
   termina una partida, así que también cuentan las partidas de antes.

   GET  /api/logros               → EstadoLogros
   POST /api/logros/vitrina       { ids }  → { vitrina }
   POST /api/logros/vistos                 → { ok }
   ============================================================ */
import {
  ABANDONOS_CASTIGO,
  BONO_DIARIO,
  DURACION_CASTIGO,
  ESQUIRLAS_DIFICULTAD,
  LOGROS,
  LOGRO_POR_ID,
  MAX_VITRINA,
  PAGO_PARTIDA,
  PAGO_VICTORIA,
  PARTIDAS_PAGADAS_DIA,
  VENTANA_ABANDONOS,
  contadoresDePartida,
  diaDe,
  esquirlasNivel,
  hazanasDePartida,
  marcasDePartida,
  nivelPara,
  type EstadoLogros,
  type LogroGanado,
  type LogroMostrado,
  type Recompensa,
} from "../../src/game/logros";
import { ORDEN_RAZAS, type RazaId } from "../../src/game/types";
import type { Partida } from "../../src/game/digital/engine";

/** Solo las partidas con al menos dos personas, y sin las que abandonó. */
const VALIDA = "pt.humanos >= 2 AND pa.abandono = 0";

interface Revision {
  progreso: Record<string, number>;
  /** Nivel que le corresponde a cada logro según lo guardado (los de una vez: 1). */
  objetivo: Record<string, number>;
}

/** Lo que dicen los datos guardados de la cuenta. */
async function revisar(db: D1Database, uid: string): Promise<Revision> {
  const [total, porRaza, contadores, fav, amigos, concilio, rivales, podio] = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT COUNT(*) AS partidas, COALESCE(SUM(pa.gano), 0) AS victorias FROM participantes pa JOIN partidas pt ON pt.id = pa.partida_id WHERE pa.usuario_id = ?1 AND ${VALIDA}`).bind(uid),
    db.prepare(`SELECT pa.raza AS raza, COUNT(*) AS n, COALESCE(SUM(pa.gano), 0) AS v FROM participantes pa JOIN partidas pt ON pt.id = pa.partida_id WHERE pa.usuario_id = ?1 AND ${VALIDA} GROUP BY pa.raza`).bind(uid),
    db.prepare("SELECT clave, valor FROM contadores WHERE usuario_id = ?").bind(uid),
    db.prepare("SELECT raza FROM usuarios WHERE id = ?").bind(uid),
    db.prepare("SELECT COUNT(*) AS n FROM amistades WHERE a = ?").bind(uid),
    // El grupo más grande que creó.
    db.prepare("SELECT COALESCE(MAX((SELECT COUNT(*) FROM miembros m WHERE m.grupo_id = g.id)), 0) AS n FROM grupos g WHERE g.creador = ?").bind(uid),
    // Partidas válidas con cada amigo; la más alta.
    db
      .prepare(
        `SELECT COALESCE(MAX(n), 0) AS n FROM (
           SELECT o.usuario_id, COUNT(*) AS n
           FROM participantes pa
           JOIN partidas pt ON pt.id = pa.partida_id
           JOIN participantes o ON o.partida_id = pa.partida_id AND o.usuario_id <> pa.usuario_id
           WHERE pa.usuario_id = ?1 AND ${VALIDA} AND o.usuario_id IN (SELECT b FROM amistades WHERE a = ?1)
           GROUP BY o.usuario_id)`,
      )
      .bind(uid),
    // Victorias de cada miembro en el podio de cada grupo (de 3 o más) del jugador.
    db
      .prepare(
        `WITH g AS (SELECT grupo_id FROM miembros m0 WHERE m0.usuario_id = ?1 AND (SELECT COUNT(*) FROM miembros x WHERE x.grupo_id = m0.grupo_id) >= 3)
         SELECT m.grupo_id AS grupo, m.usuario_id AS usuario,
                (SELECT COALESCE(SUM(pa.gano), 0) FROM participantes pa
                 WHERE pa.usuario_id = m.usuario_id AND pa.partida_id IN (
                   SELECT partida_id FROM participantes WHERE usuario_id IN (SELECT usuario_id FROM miembros WHERE grupo_id = m.grupo_id)
                   GROUP BY partida_id HAVING COUNT(*) >= 2)) AS v
         FROM miembros m WHERE m.grupo_id IN (SELECT grupo_id FROM g)`,
      )
      .bind(uid),
  ]);

  const t = (total.results[0] ?? {}) as { partidas?: number; victorias?: number };
  const partidas = Number(t.partidas ?? 0);
  const victorias = Number(t.victorias ?? 0);
  const razas = porRaza.results as { raza: string; n: number; v: number }[];
  const cont = Object.fromEntries((contadores.results as { clave: string; valor: number }[]).map((c) => [c.clave, c.valor]));
  const favorita = (fav.results[0] as { raza: string | null } | undefined)?.raza ?? null;
  const victoriasCon = (r: RazaId) => Number(razas.find((x) => x.raza === r)?.v ?? 0);

  // Primero del podio: en algún grupo, con al menos una victoria y más que cualquier otro.
  const filas = podio.results as { grupo: string; usuario: string; v: number }[];
  const primero = [...new Set(filas.map((f) => f.grupo))].some((g) => {
    const delGrupo = filas.filter((f) => f.grupo === g);
    const mias = Number(delGrupo.find((f) => f.usuario === uid)?.v ?? 0);
    return mias > 0 && delGrupo.every((f) => f.usuario === uid || Number(f.v) < mias);
  });

  const progreso: Record<string, number> = {
    veterano: partidas,
    senor: victorias,
    devorador: cont.comidas ?? 0,
    alma: cont.caidas ?? 0,
    cazador: cont.botines ?? 0,
    cuatro: ORDEN_RAZAS.filter((r) => victoriasCon(r) > 0).length,
    fiel: favorita ? Number(razas.find((x) => x.raza === favorita)?.n ?? 0) : 0,
    companeros: Number((amigos.results[0] as { n: number }).n),
    rivales: Number((rivales.results[0] as { n: number }).n),
    "primer-paso": partidas,
    victoria: victorias,
    concilio: Number((concilio.results[0] as { n: number }).n),
    // Mejor marca en una sola partida.
    masacre: cont["mejor:masacre"] ?? 0,
    favorito: cont["mejor:favorito"] ?? 0,
    serpiente: cont["mejor:serpiente"] ?? 0,
  };
  for (const r of ORDEN_RAZAS) progreso[`campeon-${r}`] = victoriasCon(r);

  const una = (cumple: boolean) => (cumple ? 1 : 0);
  const objetivo: Record<string, number> = {
    "primer-paso": una(partidas >= 1),
    victoria: una(victorias >= 1),
    alma: una(progreso.alma >= 100),
    cuatro: una(progreso.cuatro >= 4),
    fiel: una(progreso.fiel >= 20),
    companeros: una(progreso.companeros >= 1),
    concilio: una(progreso.concilio >= 4),
    rivales: una(progreso.rivales >= 10),
    podio: una(primero),
  };
  for (const l of LOGROS) if (l.base !== undefined) objetivo[l.id] = nivelPara(l.base, progreso[l.id] ?? 0);
  return { progreso, objetivo };
}

async function logrosDe(db: D1Database, uid: string): Promise<LogroGanado[]> {
  const { results } = await db.prepare("SELECT logro, nivel, fecha, visto FROM logros WHERE usuario_id = ?").bind(uid).all<{ logro: string; nivel: number; fecha: number; visto: number }>();
  return results.filter((r) => LOGRO_POR_ID[r.logro]).map((r) => ({ id: r.logro, nivel: r.nivel, fecha: r.fecha, visto: !!r.visto }));
}

/** Esquirlas por pasar del nivel `de` al `a`. */
function esquirlasPor(id: string, de: number, a: number): number {
  const l = LOGRO_POR_ID[id];
  if (l.base === undefined) return de < 1 && a >= 1 ? ESQUIRLAS_DIFICULTAD[l.dificultad ?? "facil"] : 0;
  let s = 0;
  for (let n = de + 1; n <= a; n++) s += esquirlasNivel(n);
  return s;
}

/**
 * Da los logros (y niveles) que falten, con sus esquirlas. `hazanas`: logros de una
 * vez conseguidos en la partida que acaba de terminar.
 */
async function otorgar(db: D1Database, uid: string, hazanas: string[] = []): Promise<{ nuevos: (LogroMostrado & { esquirlas: number })[]; progreso: Record<string, number> }> {
  const [{ progreso, objetivo }, actuales] = await Promise.all([revisar(db, uid), logrosDe(db, uid)]);
  for (const h of hazanas) if (LOGRO_POR_ID[h]) objetivo[h] = Math.max(objetivo[h] ?? 0, 1);
  const tengo = Object.fromEntries(actuales.map((l) => [l.id, l.nivel]));
  const nuevos: (LogroMostrado & { esquirlas: number })[] = [];
  const stmts: D1PreparedStatement[] = [];
  const ahora = Date.now();
  for (const [id, nivel] of Object.entries(objetivo)) {
    const previo = tengo[id] ?? 0;
    if (nivel <= previo) continue;
    const esquirlas = esquirlasPor(id, previo, nivel);
    nuevos.push({ id, nivel, esquirlas });
    // Las esquirlas solo se suman si nadie lo subió de nivel mientras tanto (dos revisiones a la vez).
    stmts.push(
      db
        .prepare("UPDATE usuarios SET esquirlas = esquirlas + ?1 WHERE id = ?2 AND COALESCE((SELECT nivel FROM logros WHERE usuario_id = ?2 AND logro = ?3), 0) = ?4")
        .bind(esquirlas, uid, id, previo),
      db
        .prepare(
          `INSERT INTO logros (usuario_id, logro, nivel, fecha, visto) VALUES (?1, ?2, ?3, ?4, 0)
           ON CONFLICT(usuario_id, logro) DO UPDATE SET nivel = excluded.nivel, fecha = excluded.fecha, visto = 0 WHERE logros.nivel < excluded.nivel`,
        )
        .bind(uid, id, nivel, ahora),
    );
  }
  if (stmts.length) await db.batch(stmts);
  return { nuevos, progreso };
}

async function esquirlasDe(db: D1Database, uid: string): Promise<number> {
  return (await db.prepare("SELECT esquirlas FROM usuarios WHERE id = ?").bind(uid).first<{ esquirlas: number }>())?.esquirlas ?? 0;
}

function leerVitrina(texto: string | null, tengo: Map<string, number>): LogroMostrado[] {
  let ids: unknown = [];
  try {
    ids = JSON.parse(texto ?? "[]");
  } catch {
    /* vacía */
  }
  return (Array.isArray(ids) ? ids : [])
    .filter((id): id is string => typeof id === "string" && tengo.has(id))
    .slice(0, MAX_VITRINA)
    .map((id) => ({ id, nivel: tengo.get(id)! }));
}

/** Vitrina y número de logros de un perfil público. */
export async function vitrinaDe(db: D1Database, uid: string): Promise<{ vitrina: LogroMostrado[]; logros: number }> {
  const [fila, logros] = await Promise.all([db.prepare("SELECT vitrina FROM usuarios WHERE id = ?").bind(uid).first<{ vitrina: string | null }>(), logrosDe(db, uid)]);
  const tengo = new Map(logros.map((l) => [l.id, l.nivel]));
  return { vitrina: leerVitrina(fila?.vitrina ?? null, tengo), logros: logros.length };
}

/**
 * Premia a una cuenta por una partida válida terminada (que no abandonó):
 * contadores, pago del día y logros. Devuelve lo que ganó.
 */
export async function recompensarPartida(db: D1Database, uid: string, p: Partida, raza: RazaId, extras: string[]): Promise<Recompensa> {
  const c = contadoresDePartida(p, raza);
  const sumar = Object.entries({ comidas: c.comidas, caidas: c.caidas, botines: c.botines }).filter(([, v]) => v > 0);
  const detalle: Recompensa["detalle"] = [];

  // Pago del día: la primera partida trae un premio y las primeras PARTIDAS_PAGADAS_DIA pagan algo.
  const fila = await db.prepare("SELECT dia_pago, pagadas_dia FROM usuarios WHERE id = ?").bind(uid).first<{ dia_pago: string | null; pagadas_dia: number }>();
  if (!fila) return { total: 0, detalle: [], logros: [] };
  const hoy = diaDe(Date.now());
  const pagadas = fila.dia_pago === hoy ? fila.pagadas_dia : 0;
  let pago = 0;
  if (pagadas === 0) {
    pago += BONO_DIARIO;
    detalle.push({ motivo: "Primera partida del día", cantidad: BONO_DIARIO });
  }
  if (pagadas < PARTIDAS_PAGADAS_DIA) {
    const gano = p.ganador === raza;
    pago += gano ? PAGO_VICTORIA : PAGO_PARTIDA;
    detalle.push({ motivo: gano ? "Victoria" : "Partida terminada", cantidad: gano ? PAGO_VICTORIA : PAGO_PARTIDA });
  }

  await db.batch([
    ...sumar.map(([clave, v]) =>
      db.prepare("INSERT INTO contadores (usuario_id, clave, valor) VALUES (?1, ?2, ?3) ON CONFLICT(usuario_id, clave) DO UPDATE SET valor = valor + excluded.valor").bind(uid, clave, v),
    ),
    db.prepare("UPDATE usuarios SET esquirlas = esquirlas + ?1, dia_pago = ?2, pagadas_dia = ?3 WHERE id = ?4").bind(pago, hoy, pagadas + 1, uid),
    ...Object.entries(marcasDePartida(p, raza))
      .filter(([, v]) => v > 0)
      .map(([id, v]) =>
        db.prepare("INSERT INTO contadores (usuario_id, clave, valor) VALUES (?1, ?2, ?3) ON CONFLICT(usuario_id, clave) DO UPDATE SET valor = MAX(valor, excluded.valor)").bind(uid, `mejor:${id}`, v),
      ),
  ]);

  const { nuevos } = await otorgar(db, uid, [...hazanasDePartida(p, raza), ...extras]);
  for (const n of nuevos) {
    const l = LOGRO_POR_ID[n.id];
    detalle.push({ motivo: l.base !== undefined ? `${l.nombre} · nivel ${n.nivel}` : l.nombre, cantidad: n.esquirlas });
  }
  return { total: await esquirlasDe(db, uid), detalle, logros: nuevos.map(({ id, nivel }) => ({ id, nivel })) };
}

/* ---------------- Abandonos ---------------- */

/** Anota un abandono; con ABANDONOS_CASTIGO dentro de la ventana, castiga. */
export async function registrarAbandono(db: D1Database, quienes: string[]): Promise<void> {
  const ahora = Date.now();
  await db.batch([
    db.prepare("DELETE FROM abandonos WHERE momento < ?").bind(ahora - VENTANA_ABANDONOS),
    ...quienes.map((q) => db.prepare("INSERT INTO abandonos (quien, momento) VALUES (?, ?)").bind(q, ahora)),
  ]);
  for (const q of quienes) {
    const n = (await db.prepare("SELECT COUNT(*) AS n FROM abandonos WHERE quien = ? AND momento >= ?").bind(q, ahora - VENTANA_ABANDONOS).first<{ n: number }>())?.n ?? 0;
    if (n >= ABANDONOS_CASTIGO) {
      await db.batch([
        db.prepare("INSERT INTO castigos (quien, hasta) VALUES (?1, ?2) ON CONFLICT(quien) DO UPDATE SET hasta = excluded.hasta").bind(q, ahora + DURACION_CASTIGO),
        // Cumplido el castigo, se empieza a contar de cero.
        db.prepare("DELETE FROM abandonos WHERE quien = ?").bind(q),
      ]);
    }
  }
}

/** Hasta cuándo no puede entrar a salas (o null si no está castigado). */
export async function castigoDe(db: D1Database, quienes: string[]): Promise<number | null> {
  if (!quienes.length) return null;
  const f = await db
    .prepare(`SELECT MAX(hasta) AS hasta FROM castigos WHERE quien IN (${quienes.map(() => "?").join(",")})`)
    .bind(...quienes)
    .first<{ hasta: number | null }>();
  return f?.hasta && f.hasta > Date.now() ? f.hasta : null;
}

/* ---------------- API ---------------- */

export async function apiLogros(db: D1Database, yo: string, ruta: string, metodo: string, cuerpo: () => Promise<Record<string, unknown>>): Promise<unknown | null> {
  if (ruta === "/api/logros" && metodo === "GET") {
    const { progreso } = await otorgar(db, yo);
    const [logros, fila] = await Promise.all([logrosDe(db, yo), db.prepare("SELECT esquirlas, vitrina FROM usuarios WHERE id = ?").bind(yo).first<{ esquirlas: number; vitrina: string | null }>()]);
    const tengo = new Map(logros.map((l) => [l.id, l.nivel]));
    return {
      esquirlas: fila?.esquirlas ?? 0,
      logros,
      progreso,
      vitrina: leerVitrina(fila?.vitrina ?? null, tengo).map((l) => l.id),
    } satisfies EstadoLogros;
  }

  if (ruta === "/api/logros/vitrina" && metodo === "POST") {
    const d = await cuerpo();
    const pedidos = Array.isArray(d.ids) ? d.ids.filter((x): x is string => typeof x === "string") : [];
    const tengo = new Map((await logrosDe(db, yo)).map((l) => [l.id, l.nivel]));
    const ids = [...new Set(pedidos)].filter((id) => tengo.has(id)).slice(0, MAX_VITRINA);
    await db.prepare("UPDATE usuarios SET vitrina = ? WHERE id = ?").bind(JSON.stringify(ids), yo).run();
    return { vitrina: ids };
  }

  if (ruta === "/api/logros/vistos" && metodo === "POST") {
    await db.prepare("UPDATE logros SET visto = 1 WHERE usuario_id = ? AND visto = 0").bind(yo).run();
    return { ok: true };
  }

  return null;
}
