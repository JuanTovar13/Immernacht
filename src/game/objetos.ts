/* ============================================================
   Altar del Eclipse: objetos estéticos que se consiguen ofrendando
   Esquirlas Lunares (gacha). Lo comparten el juego y el servidor:
   el catálogo, las probabilidades y la regla de cada ofrenda.
   Las ofrendas se tiran SIEMPRE en el servidor.
   ============================================================ */

import type { RazaId } from "./types";

export type TipoObjeto = "icono" | "emote" | "marco" | "dado" | "tarjeta" | "tablero" | "fichas";
export type Rareza = "comun" | "raro" | "epico" | "legendario";

export const RAREZAS: Rareza[] = ["comun", "raro", "epico", "legendario"];

export const INFO_RAREZA: Record<Rareza, { nombre: string; color: string; claro: string }> = {
  comun: { nombre: "Común", color: "#b9bfcc", claro: "#e4e8f0" },
  raro: { nombre: "Raro", color: "#5aa8f0", claro: "#bfe0ff" },
  epico: { nombre: "Épico", color: "#b27fe8", claro: "#e3cfff" },
  legendario: { nombre: "Legendario", color: "#f2c94c", claro: "#fff0b8" },
};

/**
 * Qué es cada tipo y dónde se ve:
 * - icono, marco, emote (comunes y raros): foto de perfil, borde de la foto y emotes de la sala y la partida.
 * - dado, tarjeta (épicos): aspecto de los dados y borde de la tarjeta del jugador en la sala de espera.
 * - tablero, fichas (legendarios): el tablero solo lo ve quien lo tiene (también sin conexión);
 *   las fichas las ven todos, aplicadas a la raza con la que juega quien las tiene.
 */
export const INFO_TIPO: Record<TipoObjeto, { nombre: string; plural: string; equipable: boolean }> = {
  icono: { nombre: "Foto de perfil", plural: "Fotos", equipable: true },
  marco: { nombre: "Borde de perfil", plural: "Bordes", equipable: true },
  emote: { nombre: "Emote", plural: "Emotes", equipable: false },
  dado: { nombre: "Dados", plural: "Dados", equipable: true },
  tarjeta: { nombre: "Borde de tarjeta", plural: "Tarjetas", equipable: true },
  tablero: { nombre: "Tablero", plural: "Tableros", equipable: true },
  fichas: { nombre: "Fichas", plural: "Fichas", equipable: true },
};
export const TIPOS: TipoObjeto[] = ["icono", "marco", "emote", "dado", "tarjeta", "tablero", "fichas"];
/** Los tipos que se equipan (uno de cada uno a la vez). Los emotes se usan todos los que se tengan. */
export const TIPOS_EQUIPABLES = TIPOS.filter((t) => INFO_TIPO[t].equipable) as Exclude<TipoObjeto, "emote">[];
export type TipoEquipable = Exclude<TipoObjeto, "emote">;

/** Anillo de colores alrededor de la foto de perfil, o borde de la tarjeta en la sala de espera. */
export interface EstiloMarco {
  colores: string[];
  /** Resplandor alrededor. */
  brillo?: boolean;
  /** Los colores giran despacio. */
  giro?: boolean;
  /**
   * Arte del borde (public/altar/bordes), cuadrado y con fondo transparente. Ocupa el lugar del
   * avatar y la foto va dentro del hueco: `hueco` es su diámetro y `centroY` la altura de su
   * centro, ambos en fracción del lado. Si la imagen no carga, se usa el anillo de `colores`.
   */
  imagen?: { src: string; hueco: number; centroY: number };
}

/** Aspecto de los dados propios en la partida. Sin `borde`, el borde es el color de la raza. */
export interface EstiloDado {
  cara: string;
  punto: string;
  borde?: string;
  brillo?: boolean;
  /** Vetas y grietas finas sobre la cara (hueso). */
  vetas?: boolean;
}

