/* ============================================================
   Motor de reglas de la versión digital de Immernacht.
   Funciones puras: reciben una Partida y devuelven una nueva.
   Reglas tomadas de "Instrucciones" y "Descripción y reglas",
   con los ajustes acordados con el equipo.
   ============================================================ */
import { EVENTOS, EVENTOS_GLOBALES, MATRIZ_EFECTOS, RAZAS, type EfectoMatriz, type EventoDef, type EventoGlobalDef, type RazaId } from "../types";
import {
  CUARTO,
  distanciaCircular,
  esRefugio,
  idxSalida,
  LOOP,
  loopIndex,
  REL_ENTRADA,
  REL_MAX,
  REL_META_INI,
  REL_MIN,
  relDesdeLoop,
  tipoCasilla,
} from "./board";
import { AJUSTE_HABILIDADES, HABILIDADES, type HabilidadId } from "../habilidades";

/** Probabilidad de que ocurra un evento al terminar un turno (igual que en la app del tablero físico). */
export const PROB_EVENTO = 0.3;
/**
 * Eventos globales: probabilidad al final de cada turno (muy raro: puede no salir
 * en toda la partida). Es un objeto para poder probar variantes en las simulaciones.
 */
export const EVENTO_GLOBAL: { prob: number; solo?: string } = { prob: 0.01 };
/** Rondas completas que duran la Niebla Espesa y la Luna Sangrienta. */
export const RONDAS_GLOBAL = 2;

/** Eventos que ralentizan o atrapan: no caen dos veces seguidas sobre el mismo jugador. */
export const EVENTOS_QUE_FRENAN = [
  "maldicion-de-polimorfia",
  "pantano-de-lianas",
  "cadenas-sagradas",
  "derrumbe-de-rocas",
  "trance-celestial",
  "esporas-del-letargo",
];
/** Turnos de descanso, después de que termina el efecto, antes de poder recibir otro. */
export const TURNOS_RESPIRO = 2;

/**
 * Piedad: ayuda oculta contra las rachas de mala suerte. Cada golpe (le comen una ficha, un
 * evento en su contra, la magia negra, tiros bajos o sin poder mover) suma a su "mala suerte",
 * que se desvanece poco a poco. Si pasa del umbral y no va ganando con ventaja, durante
 * `turnos` turnos propios sus dados tienden a salir bien para su situación y el Portal le
 * manda eventos a favor. Luego no puede volver a activarse en `espera` turnos.
 * Es un objeto para poder probar variantes en las simulaciones.
 */
export const PIEDAD = {
  activo: false,
  /** Mala suerte acumulada que activa la piedad. */
  umbral: 12,
  /** Al final de cada turno propio, la mala suerte se multiplica por este factor. */
  decaimiento: 0.85,
  /** Turnos propios que dura la piedad. */
  turnos: 2,
  /** Turnos propios, al terminar, en los que no puede volver a activarse (ni acumula). */
  espera: 6,
  /** Probabilidad de que cada tirada con piedad sea la mejor para su situación. */
  probDados: 0.65,
  /** Quien va primero con al menos esta ventaja de progreso no recibe piedad. */
  margenLider: 15,
  /** Con piedad, probabilidad de evento al terminar su turno. */
  probEvento: 0.45,
  /** Con piedad, los eventos a favor pesan esto más y los desfavorables esto menos. */
  pesoFavor: 3,
  pesoContra: 0.25,
  /**
   * Peso de comer al elegir la tirada con piedad (bajo: va en último lugar). Solo cuenta si se
   * come una ficha de la raza que va ganando (nunca a otro que también va atrás).
   */
  pesoComer: 8,
  /** Solo medir (para el simulador): acumula y se activa, pero sin efecto en dados ni eventos. */
  soloMedir: false,
};

/** Eventos que solo ayudan a quien los recibe (los que busca la piedad). */
export const EVENTOS_FAVORABLES = [
  "escudo-de-luz",
  "simbiosis-de-enredaderas",
  "tormenta-de-arena",
  "runa-guardiana",
  "himno-de-los-angeles",
  "rafaga-huracanada",
  "faro-de-la-aurora",
  "brote-del-bosque",
  "bendicion-estelar",
  "runa-de-la-fortuna",
  "coraza-de-hierro",
  "muralla-de-piedra",
];
/** Eventos que perjudican a quien los recibe (cuentan como mala suerte). */
export const EVENTOS_DESFAVORABLES = [
  "maldicion-de-polimorfia",
  "pantano-de-lianas",
  "ataque-de-bestia",
  "estallido-runico",
  "cadenas-sagradas",
  "derrumbe-de-rocas",
  "rastro-de-sangre",
  "sello-del-cazador",
  "destierro-arcano",
  "tierra-hostil",
];

/** Valor que hay que sacar (en un dado o en la suma) para sacar una ficha de la base. */
export const VALOR_SALIDA = 5;
/** Casillas que avanza el premio por comer una ficha. */
export const BONO_CAPTURA = 20;
/** Casillas de premio la primera vez que una ficha entra a una de las 4 casillas del carril final. */
export const BONO_META = 10;
/** Máximo de fichas en una misma casilla del recorrido. */
export const MAX_POR_CASILLA = 2;
/** Cada vez que un evento sale, su peso se multiplica por este factor durante los 3 eventos siguientes. */
/**
 * Fortalezas: dos fichas de la misma raza en una casilla del recorrido.
 * Nadie puede caer en ellas ni cruzarlas mientras la fortaleza esté activa.
 * Duran `duracion` turnos del dueño: al llegar a 0 está obligado a abandonarla.
 * Es un objeto para poder probar variantes en las simulaciones.
 */
export const FORTALEZAS = {
  activo: true,
  /** Turnos del dueño que dura la fortaleza antes de tener que abandonarla. */
  duracion: 1,
  /** ¿La fortaleza también bloquea a las fichas de su propia raza? */
  bloqueaPropia: true,
};
const FACTOR_REPETICION = 0.35;
const VENTANA_REPETICION = 3;

export type TipoJugador = "humano" | "ia";

export interface Jugador {
  raza: RazaId;
  tipo: TipoJugador;
  /** Turnos que le quedan con la Maldición de Polimorfia (dados a la mitad). */
  maldicion: number;
  /** Última ficha que movió este jugador con los dados (los eventos caen sobre ella). */
  ultimaFicha: string | null;
  /** Turnos propios en los que no puede recibir eventos que ralentizan o atrapan. */
  respiro?: number;
  /** Runa de la Fortuna: turnos propios en los que los dados que sacan 1 o 2 cuentan como 3. */
  fortuna?: number;
  /** Piedad (oculta): mala suerte acumulada, turnos con piedad y turnos de espera (ver PIEDAD). */
  suerte?: { mala: number; piedad: number; espera: number };
  /** Habilidad elegida para la partida (la pasiva o la activa de su raza), o ninguna. */
  habilidad?: HabilidadId | null;
  /** Activa: turnos propios que faltan para poder usarla otra vez (0 = disponible). */
  enfriamiento?: number;
  /** Regreso de la Tumba: turnos propios que faltan para que vuelva a funcionar. */
  tumba?: number;
  /** La activa acaba de salir del CD: se avisa al empezar su próximo turno en que se pueda usar. */
  avisoLista?: boolean;
}

export interface Ficha {
  id: string;
  raza: RazaId;
  n: number;
  /** null = en la base; -4..71 = recorrido; 72..75 = carril final */
  rel: number | null;
  /** Escudo de Luz, Tormenta de Arena, Formación de Escudos o Guadaña Espectral: no puede ser comida hasta el próximo turno de su dueño. */
  escudo: false | "luz" | "arena" | "formacion" | "guadana" | "agilidad";
  /** Simbiosis de Enredaderas o Runa Guardiana: anula el primer ataque o trampa de la ronda. */
  proteccion: false | "enredaderas" | "runa";
  /** Derrumbe de Rocas: turnos de su dueño que le quedan inmovilizada. */
  bloqueo: number;
  /** Trance Celestial / Esporas del Letargo: turnos de su dueño que no se mueve (y nadie puede comerla). */
  congelada?: number;
  /** Agilidad Élfica: inicios de turno de su dueño que le quedan invisible (nadie puede comerla). */
  invisible?: number;
  /**
   * Rastro de Sangre / Sello del Cazador: quien se la coma gana `extra` casillas más de premio.
   * `botin`: puesta por el Portal tras 3 pares iguales; se quita a todas las fichas de la raza
   * en cuanto comen a una de ellas.
   */
  marca?: { turnos: number; extra: number; botin?: boolean } | null;
  /** Coraza de Hierro: quien se la coma retrocede `n` casillas. */
  espinas?: { turnos: number; n: number } | null;
  /** Destierro Arcano / Tierra Hostil: turnos de su dueño en que no puede entrar a un Refugio. */
  exilio?: number;
  /** Raíces Atrapantes: turnos de su dueño que no puede moverse (sí la pueden comer). */
  raices?: number;
}

/** Muralla de Piedra: nadie puede cruzar ni caer en esa casilla mientras dure. */
export interface Muro {
  id: number;
  idx: number;
  raza: RazaId;
  /** Turnos de su dueño que le quedan en pie. */
  turnos: number;
}

/** Animación breve en el tablero al aplicarse un evento (cambia el id cada vez). */
export interface EfectoTablero {
  id: number;
  clase: "congelar" | "marcar" | "espinas" | "exilio" | "muro" | "brote" | "fortuna" | "escudos" | "raices" | "tunel" | "guadana";
  raza: RazaId;
  /** Casilla del recorrido donde ocurre. */
  idx: number;
  /** Otras casillas que toca (las fichas que cubre la Formación de Escudos, el otro extremo del Túnel, la ficha segada). */
  otras?: number[];
}

/** Última captura, para su sonido (cambia el id cada vez). */
export interface Golpe {
  id: number;
  tipo: "captura" | "guadana" | "espinas";
  /** Raza de la ficha comida (su grito de muerte suena junto al golpe). */
  raza?: RazaId;
}

/** Último sonido de habilidad (cambia el id cada vez): Formación de Escudos, Raíces, Túnel o atravesar un muro con Agilidad Élfica. */
export interface SonidoHabilidad {
  id: number;
  sonido: "formacion-de-escudos" | "raices-atrapantes" | "tunel" | "atravesar-muro";
}

/**
 * Casillas cubiertas por un Derrumbe de Rocas mientras dure el efecto:
 * nadie puede entrar en ellas y las fichas que estén ahí no pueden moverse
 * (salvo las protegidas cuando cayeron las rocas).
 */
export interface Derrumbe {
  id: number;
  /** Qué tapa las casillas: rocas (Derrumbe de Rocas) o luz (Cadenas Sagradas). Las reglas son las mismas. */
  tipo: "rocas" | "cadenas";
  celdas: number[];
  raza: RazaId;
  turnos: number;
  /** Fichas que resistieron las rocas (con Simbiosis o Runa) y pueden salir. */
  exentas: string[];
  /** Fichas con efecto a favor (+1): quedan atrapadas solo 1 turno en lugar de 2. */
  cortas: string[];
}

/** Premio de movimiento pendiente: 20 casillas por comer, 10 por llegar al carril final. */
export interface Premio {
  valor: number;
  motivo: "captura" | "meta";
}

export interface Fortaleza {
  raza: RazaId;
  idx: number;
  fichas: [string, string];
  /** Turnos del dueño que le quedan; con 0 está obligado a abandonarla en este turno. */
  turnos: number;
  /** Venció sin poder abandonarse (o se rehízo justo después): ya no bloquea. */
  roto: boolean;
  /** Murallas de Granito: una de sus fichas se fue y la otra la sostiene sola. */
  sola?: boolean;
}

export type Fase = "tirar" | "mover" | "bono" | "evento" | "fin";

/** Lo que hizo cada raza durante la partida (para los hitos de la pantalla final). */
export interface Estadisticas {
  tiradas: number;
  /** Suma de todos los dados que sacó (para el promedio). */
  sumaDados: number;
  pares: number;
  /** Fichas rivales que comió. */
  comidas: number;
  /** Veces que le comieron una ficha. */
  caidas: number;
  /** Casillas que avanzó con los dados y los premios. */
  casillas: number;
  /** De esas, las que avanzó con premios. */
  premios: number;
  /** Eventos del Portal que cayeron en su turno, y cuántos le fueron en contra y a favor. */
  eventos: number;
  eventosContra: number;
  eventosFavor: number;
  /** Castigos por magia negra (tres pares seguidos). */
  magia: number;
  /** Botines del Portal (tres pares iguales). */
  botin: number;
  /** Ataques que resistió protegida por la magia. */
  resistencias: number;
  /** Tiradas en las que no pudo mover nada. */
  sinMover: number;
  /** Fichas que llevó al carril final. */
  llegadas: number;
  /* Para los logros (opcionales: las partidas de antes no los tienen). */
  /** Fichas con el botín del Portal que comió. */
  botinesComidos?: number;
  /** Movimientos con los que comió 2 fichas o más. */
  dobleCosecha?: number;
  /** Veces que sacó doble 1. */
  serpiente?: number;
  /** Tiradas seguidas sin poder mover (ahora) y la racha más larga. */
  racha?: number;
  maxRacha?: number;
  /** Más fichas que tuvo a la vez en el recorrido. */
  maxEnJuego?: number;
  /** 1 si fue el último en avance mientras un rival ya tenía 2 fichas en el carril final. */
  fueUltimo?: number;
  /** Veces que se le activó la piedad (no se muestra: solo para las simulaciones). */
  piedades?: number;
  /** Turnos que jugó con piedad (solo para las simulaciones). */
  turnosPiedad?: number;
  /** Veces que usó su habilidad activa. */
  habilidades?: number;
}

const estadisticasVacias = (): Estadisticas => ({
  tiradas: 0,
  sumaDados: 0,
  pares: 0,
  comidas: 0,
  caidas: 0,
  casillas: 0,
  premios: 0,
  eventos: 0,
  eventosContra: 0,
  eventosFavor: 0,
  magia: 0,
  botin: 0,
  resistencias: 0,
  sinMover: 0,
  llegadas: 0,
});

/** Las estadísticas de una raza (las crea si la partida es de antes de que existieran). */
function est(p: Partida, raza: RazaId): Estadisticas {
  p.estadisticas ??= {};
  return (p.estadisticas[raza] ??= estadisticasVacias());
}

type Contador = "botinesComidos" | "dobleCosecha" | "serpiente";
function contar(p: Partida, raza: RazaId, c: Contador) {
  const e = est(p, raza);
  e[c] = (e[c] ?? 0) + 1;
}

/** Una tirada más sin poder mover (y la racha más larga). */
function sinPoderMover(e: Estadisticas) {
  e.sinMover += 1;
  e.racha = (e.racha ?? 0) + 1;
  e.maxRacha = Math.max(e.maxRacha ?? 0, e.racha);
}

/** Lo que avanzó cada raza (para saber quién va último). */
function avance(p: Partida, raza: RazaId): number {
  return p.fichas.filter((f) => f.raza === raza).reduce((s, f) => s + (f.rel === null ? 0 : f.rel + 1), 0);
}

/** Marca a quien va último (sin empate) cuando algún rival ya tiene 2 fichas en el carril final. */
function marcarUltimo(p: Partida) {
  const razas = p.jugadores.map((j) => j.raza);
  if (razas.length < 2) return;
  const avanzado = razas.some((r) => p.fichas.filter((f) => f.raza === r && f.rel !== null && f.rel >= REL_META_INI).length >= 2);
  if (!avanzado) return;
  const valores = razas.map((r) => ({ r, v: avance(p, r) })).sort((a, b) => a.v - b.v);
  if (valores[0].v < valores[1].v) est(p, valores[0].r).fueUltimo = 1;
}

/* ---------------- Piedad (oculta) ---------------- */

/** Progreso de una raza: cada ficha suma lo que avanzó desde la base (0 en la base, ~80 en la meta). */
export function progreso(p: Partida, raza: RazaId): number {
  return fichasDe(p, raza).reduce((s, f) => s + (f.rel === null ? 0 : f.rel + 5), 0);
}

/** ¿Va ganando con ventaja clara? (primero en progreso, con al menos PIEDAD.margenLider sobre el segundo) */
function lider(p: Partida, raza: RazaId): boolean {
  const otros = p.jugadores.filter((j) => j.raza !== raza).map((j) => progreso(p, j.raza));
  if (!otros.length) return true;
  return progreso(p, raza) - Math.max(...otros) >= PIEDAD.margenLider;
}

function suerteDe(j: Jugador) {
  return (j.suerte ??= { mala: 0, piedad: 0, espera: 0 });
}

