import type { RazaId } from "./types";

/*
 * Habilidades de las razas. Cada raza tiene una pasiva y una activa, y cada jugador
 * elige solo una de las dos para la partida (así cada rival tiene una sola habilidad que leer).
 * Las reglas están en el motor (src/game/digital/engine.ts).
 */

export type HabilidadId =
  | "paso-firme"
  | "formacion-de-escudos"
  | "agilidad-elfica"
  | "raices-atrapantes"
  | "murallas-de-granito"
  | "tunel"
  | "regreso-de-la-tumba"
  | "guadana-espectral";

export interface HabilidadDef {
  id: HabilidadId;
  raza: RazaId;
  tipo: "pasiva" | "activa";
  nombre: string;
  /** Qué hace, punto por punto (sin lore): se muestra como lista. */
  efecto: string[];
  /** Activas: cuántas fichas hay que elegir (1, o 2: la propia y el objetivo). */
  pasos?: 1 | 2;
}

/**
 * Etiqueta del equilibrio vigente: se guarda con cada partida en línea para separar las
 * estadísticas de antes y después de un ajuste. Cámbiala cada vez que cambien los valores.
 */
export const VERSION_EQUILIBRIO = "2026-12-playtest-4";

/**
 * Valores ajustables (para las simulaciones de equilibrio): enfriamientos, alcances y duraciones.
 * Es un objeto para poder probar variantes sin tocar el resto del código.
 */
export const AJUSTE_HABILIDADES = {
  enfriamiento: { "formacion-de-escudos": 5, "raices-atrapantes": 6, tunel: 5, "guadana-espectral": 5 } as Record<string, number>,
  /**
   * Paso Firme, dos versiones:
   * - "casillas": si algún dado sacó `pasoFirmeHasta` o menos, al terminar de mover esa tirada la
   *   última ficha movida con los dados avanza `pasoFirmeCasillas` más (sin meter la ficha al carril final).
   * - "dadoExtra": cada tirada suma un dado extra de 1 a `dadoExtraMax` que solo mueve fichas del
   *   recorrido. Probada tras el primer playtest: en simulación ganaba el 68 % (con 1 a 3).
   */
  pasoFirmeModo: "casillas" as "casillas" | "dadoExtra",
  pasoFirmeHasta: 2,
  pasoFirmeCasillas: 2,
  dadoExtraMax: 3,
  /** Agilidad Élfica: turnos que quedan atrapadas por Derrumbes y Cadenas (0 = nunca). */
  agilidadAtrapada: 1,
  /** Formación de Escudos: casillas alrededor de la ficha elegida cuyas fichas propias también reciben escudo. */
  alcanceFormacion: 3,
  /** Raíces Atrapantes: distancia máxima a una ficha propia. */
  alcanceRaices: 6,
  /** Raíces Atrapantes: turnos de su dueño que la ficha queda atrapada. */
  turnosRaices: 2,
  /** Túnel: distancia máxima entre las dos fichas. */
  alcanceTunel: 5,
  /** Túnel: turnos que queda ralentizada la raza de la ficha rival intercambiada. */
  turnosRalentizaTunel: 0,
  /** Guadaña Espectral: casillas por delante de la ficha propia. */
  alcanceGuadana: 6,
  /** Guadaña Espectral: ¿la ficha que siega queda con escudo hasta su próximo turno? */
  guadanaEscudo: true,
  /** Murallas de Granito: turnos que dura una fortaleza enana. */
  turnosFortalezaEnana: 3,
  /** Regreso de la Tumba: turnos propios que hay que esperar para que vuelva a funcionar (0 = siempre funciona). */
  esperaTumba: 0,
  /** Agilidad Élfica: al atravesar una muralla o fortaleza, turnos de su dueño que la ficha no se mueve (invisible). */
  turnosInvisible: 1,
};

function textoPasoFirme(): string[] {
  const a = AJUSTE_HABILIDADES;
  if (a.pasoFirmeModo === "dadoExtra")
    return [`Además de tus 2 dados, lanzas un dado extra de 1 a ${a.dadoExtraMax}.`, "Solo sirve para avanzar una ficha que ya está en el recorrido."];
  const caras = a.pasoFirmeHasta === 1 ? "1" : a.pasoFirmeHasta === 2 ? "1 o 2" : `${a.pasoFirmeHasta} o menos`;
  return [`Si algún dado sacó ${caras}, al terminar de mover tu última ficha avanza ${a.pasoFirmeCasillas === 1 ? "1 casilla" : `${a.pasoFirmeCasillas} casillas`} más.`];
}