/** Aspecto del tablero: el color del marco y una imagen de fondo bajo las casillas. */
export interface EstiloTablero {
  marco: string;
  pista: string;
  /** Imagen cuadrada que se ve bajo las casillas (public/altar/tableros). Con `tema`, es solo la vista previa. */
  imagen: string;
  /** Tablero dibujado entero con su propio estilo, en lugar de la imagen bajo las casillas. */
  tema?: "jade" | "vapor";
}

/**
 * Una ficha de un aspecto: la imagen (1341×1341, fondo transparente, en el mismo estilo que
 * public/fichas) con el centro del dibujo y su lado más largo, para centrarla y darle el mismo
 * tamaño que las fichas normales.
 */
export interface PiezaFicha {
  src: string;
  centro: { x: number; y: number };
  lado: number;
}

interface Base {
  id: string;
  nombre: string;
  rareza: Rareza;
}
/**
 * Los objetos con `imagen` usan arte de public/altar/… (ver ARTE-ALTAR.md). Mientras la imagen
 * no exista se muestra un marcador con el nombre y el color de la rareza.
 */
export type Objeto =
  | (Base & { tipo: "icono"; imagen: string })
  | (Base & { tipo: "emote"; imagen: string })
  | (Base & { tipo: "marco"; marco: EstiloMarco })
  | (Base & { tipo: "dado"; dado: EstiloDado })
  | (Base & { tipo: "tarjeta"; tarjeta: EstiloMarco })
  | (Base & { tipo: "tablero"; tablero: EstiloTablero })
  | (Base & { tipo: "fichas"; imagen: string; piezas?: Record<RazaId, PiezaFicha> });

const icono = (id: string, nombre: string, rareza: Rareza): Objeto => ({ id, nombre, rareza, tipo: "icono", imagen: `/altar/iconos/${id}.jpg` });
const emote = (id: string, nombre: string, rareza: Rareza): Objeto => ({ id, nombre, rareza, tipo: "emote", imagen: `/altar/emotes/${id}.png` });
const marco = (id: string, nombre: string, rareza: Rareza, m: EstiloMarco): Objeto => ({ id, nombre, rareza, tipo: "marco", marco: m });
const dado = (id: string, nombre: string, rareza: Rareza, d: EstiloDado): Objeto => ({ id, nombre, rareza, tipo: "dado", dado: d });
const tarjeta = (id: string, nombre: string, m: EstiloMarco): Objeto => ({ id, nombre, rareza: "epico", tipo: "tarjeta", tarjeta: m });
const tablero = (id: string, nombre: string, t: Omit<EstiloTablero, "imagen">): Objeto => ({ id, nombre, rareza: "legendario", tipo: "tablero", tablero: { ...t, imagen: `/altar/tableros/${id}.png` } });
/** Medidas de cada dibujo: [centro x, centro y, lado más largo] en píxeles de la imagen. */
type Medidas = Record<RazaId, [number, number, number]>;
const fichas = (id: string, nombre: string, medidas?: Medidas): Objeto => {
  const piezas = medidas
    ? (Object.fromEntries(
        Object.entries(medidas).map(([raza, [x, y, lado]]) => [raza, { src: `/altar/fichas/${id}/${raza}.png`, centro: { x, y }, lado }]),
      ) as Record<RazaId, PiezaFicha>)
    : undefined;
  // La vista previa de la colección es la ficha humana del aspecto.
  return { id, nombre, rareza: "legendario", tipo: "fichas", imagen: piezas ? piezas.humanos.src : `/altar/fichas/${id}.png`, piezas };
};