/** Un golpe de mala suerte para esa raza (no cuenta mientras tiene piedad o está en espera). */
function malaSuerte(p: Partida, raza: RazaId, n: number) {
  if (!PIEDAD.activo) return;
  const j = p.jugadores.find((x) => x.raza === raza);
  if (!j) return;
  const s = suerteDe(j);
  if (s.piedad > 0 || s.espera > 0) return;
  s.mala += n;
}

/** ¿Este jugador juega ahora con piedad (con efecto)? */
function conPiedad(j: Jugador): boolean {
  return PIEDAD.activo && !PIEDAD.soloMedir && (j.suerte?.piedad ?? 0) > 0;
}

/** Al terminar su turno: la piedad gasta un turno, la espera también, o la mala suerte se desvanece y puede activarla. */
function revisarPiedad(p: Partida, j: Jugador) {
  if (!PIEDAD.activo || p.jugadores.length < 2) return;
  const s = suerteDe(j);
  if (s.piedad > 0) {
    est(p, j.raza).turnosPiedad = (est(p, j.raza).turnosPiedad ?? 0) + 1;
    s.piedad -= 1;
    if (s.piedad === 0) s.espera = PIEDAD.espera;
    return;
  }
  if (s.espera > 0) {
    s.espera -= 1;
    return;
  }
  s.mala *= PIEDAD.decaimiento;
  if (s.mala >= PIEDAD.umbral && !lider(p, j.raza)) {
    s.mala = 0;
    s.piedad = PIEDAD.turnos;
    est(p, j.raza).piedades = (est(p, j.raza).piedades ?? 0) + 1;
  }
}

function copiarEstadisticas(e: Partida["estadisticas"]): Partida["estadisticas"] {
  if (!e) return e;
  const copia: NonNullable<Partida["estadisticas"]> = {};
  for (const [r, v] of Object.entries(e)) copia[r as RazaId] = { ...v };
  return copia;
}

/** Estado que deja el evento; se aplica cuando el jugador pulsa "Continuar". */
interface EfectoPendiente {
  fichas: Ficha[];
  jugadores: Jugador[];
  derrumbes: Derrumbe[];
  bonos: Premio[];
  log: EntradaLog[];
  contador: number;
  global?: EfectoGlobal | null;
  muros?: Muro[];
  efecto?: EfectoTablero | null;
  golpe?: Golpe | null;
  sonido?: SonidoHabilidad | null;
  estadisticas?: Partida["estadisticas"];
}

/** Lo que el evento deja preparado para aplicarse al pulsar "Continuar". */
function pendienteDe(q: Partida): EfectoPendiente {
  return {
    fichas: q.fichas,
    jugadores: q.jugadores,
    derrumbes: q.derrumbes,
    bonos: q.bonos,
    log: q.log,
    contador: q.contador,
    global: q.global ?? null,
    muros: q.muros ?? [],
    efecto: q.efectoTablero ?? null,
    golpe: q.golpe ?? null,
    sonido: q.sonido ?? null,
    estadisticas: q.estadisticas,
  };
}

/** Evento global con duración (Niebla Espesa, Luna Sangrienta): turnos que le quedan. */
export interface EfectoGlobal {
  id: string;
  turnos: number;
}

/** Trozo del texto de un evento; con `e` se pinta en verde (a favor) o rojo (en contra). */
export interface Segmento {
  t: string;
  e?: "positivo" | "negativo";
}

export interface ResultadoEvento {
  evento: EventoDef | EventoGlobalDef;
  raza: RazaId; // jugador que terminó el turno
  /** Efecto del evento con los números ya ajustados por la matriz (lo que se muestra en la tarjeta). */
  texto: Segmento[];
  /** Qué pasó, en una frase corta. */
  resumen: string;
  /** Detalle exacto (se muestra en "Más información"). */
  lineas: string[];
  pendiente: EfectoPendiente;
}

export interface EntradaLog {
  id: number;
  texto: string;
  raza?: RazaId;
}

export interface Partida {
  jugadores: Jugador[];
  fichas: Ficha[];
  turno: number;
  fase: Fase;
  /** Valores efectivos de los dados (ya divididos si hay maldición). */
  dados: [number, number] | null;
  /** Lo que realmente salió en los dados (para mostrar, para los pares y para el 5 de salida). */
  dadosOriginales: [number, number] | null;
  usados: [boolean, boolean];
  /** Paso Firme: el dado extra (1 a 3) de la tirada en curso, y si ya se jugó. */
  dadoExtra?: number | null;
  usadoExtra?: boolean;
  /** Paso Firme: la tirada en curso sacó 1 o 2 (se aplica al terminarla) y la última ficha movida con los dados. */
  pasoFirme?: boolean;
  ultimaConDado?: string | null;
  esPar: boolean;
  /** Pares seguidos en este turno: al tercero, magia negra (ver PARES_MAGIA_NEGRA). */
  paresSeguidos?: number;
  /** El número de los pares seguidos si todos fueron iguales (null si alguno fue distinto). */
  numeroPares?: number | null;
  fichaLiberada: string | null;
  /** Lanzamientos que quedan en este turno (3 si no tiene fichas en el recorrido). */
  intentos: number;
  /** Premios de movimiento pendientes (se usan en orden). */
  bonos: Premio[];
  /** Qué hacer al terminar los bonos: seguir con los dados o pasar el turno (bono ganado en un evento). */
  trasBono: "continuar" | "avanzar";
  eventoActual: ResultadoEvento | null;
  derrumbes: Derrumbe[];
  /** Fortalezas formadas (solo con FORTALEZAS.activo). */
  fortalezas?: Fortaleza[];
  /** Fichas de una fortaleza que se tuvo que abandonar este turno (no pueden rehacerlo en el mismo turno). */
  forzadas?: string[];
  /** Historial para que un mismo evento no se repita tan seguido. */
  pesosEvento: Record<string, { nivel: number; restantes: number }>;
  ganador: RazaId | null;
  /** Evento global en curso (solo los que duran una ronda). */
  global?: EfectoGlobal | null;
  log: EntradaLog[];
  /** Última tirada (se sigue mostrando aunque el turno haya pasado). */
  ultimaTirada: { raza: RazaId; orig: [number, number]; efectivos: [number, number]; n: number; extra?: number | null } | null;
  /** Murallas de Piedra en pie. */
  muros?: Muro[];
  /** Último efecto de evento para animar en el tablero. */
  efectoTablero?: EfectoTablero | null;
  /** Último salto de Paso Firme: dónde estaban las fichas que cambió (para mostrarlo con una pausa). */
  pasoFirmeSalto?: { id: number; antes: Record<string, number | null> } | null;
  /** Última captura (para su sonido). */
  golpe?: Golpe | null;
  sonido?: SonidoHabilidad | null;
  /** Aviso breve para mostrar en pantalla (cambia el id cada vez). */
  aviso: { id: number; texto: string } | null;
  /** Todos los avisos de la última acción, en orden (una jugada puede dar varios). */
  avisos?: { id: number; texto: string }[];
  contador: number;
  /** Lo que hizo cada raza (para los hitos del final). */
  estadisticas?: Partial<Record<RazaId, Estadisticas>>;
  /** Eventos globales que cayeron en la partida (para los logros). */
  globales?: string[];
}

export type OpcionDado = 0 | 1 | "suma" | "bono" | "extra";

export interface Movimiento {
  fichaId: string;
  opcion: OpcionDado;
  valor: number;
  destino: number;
  capturas: number;
  /** Paso Firme: casilla a la que lleva el dado antes de las casillas extra (ahí también se come). */
  paso?: number;
}

/* ---------------- Utilidades ---------------- */

const nombre = (r: RazaId) => RAZAS[r].nombre;
const RAZAS_IDS = Object.keys(RAZAS) as RazaId[];

/** Copia de un jugador (su suerte también, para no compartirla entre estados). */
const copiarJugador = (j: Jugador): Jugador => ({ ...j, suerte: j.suerte && { ...j.suerte } });

function clonar(p: Partida): Partida {
  return {
    ...p,
    jugadores: p.jugadores.map(copiarJugador),
    fichas: p.fichas.map((f) => ({ ...f })),
    usados: [...p.usados] as [boolean, boolean],
    derrumbes: p.derrumbes.map((d) => ({ ...d })),
    fortalezas: (p.fortalezas ?? []).map((b) => ({ ...b })),
    forzadas: [...(p.forzadas ?? [])],
    muros: (p.muros ?? []).map((m) => ({ ...m })),
    bonos: p.bonos.map((b) => ({ ...b })),
    log: [...p.log],
    avisos: [],
    estadisticas: copiarEstadisticas(p.estadisticas),
  };
}

function registrar(p: Partida, texto: string, raza?: RazaId) {
  p.contador += 1;
  p.log = [...p.log, { id: p.contador, texto, raza }].slice(-80);
}

function avisar(p: Partida, texto: string) {
  p.contador += 1;
  p.aviso = { id: p.contador, texto };
  p.avisos = [...(p.avisos ?? []), p.aviso];
}

export function jugadorActual(p: Partida): Jugador {
  return p.jugadores[p.turno];
}

export function fichasDe(p: Partida, raza: RazaId): Ficha[] {
  return p.fichas.filter((f) => f.raza === raza);
}

const enRecorrido = (f: Ficha) => f.rel !== null && f.rel <= REL_ENTRADA;

/** ¿Puede la ficha moverse a esa casilla del recorrido por un intercambio? Solo si
 *  llega avanzando o retrocediendo lo justo, sin pasarse de la entrada a su carril
 *  (ni saltar hacia atrás por encima de su salida hasta quedar junto a la entrada). */
function cambioValido(f: Ficha, idxNuevo: number): boolean {
  const idxActual = loopIndex(f.raza, f.rel!);
  const delta = ((((idxNuevo - idxActual) % LOOP) + LOOP + LOOP / 2) % LOOP) - LOOP / 2;
  return relDesdeLoop(f.raza, idxNuevo) === f.rel! + delta;
}
export const enMeta = (f: Ficha) => f.rel !== null && f.rel >= REL_META_INI;

/** ¿La raza juega la partida con esa habilidad? */
function tiene(p: Partida, raza: RazaId, id: HabilidadId): boolean {
  return p.jugadores.some((j) => j.raza === raza && j.habilidad === id);
}

function tieneEnRecorrido(p: Partida, raza: RazaId) {
  return fichasDe(p, raza).some(enRecorrido);
}

/** Fichas en una casilla del recorrido compartido. */
function ocupantes(p: Partida, idx: number): Ficha[] {
  return p.fichas.filter((f) => enRecorrido(f) && loopIndex(f.raza, f.rel!) === idx);
}

const resisteSinGastar = (p: Partida, f: Ficha) => !lunaSangrienta(p) && (f.escudo || f.proteccion || congelada(f) || invisible(f));

/** Trance Celestial / Esporas del Letargo: la ficha no se mueve este turno. */
const congelada = (f: Ficha) => (f.congelada ?? 0) > 0;

/** Agilidad Élfica: tras atravesar una muralla o fortaleza, nadie puede comerla. */
const invisible = (f: Ficha) => (f.invisible ?? 0) > 0;

/** Raíces Atrapantes: la ficha no se mueve (pero no está protegida). */
const enRaices = (f: Ficha) => (f.raices ?? 0) > 0;

/** ¿La ficha no puede moverse (atrapada en un derrumbe, congelada o entre raíces)? */
function inmovil(p: Partida, f: Ficha): boolean {
  return !!atrapada(p, f) || congelada(f) || enRaices(f);
}

/** Derrumbe activo que cubre la casilla idx, si lo hay. */
function derrumbeEn(p: Partida, idx: number): Derrumbe | undefined {
  return p.derrumbes.find((d) => d.celdas.includes(idx));
}

/** ¿La ficha está atrapada bajo un derrumbe o unas cadenas? */
function atrapada(p: Partida, f: Ficha): Derrumbe | undefined {
  if (!enRecorrido(f)) return undefined;
  // Agilidad Élfica: los elfos se escurren entre las rocas y las cadenas (o quedan atrapados menos tiempo).
  const agil = tiene(p, f.raza, "agilidad-elfica");
  if (agil && AJUSTE_HABILIDADES.agilidadAtrapada <= 0) return undefined;
  const idx = loopIndex(f.raza, f.rel!);
  // Puede haber rocas y cadenas en la misma casilla: basta con que una la retenga.
  return p.derrumbes.find((d) => {
    if (!d.celdas.includes(idx) || d.exentas.includes(f.id)) return false;
    // Con el efecto a favor solo queda atrapada el primer turno.
    return !((d.cortas.includes(f.id) || (agil && AJUSTE_HABILIDADES.agilidadAtrapada === 1)) && d.turnos < 2);
  });
}

/** Turnos que le quedan atrapada a una ficha (0 si está libre). */
function turnosAtrapada(p: Partida, f: Ficha): number {
  const d = atrapada(p, f);
  if (!d) return 0;
  return d.cortas.includes(f.id) ? d.turnos - 1 : d.turnos;
}

/** Recalcula el contador de bloqueo de cada ficha (para mostrarlo sobre la ficha). */
function actualizarBloqueos(p: Partida) {
  for (const f of p.fichas) f.bloqueo = turnosAtrapada(p, f);
}

/* ---------------- Fortalezas ---------------- */

/** Recalcula las fortalezas según dónde están las fichas (conserva el contador de los que ya existían). */
function sincronizarFortalezas(p: Partida) {
  if (!FORTALEZAS.activo) {
    p.fortalezas = [];
    return;
  }
  const antes = p.fortalezas ?? [];
  const grupos = new Map<string, Ficha[]>();
  for (const f of p.fichas) {
    if (!enRecorrido(f)) continue;
    const idx = loopIndex(f.raza, f.rel!);
    // No se puede formar fortaleza en la Salida de otra raza.
    if (RAZAS_IDS.some((r) => r !== f.raza && idxSalida(r) === idx)) continue;
    const k = `${f.raza}@${idx}`;
    grupos.set(k, [...(grupos.get(k) ?? []), f]);
  }
  const forzadas = p.forzadas ?? [];
  const nuevos: Fortaleza[] = [];
  for (const fs of grupos.values()) {
    if (fs.length < 2) continue;
    const ids = [fs[0].id, fs[1].id].sort() as [string, string];
    const idx = loopIndex(fs[0].raza, fs[0].rel!);
    const previo = antes.find((b) => b.idx === idx && b.fichas[0] === ids[0] && b.fichas[1] === ids[1]);
    nuevos.push(
      previo ?? {
        raza: fs[0].raza,
        idx,
        fichas: ids,
        turnos: duracionFortaleza(p, fs[0].raza),
        roto: forzadas.includes(ids[0]) && forzadas.includes(ids[1]),
      }
    );
  }
  // Murallas de Granito: si una ficha deja una fortaleza que ya aguantó un turno, la otra la sostiene sola.
  for (const b of antes) {
    if (b.roto || b.turnos <= 0 || nuevos.some((n) => n.idx === b.idx)) continue;
    if (!tiene(p, b.raza, "murallas-de-granito")) continue;
    const asentada = b.sola || b.turnos < duracionFortaleza(p, b.raza);
    const quedan = b.fichas.filter((id) => {
      const f = p.fichas.find((x) => x.id === id);
      return !!f && enRecorrido(f) && loopIndex(f.raza, f.rel!) === b.idx;
    });
    if (asentada && quedan.length === 1) nuevos.push({ ...b, sola: true });
  }
  p.fortalezas = nuevos;
}

/** Turnos que dura una fortaleza de esa raza (Murallas de Granito: más). */
function duracionFortaleza(p: Partida, raza: RazaId): number {
  return tiene(p, raza, "murallas-de-granito") ? AJUSTE_HABILIDADES.turnosFortalezaEnana : FORTALEZAS.duracion;
}

/** ¿La fortaleza bloquea el paso? Sobre un derrumbe no tiene efecto; con Luna Sangrienta, solo las de Murallas de Granito. */
function fortalezaActiva(p: Partida, b: Fortaleza): boolean {
  return !b.roto && !derrumbeEn(p, b.idx) && (!lunaSangrienta(p) || tiene(p, b.raza, "murallas-de-granito"));
}

/** Fortalezas que están bloqueando ahora mismo. */
export function fortalezasActivas(p: Partida): Fortaleza[] {
  return (p.fortalezas ?? []).filter((b) => fortalezaActiva(p, b));
}

/** Fortaleza activa en la casilla idx, si lo hay. */
export function fortalezaEn(p: Partida, idx: number): Fortaleza | undefined {
  return (p.fortalezas ?? []).find((b) => b.idx === idx && fortalezaActiva(p, b));
}

