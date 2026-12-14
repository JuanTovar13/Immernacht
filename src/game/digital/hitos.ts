/* ============================================================
   Hitos de la pantalla final: lo que más destacó de cada jugador.
   Cada raza recibe un hito distinto (si se puede, uno en el que
   fue la mejor de la mesa).
   ============================================================ */
import { RAZAS, type RazaId } from "../types";
import type { Estadisticas, Partida } from "./engine";

export interface Hito {
  raza: RazaId;
  /** Título corto, del mundo del juego. */
  titulo: string;
  /** Lo que pasó, en palabras simples. */
  descripcion: string;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const promedio = (e: Estadisticas) => (e.tiradas ? e.sumaDados / e.tiradas : 0);

interface DefHito {
  id: string;
  titulo: string;
  /** Valor de la raza para este hito (más alto = más destacado). 0 o menos: no lo merece. */
  valor: (e: Estadisticas) => number;
  descripcion: (e: Estadisticas) => string;
  /** Solo se da a quien fue de verdad el primero de la mesa (su texto dice "la mejor"/"la peor"). */
  soloLider?: boolean;
}

/** En orden de importancia: si una raza destaca en varios, se queda con el primero. */
const HITOS: DefHito[] = [
  {
    id: "comidas",
    titulo: "Devorador de Almas",
    valor: (e) => e.comidas,
    descripcion: (e) => `Comió ${plural(e.comidas, "ficha rival", "fichas rivales")}.`,
  },
  {
    id: "caidas",
    titulo: "Carne de Sacrificio",
    valor: (e) => e.caidas,
    descripcion: (e) => `Le comieron ${plural(e.caidas, "ficha", "fichas")}.`,
  },
  {
    id: "pares",
    titulo: "Eco Gemelo",
    valor: (e) => e.pares,
    descripcion: (e) => `Sacó ${plural(e.pares, "par", "pares")} en los dados.`,
  },
  {
    id: "eventosContra",
    titulo: "Maldito del Portal",
    valor: (e) => e.eventosContra,
    descripcion: (e) => `Sufrió ${plural(e.eventosContra, "evento", "eventos")} del Portal en contra.`,
  },
  {
    id: "magia",
    titulo: "Hechicero Prohibido",
    valor: (e) => e.magia,
    descripcion: (e) => `Lo castigó la magia negra ${plural(e.magia, "vez", "veces")} (tres pares seguidos).`,
  },
  {
    id: "botin",
    titulo: "Cabeza con Precio",
    valor: (e) => e.botin,
    descripcion: (e) => `El Portal puso un botín sobre sus fichas ${plural(e.botin, "vez", "veces")}.`,
  },
  {
    id: "eventosFavor",
    titulo: "Elegido del Eclipse",
    valor: (e) => e.eventosFavor,
    descripcion: (e) => `Recibió ${plural(e.eventosFavor, "evento", "eventos")} del Portal a su favor.`,
  },
  {
    id: "resistencias",
    titulo: "Muralla Arcana",
    valor: (e) => e.resistencias,
    descripcion: (e) => `Resistió ${plural(e.resistencias, "ataque", "ataques")} protegido por la magia.`,
  },
  {
    id: "premios",
    titulo: "Cazarrecompensas",
    valor: (e) => e.premios,
    descripcion: (e) => `Avanzó ${plural(e.premios, "casilla", "casillas")} gracias a sus premios.`,
  },
  {
    id: "casillas",
    titulo: "Caminante Incansable",
    valor: (e) => e.casillas,
    descripcion: (e) => `Recorrió ${plural(e.casillas, "casilla", "casillas")} en total.`,
  },
  {
    id: "suerte",
    titulo: "Bendecido por las Runas",
    valor: (e) => (e.tiradas >= 5 ? promedio(e) : 0),
    descripcion: () => "Tuvo la mejor suerte con los dados.",
    soloLider: true,
  },
  {
    id: "sinMover",
    titulo: "Prisionero de la Noche",
    valor: (e) => e.sinMover,
    descripcion: (e) => `Se quedó sin poder mover en ${plural(e.sinMover, "tirada", "tiradas")}.`,
  },
  {
    id: "malaSuerte",
    titulo: "Olvidado por las Estrellas",
    // Menor promedio = más destacado (se invierte); solo con suficientes tiradas.
    valor: (e) => (e.tiradas >= 5 ? 13 - promedio(e) : 0),
    descripcion: () => "Tuvo la peor suerte con los dados.",
    soloLider: true,
  },
  {
    id: "tiradas",
    titulo: "Voluntad Inquebrantable",
    valor: (e) => e.tiradas,
    descripcion: (e) => `Lanzó los dados ${plural(e.tiradas, "vez", "veces")}.`,
  },
];

/**
 * Un hito por raza, en el orden de la mesa con el ganador primero.
 * Primero se reparten los hitos en los que alguien fue el mejor (sin empates con otro
 * que aún no tenga hito); a quien quede sin ninguno se le da el que más se le acerque.
 */
export function calcularHitos(p: Partida): Hito[] {
  const razas = p.jugadores.map((j) => j.raza);
  if (p.ganador) razas.sort((a, b) => (a === p.ganador ? -1 : b === p.ganador ? 1 : 0));
  const est = (r: RazaId): Estadisticas =>
    p.estadisticas?.[r] ?? { tiradas: 0, sumaDados: 0, pares: 0, comidas: 0, caidas: 0, casillas: 0, premios: 0, eventos: 0, eventosContra: 0, eventosFavor: 0, magia: 0, botin: 0, resistencias: 0, sinMover: 0, llegadas: 0 };

  const asignado = new Map<RazaId, DefHito>();
  const usados = new Set<string>();

  // 1) Hitos con un líder claro (o empatado solo con quien ya tiene hito).
  for (const h of HITOS) {
    const libres = razas.filter((r) => !asignado.has(r));
    if (!libres.length) break;
    const max = Math.max(...razas.map((r) => h.valor(est(r))));
    if (max <= 0) continue;
    const lideres = libres.filter((r) => h.valor(est(r)) === max);
    if (lideres.length !== 1) continue;
    asignado.set(lideres[0], h);
    usados.add(h.id);
  }

  // 2) Quien quedó sin hito: el que tenga más cerca del máximo de la mesa.
  for (const r of razas) {
    if (asignado.has(r)) continue;
    let mejor: { h: DefHito; puntaje: number } | null = null;
    for (const h of HITOS) {
      if (usados.has(h.id) || h.soloLider) continue;
      const v = h.valor(est(r));
      if (v <= 0) continue;
      const max = Math.max(...razas.map((x) => h.valor(est(x))));
      const puntaje = v / max;
      if (!mejor || puntaje > mejor.puntaje) mejor = { h, puntaje };
    }
    if (mejor) {
      asignado.set(r, mejor.h);
      usados.add(mejor.h.id);
    }
  }

  return razas.map((r) => {
    const h = asignado.get(r);
    if (h) {
      return { raza: r, titulo: h.titulo, descripcion: h.descripcion(est(r)) };
    }
    return r === p.ganador
      ? { raza: r, titulo: "Llave del Portal", descripcion: `Los ${RAZAS[r].nombre} llevaron sus cuatro fichas al Portal.` }
      : { raza: r, titulo: "Testigo del Eclipse", descripcion: "Resistió hasta el final de la noche." };
  });
}

/** Un hito listo para la pantalla final, con quién lo jugó. */
export interface HitoFinal extends Hito {
  /** Nombre del jugador (o de la raza, sin conexión). */
  nombre: string;
  foto: string | null;
  /** Borde y foto de perfil del Altar que lleva equipados (ids de objetos). */
  marco?: string | null;
  icono?: string | null;
  /** Cuenta del jugador (en línea, con sesión): permite enviarle una solicitud de amistad. */
  cuentaId: string | null;
}