export const HABILIDADES: Record<HabilidadId, HabilidadDef> = {
  "paso-firme": {
    id: "paso-firme",
    raza: "humanos",
    tipo: "pasiva",
    nombre: "Paso Firme",
    efecto: textoPasoFirme(),
  },
  "formacion-de-escudos": {
    id: "formacion-de-escudos",
    raza: "humanos",
    tipo: "activa",
    nombre: "Formación de Escudos",
    efecto: ["Eliges una ficha tuya.", "Ella y tus fichas a 3 casillas o menos quedan con escudo hasta tu próximo turno."],
    pasos: 1,
  },
  "agilidad-elfica": {
    id: "agilidad-elfica",
    raza: "elfos",
    tipo: "pasiva",
    nombre: "Agilidad Élfica",
    efecto: [
      "Tus fichas atraviesan murallas y fortalezas rivales.",
      "Al hacerlo, saltan hasta el Refugio o la Salida más cercana por delante.",
      "Quedan con escudo hasta tu próximo turno.",
      "Los Derrumbes y Cadenas solo las atrapan 1 turno.",
    ],
  },
  "raices-atrapantes": {
    id: "raices-atrapantes",
    raza: "elfos",
    tipo: "activa",
    nombre: "Raíces Atrapantes",
    efecto: ["Eliges una ficha tuya y una ficha rival a 6 casillas o menos de ella.", "La rival queda atrapada durante 2 turnos de su dueño."],
    pasos: 1,
  },
  "murallas-de-granito": {
    id: "murallas-de-granito",
    raza: "enanos",
    tipo: "pasiva",
    nombre: "Murallas de Granito",
    efecto: [
      "Tus fortalezas duran 3 turnos en lugar de 1.",
      "Siguen protegiendo durante la Luna Sangrienta.",
      "Si ya aguantaron un turno, una ficha puede salir y la otra la sostiene sola.",
    ],
  },
  tunel: {
    id: "tunel",
    raza: "enanos",
    tipo: "activa",
    nombre: "Túnel",
    efecto: ["Una ficha tuya cambia de lugar con otra ficha, tuya o rival, a 5 casillas o menos.", "Ninguna puede pasarse de su carril."],
    pasos: 2,
  },
  "regreso-de-la-tumba": {
    id: "regreso-de-la-tumba",
    raza: "nomuertos",
    tipo: "pasiva",
    nombre: "Regreso de la Tumba",
    efecto: ["Cuando te comen una ficha, vuelve a tu Salida en lugar de a la base.", "Si la Salida está llena, va a la base."],
  },
  "guadana-espectral": {
    id: "guadana-espectral",
    raza: "nomuertos",
    tipo: "activa",
    nombre: "Guadaña Espectral",
    efecto: [
      "Una ficha tuya come a una ficha rival a 6 casillas o menos por delante.",
      "Funciona aunque la rival esté en un Refugio.",
      "Tu ficha ocupa su lugar, sin ganar premio.",
      "Queda con escudo hasta tu próximo turno.",
    ],
    pasos: 2,
  },
};

/** Los turnos de espera de una habilidad (su CD), si tiene: el de la activa, o el de Regreso de la Tumba. */
export function cdDe(id: HabilidadId): number | undefined {
  const h = HABILIDADES[id];
  if (h.tipo === "activa") return AJUSTE_HABILIDADES.enfriamiento[h.id];
  if (id === "regreso-de-la-tumba") return AJUSTE_HABILIDADES.esperaTumba;
  return undefined;
}

/** "Pasiva", "Activa · CD 7"…: la línea de tipo bajo el nombre de una habilidad. */
export function etiquetaTipo(id: HabilidadId): string {
  const cd = cdDe(id);
  return (HABILIDADES[id].tipo === "pasiva" ? "Pasiva" : "Activa") + (cd ? ` · CD ${cd}` : "");
}

/** La pasiva y la activa de cada raza. */
export function habilidadesDe(raza: RazaId): { pasiva: HabilidadDef; activa: HabilidadDef } {
  const de = Object.values(HABILIDADES).filter((h) => h.raza === raza);
  return { pasiva: de.find((h) => h.tipo === "pasiva")!, activa: de.find((h) => h.tipo === "activa")! };
}

/** ¿Es una habilidad válida para esa raza? (para lo que llega de fuera: la sala en línea, el perfil). */
export function habilidadValida(raza: RazaId, id: unknown): id is HabilidadId {
  return typeof id === "string" && id in HABILIDADES && HABILIDADES[id as HabilidadId].raza === raza;
}