/** Muralla de Piedra en pie en la casilla idx (como las fortalezas: no sirve sobre un derrumbe ni con Luna Sangrienta). */
export function muroEn(p: Partida, idx: number): Muro | undefined {
  if (lunaSangrienta(p) || derrumbeEn(p, idx)) return undefined;
  return (p.muros ?? []).find((m) => m.idx === idx);
}

/** ¿Alguna fortaleza o muralla impide a la ficha `f` cruzar o caer en las casillas hasta `destino`? */
function cortaElPaso(p: Partida, f: Ficha, destino: number): boolean {
  if (f.rel === null) return false;
  const hasta = Math.min(destino, REL_ENTRADA);
  // Agilidad Élfica: se pasa a través de murallas y fortalezas rivales (sin quedarse en ellas).
  const agil = tiene(p, f.raza, "agilidad-elfica");
  for (let r = f.rel + 1; r <= hasta; r++) {
    const idx = loopIndex(f.raza, r);
    const deCamino = agil && r !== destino;
    // La muralla corta el paso a todos, también a las fichas de su raza.
    if (muroEn(p, idx) && !deCamino) return true;
    if (!FORTALEZAS.activo) continue;
    const b = fortalezaEn(p, idx);
    if (b && !b.fichas.includes(f.id) && (b.raza !== f.raza || FORTALEZAS.bloqueaPropia) && !(deCamino && b.raza !== f.raza)) return true;
  }
  return false;
}

/** Agilidad Élfica: ¿la ficha atraviesa (sin quedarse) alguna muralla o fortaleza rival hasta `destino`? */
function atraviesaObstaculo(p: Partida, f: Ficha, destino: number): boolean {
  if (f.rel === null || !tiene(p, f.raza, "agilidad-elfica")) return false;
  for (let r = f.rel + 1; r < Math.min(destino, REL_ENTRADA + 1); r++) {
    const idx = loopIndex(f.raza, r);
    if (muroEn(p, idx)) return true;
    const b = FORTALEZAS.activo ? fortalezaEn(p, idx) : undefined;
    if (b && b.raza !== f.raza && !b.fichas.includes(f.id)) return true;
  }
  return false;
}

/** ¿Es un Refugio (no una Salida) que protege ahora? Es donde no puede entrar una ficha exiliada. */
function refugioProtector(p: Partida, idx: number): boolean {
  return casillaSegura(p, idx) && tipoCasilla(idx).tipo !== "salida";
}

/** Fortalezas del jugador que tiene que abandonar en este turno. */
function fortalezasVencidas(p: Partida, raza: RazaId): Fortaleza[] {
  return (p.fortalezas ?? []).filter((b) => b.raza === raza && !b.roto && b.turnos <= 0);
}

const tirarDado = () => 1 + Math.floor(Math.random() * 6);

/** Orden de turnos: sentido antihorario sobre el tablero (arriba-izq → abajo-izq → abajo-der → arriba-der), el mismo en que avanzan las fichas. */
const ordenTurno = (r: RazaId) => CUARTO[r];

/* ---------------- Creación ---------------- */

export function crearPartida(jugadores: { raza: RazaId; tipo: TipoJugador; habilidad?: HabilidadId | null }[]): Partida {
  const ordenados = [...jugadores].sort((a, b) => ordenTurno(a.raza) - ordenTurno(b.raza));
  const inicio = Math.floor(Math.random() * ordenados.length);
  const p: Partida = {
    jugadores: ordenados.map((j) => ({
      ...j,
      // Solo una habilidad de su propia raza.
      habilidad: j.habilidad && HABILIDADES[j.habilidad]?.raza === j.raza ? j.habilidad : null,
      enfriamiento: 0,
      maldicion: 0,
      ultimaFicha: null,
    })),
    fichas: ordenados.flatMap((j) =>
      [0, 1, 2, 3].map((n) => ({
        id: `${j.raza}-${n}`,
        raza: j.raza,
        n,
        rel: null,
        escudo: false,
        proteccion: false,
        bloqueo: 0,
      }))
    ),
    turno: inicio,
    fase: "tirar",
    dados: null,
    dadosOriginales: null,
    usados: [false, false],
    esPar: false,
    fichaLiberada: null,
    intentos: 3,
    bonos: [],
    trasBono: "continuar",
    eventoActual: null,
    derrumbes: [],
    pesosEvento: {},
    ganador: null,
    ultimaTirada: null,
    log: [],
    aviso: null,
    contador: 0,
    estadisticas: Object.fromEntries(ordenados.map((j) => [j.raza, estadisticasVacias()])),
  };
  registrar(p, `El Portal se abre. Comienzan los ${nombre(ordenados[inicio].raza)}.`);
  return p;
}

/* ---------------- Capturas ---------------- */

/** ¿La ficha resiste un ataque? Consume la protección de Simbiosis si la usa. */
/** Niebla Espesa: nadie puede capturar. */
const niebla = (p: Partida) => p.global?.id === "niebla-espesa";
/** Luna Sangrienta: escudos, protecciones, fortalezas y Refugios no surten efecto. */
export const lunaSangrienta = (p: Partida) => p.global?.id === "luna-sangrienta";
/** ¿La casilla protege a quien está en ella? Salidas y Refugios; con Luna Sangrienta, solo las Salidas. */
export function casillaSegura(p: Partida, idx: number): boolean {
  if (!esRefugio(idx)) return false;
  return !lunaSangrienta(p) || tipoCasilla(idx).tipo === "salida";
}
/** ¿Está prohibido capturar en esta casilla? En las casillas seguras, y en todas con Niebla Espesa. */
const sinCapturas = (p: Partida, idx: number) => casillaSegura(p, idx) || niebla(p);

function resisteAtaque(p: Partida, f: Ficha): boolean {
  if (lunaSangrienta(p)) return false;
  if (f.escudo || congelada(f) || invisible(f)) return true;
  if (f.proteccion) {
    f.proteccion = false;
    return true;
  }
  return false;
}

function devolverABase(f: Ficha) {
  f.rel = null;
  f.bloqueo = 0;
  f.escudo = false;
  f.proteccion = false;
  f.congelada = 0;
  f.invisible = 0;
  f.marca = null;
  f.espinas = null;
  f.exilio = 0;
  f.raices = 0;
}

/**
 * Come a la ficha `v` (vuelve a su base). Devuelve el premio para quien la comió
 * (más si estaba marcada) y lo que retrocede por sus espinas (0 si no tenía).
 * Comerse una ficha con coraza no da premio (aunque estuviera marcada): solo el castigo.
 */
function comer(p: Partida, v: Ficha): { premio: number; espinas: number } {
  const premio = v.espinas ? 0 : BONO_CAPTURA + (v.marca?.extra ?? 0);
  // El botín del Portal se cobra una sola vez: comida una, las demás quedan libres.
  if (v.marca?.botin) for (const f of fichasDe(p, v.raza)) if (f.marca?.botin) f.marca = null;
  const espinas = v.espinas?.n ?? 0;
  p.golpe = { id: ++p.contador, tipo: v.espinas ? "espinas" : "captura", raza: v.raza };
  est(p, v.raza).caidas += 1;
  // Perder una ficha duele más cuanto más había avanzado.
  malaSuerte(p, v.raza, 2 + Math.max(0, v.rel ?? 0) / 24);
  devolverABase(v);
  // Regreso de la Tumba: la ficha comida se levanta en su Salida (si hay sitio).
  const dueno = p.jugadores.find((x) => x.raza === v.raza);
  if (dueno && dueno.habilidad === "regreso-de-la-tumba" && !(dueno.tumba ?? 0) && ocupantes(p, idxSalida(v.raza)).length < MAX_POR_CASILLA) {
    v.rel = 0;
    dueno.tumba = AJUSTE_HABILIDADES.esperaTumba;
    registrar(p, `La ficha de los ${nombre(v.raza)} se levanta de la tumba y vuelve a su Salida.`, v.raza);
  }
  return { premio, espinas };
}

/** La Coraza de Hierro de las fichas comidas hace retroceder a la ficha que las comió. */
function herirConEspinas(p: Partida, autor: Ficha | undefined, n: number) {
  if (!autor || n <= 0) return;
  const antes = autor.rel;
  desplazar(p, autor, -n);
  registrar(
    p,
    autor.rel !== antes
      ? `¡La coraza de hierro hiere a la ficha de los ${nombre(autor.raza)}, que retrocede ${casillas(n)} y se queda sin premio!`
      : `La coraza de hierro deja a los ${nombre(autor.raza)} sin premio.`,
    autor.raza
  );
}

/**
 * Ataca a las fichas rivales que haya en la casilla `idx` (nunca en Salidas ni Refugios).
 * `autor` es la ficha que ataca (recibe las espinas). Devuelve cuántas comió y los premios
 * que ganó (las fichas con coraza no dan premio: puede haber menos premios que comidas).
 */
function atacar(p: Partida, atacante: RazaId, idx: number, autor?: Ficha): { n: number; premios: number[] } {
  if (sinCapturas(p, idx)) return { n: 0, premios: [] };
  const premios: number[] = [];
  let n = 0;
  let espinas = 0;
  for (const f of ocupantes(p, idx)) {
    if (f.raza === atacante) continue;
    if (resisteAtaque(p, f)) {
      est(p, f.raza).resistencias += 1;
      registrar(p, `Una ficha de los ${nombre(f.raza)} resiste el ataque protegida por la magia.`, f.raza);
      continue;
    }
    if (f.marca?.botin) contar(p, atacante, "botinesComidos");
    const c = comer(p, f);
    n += 1;
    if (c.premio > 0) premios.push(c.premio);
    espinas = Math.max(espinas, c.espinas);
  }
  est(p, atacante).comidas += n;
  if (n >= 2) contar(p, atacante, "dobleCosecha");
  if (n > 0) {
    registrar(p, `¡Los ${nombre(atacante)} atacan! ${n === 1 ? "Una ficha vuelve" : `${n} fichas vuelven`} a su base.`, atacante);
    if (premios.some((v) => v > BONO_CAPTURA)) registrar(p, `La ficha estaba marcada: el premio es mayor.`, atacante);
  }
  herirConEspinas(p, autor, espinas);
  return { n, premios };
}

function capturasPosibles(p: Partida, atacante: RazaId, idx: number): number {
  if (sinCapturas(p, idx)) return 0;
  return ocupantes(p, idx).filter((f) => f.raza !== atacante && !resisteSinGastar(p, f)).length;
}

/** La ficha rival que se comería al sacar una ficha a la Salida (solo una). */
function victimaEnSalida(p: Partida, raza: RazaId): Ficha | null {
  if (niebla(p)) return null;
  return ocupantes(p, idxSalida(raza)).find((f) => f.raza !== raza && !resisteSinGastar(p, f)) ?? null;
}

/* ---------------- Movimientos legales ---------------- */

/** ¿Cabe una ficha de `raza` en la casilla `idx` del recorrido (contando las que se comería)? */
function cabeEnCasilla(p: Partida, raza: RazaId, idx: number, excluir: string): boolean {
  const resto = ocupantes(p, idx).filter((f) => f.id !== excluir);
  const quedan = sinCapturas(p, idx) ? resto : resto.filter((f) => f.raza === raza || resisteSinGastar(p, f));
  return quedan.length < MAX_POR_CASILLA;
}

function destinoValido(p: Partida, f: Ficha, destino: number): boolean {
  if (destino > REL_MAX) return false;
  // Nadie puede caer en una fortaleza ni cruzarla.
  if (cortaElPaso(p, f, destino)) return false;
  if (destino >= REL_META_INI) {
    // Dos fichas no pueden ocupar la misma casilla del carril final.
    return !p.fichas.some((o) => o.id !== f.id && o.raza === f.raza && o.rel === destino);
  }
  const idx = loopIndex(f.raza, destino);
  // Nadie puede entrar en una casilla tapada por un derrumbe.
  if (derrumbeEn(p, idx)) return false;
  // Una ficha exiliada no puede entrar en un Refugio.
  if ((f.exilio ?? 0) > 0 && refugioProtector(p, idx)) return false;
  return cabeEnCasilla(p, f.raza, idx, f.id);
}

/** Qué dado(s) se gastan para sacar una ficha: un dado con 5, o la suma si da 5. */
function opcionSalida(p: Partida): 0 | 1 | "suma" | null {
  if (!p.dadosOriginales) return null;
  const [a, b] = p.dadosOriginales;
  if (!p.usados[0] && a === VALOR_SALIDA) return 0;
  if (!p.usados[1] && b === VALOR_SALIDA) return 1;
  if (!p.usados[0] && !p.usados[1] && a + b === VALOR_SALIDA) return "suma";
  return null;
}

/** ¿Hay sitio en la Salida? Al salir se come como máximo una ficha rival. */
function salidaLibre(p: Partida, raza: RazaId): boolean {
  const occ = ocupantes(p, idxSalida(raza));
  const quedan = occ.length - (victimaEnSalida(p, raza) ? 1 : 0);
  return quedan < MAX_POR_CASILLA;
}

export function puedeSacar(p: Partida): boolean {
  if (p.fase !== "mover") return false;
  const raza = jugadorActual(p).raza;
  // Con una fortaleza vencida hay que abandonarla antes de sacar fichas.
  if (debeRomper(p)) return false;
  if (!fichasDe(p, raza).some((f) => f.rel === null)) return false;
  return opcionSalida(p) !== null && salidaLibre(p, raza);
}

/** Motivo por el que no se puede sacar teniendo un 5 (para avisar al jugador). */
export function salidaBloqueada(p: Partida): boolean {
  if (p.fase !== "mover") return false;
  const raza = jugadorActual(p).raza;
  return fichasDe(p, raza).some((f) => f.rel === null) && opcionSalida(p) !== null && !salidaLibre(p, raza);
}

/** Premio que se está usando ahora (el primero de la cola). */
export function premioActual(p: Partida): Premio | null {
  return p.fase === "bono" ? (p.bonos[0] ?? null) : null;
}

function movimientosBono(p: Partida): Movimiento[] {
  const raza = jugadorActual(p).raza;
  const premio = p.bonos[0];
  const res: Movimiento[] = [];
  if (!premio) return res;
  for (const f of fichasDe(p, raza)) {
    if (f.rel === null || inmovil(p, f)) continue;
    const destino = f.rel + premio.valor;
    if (!destinoValido(p, f, destino)) continue;
    const capturas = destino <= REL_ENTRADA ? capturasPosibles(p, raza, loopIndex(raza, destino)) : 0;
    res.push({ fichaId: f.id, opcion: "bono", valor: premio.valor, destino, capturas });
  }
  return res;
}

/** Movimientos que abandonan una fortaleza vencida del jugador. */
function movimientosQueRompen(p: Partida, movs: Movimiento[]): Movimiento[] {
  const vencidos = fortalezasVencidas(p, jugadorActual(p).raza);
  if (!vencidos.length) return [];
  return movs.filter((m) => vencidos.some((b) => b.fichas.includes(m.fichaId)));
}

/** ¿Está obligado a mover una ficha de una fortaleza vencida (y puede hacerlo)? */
export function debeRomper(p: Partida): boolean {
  return movimientosQueRompen(p, movimientosSinObligacion(p)).length > 0;
}

/** Si tiene que abandonar una fortaleza y puede, solo valen los movimientos que la abandonan. */
export function movimientosLegales(p: Partida): Movimiento[] {
  const movs = movimientosSinObligacion(p);
  const rompen = movimientosQueRompen(p, movs);
  return rompen.length ? rompen : movs;
}

function movimientosSinObligacion(p: Partida): Movimiento[] {
  if (p.fase === "bono") return movimientosBono(p);
  if (p.fase !== "mover" || !p.dados) return [];
  const raza = jugadorActual(p).raza;
  const [d0, d1] = p.dados;
  const libres: { opcion: OpcionDado; valor: number }[] = [];
  if (p.dadoExtra && !p.usadoExtra) libres.push({ opcion: "extra", valor: p.dadoExtra });
  if (!p.usados[0] && d0 > 0) libres.push({ opcion: 0, valor: d0 });
  if (!p.usados[1] && d1 > 0 && !(d1 === d0 && !p.usados[0])) libres.push({ opcion: 1, valor: d1 });
  if (!p.usados[0] && !p.usados[1] && d0 > 0 && d1 > 0) libres.push({ opcion: "suma", valor: d0 + d1 });

  // Cualquier ficha en juego puede moverse, también la que se acaba de sacar.
  const res: Movimiento[] = [];
  for (const f of fichasDe(p, raza)) {
    if (f.rel === null || inmovil(p, f)) continue;
    for (const { opcion, valor } of libres) {
      const destino = destinoConDado(p, f, opcion, valor);
      if (!destinoValido(p, f, destino)) continue;
      const comeEn = (d: number) => (d <= REL_ENTRADA ? capturasPosibles(p, raza, loopIndex(raza, d)) : 0);
      const base = f.rel + valor;
      if (destino !== base) {
        // Paso Firme: mueve lo del dado (y come ahí) y luego las casillas extra.
        res.push({ fichaId: f.id, opcion, valor, destino, capturas: comeEn(base) + comeEn(destino), paso: base });
      } else res.push({ fichaId: f.id, opcion, valor, destino, capturas: comeEn(destino) });
    }
  }
  return res;
}

