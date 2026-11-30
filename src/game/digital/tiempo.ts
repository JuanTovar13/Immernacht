import type { Partida } from "./engine";

/** Tiempo para lanzar los dados, o para la primera jugada tras lanzarlos (también tras sacar pares). */
export const TIEMPO_JUGADA = 30_000;
/** Tiempo para seguir moviendo dentro del mismo turno (el otro dado, un premio). */
export const TIEMPO_SIGUIENTE = 10_000;

/**
 * Cuánto tiene un jugador para su próxima jugada antes de que un bot la haga por él,
 * o null si no hay nada que esperar (evento, fin de partida).
 */
export function tiempoDeJugada(p: Partida): number | null {
  if (p.fase === "tirar") return TIEMPO_JUGADA;
  if (p.fase === "mover") return p.usados.some(Boolean) ? TIEMPO_SIGUIENTE : TIEMPO_JUGADA;
  if (p.fase === "bono") return TIEMPO_SIGUIENTE;
  return null;
}
