/* ============================================================
   Logros y Esquirlas Lunares. Lo usan la app (para mostrarlos)
   y el servidor (que es quien los da: nadie se los puede dar solo).

   - Solo cuentan las partidas en línea terminadas con al menos dos personas.
   - Quien abandona una partida no gana nada de ella.
   - Los logros "incrementales" no tienen tope: cada nivel pide algo más que el anterior.
   ============================================================ */
import type { RazaId } from "./types";
import type { Estadisticas, Partida } from "./digital/engine";

export type Dificultad = "facil" | "media" | "dificil" | "secreto";
export type Categoria = "progreso" | "raza" | "hazanas" | "portal" | "social" | "secretos";

export interface DefLogro {
  id: string;
  nombre: string;
  /** Qué hay que hacer para ganarlo. */
  como: string;
  categoria: Categoria;
  /** Logro de una sola vez (con su dificultad) o incremental (con la base de sus niveles). */
  dificultad?: Dificultad;
  base?: number;
  /** Símbolo de la insignia. */
  simbolo: string;
  /** Qué se cuenta ("partidas", "victorias"…), para mostrar el progreso. */
  unidad?: string;
  /** De una sola vez: cuánto hay que reunir (el progreso va de 0 a meta). */
  meta?: number;
  /** El progreso es el mejor resultado en una sola partida (no la suma). */
  record?: boolean;
}

export const CATEGORIAS: { id: Categoria; nombre: string }[] = [
  { id: "progreso", nombre: "Progreso" },
  { id: "raza", nombre: "Razas" },
  { id: "hazanas", nombre: "Hazañas" },
  { id: "portal", nombre: "El Portal y los dados" },
  { id: "social", nombre: "Compañía" },
  { id: "secretos", nombre: "Secretos" },
];

const campeon = (raza: RazaId, nombre: string, simbolo: string): DefLogro => ({
  id: `campeon-${raza}`,
  nombre: `Campeón de los ${nombre}`,
  como: `Gana partidas con los ${nombre}.`,
  categoria: "raza",
  base: 1,
  simbolo,
  unidad: "victorias",
});