/**
 * A dónde llega una ficha con un dado (o la suma). Paso Firme (versión "casillas"): con un dado que
 * sacó 1 o 2, unas casillas más, sin meterla al carril final; si la casilla no está libre, las que se pueda.
 */
function destinoConDado(p: Partida, f: Ficha, opcion: OpcionDado, valor: number): number {
  const base = f.rel! + valor;
  const a = AJUSTE_HABILIDADES;
  // Paso Firme ya no cambia el movimiento: se aplica al terminar la tirada (ver aplicarPasoFirme).
  void a; void opcion; void valor; void f; void p;
  return base;
}

/** Paso Firme: desde `desde`, hasta 2 casillas más (las que se pueda), sin entrar al carril final. */
function extraPasoFirme(p: Partida, f: Ficha, desde: number): number {
  const a = AJUSTE_HABILIDADES;
  for (let d = Math.min(desde + a.pasoFirmeCasillas, REL_ENTRADA); d > desde; d--) if (destinoValido(p, f, d)) return d;
  return desde;
}

/**
 * Casillas a las que la ficha llegaría con un dado (o la suma) pero no puede ir
 * (fortaleza, derrumbe, casilla llena…). Solo las que existen en el tablero y no
 * coinciden con un destino válido: se marcan en rojo para que se entienda qué dado no sirve.
 */
export function movimientosBloqueados(p: Partida, fichaId: string): { valor: number; destino: number }[] {
  if (p.fase !== "mover" || !p.dados) return [];
  const f = p.fichas.find((x) => x.id === fichaId);
  if (!f || f.rel === null || inmovil(p, f)) return [];
  const [d0, d1] = p.dados;
  const valores: { opcion: OpcionDado; valor: number }[] = [];
  if (p.dadoExtra && !p.usadoExtra) valores.push({ opcion: "extra", valor: p.dadoExtra });
  if (!p.usados[0] && d0 > 0) valores.push({ opcion: 0, valor: d0 });
  if (!p.usados[1] && d1 > 0) valores.push({ opcion: 1, valor: d1 });
  if (!p.usados[0] && !p.usados[1] && d0 > 0 && d1 > 0) valores.push({ opcion: "suma", valor: d0 + d1 });
  const validos = new Set(movimientosLegales(p).filter((m) => m.fichaId === fichaId).map((m) => m.destino));
  const res = new Map<number, { valor: number; destino: number }>();
  for (const { opcion, valor } of valores) {
    const destino = destinoConDado(p, f, opcion, valor);
    if (destino > REL_MAX || validos.has(destino)) continue;
    res.set(destino, { valor, destino });
  }
  return [...res.values()];
}

function hayAcciones(p: Partida) {
  return puedeSacar(p) || movimientosLegales(p).length > 0;
}

/**
 * Lanzamientos del turno:
 * - con fichas en el recorrido → 1
 * - sin fichas en el recorrido (todas en la base o en el carril final) → 3 intentos para sacar un 5
 */
function intentosIniciales(p: Partida, raza: RazaId): number {
  return tieneEnRecorrido(p, raza) ? 1 : 3;
}

/* ---------------- Acciones ---------------- */

/** Lo que valen los dados para mover: con la Runa de la Fortuna un 1 o 2 cuenta como 3; ralentizado, a la mitad. */
function efectivosDe(j: Jugador, orig: [number, number]): [number, number] {
  const valor = (v: number) => ((j.fortuna ?? 0) > 0 && v <= 2 ? 3 : v);
  // Dados a la mitad redondeando hacia arriba (un 1 sigue valiendo 1).
  return j.maldicion > 0 ? [Math.ceil(valor(orig[0]) / 2), Math.ceil(valor(orig[1]) / 2)] : [valor(orig[0]), valor(orig[1])];
}

/**
 * Piedad: la tirada (sin pares) que mejor le viene ahora. Por orden: sacar una ficha si no
 * tiene ninguna en juego, llevar una ficha al carril final o a un Refugio, avanzar mucho y,
 * en último lugar, comer una ficha de la raza que va ganando (sin pares, a 11 casillas o menos).
 */
function mejorTirada(p: Partida, j: Jugador): [number, number] {
  let mejor: [number, number] = [tirarDado(), tirarDado()];
  let mejorPuntaje = -Infinity;
  const enBase = fichasDe(p, j.raza).some((f) => f.rel === null);
  const sinJuego = !tieneEnRecorrido(p, j.raza);
  // La raza (o razas, si empatan) que más ha avanzado: la única a la que la piedad busca comer.
  const rivales = p.jugadores.filter((x) => x.raza !== j.raza).map((x) => ({ raza: x.raza, v: progreso(p, x.raza) }));
  const maximo = Math.max(...rivales.map((r) => r.v));
  const lideres = new Set(rivales.filter((r) => r.v === maximo).map((r) => r.raza));
  const comeAlLider = (q: Partida, destino: number) =>
    destino <= REL_ENTRADA && ocupantes(q, loopIndex(j.raza, destino)).some((o) => o.raza !== j.raza && lideres.has(o.raza));
  for (let a = 1; a <= 6; a++) {
    for (let b = 1; b <= 6; b++) {
      if (a === b) continue;
      const orig: [number, number] = [a, b];
      const q: Partida = { ...p, dadosOriginales: orig, dados: efectivosDe(j, orig), usados: [false, false], fase: "mover", esPar: false };
      let puntaje = -100;
      if (enBase && puedeSacar(q)) puntaje = sinJuego ? 100 : 30;
      for (const m of movimientosLegales(q)) {
        const f = q.fichas.find((x) => x.id === m.fichaId)!;
        let v = m.valor + (m.capturas > 0 && comeAlLider(q, m.destino) ? PIEDAD.pesoComer : 0);
        if (m.destino >= REL_META_INI) {
          if (f.rel === null || f.rel < REL_META_INI) v += 25;
        } else if (casillaSegura(q, loopIndex(j.raza, m.destino)) && !(f.rel !== null && casillaSegura(q, loopIndex(j.raza, f.rel)))) v += 20;
        puntaje = Math.max(puntaje, v);
      }
      puntaje += Math.random() * 0.5;
      if (puntaje > mejorPuntaje) {
        mejorPuntaje = puntaje;
        mejor = orig;
      }
    }
  }
  return mejor;
}

export function tirar(prev: Partida): Partida {
  if (prev.fase !== "tirar") return prev;
  const p = clonar(prev);
  const j = jugadorActual(p);
  // Con piedad, la tirada suele ser la que más le conviene (sin que se note: no hay aviso).
  const orig: [number, number] = conPiedad(j) && Math.random() < PIEDAD.probDados ? mejorTirada(p, j) : [tirarDado(), tirarDado()];
  const efectivos = efectivosDe(j, orig);
  p.dadosOriginales = orig;
  p.dados = efectivos;
  p.usados = [false, false];
  // Paso Firme: un dado extra de 1 a 3 (no cuenta para pares ni para sacar fichas).
  p.dadoExtra =
    AJUSTE_HABILIDADES.pasoFirmeModo === "dadoExtra" && tiene(p, j.raza, "paso-firme") ? 1 + Math.floor(Math.random() * AJUSTE_HABILIDADES.dadoExtraMax) : null;
  p.usadoExtra = false;
  p.pasoFirme =
    AJUSTE_HABILIDADES.pasoFirmeModo === "casillas" && tiene(p, j.raza, "paso-firme") && orig.some((d) => d <= AJUSTE_HABILIDADES.pasoFirmeHasta);
  p.ultimaConDado = null;
  // En los tiros de salida (sin fichas en el recorrido) los pares no dan otro lanzamiento.
  p.esPar = orig[0] === orig[1] && tieneEnRecorrido(p, j.raza);
  p.fichaLiberada = null;
  p.fase = "mover";
  p.intentos -= 1;
  p.ultimaTirada = { raza: j.raza, orig, efectivos, n: (p.ultimaTirada?.n ?? 0) + 1, extra: p.dadoExtra };
  const e = est(p, j.raza);
  e.tiradas += 1;
  e.sumaDados += orig[0] + orig[1];
  if (orig[0] === orig[1]) e.pares += 1;
  if (orig[0] === 1 && orig[1] === 1) contar(p, j.raza, "serpiente");
  if (orig[0] + orig[1] <= 4) malaSuerte(p, j.raza, 1);

  const maldito = j.maldicion > 0 ? ` (ralentizados: ${efectivos[0]} y ${efectivos[1]})` : "";
  const extra = p.dadoExtra ? `, y ${p.dadoExtra} con el dado de Paso Firme` : "";
  registrar(p, `${nombre(j.raza)} lanzan ${orig[0]} y ${orig[1]}${p.esPar ? " — ¡pares!" : ""}${maldito}${extra}`, j.raza);

  if (p.esPar) {
    const primero = (p.paresSeguidos ?? 0) === 0;
    p.numeroPares = primero || p.numeroPares === orig[0] ? orig[0] : null;
    p.paresSeguidos = (p.paresSeguidos ?? 0) + 1;
  } else {
    p.paresSeguidos = 0;
    p.numeroPares = null;
  }
  if (p.paresSeguidos >= PARES_MAGIA_NEGRA) {
    if (p.numeroPares == null) return magiaNegra(p);
    botinDelPortal(p);
  }

  if (hayAcciones(p)) {
    if (debeRomper(p)) avisar(p, "Tu fortaleza cae: mueve una de sus fichas.");
    return p;
  }

  if (p.esPar) {
    sinPoderMover(e);
    malaSuerte(p, j.raza, 1);
    avisar(p, "No hay movimientos posibles.");
    return finTirada(p);
  }
  // Tiros de salida: sin aviso, el texto junto a los dados ya cuenta los intentos.
  if (!tieneEnRecorrido(p, j.raza)) {
    if (p.intentos > 0) {
      p.fase = "tirar";
      return p;
    }
    return terminarTurno(p);
  }
  sinPoderMover(e);
  malaSuerte(p, j.raza, 1);
  avisar(p, "No hay movimientos posibles.");
  return terminarTurno(p);
}

/** Pares seguidos en un mismo turno que delatan el uso de magia negra. */
export const PARES_MAGIA_NEGRA = 3;

/** Turnos de su dueño que dura el botín del Portal (el turno en que se pone no cuenta). */
export const TURNOS_BOTIN = 3;
/** Casillas de premio extra por comer una ficha con el botín del Portal. */
export const EXTRA_BOTIN = 10;

/**
 * Tercer par seguido: los dados no se juegan, la última ficha movida vuelve a
 * su Salida (si no hay sitio, a la base; el carril final está a salvo) y el turno termina.
 */
function magiaNegra(p: Partida): Partida {
  const j = jugadorActual(p);
  const raza = nombre(j.raza);
  const ficha = p.fichas.find((f) => f.id === j.ultimaFicha);
  est(p, j.raza).magia += 1;
  malaSuerte(p, j.raza, 3);
  p.esPar = false;
  p.usados = [true, true];
  p.usadoExtra = true;
  p.paresSeguidos = 0;
  p.numeroPares = null;
  if (ficha && enRecorrido(ficha) && ficha.rel! > 0) {
    const cabe = ocupantes(p, idxSalida(j.raza)).filter((f) => f.id !== ficha.id).length < MAX_POR_CASILLA;
    if (cabe) {
      ficha.rel = 0;
      registrar(p, `¡Magia negra! Tres pares seguidos: una ficha de los ${raza} vuelve a su Salida.`, j.raza);
      avisar(p, `¡Tres pares seguidos! Los ${raza} usaron magia negra y su última ficha movida regresa a su Salida.`);
    } else {
      devolverABase(ficha);
      registrar(p, `¡Magia negra! Tres pares seguidos y la Salida llena: una ficha de los ${raza} vuelve a su base.`, j.raza);
      avisar(p, `¡Tres pares seguidos! Los ${raza} usaron magia negra; su Salida está llena y su última ficha movida regresa a la base.`);
    }
    sincronizarFortalezas(p);
    actualizarBloqueos(p);
  } else {
    registrar(p, `¡Magia negra! Tres pares seguidos: los ${raza} pierden el resto del turno.`, j.raza);
    avisar(p, `¡Tres pares seguidos! Los ${raza} usaron magia negra y pierden el resto del turno.`);
  }
  return terminarTurno(p);
}

/**
 * Tres pares seguidos del mismo número: la raza esquiva el castigo del Portal y juega
 * esos dados (sin otro lanzamiento: ahí acaba su turno), pero todas sus fichas quedan marcadas (botín) durante
 * sus próximos TURNOS_BOTIN turnos o hasta que alguien coma a una de ellas.
 */
function botinDelPortal(p: Partida) {
  const j = jugadorActual(p);
  const raza = nombre(j.raza);
  p.paresSeguidos = 0;
  p.numeroPares = null;
  p.esPar = false; // el tercer par se juega, pero no da otro lanzamiento
  // +1 porque el fin de este mismo turno ya gasta uno.
  const turnos = TURNOS_BOTIN + 1;
  est(p, j.raza).botin += 1;
  for (const f of fichasDe(p, j.raza)) {
    if (f.rel !== null && f.rel > REL_ENTRADA) continue; // en el carril final nadie la puede comer
    f.marca = {
      turnos: Math.max(f.marca?.turnos ?? 0, turnos),
      extra: Math.max(f.marca?.extra ?? 0, EXTRA_BOTIN),
      botin: true,
    };
  }
  registrar(p, `¡Tres pares iguales! Los ${raza} esquivan el castigo del Portal, pero el Portal pone un botín sobre todas sus fichas.`, j.raza);
  avisar(p, `¡Tres pares iguales! Los ${raza} esquivan el castigo, pero el Portal pone precio a sus fichas: quien coma una gana ${BONO_CAPTURA + EXTRA_BOTIN} casillas.`);
}

export function sacarFicha(prev: Partida): Partida {
  if (!puedeSacar(prev)) return prev;
  const p = clonar(prev);
  const j = jugadorActual(p);
  const op = opcionSalida(p)!;
  if (op === "suma") p.usados = [true, true];
  else p.usados[op] = true;

  // Al salir se come como máximo una ficha rival que esté en la Salida (aunque sea Refugio).
  const victima = victimaEnSalida(p, j.raza);
  const ficha = fichasDe(p, j.raza).find((f) => f.rel === null)!;
  ficha.rel = 0;
  const ej = est(p, j.raza);
  ej.racha = 0;
  ej.maxEnJuego = Math.max(ej.maxEnJuego ?? 0, fichasDe(p, j.raza).filter(enRecorrido).length);
  // Si la Salida está bajo un derrumbe, la ficha sale pero queda atrapada ahí.
  actualizarBloqueos(p);
  sincronizarFortalezas(p);
  p.fichaLiberada = ficha.id;
  j.ultimaFicha = ficha.id;
  p.ultimaConDado = ficha.id;
  registrar(p, `${nombre(j.raza)} sacan una ficha de su base.`, j.raza);
  if (victima) {
    if (victima.marca?.botin) contar(p, j.raza, "botinesComidos");
    const c = comer(p, victima);
    est(p, j.raza).comidas += 1;
    registrar(p, `¡Al salir, los ${nombre(j.raza)} se comen una ficha de los ${nombre(victima.raza)}!`, j.raza);
    herirConEspinas(p, ficha, c.espinas);
    sincronizarFortalezas(p);
    if (c.premio > 0) {
      p.bonos.push({ valor: c.premio, motivo: "captura" });
      return entrarBono(p, "continuar");
    }
  }
  return continuar(p);
}

