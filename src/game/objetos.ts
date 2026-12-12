/* ============================================================
   Altar del Eclipse: objetos estéticos que se consiguen ofrendando
   Esquirlas Lunares (gacha). Lo comparten el juego y el servidor:
   el catálogo, las probabilidades y la regla de cada ofrenda.
   Las ofrendas se tiran SIEMPRE en el servidor.
   ============================================================ */

export type TipoObjeto = "marco" | "titulo" | "dado";
export type Rareza = "comun" | "raro" | "epico" | "legendario";

export const RAREZAS: Rareza[] = ["comun", "raro", "epico", "legendario"];

export const INFO_RAREZA: Record<Rareza, { nombre: string; color: string; claro: string }> = {
  comun: { nombre: "Común", color: "#b9bfcc", claro: "#e4e8f0" },
  raro: { nombre: "Raro", color: "#5aa8f0", claro: "#bfe0ff" },
  epico: { nombre: "Épico", color: "#b27fe8", claro: "#e3cfff" },
  legendario: { nombre: "Legendario", color: "#f2c94c", claro: "#fff0b8" },
};

export const INFO_TIPO: Record<TipoObjeto, { nombre: string; plural: string }> = {
  marco: { nombre: "Marco", plural: "Marcos" },
  titulo: { nombre: "Título", plural: "Títulos" },
  dado: { nombre: "Dados", plural: "Dados" },
};

/** Marco alrededor de la foto de perfil: un anillo con estos colores. */
export interface EstiloMarco {
  colores: string[];
  /** Resplandor alrededor del anillo. */
  brillo?: boolean;
  /** El anillo gira despacio. */
  giro?: boolean;
}

/** Aspecto de los dados propios en la partida. Sin `borde`, el borde es el color de la raza. */
export interface EstiloDado {
  cara: string;
  punto: string;
  borde?: string;
  brillo?: boolean;
}

interface Base {
  id: string;
  nombre: string;
  rareza: Rareza;
}
export type Objeto =
  | (Base & { tipo: "marco"; marco: EstiloMarco })
  | (Base & { tipo: "titulo" })
  | (Base & { tipo: "dado"; dado: EstiloDado });

const marco = (id: string, nombre: string, rareza: Rareza, m: EstiloMarco): Objeto => ({ id, nombre, rareza, tipo: "marco", marco: m });
const titulo = (id: string, nombre: string, rareza: Rareza): Objeto => ({ id, nombre, rareza, tipo: "titulo" });
const dado = (id: string, nombre: string, rareza: Rareza, d: EstiloDado): Objeto => ({ id, nombre, rareza, tipo: "dado", dado: d });

export const OBJETOS: Objeto[] = [
  // Marcos
  marco("marco-hierro", "Anillo de Hierro", "comun", { colores: ["#8a8f99", "#5b6069"] }),
  marco("marco-bronce", "Anillo de Bronce", "comun", { colores: ["#c98b5e", "#7a4a2a"] }),
  marco("marco-pergamino", "Pergamino Antiguo", "comun", { colores: ["#e9dcb8", "#a8946a"] }),
  marco("marco-plata", "Plata Lunar", "comun", { colores: ["#e6e9f0", "#8f96a8"] }),
  marco("marco-ciudadela", "Muros de la Ciudadela", "raro", { colores: ["#4fa6e0", "#c9e3f7", "#2c5f8a"] }),
  marco("marco-bosque", "Bosque Ancestral", "raro", { colores: ["#3fb48b", "#c9e0a0", "#1f5c46"] }),
  marco("marco-forja", "Brasas de la Forja", "raro", { colores: ["#ffb35c", "#e0582a", "#7a3b12"] }),
  marco("marco-bruma", "Bruma Sepulcral", "raro", { colores: ["#d9566e", "#9a8fb0", "#3a1d2a"] }),
  marco("marco-aurora", "Aurora Arcana", "epico", { colores: ["#b27fe8", "#8fb8e8", "#d9b8ff", "#6a3fa8"], brillo: true }),
  marco("marco-luna-sangrienta", "Luna Sangrienta", "epico", { colores: ["#ff6b6b", "#c0182f", "#3a0a12", "#ff9a9a"], brillo: true }),
  marco("marco-eclipse", "Eclipse Eterno", "legendario", { colores: ["#ffe9a8", "#f2c94c", "#1a1208", "#f2c94c"], brillo: true, giro: true }),

  // Títulos
  titulo("titulo-peregrino", "Peregrino del Eclipse", "comun"),
  titulo("titulo-aprendiz", "Aprendiz de Runas", "comun"),
  titulo("titulo-errante", "Errante del Santuario", "comun"),
  titulo("titulo-antorchas", "Portador de Antorchas", "comun"),
  titulo("titulo-vigia", "Vigía de la Noche", "comun"),
  titulo("titulo-guardian", "Guardián de la Ciudadela", "raro"),
  titulo("titulo-voz-bosque", "Voz del Bosque", "raro"),
  titulo("titulo-martillo", "Martillo del Clan", "raro"),
  titulo("titulo-heraldo", "Heraldo de la Bruma", "raro"),
  titulo("titulo-cazador", "Cazador de Bestias", "raro"),
  titulo("titulo-azote", "Azote de los Vivos", "epico"),
  titulo("titulo-fortalezas", "Señor de las Fortalezas", "epico"),
  titulo("titulo-domador", "Domador del Portal", "epico"),
  titulo("titulo-elegido", "Elegido del Eclipse", "legendario"),

  // Dados
  dado("dado-hueso", "Dados de Hueso", "comun", { cara: "#efe6d2", punto: "#3a2e22" }),
  dado("dado-ebano", "Dados de Ébano", "comun", { cara: "#2a2433", punto: "#f1ead8" }),
  dado("dado-cristal", "Cristal Celeste", "raro", { cara: "#cfe6fb", punto: "#1d3d66" }),
  dado("dado-ambar", "Ámbar Fósil", "raro", { cara: "#f3c07a", punto: "#5a2e08" }),
  dado("dado-jade", "Jade del Bosque", "raro", { cara: "#bfe8d2", punto: "#14503a" }),
  dado("dado-obsidiana", "Obsidiana Rúnica", "epico", { cara: "#1b1426", punto: "#c9a0ff", borde: "#b27fe8", brillo: true }),
  dado("dado-sangre", "Sangre de Luna", "epico", { cara: "#5a0d1a", punto: "#ffc2c2", borde: "#ff6b6b", brillo: true }),
  dado("dado-oro", "Oro del Eclipse", "legendario", { cara: "#f2d27a", punto: "#1a1208", borde: "#fff0b8", brillo: true }),
];

export const OBJETO_POR_ID: Record<string, Objeto> = Object.fromEntries(OBJETOS.map((o) => [o.id, o]));

export const marcoDe = (id: string | null | undefined): EstiloMarco | null => {
  const o = id ? OBJETO_POR_ID[id] : undefined;
  return o?.tipo === "marco" ? o.marco : null;
};
export const tituloDe = (id: string | null | undefined): string | null => {
  const o = id ? OBJETO_POR_ID[id] : undefined;
  return o?.tipo === "titulo" ? o.nombre : null;
};
export const dadoDe = (id: string | null | undefined): EstiloDado | null => {
  const o = id ? OBJETO_POR_ID[id] : undefined;
  return o?.tipo === "dado" ? o.dado : null;
};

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

export interface Equipado {
  marco: string | null;
  titulo: string | null;
  dado: string | null;
}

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