export const OBJETOS: Objeto[] = [
  // Fotos de perfil (comunes y raras)
  icono("icono-luna", "Luna Creciente", "comun"),
  icono("icono-antorcha", "Antorcha del Santuario", "comun"),
  icono("icono-runa", "Runa Olvidada", "comun"),
  icono("icono-cuervo", "Luna de Sangre", "comun"),
  icono("icono-farol", "Farol del Peregrino", "comun"),
  icono("icono-caballero", "Otro día más", "raro"),
  icono("icono-arquera", "Cacería Silvestre", "raro"),
  icono("icono-herrero", "Trabajo Duro", "raro"),
  icono("icono-nigromante", "Nigromante Espectral", "raro"),
  // Retratos de cada raza (comunes)
  icono("icono-humano-1", "Caballero Humano", "comun"),
  icono("icono-humano-2", "Humano Veterano", "comun"),
  icono("icono-humano-3", "Príncipe Humano", "comun"),
  icono("icono-humano-4", "Escudero Humano", "comun"),
  icono("icono-elfo-1", "Explorador Élfico", "comun"),
  icono("icono-elfo-2", "Doncella Élfica", "comun"),
  icono("icono-elfo-3", "Druida de Astas", "comun"),
  icono("icono-elfo-4", "Guardián Élfico", "comun"),
  icono("icono-enano-1", "Guerrero Enano", "comun"),
  icono("icono-enano-2", "Enano Minero", "comun"),
  icono("icono-enano-3", "Rey Enano", "comun"),
  icono("icono-enano-4", "Enano Berserker", "comun"),
  icono("icono-nomuerto-1", "No Muerto Segador", "comun"),
  icono("icono-nomuerto-2", "No Muerto de Infantería", "comun"),
  icono("icono-nomuerto-3", "General No Muerto", "comun"),
  icono("icono-nomuerto-4", "No Muerto Verdugo", "comun"),
  // Escenas del Reino (raras)
  icono("icono-atrapado", "Presa del Bosque", "raro"),
  icono("icono-carga", "Carga del Caballero", "raro"),
  icono("icono-combate", "Vida y Muerte", "raro"),
  icono("icono-emboscada", "Emboscada Élfica", "raro"),
  icono("icono-jackpot", "¡Veta de Oro!", "raro"),
  icono("icono-legion", "Legión Inmortal", "raro"),
  icono("icono-riqueza", "Riqueza", "raro"),

  // Bordes de la foto de perfil (comunes y raros)
  marco("marco-hierro", "Anillo de Hierro", "comun", { colores: ["#8a8f99", "#5b6069"], imagen: { src: "/altar/bordes/marco-hierro.png", hueco: 0.565, centroY: 0.501 } }),
  marco("marco-bronce", "Anillo de Bronce", "comun", { colores: ["#c98b5e", "#7a4a2a"], imagen: { src: "/altar/bordes/marco-bronce.png", hueco: 0.565, centroY: 0.499 } }),
  marco("marco-esmeralda", "Anillo Esmeralda", "comun", { colores: ["#e6d9a8", "#3fb47a", "#a8946a"], imagen: { src: "/altar/bordes/marco-esmeralda.png", hueco: 0.57, centroY: 0.499 } }),
  marco("marco-plata", "Plata Lunar", "comun", { colores: ["#e6e9f0", "#8f96a8"], imagen: { src: "/altar/bordes/marco-plata.png", hueco: 0.565, centroY: 0.5 } }),
  marco("marco-ciudadela", "Muros de la Ciudadela", "raro", { colores: ["#4fa6e0", "#c9e3f7", "#2c5f8a"], imagen: { src: "/altar/bordes/marco-ciudadela.png", hueco: 0.54, centroY: 0.485 } }),
  marco("marco-bosque", "Bosque Ancestral", "raro", { colores: ["#3fb48b", "#c9e0a0", "#1f5c46"], imagen: { src: "/altar/bordes/marco-bosque.png", hueco: 0.565, centroY: 0.5 } }),
  marco("marco-forja", "Brasas de la Forja", "raro", { colores: ["#ffb35c", "#e0582a", "#7a3b12"], imagen: { src: "/altar/bordes/marco-forja.png", hueco: 0.645, centroY: 0.5 } }),
  marco("marco-bruma", "Bruma Sepulcral", "raro", { colores: ["#d9566e", "#9a8fb0", "#3a1d2a"], imagen: { src: "/altar/bordes/marco-bruma.png", hueco: 0.565, centroY: 0.498 } }),

  // Emotes (comunes y raros); además todos tienen los gratuitos de EMOTES_BASICOS
  emote("emote-saludo", "Saludo", "comun"),
  emote("emote-risa", "Carcajada", "comun"),
  emote("emote-sorpresa", "¡¿Qué?!", "comun"),
  emote("emote-llanto", "Lamento", "comun"),
  emote("emote-enojo", "Furia", "comun"),
  emote("emote-corona", "Rey del Tablero", "raro"),
  emote("emote-calavera", "No puede ser", "raro"),
  emote("emote-genio", "¡Genio!", "raro"),
  emote("emote-dados", "¡A darle!", "raro"),

  // Dados (épicos)
  dado("dado-hueso", "Dados de Hueso", "epico", { cara: "#c9b07c", punto: "#3b2412", borde: "#5e4527", vetas: true }),
  dado("dado-cristal", "Cristal Celeste", "epico", { cara: "#86c3f5", punto: "#061840", borde: "#1c5fb8", brillo: true }),
  dado("dado-jade", "Jade del Bosque", "epico", { cara: "#bfe8d2", punto: "#7a4520", borde: "#3fb48b", brillo: true }),
  dado("dado-obsidiana", "Obsidiana Rúnica", "epico", { cara: "#1b1426", punto: "#c9a0ff", borde: "#b27fe8", brillo: true }),
  dado("dado-sangre", "Sangre de Luna", "epico", { cara: "#5a0d1a", punto: "#ffc2c2", borde: "#ff6b6b", brillo: true }),
  dado("dado-oro", "Oro del Eclipse", "epico", { cara: "#f2d27a", punto: "#1a1208", borde: "#fff0b8", brillo: true }),

  // Bordes de la tarjeta en la sala de espera (épicos)
  tarjeta("tarjeta-aurora", "Aurora Arcana", { colores: ["#b27fe8", "#8fb8e8", "#d9b8ff", "#6a3fa8"], brillo: true, giro: true }),
  tarjeta("tarjeta-sangrienta", "Luna Sangrienta", { colores: ["#ff6b6b", "#c0182f", "#3a0a12", "#ff9a9a"], brillo: true, giro: true }),
  tarjeta("tarjeta-bosque", "Raíces Vivas", { colores: ["#3fb48b", "#c9e0a0", "#1f5c46", "#8fe0b8"], brillo: true, giro: true }),
  tarjeta("tarjeta-ciudadela", "Estandarte de la Ciudadela", { colores: ["#5b9bd5", "#e6eef8", "#1d3c6e", "#9cc4ec"], brillo: true, giro: true }),
  tarjeta("tarjeta-eclipse", "Eclipse Eterno", { colores: ["#ffe9a8", "#f2c94c", "#1a1208", "#f2c94c"], brillo: true, giro: true }),

  // Tableros (legendarios): solo los ve quien los tiene
  tablero("tablero-jade", "Crónicas del Tsukuyomi", { marco: "#c9a45c", pista: "#f3e8d3", tema: "jade" }),
  tablero("tablero-vapor", "Fundición de Vapor", { marco: "#a8643a", pista: "#a7abb1", tema: "vapor" }),

  // Fichas (legendarias): las ven todos, en la raza con la que juega quien las tiene
  fichas("fichas-dinastia", "Guardianes del Tsukuyomi", {
    elfos: [626, 652, 1288], // kodama
    enanos: [669, 670, 1292], // oni
    humanos: [687, 654, 1272], // samurái
    nomuertos: [645, 675, 1294], // onryō
  }),
  fichas("fichas-laton", "Maquinaria de la Fundición", {
    elfos: [669, 687, 1290], // bioalquimistas
    enanos: [691, 670, 1260], // herreros
    humanos: [698, 671, 1234], // guardia real
    nomuertos: [641, 680, 1280], // necrotecnología
  }),
];