export function mover(prev: Partida, fichaId: string, opcion: OpcionDado): Partida {
  const mov = movimientosLegales(prev).find((m) => m.fichaId === fichaId && m.opcion === opcion);
  if (!mov) return prev;
  const p = clonar(prev);
  const j = jugadorActual(p);
  const f = p.fichas.find((x) => x.id === fichaId)!;
  const origen = f.rel!;
  const roto = fortalezasVencidas(p, j.raza).find((b) => b.fichas.includes(f.id));
  if (roto) p.forzadas = [...(p.forzadas ?? []), ...roto.fichas];
  const seEsfuma = atraviesaObstaculo(p, f, mov.destino);
  f.rel = mov.destino;
  if (seEsfuma) {
    const texto = `¡Agilidad Élfica! La ficha de los ${nombre(j.raza)} atraviesa el obstáculo y salta al refugio más cercano con un escudo.`;
    registrar(p, texto, j.raza);
    avisar(p, "¡Agilidad Élfica!");
    p.sonido = { id: ++p.contador, sonido: "atravesar-muro" };
  }
  const esBono = opcion === "bono";
  if (esBono) p.bonos.shift();
  else if (opcion === "suma") p.usados = [true, true];
  else if (opcion === "extra") p.usadoExtra = true;
  else p.usados[opcion] = true;
  // Cualquier movimiento, también el de un premio, marca la última ficha movida (blanco de los eventos).
  j.ultimaFicha = f.id;
  if (!esBono) p.ultimaConDado = f.id;
  const e = est(p, j.raza);
  e.racha = 0;
  e.casillas += mov.destino - origen;
  if (esBono) e.premios += mov.destino - origen;
  if (origen < REL_META_INI && mov.destino >= REL_META_INI) e.llegadas += 1;

  let premios: number[] = [];
  if (mov.paso !== undefined && mov.paso !== mov.destino) {
    // Paso Firme: primero lo del dado (y come ahí), luego las casillas extra (y come donde acabe).
    f.rel = mov.paso;
    premios = atacar(p, j.raza, loopIndex(j.raza, mov.paso), f).premios;
    if (f.rel === mov.paso) {
      const fin = extraPasoFirme(p, f, mov.paso);
      f.rel = fin;
      if (fin !== mov.paso) premios.push(...atacar(p, j.raza, loopIndex(j.raza, fin), f).premios);
    }
    e.casillas += f.rel! - mov.destino;
  } else if (mov.destino <= REL_ENTRADA) {
    premios = atacar(p, j.raza, loopIndex(j.raza, mov.destino), f).premios;
  } else if (origen < REL_META_INI) {
    registrar(p, `Una ficha de los ${nombre(j.raza)} entra al carril del Portal.`, j.raza);
  }
  if (seEsfuma && f.rel !== null && f.rel <= REL_ENTRADA) {
    // Agilidad Élfica: impulso hasta el Refugio o la Salida más cercana por delante, con escudo hasta su próximo turno.
    const antes = f.rel;
    f.rel = impulsoAgilidad(p, f);
    e.casillas += f.rel - antes;
    f.escudo = "agilidad";
  }
  sincronizarFortalezas(p);
  if (esBono) registrar(p, `Premio: una ficha de los ${nombre(j.raza)} avanza ${mov.valor} casillas.`, j.raza);
  else if (opcion === "extra") registrar(p, `Paso Firme: una ficha de los ${nombre(j.raza)} avanza ${mov.valor} con el dado extra.`, j.raza);
  else if (f.rel !== null && f.rel - origen > mov.valor) {
    const mas = f.rel - origen - mov.valor;
    registrar(p, `Paso Firme: la ficha de los ${nombre(j.raza)} avanza ${mas === 1 ? "una casilla" : `${mas} casillas`} más.`, j.raza);
  }

  if (fichasDe(p, j.raza).every(enMeta)) {
    p.ganador = j.raza;
    p.fase = "fin";
    p.bonos = [];
    registrar(p, `¡Las cuatro voluntades de los ${nombre(j.raza)} resuenan en el Portal!`, j.raza);
    return p;
  }

  for (const valor of premios) p.bonos.push({ valor, motivo: "captura" });
  // Premio de llegada: solo la primera vez que entra a una de las 4 casillas finales.
  if (origen < REL_META_INI && mov.destino >= REL_META_INI) {
    p.bonos.push({ valor: BONO_META, motivo: "meta" });
    registrar(p, `¡Una ficha de los ${nombre(j.raza)} llega al carril final! Premio de ${BONO_META} casillas.`, j.raza);
  }
  if (p.bonos.length) return entrarBono(p, esBono ? p.trasBono : "continuar");
  if (esBono) return salirBono(p);
  return continuar(p);
}

/**
 * Agilidad Élfica: salta a la casilla segura (Refugio o Salida, de cualquier raza) más cercana por
 * delante, sin entrar al carril final. Si ya está en una, se queda; si esa casilla está llena o no
 * se puede llegar, se queda en la casilla libre más cercana antes de ella (como con Paso Firme).
 */
function impulsoAgilidad(p: Partida, f: Ficha): number {
  const desde = f.rel!;
  let meta = desde;
  for (let d = desde; d <= REL_ENTRADA; d++) {
    if (esRefugio(loopIndex(f.raza, d))) {
      meta = d;
      break;
    }
  }
  for (let d = meta; d > desde; d--) if (destinoValido(p, f, d)) return d;
  return desde;
}

/** Abre la fase de premio. Si ninguna ficha puede usar un premio, ese premio se pierde. */
function entrarBono(p: Partida, tras: "continuar" | "avanzar"): Partida {
  p.trasBono = tras;
  p.fase = "bono";
  while (p.bonos.length && movimientosBono(p).length === 0) {
    const perdido = p.bonos.shift()!;
    avisar(p, `Ninguna ficha puede avanzar ${perdido.valor} casillas`);
  }
  if (!p.bonos.length) return salirBono(p);
  const { valor, motivo } = p.bonos[0];
  const raza = nombre(jugadorActual(p).raza);
  avisar(
    p,
    motivo === "meta"
      ? `¡Los ${raza} obtienen ${valor} puntos de movimiento por llegar al portal!`
      : `¡Los ${raza} obtienen ${valor} movimientos por capturar un enemigo!`
  );
  return p;
}

function salirBono(p: Partida): Partida {
  p.bonos = [];
  p.fase = "mover";
  if (p.trasBono === "avanzar") return avanzarTurno(p);
  return continuar(p);
}

function continuar(p: Partida): Partida {
  if (hayAcciones(p)) return p;
  return finTirada(p);
}

/**
 * Paso Firme: al terminar de mover con los dados, si alguno sacó 1 o 2, la última ficha movida con
 * ellos avanza 2 casillas más (las que se pueda, sin entrar al carril final) y come donde termina.
 * Devuelve la partida en fase de premio si comió, o null si no hay nada más que hacer.
 */
function aplicarPasoFirme(p: Partida): Partida | null {
  if (!p.pasoFirme) return null;
  p.pasoFirme = false;
  const j = jugadorActual(p);
  const f = p.fichas.find((x) => x.id === p.ultimaConDado);
  if (!f || f.raza !== j.raza || !enRecorrido(f) || f.rel! >= REL_ENTRADA || inmovil(p, f)) return null;
  const desde = f.rel!;
  const fin = extraPasoFirme(p, f, desde);
  if (fin === desde) return null;
  const relesAntes = new Map(p.fichas.map((x) => [x.id, x.rel] as const));
  f.rel = fin;
  j.ultimaFicha = f.id;
  est(p, j.raza).casillas += fin - desde;
  const { premios } = atacar(p, j.raza, loopIndex(j.raza, fin), f);
  sincronizarFortalezas(p);
  const antes: Record<string, number | null> = {};
  for (const x of p.fichas) if (relesAntes.get(x.id) !== x.rel) antes[x.id] = relesAntes.get(x.id) ?? null;
  p.pasoFirmeSalto = { id: ++p.contador, antes };
  const mas = fin - desde;
  registrar(p, `Paso Firme: la última ficha de los ${nombre(j.raza)} avanza ${mas === 1 ? "una casilla" : `${mas} casillas`} más.`, j.raza);
  avisar(p, "¡Paso Firme!");
  if (!premios.length) return null;
  for (const valor of premios) p.bonos.push({ valor, motivo: "captura" });
  // Si ningún premio se puede usar, entrarBono ya termina la tirada.
  return entrarBono(p, "continuar");
}

function finTirada(p: Partida): Partida {
  const conPaso = aplicarPasoFirme(p);
  if (conPaso) return conPaso;
  if (p.esPar && !p.ganador) {
    p.fase = "tirar";
    p.dados = null;
    p.usados = [false, false];
    p.dadoExtra = null;
    p.usadoExtra = false;
    p.fichaLiberada = null;
    p.intentos = intentosIniciales(p, jugadorActual(p).raza);
    // Sin aviso: el botón de lanzar ya brilla para volver a tirar.
    return p;
  }
  return terminarTurno(p);
}

/** Fin del turno: efectos que caducan y, quizás, un evento del Portal. */
function terminarTurno(p: Partida): Partida {
  const j = jugadorActual(p);
  marcarUltimo(p);
  // Todas sus fichas siguen en la base tras sus tiros de salida: un turno perdido.
  if (!tieneEnRecorrido(p, j.raza) && fichasDe(p, j.raza).some((f) => f.rel === null) && !fichasDe(p, j.raza).some((f) => f.rel !== null))
    malaSuerte(p, j.raza, 1);
  revisarPiedad(p, j);
  // Mientras está ralentizado, atrapado o descansando de un efecto así, no recibe otro.
  const protegido = (j.respiro ?? 0) > 0 || j.maldicion > 0 || fichasDe(p, j.raza).some((f) => inmovil(p, f));
  if ((j.respiro ?? 0) > 0) j.respiro = j.respiro! - 1;
  if (j.maldicion > 0) j.maldicion -= 1;
  if ((j.fortuna ?? 0) > 0) j.fortuna = j.fortuna! - 1;
  if ((j.enfriamiento ?? 0) > 0) {
    j.enfriamiento = j.enfriamiento! - 1;
    if (j.enfriamiento === 0) j.avisoLista = true;
  }
  if ((j.tumba ?? 0) > 0) j.tumba = j.tumba! - 1;
  // Los efectos de los eventos sobre sus fichas gastan un turno de su dueño.
  for (const f of fichasDe(p, j.raza)) {
    if ((f.congelada ?? 0) > 0) f.congelada = f.congelada! - 1;
    if ((f.exilio ?? 0) > 0) f.exilio = f.exilio! - 1;
    if ((f.raices ?? 0) > 0) f.raices = f.raices! - 1;
    if (f.marca) f.marca = f.marca.turnos > 1 ? { ...f.marca, turnos: f.marca.turnos - 1 } : null;
    if (f.espinas) f.espinas = f.espinas.turnos > 1 ? { ...f.espinas, turnos: f.espinas.turnos - 1 } : null;
  }
  p.muros = (p.muros ?? []).map((m) => (m.raza === j.raza ? { ...m, turnos: m.turnos - 1 } : m)).filter((m) => m.turnos > 0);
  // Una fortaleza vencida que no se pudo abandonar se deshace igual.
  for (const b of fortalezasVencidas(p, j.raza)) b.roto = true;
  p.derrumbes = p.derrumbes
    .map((d) => (d.raza === j.raza ? { ...d, turnos: d.turnos - 1 } : d))
    .filter((d) => d.turnos > 0);
  actualizarBloqueos(p);

  // Los eventos globales con duración gastan un turno (duran una ronda completa).
  if (p.global) {
    const turnos = p.global.turnos - 1;
    if (turnos <= 0) {
      const g = EVENTOS_GLOBALES.find((e) => e.id === p.global!.id);
      if (g) registrar(p, `Termina el efecto de ${g.nombre}.`);
      p.global = null;
    } else p.global = { ...p.global, turnos };
  }

  // Muy de vez en cuando, un evento global (en lugar del evento del Portal de este turno).
  if (Math.random() < EVENTO_GLOBAL.prob) {
    const posibles = EVENTO_GLOBAL.solo ? EVENTOS_GLOBALES.filter((e) => e.id === EVENTO_GLOBAL.solo) : EVENTOS_GLOBALES;
    const evento = posibles[Math.floor(Math.random() * posibles.length)];
    registrar(p, `Evento global: ${evento.nombre}.`);
    const q = clonar(p);
    q.bonos = [];
    const { resumen, detalle: lineas } = resolverGlobal(q, evento);
    actualizarBloqueos(q);
    p.eventoActual = {
      evento,
      raza: j.raza,
      texto: [{ t: evento.efecto }],
      resumen,
      lineas,
      pendiente: pendienteDe(q),
    };
    p.contador = q.contador;
    p.fase = "evento";
    return p;
  }

  // Hay evento posible mientras tenga alguna ficha en el recorrido. Las del carril final
  // están a salvo, pero no impiden que el Portal actúe sobre las demás.
  const puedeHaberEvento = tieneEnRecorrido(p, j.raza);
  const favor = conPiedad(j);
  if (puedeHaberEvento && Math.random() < (favor ? PIEDAD.probEvento : PROB_EVENTO)) {
    const evento = elegirEvento(p, protegido, favor);
    p.pesosEvento = actualizarPesos(p.pesosEvento, evento.id);
    const e = est(p, j.raza);
    const efecto = MATRIZ_EFECTOS[j.raza][evento.tipo];
    e.eventos += 1;
    if (efecto === "negativo") e.eventosContra += 1;
    if (efecto === "positivo") e.eventosFavor += 1;
    if (EVENTOS_DESFAVORABLES.includes(evento.id)) malaSuerte(p, j.raza, 2 + (efecto === "negativo" ? 1 : 0));
    registrar(p, `Evento del Portal: ${evento.nombre}.`, j.raza);
    // El efecto se calcula ahora, pero se aplica al pulsar "Continuar" para que se vea.
    const q = clonar(p);
    q.bonos = [];
    const { resumen, detalle: lineas, extremos } = resolverEvento(q, evento, jugadorActual(q));
    actualizarBloqueos(q);
    darRespiro(p, q);
    p.eventoActual = {
      evento,
      raza: j.raza,
      texto: textoEvento(evento, MATRIZ_EFECTOS[j.raza][evento.tipo], extremos),
      resumen,
      lineas,
      pendiente: pendienteDe(q),
    };
    p.contador = q.contador;
    p.fase = "evento";
    return p;
  }
  return avanzarTurno(p);
}

export function cerrarEvento(prev: Partida): Partida {
  if (prev.fase !== "evento" || !prev.eventoActual) return prev;
  const p = clonar(prev);
  const res = prev.eventoActual.pendiente;
  p.fichas = res.fichas.map((f) => ({ ...f }));
  p.jugadores = res.jugadores.map(copiarJugador);
  p.derrumbes = res.derrumbes.map((d) => ({ ...d }));
  p.log = [...res.log];
  if (res.global !== undefined) p.global = res.global;
  if (p.global && !(p.globales ?? []).includes(p.global.id)) p.globales = [...(p.globales ?? []), p.global.id];
  if (res.muros) p.muros = res.muros.map((m) => ({ ...m }));
  p.efectoTablero = res.efecto ?? null;
  if (res.golpe && res.golpe.id !== p.golpe?.id) p.golpe = { ...res.golpe };
  if (res.sonido && res.sonido.id !== p.sonido?.id) p.sonido = { ...res.sonido };
  if (res.estadisticas) p.estadisticas = copiarEstadisticas(res.estadisticas);
  sincronizarFortalezas(p);
  p.contador = Math.max(p.contador, res.contador);
  p.eventoActual = null;
  if (res.bonos.length) {
    p.bonos = res.bonos.map((b) => ({ ...b }));
    return entrarBono(p, "avanzar");
  }
  return avanzarTurno(p);
}

function avanzarTurno(p: Partida): Partida {
  p.turno = (p.turno + 1) % p.jugadores.length;
  const j = jugadorActual(p);
  // Las fortalezas del jugador que empieza gastan un turno.
  p.forzadas = [];
  sincronizarFortalezas(p);
  p.fortalezas = (p.fortalezas ?? []).map((b) => (b.raza === j.raza ? { ...b, turnos: b.turnos - 1 } : b));
  // Escudo de Luz y Simbiosis duran "hasta tu próximo turno".
  for (const f of fichasDe(p, j.raza)) {
    f.escudo = false;
    f.proteccion = false;
    if ((f.invisible ?? 0) > 0) f.invisible = f.invisible! - 1;
  }
  p.fase = "tirar";
  p.dados = null;
  p.dadosOriginales = null;
  p.usados = [false, false];
  p.dadoExtra = null;
  p.usadoExtra = false;
  p.pasoFirme = false;
  p.ultimaConDado = null;
  p.esPar = false;
  p.paresSeguidos = 0;
  p.numeroPares = null;
  p.fichaLiberada = null;
  p.bonos = [];
  p.trasBono = "continuar";
  p.intentos = intentosIniciales(p, j.raza);
  // Recordatorio: la activa volvió a estar lista (solo a personas, y cuando alguna ficha puede usarla).
  if (j.avisoLista) {
    if (j.tipo !== "humano" || !j.habilidad) j.avisoLista = false;
    else if (seleccionHabilidad(p).objetivos.some((o) => o.valido)) {
      avisar(p, `Habilidad lista: ${HABILIDADES[j.habilidad].nombre}`);
      j.avisoLista = false;
    }
  }
  return p;
}

