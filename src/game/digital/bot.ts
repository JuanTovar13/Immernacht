/* Jugador controlado por la máquina: elige la acción con mejor puntaje. */
import { RAZAS, type RazaId } from "../types";
import { AJUSTE_HABILIDADES } from "../habilidades";
import { distanciaCircular, idxSalida, loopIndex, REL_ENTRADA, REL_META_INI } from "./board";
import {
  activaDisponible,
  jugadorActual,
  objetivosHabilidad,
  casillaSegura,
  movimientosLegales,
  FORTALEZAS,
  puedeSacar,
  fortalezaEn,
  salidaBloqueada,
  VALOR_SALIDA,
  type Movimiento,
  type OpcionDado,
  type Partida,
} from "./engine";

export type AccionIA =
  | { tipo: "tirar" }
  | { tipo: "sacar" }
  | { tipo: "mover"; fichaId: string; opcion: OpcionDado }
  | { tipo: "habilidad"; fichaId: string; otraId?: string };

/** Cuántas fichas rivales podrían alcanzar la casilla idx (1..12 casillas detrás). */
function amenazas(p: Partida, raza: string, idx: number): number {
  let n = 0;
  for (const f of p.fichas) {
    if (f.raza === raza || f.rel === null || f.rel > REL_ENTRADA) continue;
    const i = loopIndex(f.raza, f.rel);
    const detras = (idx - i + 76) % 76;
    if (detras >= 1 && detras <= 12) n++;
  }
  return n;
}

/** ¿Mover la ficha a idx forma una fortaleza (otra ficha propia ya está ahí)? */
function formaFortaleza(p: Partida, raza: RazaId, idx: number, fichaId: string): boolean {
  if (!FORTALEZAS.activo) return false;
  // En la Salida de otra raza no se forma fortaleza.
  if ((Object.keys(RAZAS) as RazaId[]).some((r) => r !== raza && idxSalida(r) === idx)) return false;
  return p.fichas.some((o) => o.id !== fichaId && o.raza === raza && o.rel !== null && o.rel <= REL_ENTRADA && loopIndex(raza, o.rel) === idx);
}

function puntuar(p: Partida, m: Movimiento): number {
  const raza = jugadorActual(p).raza;
  const f = p.fichas.find((x) => x.id === m.fichaId)!;
  let s = m.valor * 0.6 + m.capturas * 60;
  if (m.destino >= REL_META_INI) {
    s += 40 + (m.destino - REL_META_INI) * 3;
  } else {
    const idx = loopIndex(raza, m.destino);
    if (casillaSegura(p, idx)) s += 12;
    else if (formaFortaleza(p, raza, idx, m.fichaId)) {
      // Una fortaleza no se puede comer y frena a los rivales que vienen detrás.
      s += 12 + amenazas(p, raza, idx) * 4;
    } else s -= amenazas(p, raza, idx) * 7;
  }
  if (f.rel !== null && f.rel <= REL_ENTRADA) {
    const origen = loopIndex(raza, f.rel);
    const fort = fortalezaEn(p, origen);
    // Abandonarla deja sola a la otra ficha (con Murallas de Granito, si ya aguantó un turno, la fortaleza sigue en pie).
    const sigue = fort && !fort.sola && jugadorActual(p).habilidad === "murallas-de-granito" && fort.turnos < AJUSTE_HABILIDADES.turnosFortalezaEnana;
    if (fort && !sigue) s -= amenazas(p, raza, origen) * 6;
    else if (!casillaSegura(p, origen)) s += amenazas(p, raza, origen) * 6;
    // acercarse al final pesa un poco más
    s += f.rel * 0.05;
    // Con la Salida llena y un 5 guardado: primero despejar la Salida con el otro dado.
    if (salidaBloqueada(p) && origen === idxSalida(raza) && m.opcion !== "suma" && m.opcion !== "bono" && m.opcion !== "extra") {
      const orig = p.dadosOriginales!;
      if (orig[m.opcion] !== VALOR_SALIDA) s += 35;
    }
  }
  // No gastar el 5 moviendo si todavía hay fichas en la base.
  if (typeof m.opcion === "number" && p.dadosOriginales?.[m.opcion] === VALOR_SALIDA && p.fichas.some((x) => x.raza === raza && x.rel === null)) {
    s -= 15;
  }
  return s + Math.random() * 2;
}

/** Guadaña Espectral: avance mínimo de la ficha rival para gastarla en ella (ajustable en las simulaciones). */
export const AJUSTE_BOT = { guadanaMinimo: 24 };

/** Lo avanzada que está una ficha del recorrido (para comparar valores). */
const avance = (p: Partida, id: string) => p.fichas.find((f) => f.id === id)?.rel ?? 0;