export const OBJETO_POR_ID: Record<string, Objeto> = Object.fromEntries(OBJETOS.map((o) => [o.id, o]));

const deTipo = <T extends TipoObjeto>(id: string | null | undefined, tipo: T) => {
  const o = id ? OBJETO_POR_ID[id] : undefined;
  return o?.tipo === tipo ? (o as Extract<Objeto, { tipo: T }>) : null;
};
export const marcoDe = (id: string | null | undefined): EstiloMarco | null => deTipo(id, "marco")?.marco ?? null;
/** Raza a la que pertenece cada foto de perfil, para agruparlas en la colección (las demás son "del Reino"). */
export type GrupoIcono = "humanos" | "elfos" | "enanos" | "nomuertos" | "reino";
const RAZA_ICONO: Record<string, GrupoIcono> = {
  "icono-humano-1": "humanos", "icono-humano-2": "humanos", "icono-humano-3": "humanos", "icono-humano-4": "humanos",
  "icono-caballero": "humanos", "icono-carga": "humanos",
  "icono-elfo-1": "elfos", "icono-elfo-2": "elfos", "icono-elfo-3": "elfos", "icono-elfo-4": "elfos",
  "icono-arquera": "elfos", "icono-emboscada": "elfos",
  "icono-enano-1": "enanos", "icono-enano-2": "enanos", "icono-enano-3": "enanos", "icono-enano-4": "enanos",
  "icono-herrero": "enanos", "icono-jackpot": "enanos", "icono-riqueza": "enanos",
  "icono-nomuerto-1": "nomuertos", "icono-nomuerto-2": "nomuertos", "icono-nomuerto-3": "nomuertos", "icono-nomuerto-4": "nomuertos",
  "icono-nigromante": "nomuertos", "icono-legion": "nomuertos",
};
export const grupoIcono = (id: string): GrupoIcono => RAZA_ICONO[id] ?? "reino";
export const GRUPOS_ICONO: GrupoIcono[] = ["humanos", "elfos", "enanos", "nomuertos", "reino"];