/* ---------------- Probabilidad de los eventos ---------------- */

/** Peso de cada evento: baja cada vez que se repite dentro de la ventana de 3 eventos. */
export function pesoEvento(p: Partida, id: string): number {
  return Math.pow(FACTOR_REPETICION, p.pesosEvento[id]?.nivel ?? 0);
}

/** Turnos que un jugador seguirá frenado: ralentizado o con alguna ficha atrapada. */
function turnosFrenado(p: Partida, j: Jugador): number {
  return Math.max(j.maldicion, ...fichasDe(p, j.raza).map((f) => Math.max(turnosAtrapada(p, f), f.congelada ?? 0, f.raices ?? 0)));
}

/**
 * Quien acaba de quedar ralentizado o atrapado (también las fichas vecinas de un
 * derrumbe) descansa lo que dura el efecto y TURNOS_RESPIRO turnos más.
 */
function darRespiro(antes: Partida, despues: Partida) {
  for (const j of despues.jugadores) {
    const previo = antes.jugadores.find((x) => x.raza === j.raza)!;
    const dur = turnosFrenado(despues, j);
    if (dur > turnosFrenado(antes, previo)) j.respiro = Math.max(j.respiro ?? 0, dur + TURNOS_RESPIRO);
  }
}

function elegirEvento(p: Partida, protegido = false, favor = false): EventoDef {
  // Con piedad, el Portal tiende a mandar eventos que ayudan.
  const ajuste = (id: string) => (!favor ? 1 : EVENTOS_FAVORABLES.includes(id) ? PIEDAD.pesoFavor : EVENTOS_DESFAVORABLES.includes(id) ? PIEDAD.pesoContra : 1);
  const pesos = EVENTOS.map((e) => (protegido && EVENTOS_QUE_FRENAN.includes(e.id) ? 0 : pesoEvento(p, e.id) * ajuste(e.id)));
  const total = pesos.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < EVENTOS.length; i++) {
    r -= pesos[i];
    if (r < 0) return EVENTOS[i];
  }
  // Redondeo: la última con peso.
  return EVENTOS[pesos.map((w, i) => (w > 0 ? i : -1)).filter((i) => i >= 0).pop()!];
}

function actualizarPesos(pesos: Partida["pesosEvento"], salio: string): Partida["pesosEvento"] {
  const res: Partida["pesosEvento"] = {};
  for (const e of EVENTOS) {
    const s = pesos[e.id] ?? { nivel: 0, restantes: 0 };
    if (e.id === salio) res[e.id] = { nivel: s.nivel + 1, restantes: VENTANA_REPETICION };
    else if (s.restantes > 1) res[e.id] = { nivel: s.nivel, restantes: s.restantes - 1 };
    else res[e.id] = { nivel: 0, restantes: 0 };
  }
  return res;
}

/* ---------------- Eventos ---------------- */

const MOD: Record<EfectoMatriz, number> = { positivo: 1, negativo: -1, neutral: 0 };

/**
 * Desplaza una ficha del recorrido por un evento. Nunca entra al carril final
 * y nunca deja más de 2 fichas en una casilla: si la casilla está llena, se
 * queda en la más cercana con sitio, volviendo hacia donde estaba.
 */
function desplazar(p: Partida, f: Ficha, n: number) {
  // Una ficha atrapada bajo las rocas (o congelada) no se mueve, ni siquiera por otros eventos.
  if (!enRecorrido(f) || n === 0 || inmovil(p, f)) return;
  const origen = f.rel!;
  const objetivo = Math.max(REL_MIN, Math.min(REL_ENTRADA, origen + n));
  const paso = objetivo > origen ? -1 : 1;
  for (let r = objetivo; r !== origen; r += paso) {
    const idx = loopIndex(f.raza, r);
    if (!derrumbeEn(p, idx) && ocupantes(p, idx).filter((o) => o.id !== f.id).length < MAX_POR_CASILLA) {
      f.rel = r;
      return;
    }
  }
}

const MAS: Record<EfectoMatriz, string> = { positivo: " (+1 a favor)", negativo: " (−1 en contra)", neutral: "" };

function casillas(n: number) {
  return `${n} casilla${n === 1 ? "" : "s"}`;
}

/** "avanza 4 casillas (+1 a favor)" / "retrocede 3 casillas" / "" si no se mueve. */
function movimiento(n: number, e: EfectoMatriz, plural = false) {
  if (n === 0) return "";
  const verbo = n > 0 ? (plural ? "avanzan" : "avanza") : plural ? "retroceden" : "retrocede";
  return `${verbo} ${casillas(Math.abs(n))}${MAS[e]}`;
}

/** Resultado de un evento: una frase corta para la tarjeta y el detalle exacto para "Más información". */
interface Resolucion {
  resumen: string;
  detalle: string[];
  /** Juicio Divino y Estampida: de qué raza son la ficha más adelantada y la más rezagada. */
  extremos?: { adelantada: RazaId; rezagada: RazaId };
}

/** Aplica un evento global: igual para todos, sin matriz de efectos. */
function resolverGlobal(p: Partida, evento: EventoGlobalDef): Resolucion {
  const detalle: string[] = [];
  switch (evento.id) {
    case "tornado":
    case "retroceso-del-tiempo": {
      const avanza = evento.id === "tornado";
      // Se mueven primero las que van delante en el sentido del movimiento, para no estorbarse.
      const fichas = p.fichas
        .filter(enRecorrido)
        .filter((f) => avanza || !casillaSegura(p, loopIndex(f.raza, f.rel!)))
        .sort((a, b) => (avanza ? b.rel! - a.rel! : a.rel! - b.rel!));
      let movidas = 0;
      for (const f of fichas) {
        const antes = f.rel;
        desplazar(p, f, avanza ? 2 : -2);
        if (f.rel !== antes) movidas++;
      }
      const quietas = p.fichas.filter(enRecorrido).length - movidas;
      if (quietas > 0) {
        const cuantas = quietas === 1 ? "Una ficha no se mueve" : `${quietas} fichas no se mueven`;
        detalle.push(`${cuantas} (${avanza ? "atrapada o ya en la entrada a su carril" : "en una salida o un refugio, o atrapada"}).`);
      }
      if (!movidas) return { resumen: "Ninguna ficha del recorrido puede moverse: no pasa nada.", detalle };
      const verbo = avanza ? "avanza" : "retrocede";
      return { resumen: movidas === 1 ? `Una ficha ${verbo} 2 casillas.` : `${movidas} fichas ${verbo}n 2 casillas.`, detalle };
    }
    case "niebla-espesa":
    case "luna-sangrienta": {
      // Dos rondas completas: hasta que todos hayan jugado dos turnos.
      p.global = { id: evento.id, turnos: p.jugadores.length * RONDAS_GLOBAL };
      return {
        resumen:
          evento.id === "niebla-espesa"
            ? "Nadie puede capturar durante 2 rondas."
            : "Escudos, protecciones, fortalezas y Refugios no sirven durante 2 rondas.",
        detalle,
      };
    }
    case "arenas-movedizas": {
      for (const j of p.jugadores) j.maldicion = Math.max(j.maldicion, 1);
      return { resumen: "Todas las razas quedan ralentizadas durante su próximo turno.", detalle };
    }
    case "llamado-del-portal": {
      const salen: RazaId[] = [];
      for (const j of p.jugadores) {
        const ficha = fichasDe(p, j.raza).find((f) => f.rel === null);
        if (!ficha) continue;
        if (ocupantes(p, idxSalida(j.raza)).length >= MAX_POR_CASILLA) {
          detalle.push(`Los ${nombre(j.raza)} no tienen sitio en su salida.`);
          continue;
        }
        ficha.rel = 0;
        salen.push(j.raza);
      }
      sincronizarFortalezas(p);
      if (!salen.length) return { resumen: "Nadie puede sacar una ficha: no pasa nada.", detalle };
      return { resumen: `Sacan una ficha de su base: ${salen.map(nombre).join(", ")}.`, detalle };
    }
  }
  return { resumen: "No pasa nada.", detalle };
}