export const LOGROS: DefLogro[] = [
  { id: "primer-paso", nombre: "Primer Paso en la Noche", como: "Juega tu primera partida en línea.", categoria: "progreso", dificultad: "facil", simbolo: "☾", meta: 1, unidad: "partidas" },
  { id: "victoria", nombre: "¡Victoria!", como: "Gana tu primera partida en línea.", categoria: "progreso", dificultad: "facil", simbolo: "✦", meta: 1, unidad: "victorias" },
  { id: "veterano", nombre: "Veterano del Eclipse", como: "Juega partidas en línea.", categoria: "progreso", base: 5, simbolo: "◐", unidad: "partidas" },
  { id: "senor", nombre: "Señor del Portal", como: "Gana partidas en línea.", categoria: "progreso", base: 3, simbolo: "♛", unidad: "victorias" },
  { id: "devorador", nombre: "Devorador Insaciable", como: "Come fichas rivales.", categoria: "progreso", base: 10, simbolo: "⚔", unidad: "fichas comidas" },
  { id: "alma", nombre: "Alma Inmortal", como: "Que te coman 100 fichas en total.", categoria: "progreso", dificultad: "dificil", simbolo: "☥", meta: 100, unidad: "fichas perdidas" },

  campeon("humanos", "Humanos", "♜"),
  campeon("elfos", "Elfos", "❦"),
  campeon("enanos", "Enanos", "⚒"),
  campeon("nomuertos", "No-Muertos", "☠"),
  { id: "cuatro", nombre: "Las Cuatro Voluntades", como: "Gana al menos una vez con cada raza.", categoria: "raza", dificultad: "media", simbolo: "✥", meta: 4, unidad: "razas" },
  { id: "fiel", nombre: "Fiel a su Pueblo", como: "Juega 20 partidas con tu raza favorita (la de tu perfil).", categoria: "raza", dificultad: "media", simbolo: "⚑", meta: 20, unidad: "partidas" },

  { id: "masacre", nombre: "Masacre", como: "Come 10 fichas en una sola partida.", categoria: "hazanas", dificultad: "media", simbolo: "✶", meta: 10, unidad: "fichas", record: true },
  { id: "pacifista", nombre: "Pacifista", como: "Gana sin comer ninguna ficha.", categoria: "hazanas", dificultad: "media", simbolo: "❀", meta: 1 },
  { id: "doble-cosecha", nombre: "Doble Cosecha", como: "Come 2 fichas con un solo movimiento.", categoria: "hazanas", dificultad: "media", simbolo: "⚕", meta: 1 },
  { id: "intocable", nombre: "Intocable", como: "Gana sin que te coman ninguna ficha.", categoria: "hazanas", dificultad: "dificil", simbolo: "⛉", meta: 1 },
  { id: "remontada", nombre: "Remontada Imposible", como: "Gana después de haber ido último mientras un rival ya tenía 2 fichas en el carril final.", categoria: "hazanas", dificultad: "dificil", simbolo: "➶", meta: 1 },
  { id: "relampago", nombre: "Relámpago", como: "Gana lanzando los dados menos de 33 veces.", categoria: "hazanas", dificultad: "dificil", simbolo: "ϟ", meta: 1 },

  { id: "hereje", nombre: "Hereje", como: "Sufre el castigo de la magia negra (tres pares seguidos).", categoria: "portal", dificultad: "facil", simbolo: "⛧", meta: 1 },
  { id: "burlador", nombre: "Burlador del Portal", como: "Saca tres pares iguales seguidos (el botín del Portal).", categoria: "portal", dificultad: "media", simbolo: "⚂", meta: 1 },
  { id: "cazador", nombre: "Cazador de Botines", como: "Come fichas que tengan el botín del Portal.", categoria: "portal", base: 1, simbolo: "⌖", unidad: "botines" },
  { id: "luna-roja", nombre: "Testigo de la Luna Roja", como: "Juega una partida en la que caiga la Luna Sangrienta.", categoria: "portal", dificultad: "media", simbolo: "◑", meta: 1 },
  { id: "niebla", nombre: "Caminante en la Niebla", como: "Gana una partida en la que haya caído la Niebla Espesa.", categoria: "portal", dificultad: "media", simbolo: "≋", meta: 1 },
  { id: "favorito", nombre: "Favorito del Eclipse", como: "Recibe 5 eventos del Portal a tu favor en una partida.", categoria: "portal", dificultad: "media", simbolo: "✺", meta: 5, unidad: "eventos a favor", record: true },
  { id: "serpiente", nombre: "Ojos de Serpiente", como: "Saca doble 1 cuatro veces en una partida.", categoria: "portal", dificultad: "dificil", simbolo: "⚀", meta: 4, unidad: "dobles 1", record: true },

  { id: "companeros", nombre: "Compañeros de Armas", como: "Ten tu primer amigo.", categoria: "social", dificultad: "facil", simbolo: "⚭", meta: 1, unidad: "amigos" },
  { id: "concilio", nombre: "Concilio", como: "Crea un grupo y reúne en él a 4 miembros.", categoria: "social", dificultad: "media", simbolo: "⌘", meta: 4, unidad: "miembros" },
  { id: "rivales", nombre: "Rivales Eternos", como: "Juega 10 partidas en línea con el mismo amigo.", categoria: "social", dificultad: "media", simbolo: "⚔", meta: 10, unidad: "partidas" },
  { id: "mesa", nombre: "Mesa Completa", como: "Juega una partida de 4 personas, todas con cuenta.", categoria: "social", dificultad: "media", simbolo: "◈", meta: 1 },
  { id: "podio", nombre: "Primero del Podio", como: "Queda primero en el podio de un grupo de al menos 3 miembros.", categoria: "social", dificultad: "dificil", simbolo: "♔", meta: 1 },

  { id: "no-debia", nombre: "Lo que no Debía Ser", como: "Gana sin tener nunca más de una ficha a la vez en el recorrido.", categoria: "secretos", dificultad: "secreto", simbolo: "☄" },
  { id: "bromea", nombre: "El Portal Bromea", como: "Gana una partida en la que te castigó la magia negra.", categoria: "secretos", dificultad: "secreto", simbolo: "☿" },
  { id: "paciencia", nombre: "Paciencia de Piedra", como: "Quédate sin poder mover en 5 tiradas seguidas.", categoria: "secretos", dificultad: "secreto", simbolo: "⧗" },
];

export const LOGRO_POR_ID: Record<string, DefLogro> = Object.fromEntries(LOGROS.map((l) => [l.id, l]));

export const esIncremental = (l: DefLogro) => l.base !== undefined;

/* ---------------- Niveles y esquirlas ---------------- */

/** Lo que hay que reunir para el nivel `n` (1, 2, 3…): base × 1, 3, 6, 10, 15… */
export const umbral = (base: number, n: number) => (base * n * (n + 1)) / 2;

/** Nivel alcanzado con `valor` (0 si aún no llega al primero). */
export function nivelPara(base: number, valor: number): number {
  let n = 0;
  while (umbral(base, n + 1) <= valor) n++;
  return n;
}

/** Esquirlas de un logro de una sola vez, según su dificultad. */
export const ESQUIRLAS_DIFICULTAD: Record<Dificultad, number> = { facil: 50, media: 100, dificil: 200, secreto: 250 };