export const iconoDe = (id: string | null | undefined): string | null => deTipo(id, "icono")?.imagen ?? null;
export const dadoDe = (id: string | null | undefined): EstiloDado | null => deTipo(id, "dado")?.dado ?? null;
export const tarjetaDe = (id: string | null | undefined): EstiloMarco | null => deTipo(id, "tarjeta")?.tarjeta ?? null;
export const tableroDe = (id: string | null | undefined): EstiloTablero | null => deTipo(id, "tablero")?.tablero ?? null;
/** La ficha de ese aspecto para una raza (null si no tiene o aún no tiene arte). */
export const fichasDe = (id: string | null | undefined, raza: RazaId): PiezaFicha | null => deTipo(id, "fichas")?.piezas?.[raza] ?? null;

/* ---------------- Emotes ---------------- */

/**
 * Emotes gratuitos: todos los tienen desde el principio y no están en el catálogo del Altar
 * (no salen al ofrendar ni cuentan en la colección). Arte en public/altar/emotes/gratis/.
 */
export const EMOTES_BASICOS: { id: string; nombre: string; imagen: string }[] = [
  ["aplausos", "Aplausos"],
  ["nice", "¡Nice!"],
  ["ok", "OK"],
  ["por-favor", "Por favor"],
  ["sorry", "Sorry…"],
  ["pulgar", "¡Bien!"],
].map(([archivo, nombre]) => ({ id: `gratis-${archivo}`, nombre, imagen: `/altar/emotes/gratis/${archivo}.png` }));
const ID_BASICOS = new Set(EMOTES_BASICOS.map((e) => e.id));

/** Si alguien que tiene esos objetos puede usar ese emote. */
export const puedeUsarEmote = (id: string, objetos: readonly string[]) => ID_BASICOS.has(id) || (deTipo(id, "emote") !== null && objetos.includes(id));

/** Segundos mínimos entre dos emotes del mismo jugador. */
export const ESPERA_EMOTE = 3;