/** Aplica el evento y devuelve qué pasó, solo en términos de juego (el lore va en la descripción). */
function resolverEvento(p: Partida, evento: EventoDef, j: Jugador): Resolucion {
  const detalle: string[] = [];
  const tipo = evento.tipo;
  const efecto = (r: RazaId) => MATRIZ_EFECTOS[r][tipo];
  const enTablero = p.fichas.filter(enRecorrido);
  const los = (r: RazaId) => `los ${nombre(r)}`;

  // Juicio Divino y Estampida no dependen de la última ficha movida.
  if (evento.id === "juicio-divino" || evento.id === "estampida") {
    const candidatas = enTablero;
    if (candidatas.length < 2) {
      return { resumen: "No hay suficientes fichas en el recorrido: no pasa nada.", detalle };
    }
    const orden = [...candidatas].sort((a, b) => b.rel! - a.rel! || Math.random() - 0.5);
    const primera = orden[0];
    const ultima = orden[orden.length - 1];
    const nPrimera = -3 + MOD[efecto(primera.raza)];
    const nUltima = 3 + MOD[efecto(ultima.raza)];
    desplazar(p, primera, nPrimera);
    desplazar(p, ultima, nUltima);
    detalle.push(`Más adelantada (${nombre(primera.raza)}): ${movimiento(nPrimera, efecto(primera.raza))}.`);
    detalle.push(`Más rezagada (${nombre(ultima.raza)}): ${movimiento(nUltima, efecto(ultima.raza))}.`);
    return {
      extremos: { adelantada: primera.raza, rezagada: ultima.raza },
      resumen: `La ficha más adelantada (${nombre(primera.raza)}) retrocede y la más rezagada (${nombre(ultima.raza)}) avanza.`,
      detalle,
    };
  }

  // El evento cae sobre la última ficha movida; si ya no está en el recorrido (llegó al carril
  // final o se la comieron), sobre su ficha más adelantada que siga en él.
  const ultima = p.fichas.find((f) => f.id === j.ultimaFicha);
  const objetivo =
    ultima && enRecorrido(ultima)
      ? ultima
      : fichasDe(p, j.raza)
          .filter(enRecorrido)
          .sort((a, b) => b.rel! - a.rel!)[0];
  if (!objetivo) {
    return { resumen: "No tienes fichas en el recorrido: no pasa nada.", detalle };
  }
  const raza = objetivo.raza;
  const efectoPropio = efecto(raza);

  // Eventos de área: la matriz se aplica a cada ficha según su raza.
  if (evento.id === "rafaga-huracanada" || evento.id === "himno-de-los-angeles") {
    const centro = loopIndex(raza, objetivo.rel!);
    const afectadas = enTablero
      .filter((f) => distanciaCircular(loopIndex(f.raza, f.rel!), centro) <= 2)
      .sort((a, b) => b.rel! - a.rel!); // las de adelante primero, para que haya sitio
    let movidas = 0;
    for (const f of afectadas) {
      const e = efecto(f.raza);
      const n = 3 + MOD[e];
      desplazar(p, f, n);
      movidas++;
      detalle.push(`${capital(nombre(f.raza))}: ${movimiento(n, e)}.`);
    }
    // Dos fichas de la misma raza que se mueven igual se muestran en una sola línea.
    const unicas = [...new Set(detalle)];
    detalle.splice(0, detalle.length, ...unicas.map((l) => {
      const n = detalle.filter((x) => x === l).length;
      return n > 1 ? l.replace(":", ` (${n} fichas):`) : l;
    }));
    const resumen =
      movidas === 0
        ? "Ninguna ficha cercana se mueve."
        : movidas === 1
          ? "La única ficha afectada avanza."
          : `Las ${movidas} fichas a 2 casillas o menos avanzan.`;
    return { resumen, detalle };
  }

  if (evento.id === "derrumbe-de-rocas" || evento.id === "cadenas-sagradas") {
    const tipoBloqueo = evento.id === "cadenas-sagradas" ? "cadenas" : "rocas";
    const a = loopIndex(raza, objetivo.rel!);
    const b = (a + 1) % LOOP;
    const afectadas = enTablero.filter((f) => {
      const i = loopIndex(f.raza, f.rel!);
      return i === a || i === b;
    });
    // El bloqueo no mueve fichas: la matriz decide cuánto tiempo queda atrapada cada una.
    const exentas: string[] = [];
    const cortas: string[] = [];
    for (const f of afectadas) {
      const e = efecto(f.raza);
      if (f.proteccion) {
        f.proteccion = false;
        exentas.push(f.id);
        detalle.push(`${nombre(f.raza)}: su protección se gasta y puede salir.`);
      } else if (e === "positivo") {
        cortas.push(f.id);
        detalle.push(`${nombre(f.raza)}: atrapada 1 turno (+1 a favor).`);
      } else {
        detalle.push(`${nombre(f.raza)}: atrapada 2 turnos.`);
      }
    }
    p.contador += 1;
    p.derrumbes = [...p.derrumbes, { id: p.contador, tipo: tipoBloqueo, celdas: [a, b], raza: j.raza, turnos: 2, exentas, cortas }];
    actualizarBloqueos(p);
    return { resumen: "Esta casilla y la siguiente quedan bloqueadas 2 turnos: nadie entra ni sale.", detalle };
  }

  // Eventos de una sola ficha: la última movida por el jugador.
  const mod = MOD[efectoPropio];
  const idxObjetivo = loopIndex(raza, objetivo.rel!);
  /** Deja preparada la animación del evento sobre la casilla de la ficha. */
  const efectoEn = (clase: EfectoTablero["clase"]) => {
    p.contador += 1;
    p.efectoTablero = { id: p.contador, clase, raza, idx: loopIndex(raza, objetivo.rel!) };
  };
  /** ¿La ficha puede quedarse donde está ahora (recorrido, sin derrumbe y con sitio)? */
  const destinoLibre = (f: Ficha) => {
    if (f.rel! < REL_MIN || f.rel! > REL_ENTRADA) return false;
    const idx = loopIndex(f.raza, f.rel!);
    return !derrumbeEn(p, idx) && ocupantes(p, idx).filter((o) => o.id !== f.id).length < MAX_POR_CASILLA;
  };
  const ajuste = () => {
    const m = movimiento(mod, efectoPropio);
    if (m) detalle.push(`Además ${m}.`);
  };

  switch (evento.id) {
    case "escudo-de-luz":
    case "tormenta-de-arena": {
      objetivo.escudo = evento.id === "escudo-de-luz" ? "luz" : "arena";
      desplazar(p, objetivo, mod);
      ajuste();
      return { resumen: `Nadie puede comer la ficha de ${los(raza)} hasta su próximo turno.`, detalle };
    }
    case "intercambio-dimensional":
    case "tromba-de-agua": {
      const idx = loopIndex(raza, objetivo.rel!);
      if (derrumbeEn(p, idx) || congelada(objetivo)) return { resumen: "La ficha está atrapada y no se puede mover: no pasa nada.", detalle };
      const cercanas = enTablero
        // También vale una ficha atrapada: queda libre y la que llega a su casilla queda atrapada.
        // Una congelada no se mueve.
        .filter((f) => f.id !== objetivo.id && !congelada(f))
        .map((f) => ({ f, d: distanciaCircular(loopIndex(f.raza, f.rel!), idx) }))
        .filter(({ d }) => d >= 1 && d <= 5);
      // Solo cuentan los intercambios posibles: ninguna de las dos fichas puede
      // pasarse de la entrada a su carril (ni saltar hacia atrás hasta ella).
      const validas = cercanas
        .filter(({ f }) => cambioValido(objetivo, loopIndex(f.raza, f.rel!)) && cambioValido(f, idx))
        .map((c) => ({ ...c, propia: c.f.raza === raza ? 1 : 0, azar: Math.random() }))
        // La más cercana; a igual distancia, antes una ficha de otra raza.
        .sort((a, b) => a.d - b.d || a.propia - b.propia || a.azar - b.azar);
      if (!cercanas.length) return { resumen: "No hay fichas a 5 casillas o menos: no pasa nada.", detalle };
      if (!validas.length) return { resumen: "Ninguna ficha cercana puede cambiar de lugar sin pasarse de su carril: no pasa nada.", detalle };
      const { f: otra, d } = validas[0];
      const idxOtra = loopIndex(otra.raza, otra.rel!);
      const liberada = turnosAtrapada(p, otra);
      otra.rel = relDesdeLoop(otra.raza, idx);
      objetivo.rel = relDesdeLoop(raza, idxOtra);
      // Si la otra estaba atrapada, la que ocupa su casilla hereda lo que queda del bloqueo.
      const heredada = turnosAtrapada(p, objetivo);
      detalle.push(`Estaban a ${casillas(d)} de distancia.`);
      if (heredada > 0) {
        const bloqueo = derrumbeEn(p, idxOtra)!.tipo === "cadenas" ? "las cadenas" : "las rocas";
        detalle.push(
          liberada > 0
            ? `La otra ficha estaba atrapada: queda libre, y la de ${los(raza)} queda atrapada bajo ${bloqueo} ${heredada === 1 ? "1 turno" : `${heredada} turnos`}.`
            : `La ficha de ${los(raza)} queda atrapada bajo ${bloqueo} ${heredada === 1 ? "1 turno" : `${heredada} turnos`}.`
        );
      } else {
        desplazar(p, objetivo, mod);
        ajuste();
      }
      const conQuien = otra.raza === raza ? "otra de sus fichas" : `la de ${los(otra.raza)}`;
      return { resumen: `La ficha de ${los(raza)} cambia de lugar con ${conQuien}.`, detalle };
    }
    case "maldicion-de-polimorfia":
    case "pantano-de-lianas": {
      // Con el efecto a favor dura 1 turno en lugar de 2; en contra, además retrocede 1.
      const turnos = efectoPropio === "positivo" ? 1 : 2;
      j.maldicion = turnos;
      if (efectoPropio === "negativo") desplazar(p, objetivo, -1);
      if (efectoPropio === "positivo") detalle.push("Dura 1 turno en lugar de 2 (+1 a favor).");
      if (efectoPropio === "negativo") detalle.push("Además retrocede 1 casilla (−1 en contra).");
      return { resumen: `Los ${nombre(raza)} quedan ralentizados ${turnos === 1 ? "durante su próximo turno" : "durante sus próximos 2 turnos"}.`, detalle };
    }
    case "ataque-de-bestia":
    case "estallido-runico": {
      if (objetivo.proteccion) {
        objetivo.proteccion = false;
        detalle.push("La protección se gasta.");
        return { resumen: "La protección detiene el golpe: la ficha no se mueve.", detalle };
      }
      const n = -5 + mod;
      desplazar(p, objetivo, n);
      const { n: comidas, premios } = atacar(p, raza, loopIndex(raza, objetivo.rel!), objetivo);
      if (efectoPropio !== "neutral") detalle.push(`${capital(movimiento(n, efectoPropio))}.`);
      if (comidas) {
        for (const valor of premios) p.bonos.push({ valor, motivo: "captura" });
        const total = premios.reduce((a, b) => a + b, 0);
        detalle.push(`Al caer se come ${comidas === 1 ? "1 ficha" : `${comidas} fichas`}: ${total ? `premio de ${total} casillas` : "sin premio, por la coraza de hierro"}.`);
      }
      return {
        resumen: `La ficha de ${los(raza)} retrocede ${casillas(Math.abs(n))}${comidas ? " y se come lo que hay donde cae" : ""}.`,
        detalle,
      };
    }
    case "simbiosis-de-enredaderas":
    case "runa-guardiana": {
      const n = 3 + mod;
      desplazar(p, objetivo, n);
      objetivo.proteccion = evento.id === "runa-guardiana" ? "runa" : "enredaderas";
      if (efectoPropio !== "neutral") detalle.push(`${capital(movimiento(n, efectoPropio))}.`);
      detalle.push("La protección anula el primer ataque o trampa hasta su próximo turno.");
      return { resumen: `La ficha de ${los(raza)} avanza ${casillas(n)} y queda protegida.`, detalle };
    }
    case "trance-celestial":
    case "esporas-del-letargo": {
      // Se mueve lo que diga la matriz y luego queda congelada (y nadie puede comerla).
      desplazar(p, objetivo, mod);
      ajuste();
      objetivo.congelada = 1;
      efectoEn("congelar");
      return { resumen: `La ficha de ${los(raza)} queda congelada durante su próximo turno, pero nadie puede comerla.`, detalle };
    }
    case "faro-de-la-aurora":
    case "brote-del-bosque": {
      const enBase = fichasDe(p, raza).find((f) => f.rel === null);
      const victima = victimaEnSalida(p, raza);
      const cabe = ocupantes(p, idxSalida(raza)).length - (victima ? 1 : 0) < MAX_POR_CASILLA;
      if (!enBase || !cabe) {
        const n = 2 + mod;
        desplazar(p, objetivo, n);
        if (enBase) detalle.push("Tu Salida está llena.");
        if (efectoPropio !== "neutral") detalle.push(`${capital(movimiento(n, efectoPropio))}.`);
        efectoEn("brote");
        return { resumen: `${enBase ? "No hay sitio en la Salida" : "No hay fichas en la base"}: la ficha de ${los(raza)} avanza ${casillas(n)}.`, detalle };
      }
      enBase.rel = 0;
      if (victima) {
        const c = comer(p, victima);
        est(p, raza).comidas += 1;
        herirConEspinas(p, enBase, c.espinas);
        if (c.premio > 0) p.bonos.push({ valor: c.premio, motivo: "captura" });
        detalle.push(`Al salir se come una ficha de ${los(victima.raza)}: ${c.premio ? `premio de ${c.premio} casillas` : "sin premio, por la coraza de hierro"}.`);
      }
      if (mod > 0) {
        desplazar(p, objetivo, 1);
        detalle.push("Además tu ficha avanza 1 casilla (+1 a favor).");
      } else if (mod < 0) {
        desplazar(p, objetivo, -1);
        detalle.push("Pero tu ficha retrocede 1 casilla (−1 en contra).");
      }
      sincronizarFortalezas(p);
      p.efectoTablero = { id: ++p.contador, clase: "brote", raza, idx: idxSalida(raza) };
      return { resumen: `Los ${nombre(raza)} sacan una ficha de su base.`, detalle };
    }
    case "rastro-de-sangre":
    case "sello-del-cazador": {
      desplazar(p, objetivo, mod);
      ajuste();
      objetivo.marca = { turnos: 2, extra: 10 };
      efectoEn("marcar");
      return { resumen: `La ficha de ${los(raza)} queda marcada 2 turnos: quien se la coma gana ${BONO_CAPTURA + 10} casillas de premio.`, detalle };
    }
    case "coraza-de-hierro": {
      const n = 5 + mod;
      objetivo.espinas = { turnos: 2, n };
      if (efectoPropio !== "neutral") detalle.push(`Las espinas hacen retroceder ${casillas(n)}${MAS[efectoPropio]}.`);
      efectoEn("espinas");
      return { resumen: `Durante 2 turnos, quien se coma la ficha de ${los(raza)} retrocede ${casillas(n)} y no gana premio.`, detalle };
    }
    case "destierro-arcano":
    case "tierra-hostil": {
      const turnos = efectoPropio === "negativo" ? 2 : 1;
      objetivo.exilio = turnos;
      if (efectoPropio === "negativo") detalle.push("Dura 2 turnos (−1 en contra).");
      // Si está en un Refugio, sale de él: con +1 hacia delante; si no, hacia atrás
      // (si por ese lado no hay sitio, sale por el otro).
      if (refugioProtector(p, idxObjetivo)) {
        const antes = objetivo.rel!;
        for (const paso of mod > 0 ? [1, -1] : [-1, 1]) {
          objetivo.rel = antes;
          desplazar(p, objetivo, paso);
          if (objetivo.rel !== antes && !refugioProtector(p, loopIndex(raza, objetivo.rel!))) break;
          objetivo.rel = antes;
        }
        if (objetivo.rel !== antes) {
          const avanza = objetivo.rel! > antes;
          detalle.push(`Sale del Refugio: ${avanza ? "avanza" : "retrocede"} 1 casilla${avanza && mod > 0 ? " (+1 a favor)" : ""}.`);
        } else detalle.push("No hay sitio para salir del Refugio: se queda en él.");
      }
      efectoEn("exilio");
      return { resumen: `La ficha de ${los(raza)} no puede entrar en un Refugio durante ${turnos === 1 ? "su próximo turno" : "sus próximos 2 turnos"}.`, detalle };
    }
    case "runa-de-la-fortuna":
    case "bendicion-estelar": {
      j.fortuna = Math.max(j.fortuna ?? 0, 2);
      desplazar(p, objetivo, mod);
      ajuste();
      efectoEn("fortuna");
      return { resumen: `En sus próximos 2 turnos, los dados de ${los(raza)} que saquen 1 o 2 cuentan como 3.`, detalle };
    }
    case "muralla-de-piedra": {
      p.contador += 1;
      p.muros = [...(p.muros ?? []), { id: p.contador, idx: idxObjetivo, raza, turnos: 1 }];
      // Con +1 la ficha queda delante del muro; con −1, detrás.
      if (mod !== 0) {
        objetivo.rel = objetivo.rel! + mod;
        if (!destinoLibre(objetivo)) objetivo.rel = objetivo.rel! - mod;
        else detalle.push(mod > 0 ? "Tu ficha queda 1 casilla delante del muro (+1 a favor)." : "Tu ficha queda 1 casilla detrás del muro (−1 en contra).");
      }
      efectoEn("muro");
      return { resumen: `Se alza una muralla en la casilla de ${los(raza)}: nadie puede cruzarla hasta el final de su próximo turno.`, detalle };
    }
  }
  return { resumen: "No pasa nada.", detalle };
}

const S = (t: string): Segmento => ({ t });
/** Número o frase afectada por la matriz: en color si es a favor o en contra. */
const N = (t: string, e: EfectoMatriz): Segmento => (e === "neutral" ? { t } : { t, e });

/**
 * Efecto de un evento con los números ya ajustados por la matriz para la raza del jugador
 * (en Juicio Divino y Estampida, para la raza de cada ficha afectada).
 */
export function textoEvento(evento: EventoDef, e: EfectoMatriz, extremos?: { adelantada: RazaId; rezagada: RazaId }): Segmento[] {
  const m = MOD[e];
  switch (evento.id) {
    case "escudo-de-luz":
    case "tormenta-de-arena":
      return m === 0
        ? [S("No te pueden comer hasta tu próximo turno.")]
        : [S("No te pueden comer hasta tu próximo turno y "), N(m > 0 ? "avanzas 1 casilla" : "retrocedes 1 casilla", e), S(".")];
    case "juicio-divino":
    case "estampida": {
      const ea = extremos ? MATRIZ_EFECTOS[extremos.adelantada][evento.tipo] : "neutral";
      const er = extremos ? MATRIZ_EFECTOS[extremos.rezagada][evento.tipo] : "neutral";
      const quien = (r?: RazaId) => (r ? ` (${nombre(r)})` : "");
      return [
        S(`La ficha más adelantada${quien(extremos?.adelantada)} retrocede `),
        N(casillas(3 - MOD[ea]), ea),
        S(` y la más rezagada${quien(extremos?.rezagada)} avanza `),
        N(String(3 + MOD[er]), er),
        S("."),
      ];
    }
    case "intercambio-dimensional":
    case "tromba-de-agua":
      return m === 0
        ? [S("Tu ficha cambia de lugar con la más cercana a 5 casillas o menos.")]
        : [S("Tu ficha cambia de lugar con la más cercana a 5 casillas o menos y "), N(m > 0 ? "avanza 1 casilla" : "retrocede 1 casilla", e), S(".")];
    case "maldicion-de-polimorfia":
    case "pantano-de-lianas":
      if (m > 0) return [S("Quedas ralentizado "), N("1 turno", e), S(".")];
      if (m < 0) return [S("Quedas ralentizado 2 turnos y "), N("retrocedes 1 casilla", e), S(".")];
      return [S("Quedas ralentizado 2 turnos.")];
    case "ataque-de-bestia":
    case "estallido-runico":
      return [S("Tu ficha retrocede "), N(casillas(5 - m), e), S(". Si cae sobre otra, la come.")];
    case "simbiosis-de-enredaderas":
    case "runa-guardiana":
      return [S("Avanzas "), N(casillas(3 + m), e), S(" y anulas el primer ataque o trampa hasta tu próximo turno.")];
    case "trance-celestial":
    case "esporas-del-letargo":
      return m === 0
        ? [S("Tu ficha queda congelada durante tu próximo turno, pero nadie puede comerla.")]
        : [S("Tu ficha "), N(m > 0 ? "avanza 1 casilla" : "retrocede 1 casilla", e), S(" y queda congelada durante tu próximo turno, pero nadie puede comerla.")];
    case "faro-de-la-aurora":
    case "brote-del-bosque":
      if (m > 0) return [S("Sacas una ficha a tu Salida "), N("y avanzas 1 casilla", e), S(". Si no tienes ninguna en la base, avanzas "), N("3", e), S(".")];
      if (m < 0) return [S("Sacas una ficha a tu Salida, "), N("pero tu ficha retrocede 1 casilla", e), S(". Si no tienes ninguna en la base, avanzas "), N("1", e), S(".")];
      return [S("Sacas una ficha a tu Salida. Si no tienes ninguna en la base, avanzas 2.")];
    case "rastro-de-sangre":
    case "sello-del-cazador":
      return m === 0
        ? [S("Tu ficha queda marcada 2 turnos: quien se la coma gana 10 casillas más de premio.")]
        : [S("Tu ficha "), N(m > 0 ? "avanza 1 casilla" : "retrocede 1 casilla", e), S(" y queda marcada 2 turnos: quien se la coma gana 10 casillas más de premio.")];
    case "coraza-de-hierro":
      return [S("Durante 2 turnos, quien se coma tu ficha retrocede "), N(casillas(5 + m), e), S(" y no gana premio.")];
    case "destierro-arcano":
    case "tierra-hostil":
      if (m > 0) return [S("Tu ficha no puede entrar en un Refugio durante tu próximo turno; si está en uno, "), N("sale 1 casilla hacia delante", e), S(".")];
      if (m < 0) return [S("Tu ficha no puede entrar en un Refugio durante "), N("tus próximos 2 turnos", e), S("; si está en uno, sale 1 casilla hacia atrás.")];
      return [S("Tu ficha no puede entrar en un Refugio durante tu próximo turno; si está en uno, sale 1 casilla hacia atrás.")];
    case "runa-de-la-fortuna":
    case "bendicion-estelar":
      return m === 0
        ? [S("Durante tus próximos 2 turnos, los dados que saquen 1 o 2 cuentan como 3.")]
        : [S("Tu ficha "), N(m > 0 ? "avanza 1 casilla" : "retrocede 1 casilla", e), S(" y, durante tus próximos 2 turnos, los dados que saquen 1 o 2 cuentan como 3.")];
    case "muralla-de-piedra":
      if (m > 0) return [S("En tu casilla se alza una muralla que nadie puede cruzar hasta el final de tu próximo turno; "), N("tu ficha queda delante", e), S(".")];
      if (m < 0) return [S("En tu casilla se alza una muralla que nadie puede cruzar hasta el final de tu próximo turno; "), N("tu ficha queda detrás", e), S(".")];
      return [S("En tu casilla se alza una muralla que nadie puede cruzar hasta el final de tu próximo turno.")];
    case "rafaga-huracanada":
    case "himno-de-los-angeles":
      return m === 0
        ? [S("Las fichas a 2 casillas o menos avanzan 3.")]
        : [S("Las fichas a 2 casillas o menos avanzan 3; las tuyas, "), N(String(3 + m), e), S(".")];
    case "derrumbe-de-rocas":
    case "cadenas-sagradas":
      return m > 0
        ? [S("Esa casilla y la siguiente se bloquean 2 turnos; tu ficha sale en "), N("1 turno", e), S(".")]
        : [S("Esa casilla y la siguiente se bloquean 2 turnos.")];
  }
  return [S(evento.efecto)];
}