/** Esquirlas del nivel `n` de un logro incremental: 10, 15, 20… hasta 60. */
export const esquirlasNivel = (n: number) => Math.min(10 + 5 * (n - 1), 60);

/** Pago por partida terminada (solo las primeras del día) y premio por la primera del día. */
export const PAGO_PARTIDA = 5;
export const PAGO_VICTORIA = 10;
export const PARTIDAS_PAGADAS_DIA = 5;
export const BONO_DIARIO = 20;
/** El día cambia a medianoche de Colombia (UTC−5). */
export const diaDe = (ms: number) => new Date(ms - 5 * 3600_000).toISOString().slice(0, 10);

/** Logros que se pueden mostrar en el perfil. */
export const MAX_VITRINA = 3;

/** Abandonos: tantos en esa ventana dejan al jugador sin poder entrar a salas un rato. */
export const ABANDONOS_CASTIGO = 3;
export const VENTANA_ABANDONOS = 20 * 60_000;
export const DURACION_CASTIGO = 15 * 60_000;

/* ---------------- Lo que se gana en una partida ---------------- */

const e0 = (e: Estadisticas | undefined): Estadisticas =>
  e ?? { tiradas: 0, sumaDados: 0, pares: 0, comidas: 0, caidas: 0, casillas: 0, premios: 0, eventos: 0, eventosContra: 0, eventosFavor: 0, magia: 0, botin: 0, resistencias: 0, sinMover: 0, llegadas: 0 };

/** Logros de una sola vez que esa raza consiguió en la partida terminada. */
export function hazanasDePartida(p: Partida, raza: RazaId): string[] {
  const e = e0(p.estadisticas?.[raza]);
  const gano = p.ganador === raza;
  const globales = p.globales ?? [];
  const r: string[] = [];
  if (e.comidas >= 10) r.push("masacre");
  if ((e.dobleCosecha ?? 0) > 0) r.push("doble-cosecha");
  if (e.magia > 0) r.push("hereje");
  if (e.botin > 0) r.push("burlador");
  if (globales.includes("luna-sangrienta")) r.push("luna-roja");
  if (e.eventosFavor >= 5) r.push("favorito");
  if ((e.serpiente ?? 0) >= 4) r.push("serpiente");
  if ((e.maxRacha ?? 0) >= 5) r.push("paciencia");
  if (gano) {
    if (e.comidas === 0) r.push("pacifista");
    if (e.caidas === 0) r.push("intocable");
    if (e.fueUltimo) r.push("remontada");
    if (e.tiradas < 33) r.push("relampago");
    if (globales.includes("niebla-espesa")) r.push("niebla");
    if (e.magia > 0) r.push("bromea");
    // Partidas de antes de contar esto no tienen el dato: no cuentan.
    if (e.maxEnJuego !== undefined && e.maxEnJuego <= 1) r.push("no-debia");
  }
  return r;
}

/** Lo que suma la partida a los contadores de la cuenta. */
export function contadoresDePartida(p: Partida, raza: RazaId): { comidas: number; caidas: number; botines: number } {
  const e = e0(p.estadisticas?.[raza]);
  return { comidas: e.comidas, caidas: e.caidas, botines: e.botinesComidos ?? 0 };
}

/** Marcas de la partida para los logros "en una sola partida" (se guarda la mejor). */
export function marcasDePartida(p: Partida, raza: RazaId): Record<"masacre" | "favorito" | "serpiente", number> {
  const e = e0(p.estadisticas?.[raza]);
  return { masacre: e.comidas, favorito: e.eventosFavor, serpiente: e.serpiente ?? 0 };
}

/* ---------------- Lo que viaja entre la app y el servidor ---------------- */

export interface LogroGanado {
  id: string;
  /** Nivel (los de una sola vez: 1). */
  nivel: number;
  fecha: number;
  /** false hasta que el jugador lo ve en la lista. */
  visto: boolean;
}

export interface EstadoLogros {
  esquirlas: number;
  logros: LogroGanado[];
  /** Valor actual de lo que cuentan los incrementales (y algunos de una vez), por id. */
  progreso: Record<string, number>;
  vitrina: string[];
}

/** Un logro para mostrar en un perfil. */
export interface LogroMostrado {
  id: string;
  nivel: number;
}

/** Lo que ganó un jugador al terminar una partida (o al revisar sus logros). */
export interface Recompensa {
  /** Esquirlas que tiene ahora. */
  total: number;
  /** De dónde salieron las de esta vez. */
  detalle: { motivo: string; cantidad: number }[];
  logros: LogroMostrado[];
}