/** Fichas propias del recorrido que algún rival podría comer ahora (fuera de casillas seguras). */
function enPeligro(p: Partida, raza: RazaId, centro: number, alcance: number): number {
  let n = 0;
  for (const f of p.fichas) {
    if (f.raza !== raza || f.rel === null || f.rel > REL_ENTRADA || f.escudo) continue;
    const idx = loopIndex(raza, f.rel);
    if (distanciaCircular(idx, centro) > alcance || casillaSegura(p, idx)) continue;
    if (amenazas(p, raza, idx) > 0) n += 1 + f.rel / 40;
  }
  return n;
}

/**
 * ¿Le conviene usar su activa antes de tirar? Devuelve la acción o null.
 * Criterio sencillo por habilidad: proteger lo amenazado, frenar o segar al que más avanzó,
 * y túneles que ganan bastante terreno.
 */
function elegirHabilidad(p: Partida): AccionIA | null {
  const id = activaDisponible(p);
  if (!id) return null;
  const raza = jugadorActual(p).raza;
  const validos = objetivosHabilidad(p).filter((o) => o.valido).map((o) => o.fichaId);
  if (!validos.length) return null;
  switch (id) {
    case "formacion-de-escudos": {
      let mejor: string | null = null;
      let puntaje = 0;
      for (const fid of validos) {
        const f = p.fichas.find((x) => x.id === fid)!;
        const v = enPeligro(p, raza, loopIndex(raza, f.rel!), 3);
        if (v > puntaje) [mejor, puntaje] = [fid, v];
      }
      return mejor && puntaje >= 1.5 ? { tipo: "habilidad", fichaId: mejor } : null;
    }
    case "raices-atrapantes": {
      // La ficha rival más avanzada a su alcance (cuanto más cerca de la meta, más duele frenarla).
      const fid = validos.sort((a, b) => avance(p, b) - avance(p, a))[0];
      return avance(p, fid) >= 20 ? { tipo: "habilidad", fichaId: fid } : null;
    }
    case "tunel": {
      let mejor: { a: string; b: string; v: number } | null = null;
      for (const a of validos) {
        const fa = p.fichas.find((x) => x.id === a)!;
        for (const o of objetivosHabilidad(p, a)) {
          if (!o.valido) continue;
          const fb = p.fichas.find((x) => x.id === o.fichaId)!;
          // Lo que gana la ficha propia y, si la otra es rival, lo que pierde ella.
          const idxA = loopIndex(fa.raza, fa.rel!);
          const idxB = loopIndex(fb.raza, fb.rel!);
          const ganaA = ((idxB - idxA + 76) % 76 + 38) % 76 - 38;
          // Entre fichas propias no se gana nada; con una rival, ella pierde lo que gana la propia.
          let v = fb.raza === raza ? 0 : ganaA * 1.7;
          // Salir de una casilla amenazada a una segura también cuenta.
          if (casillaSegura(p, idxB) && !casillaSegura(p, idxA) && amenazas(p, raza, idxA) > 0) v += 4;
          if (!mejor || v > mejor.v) mejor = { a, b: o.fichaId, v };
        }
      }
      return mejor && mejor.v >= 6 ? { tipo: "habilidad", fichaId: mejor.a, otraId: mejor.b } : null;
    }
    case "guadana-espectral": {
      let mejor: { a: string; b: string; v: number } | null = null;
      for (const a of validos) {
        for (const o of objetivosHabilidad(p, a)) {
          if (!o.valido) continue;
          const v = avance(p, o.fichaId);
          if (!mejor || v > mejor.v) mejor = { a, b: o.fichaId, v };
        }
      }
      // Sin premio, solo vale la pena contra una ficha que ya avanzó bastante.
      return mejor && mejor.v >= AJUSTE_BOT.guadanaMinimo ? { tipo: "habilidad", fichaId: mejor.a, otraId: mejor.b } : null;
    }
    default:
      return null;
  }
}

export function elegirAccion(p: Partida): AccionIA | null {
  if (p.fase === "tirar") return elegirHabilidad(p) ?? { tipo: "tirar" };
  if (p.fase !== "mover" && p.fase !== "bono") return null;
  const movs = movimientosLegales(p);
  let mejor: AccionIA | null = null;
  let mejorPuntaje = -Infinity;
  if (puedeSacar(p)) {
    mejor = { tipo: "sacar" };
    mejorPuntaje = 45;
  }
  for (const m of movs) {
    const s = puntuar(p, m);
    if (s > mejorPuntaje) {
      mejorPuntaje = s;
      mejor = { tipo: "mover", fichaId: m.fichaId, opcion: m.opcion };
    }
  }
  return mejor;
}