function capital(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ---------------- Habilidades activas ---------------- */

/** Una ficha que se puede (o no) elegir como objetivo de la habilidad, y por qué no. */
export interface ObjetivoHabilidad {
  fichaId: string;
  valido: boolean;
  motivo?: string;
}

/**
 * La activa que puede usar ahora el jugador de turno, o null. Solo al empezar su turno,
 * antes de lanzar los dados (no tras unos pares), y si no está esperando el enfriamiento.
 */
export function activaDisponible(p: Partida): HabilidadId | null {
  if (p.fase !== "tirar" || p.ganador || p.dadosOriginales !== null) return null;
  const j = jugadorActual(p);
  const h = j.habilidad ? HABILIDADES[j.habilidad] : null;
  if (!h || h.tipo !== "activa" || (j.enfriamiento ?? 0) > 0) return null;
  return h.id;
}

/** Casillas que avanzaría la ficha `a` para llegar a la casilla de `b` (por su propio camino). */
function distanciaPorDelante(a: Ficha, b: Ficha): number {
  return relDesdeLoop(a.raza, loopIndex(b.raza, b.rel!)) - a.rel!;
}

/** Guadaña Espectral: por qué la ficha `a` no puede segar a `b` (null si puede). */
function motivoGuadana(p: Partida, a: Ficha, b: Ficha): string | null {
  if (b.raza === a.raza) return "Es una ficha tuya.";
  if (!enRecorrido(b)) return b.rel === null ? "Está en la base." : "Está a salvo en el carril final.";
  const d = distanciaPorDelante(a, b);
  const alcance = AJUSTE_HABILIDADES.alcanceGuadana;
  if (d < 1 || d > alcance || a.rel! + d > REL_ENTRADA) return `No está a ${casillas(alcance)} o menos por delante de tu ficha.`;
  const idx = loopIndex(b.raza, b.rel!);
  // La guadaña alcanza también en los Refugios; solo las Salidas siguen a salvo.
  if (casillaSegura(p, idx) && tipoCasilla(idx).tipo === "salida") return "Está en una Salida.";
  if (niebla(p)) return "La Niebla Espesa no deja comer a nadie.";
  if (fortalezaEn(p, idx)) return "Está en una fortaleza.";
  if (derrumbeEn(p, idx)) return "Está bajo un bloqueo.";
  if (resisteSinGastar(p, b)) return "Está protegida.";
  if (cortaElPaso(p, a, a.rel! + d)) return "Una fortaleza o una muralla corta el camino.";
  return null;
}

/**
 * Qué fichas se pueden elegir ahora para la activa del jugador de turno (con el motivo de las
 * que no). Las de dos pasos (Túnel, Guadaña) primero piden una ficha propia y luego, con
 * `primera`, el objetivo. Solo incluye fichas que están en el tablero (no en la base).
 */
export function objetivosHabilidad(p: Partida, primera?: string): ObjetivoHabilidad[] {
  const id = activaDisponible(p);
  if (!id) return [];
  const raza = jugadorActual(p).raza;
  const a = primera ? p.fichas.find((f) => f.id === primera && f.raza === raza && enRecorrido(f) && !inmovil(p, f)) : undefined;
  if (primera && !a) return [];
  const propias = fichasDe(p, raza).filter(enRecorrido);
  const res: ObjetivoHabilidad[] = [];
  for (const f of p.fichas) {
    if (f.rel === null) continue;
    const no = (motivo: string) => res.push({ fichaId: f.id, valido: false, motivo });
    const enCarril = !enRecorrido(f);
    switch (id) {
      case "formacion-de-escudos":
        if (f.raza !== raza) no("Elige una ficha tuya.");
        else if (enCarril) no("Ya está a salvo en el carril final.");
        else res.push({ fichaId: f.id, valido: true });
        break;
      case "raices-atrapantes": {
        const alcance = AJUSTE_HABILIDADES.alcanceRaices;
        if (f.raza === raza) no("Elige una ficha rival.");
        else if (enCarril) no("En el carril final nadie puede atraparla.");
        else if (inmovil(p, f)) no("Ya no puede moverse.");
        else if (!propias.some((o) => distanciaCircular(loopIndex(o.raza, o.rel!), loopIndex(f.raza, f.rel!)) <= alcance))
          no(`Está a más de ${casillas(alcance)} de tus fichas.`);
        else res.push({ fichaId: f.id, valido: true });
        break;
      }
      case "tunel": {
        const alcance = AJUSTE_HABILIDADES.alcanceTunel;
        if (!a) {
          if (f.raza !== raza) no("Primero elige una ficha tuya.");
          else if (enCarril) no("Está en el carril final.");
          else if (inmovil(p, f)) no("Está atrapada y no puede moverse.");
          else res.push({ fichaId: f.id, valido: true });
          break;
        }
        if (f.id === a.id) break;
        const idxA = loopIndex(a.raza, a.rel!);
        if (enCarril) no("Está en el carril final.");
        else if (congelada(f)) no("Está congelada y no puede moverse.");
        else {
          const idxF = loopIndex(f.raza, f.rel!);
          const d = distanciaCircular(idxA, idxF);
          if (d === 0) no("Ya está en la misma casilla.");
          else if (d > alcance) no(`Está a más de ${casillas(alcance)}.`);
          else if (!cambioValido(a, idxF)) no("Tu ficha se pasaría de la entrada a su carril.");
          else if (!cambioValido(f, idxA)) no("Esa ficha se pasaría de la entrada a su carril.");
          else res.push({ fichaId: f.id, valido: true });
        }
        break;
      }
      case "guadana-espectral": {
        if (!a) {
          if (f.raza !== raza) no("Primero elige una ficha tuya.");
          else if (enCarril) no("Está en el carril final.");
          else if (inmovil(p, f)) no("Está atrapada y no puede moverse.");
          else if (!p.fichas.some((b) => b.rel !== null && motivoGuadana(p, f, b) === null))
            no(`No tiene ninguna ficha rival a ${casillas(AJUSTE_HABILIDADES.alcanceGuadana)} o menos por delante que pueda comer.`);
          else res.push({ fichaId: f.id, valido: true });
          break;
        }
        if (f.id === a.id) break;
        const motivo = motivoGuadana(p, a, f);
        if (motivo) no(motivo);
        else res.push({ fichaId: f.id, valido: true });
        break;
      }
    }
  }
  return res;
}

/** ¿Hay algún objetivo válido para la activa? (si no, el botón no se puede usar). */
export function activaUsable(p: Partida): boolean {
  return objetivosHabilidad(p).some((o) => o.valido);
}

/** Lo que muestra el tablero al elegir objetivos de la activa (ver `seleccionHabilidad`). */
export interface SeleccionHabilidad {
  /** Pasos en pantalla: 1 (Formación) o 2 (primero la ficha propia que la usa, luego el objetivo). */
  pasos: 1 | 2;
  /** Fichas que se pueden tocar en este paso (las no válidas, con su motivo). */
  objetivos: ObjetivoHabilidad[];
  /** Casillas del recorrido al alcance de la ficha elegida (vacío en el primer paso). */
  rango: number[];
}

/**
 * Selección en pantalla de la activa: primero la ficha propia que usa la habilidad (solo
 * las del recorrido, válidas si tienen algún objetivo a su alcance) y luego, con `primera`,
 * el objetivo y las casillas al alcance de esa ficha. Raíces Atrapantes también se elige en
 * dos pasos en pantalla, pero al motor solo se le pasa la ficha rival.
 */
export function seleccionHabilidad(p: Partida, primera?: string): SeleccionHabilidad {
  const id = activaDisponible(p);
  if (!id) return { pasos: 1, objetivos: [], rango: [] };
  const raza = jugadorActual(p).raza;
  const pasos = id === "formacion-de-escudos" ? 1 : 2;
  const idxDe = (f: Ficha) => loopIndex(f.raza, f.rel!);
  const alcance =
    id === "raices-atrapantes" ? AJUSTE_HABILIDADES.alcanceRaices
    : id === "tunel" ? AJUSTE_HABILIDADES.alcanceTunel
    : id === "guadana-espectral" ? AJUSTE_HABILIDADES.alcanceGuadana
    : AJUSTE_HABILIDADES.alcanceFormacion;
  const raicesValidas = id === "raices-atrapantes" ? objetivosHabilidad(p).filter((o) => o.valido) : [];
  /** Rivales que la ficha `a` puede atrapar con las raíces. */
  const raicesDesde = (a: Ficha) =>
    raicesValidas.filter((o) => {
      const b = p.fichas.find((x) => x.id === o.fichaId)!;
      return distanciaCircular(idxDe(a), idxDe(b)) <= alcance;
    });

  const a = primera ? p.fichas.find((f) => f.id === primera && f.raza === raza && enRecorrido(f)) : undefined;
  if (!a || pasos === 1) {
    // Primer paso: las fichas propias del recorrido.
    const base = id === "formacion-de-escudos" || id === "raices-atrapantes" ? [] : objetivosHabilidad(p);
    const objetivos: ObjetivoHabilidad[] = fichasDe(p, raza)
      .filter(enRecorrido)
      .map((f) => {
        if (id === "formacion-de-escudos") return { fichaId: f.id, valido: true };
        if (id === "raices-atrapantes") {
          if (inmovil(p, f)) return { fichaId: f.id, valido: false, motivo: "Está atrapada y no puede moverse." };
          return raicesDesde(f).length > 0
            ? { fichaId: f.id, valido: true }
            : { fichaId: f.id, valido: false, motivo: `No tiene ninguna ficha rival a ${casillas(alcance)} o menos que pueda atrapar.` };
        }
        const o = base.find((x) => x.fichaId === f.id);
        if (!o?.valido) return o ?? { fichaId: f.id, valido: false, motivo: "No puede usarla ahora." };
        if (id === "tunel" && !objetivosHabilidad(p, f.id).some((x) => x.valido))
          return { fichaId: f.id, valido: false, motivo: `No tiene ninguna ficha a ${casillas(alcance)} o menos con la que cambiarse.` };
        return o;
      });
    return { pasos, objetivos, rango: [] };
  }

  // Segundo paso: casillas al alcance de la ficha elegida y los objetivos.
  const desde = idxDe(a);
  const rango: number[] = [];
  if (id === "guadana-espectral") {
    for (let d = 1; d <= alcance && a.rel! + d <= REL_ENTRADA; d++) rango.push(loopIndex(a.raza, a.rel! + d));
  } else {
    for (let idx = 0; idx < LOOP; idx++) {
      const d = distanciaCircular(desde, idx);
      if (d >= 1 && d <= alcance) rango.push(idx);
    }
  }
  let objetivos: ObjetivoHabilidad[];
  if (id === "raices-atrapantes") {
    const validos = new Set(raicesDesde(a).map((o) => o.fichaId));
    objetivos = objetivosHabilidad(p).map((o) =>
      validos.has(o.fichaId) ? o : o.valido ? { fichaId: o.fichaId, valido: false, motivo: `Está a más de ${casillas(alcance)} de tu ficha.` } : o
    );
  } else objetivos = objetivosHabilidad(p, a.id);
  return { pasos, objetivos: objetivos.filter((o) => o.fichaId !== a.id), rango };
}

/** Usa la activa del jugador de turno sobre `fichaId` (y `otraId`, en las de dos pasos). */
export function usarHabilidad(prev: Partida, fichaId: string, otraId?: string): Partida {
  const id = activaDisponible(prev);
  if (!id) return prev;
  const h = HABILIDADES[id];
  if (!objetivosHabilidad(prev).find((o) => o.fichaId === fichaId)?.valido) return prev;
  if (h.pasos === 2 && (!otraId || !objetivosHabilidad(prev, fichaId).find((o) => o.fichaId === otraId)?.valido)) return prev;
  const p = clonar(prev);
  const j = jugadorActual(p);
  const f = p.fichas.find((x) => x.id === fichaId)!;
  const o = otraId ? p.fichas.find((x) => x.id === otraId) : undefined;
  const raza = nombre(j.raza);
  switch (id) {
    case "formacion-de-escudos": {
      const centro = loopIndex(f.raza, f.rel!);
      const cubiertas = fichasDe(p, j.raza).filter(
        (x) => enRecorrido(x) && distanciaCircular(loopIndex(x.raza, x.rel!), centro) <= AJUSTE_HABILIDADES.alcanceFormacion
      );
      for (const x of cubiertas) x.escudo = "formacion";
      p.sonido = { id: ++p.contador, sonido: "formacion-de-escudos" };
      p.efectoTablero = { id: ++p.contador, clase: "escudos", raza: j.raza, idx: centro, otras: cubiertas.map((x) => loopIndex(x.raza, x.rel!)) };
      const texto = `¡Formación de Escudos! ${cubiertas.length === 1 ? "Una ficha" : `${cubiertas.length} fichas`} de los ${raza} quedan con escudo hasta su próximo turno.`;
      registrar(p, texto, j.raza);
      avisar(p, "¡Formación de Escudos!");
      break;
    }
    case "raices-atrapantes": {
      p.sonido = { id: ++p.contador, sonido: "raices-atrapantes" };
      p.efectoTablero = { id: ++p.contador, clase: "raices", raza: j.raza, idx: loopIndex(f.raza, f.rel!) };
      if (f.proteccion && !lunaSangrienta(p)) {
        f.proteccion = false;
        registrar(p, `Las raíces de los ${raza} brotan, pero la protección de la ficha de los ${nombre(f.raza)} la libra.`, j.raza);
        avisar(p, "¡Raíces Atrapantes! Sin efecto");
      } else {
        f.raices = AJUSTE_HABILIDADES.turnosRaices;
        const turnos = f.raices === 1 ? "1 turno" : `${f.raices} turnos`;
        registrar(p, `¡Raíces Atrapantes! Una ficha de los ${nombre(f.raza)} queda atrapada ${turnos}.`, j.raza);
        avisar(p, "¡Raíces Atrapantes!");
      }
      break;
    }
    case "tunel": {
      const idxA = loopIndex(f.raza, f.rel!);
      const idxB = loopIndex(o!.raza, o!.rel!);
      f.rel = relDesdeLoop(f.raza, idxB);
      o!.rel = relDesdeLoop(o!.raza, idxA);
      p.sonido = { id: ++p.contador, sonido: "tunel" };
      p.efectoTablero = { id: ++p.contador, clase: "tunel", raza: j.raza, idx: idxA, otras: [idxB] };
      const conQuien = o!.raza === j.raza ? "otra de sus fichas" : `una ficha de los ${nombre(o!.raza)}`;
      // La raza de la ficha rival sale aturdida del túnel: ralentizada en su próximo turno.
      const rival = o!.raza !== j.raza ? p.jugadores.find((x) => x.raza === o!.raza) : undefined;
      const turnos = AJUSTE_HABILIDADES.turnosRalentizaTunel;
      if (rival && turnos > 0) rival.maldicion = Math.max(rival.maldicion, turnos);
      const extra = rival && turnos > 0 ? ` Los ${nombre(rival.raza)} quedan ralentizados ${turnos === 1 ? "su próximo turno" : `${turnos} turnos`}.` : "";
      registrar(p, `¡Túnel! Una ficha de los ${raza} cambia de lugar con ${conQuien}.${extra}`, j.raza);
      avisar(p, "¡Túnel!");
      break;
    }
    case "guadana-espectral": {
      const d = distanciaPorDelante(f, o!);
      const desde = loopIndex(f.raza, f.rel!);
      const hacia = loopIndex(o!.raza, o!.rel!);
      if (o!.marca?.botin) contar(p, j.raza, "botinesComidos");
      // Sin premio: el golpe seguro ya es la ventaja.
      const c = comer(p, o!);
      f.rel = f.rel! + d;
      est(p, j.raza).comidas += 1;
      registrar(p, `¡Guadaña Espectral! Los ${raza} siegan una ficha de los ${nombre(o!.raza)}, sin premio.`, j.raza);
      avisar(p, "¡Guadaña Espectral!");
      if (p.golpe?.tipo === "captura") p.golpe = { ...p.golpe, tipo: "guadana" };
      p.efectoTablero = { id: ++p.contador, clase: "guadana", raza: j.raza, idx: hacia, otras: [desde] };
      herirConEspinas(p, f, c.espinas);
      // La sombra de la guadaña cubre a la ficha hasta su próximo turno.
      if (AJUSTE_HABILIDADES.guadanaEscudo) f.escudo = "guadana";
      break;
    }
  }
  j.enfriamiento = AJUSTE_HABILIDADES.enfriamiento[id] ?? 4;
  const e = est(p, j.raza);
  e.habilidades = (e.habilidades ?? 0) + 1;
  sincronizarFortalezas(p);
  actualizarBloqueos(p);
  return p;
}

/* ---------------- Consultas para la interfaz ---------------- */

export function fichasMovibles(p: Partida): Set<string> {
  return new Set(movimientosLegales(p).map((m) => m.fichaId));
}

export { REL_ENTRADA, REL_META_INI };