/* ---------------- Precios y probabilidades ---------------- */

/** Esquirlas por una ofrenda, y por diez a la vez. */
export const PRECIO_OFRENDA = 100;
export const PRECIO_DIEZ = 900;

/** Probabilidad base de cada rareza (el legendario sube con la piedad). */
export const PROBABILIDAD: Record<Rareza, number> = { comun: 0.632, raro: 0.28, epico: 0.08, legendario: 0.008 };

/** Desde esta ofrenda sin legendario, cada una suma SUBIDA_LEGENDARIO a su probabilidad (soft pity). */
export const SUAVE_LEGENDARIO = 74;
export const SUBIDA_LEGENDARIO = 0.07;
/** En esta ofrenda sin legendario, sale uno seguro (hard pity). */
export const TOPE_LEGENDARIO = 90;
/** En esta ofrenda sin épico (o mejor), sale uno seguro. */
export const TOPE_EPICO = 10;

/** Ecos que da un objeto repetido, y lo que cuesta canjear uno de cada rareza. */
export const ECOS_REPETIDO: Record<Rareza, number> = { comun: 5, raro: 15, epico: 40, legendario: 100 };
export const PRECIO_ECOS: Record<Rareza, number> = { comun: 30, raro: 90, epico: 250, legendario: 600 };

/** Ofrendas seguidas sin épico y sin legendario (la piedad de cada cuenta). */
export interface Piedad {
  sinEpico: number;
  sinLegendario: number;
}

/** Probabilidad de legendario en la próxima ofrenda, según cuántas van sin uno. */
export function probabilidadLegendario(sinLegendario: number): number {
  const n = sinLegendario + 1;
  if (n >= TOPE_LEGENDARIO) return 1;
  if (n < SUAVE_LEGENDARIO) return PROBABILIDAD.legendario;
  return Math.min(1, PROBABILIDAD.legendario + (n - SUAVE_LEGENDARIO + 1) * SUBIDA_LEGENDARIO);
}

/**
 * Una ofrenda: qué rareza sale y cómo queda la piedad. `azar` da números en [0, 1).
 * El legendario se tira primero (con su piedad); si no sale y toca la piedad del épico, es épico.
 */
export function tirarRareza(piedad: Piedad, azar: () => number): { rareza: Rareza; piedad: Piedad } {
  let rareza: Rareza;
  if (azar() < probabilidadLegendario(piedad.sinLegendario)) rareza = "legendario";
  else if (piedad.sinEpico + 1 >= TOPE_EPICO) rareza = "epico";
  else {
    const r = azar() * (1 - PROBABILIDAD.legendario);
    rareza = r < PROBABILIDAD.epico ? "epico" : r < PROBABILIDAD.epico + PROBABILIDAD.raro ? "raro" : "comun";
  }
  return {
    rareza,
    piedad: {
      sinLegendario: rareza === "legendario" ? 0 : piedad.sinLegendario + 1,
      sinEpico: rareza === "legendario" || rareza === "epico" ? 0 : piedad.sinEpico + 1,
    },
  };
}

/** Un objeto al azar de esa rareza (todos con la misma probabilidad). */
export function objetoAlAzar(rareza: Rareza, azar: () => number): Objeto {
  const lista = OBJETOS.filter((o) => o.rareza === rareza);
  return lista[Math.min(lista.length - 1, Math.floor(azar() * lista.length))];
}

/* ---------------- Lo que devuelve la API ---------------- */

/** Lo equipado de cada tipo (id del objeto, o null). */
export type Equipado = Record<TipoEquipable, string | null>;

export interface EstadoAltar {
  esquirlas: number;
  ecos: number;
  piedad: Piedad;
  /** Objetos que tiene la cuenta. */
  objetos: string[];
  equipado: Equipado;
}

export interface ResultadoOfrenda {
  objeto: string;
  rareza: Rareza;
  /** Ya lo tenía: se convirtió en Ecos. */
  repetido: boolean;
  ecos: number;
}
