/* ============================================================
   Mensajes entre el juego y el servidor de salas en línea.
   Lo usan tanto la app (src/) como el servidor (server/).
   ============================================================ */
import type { RazaId } from "../types";
import type { OpcionDado, Partida } from "../digital/engine";
import type { LogroMostrado, Recompensa } from "../logros";
import type { HabilidadId } from "../habilidades";

/** Quién ocupa cada asiento (raza) de la sala. */
export type Asiento =
  | { tipo: "libre" } // nadie lo eligió: no juega si se empieza así
  | { tipo: "humano"; jugadorId: string; habilidad?: HabilidadId }
  | { tipo: "ia"; habilidad?: HabilidadId }
  | { tipo: "nadie" }; // el anfitrión lo cerró

export interface JugadorSala {
  id: string;
  nombre: string;
  conectado: boolean;
  /** Lo que lleva equipado del Altar (si entró con su cuenta): foto, bordes, dados y fichas. */
  perfil?: PerfilBreve;
}

/** Lo que todos ven de la sala. */
export interface VistaSala {
  codigo: string;
  anfitrion: string | null;
  jugadores: JugadorSala[];
  asientos: Record<RazaId, Asiento>;
  partida: Partida | null;
  /** Jugadores que marcaron "Listo". */
  listos: string[];
  /** Propuestas de intercambio de raza pendientes. */
  propuestas: PropuestaCambio[];
  /** Cuenta regresiva en marcha (un valor nuevo cada vez que arranca una), o null. */
  cuenta: number | null;
  /** Milisegundos que le quedan a esa cuenta cuando el servidor envió este estado. */
  cuentaRestante?: number | null;
  /** Raza cuyo turno juega un bot porque a su jugador se le acabó el tiempo (hasta que pase el turno). */
  botPor?: RazaId | null;
  /** Milisegundos que le quedan al jugador de turno para su jugada antes de que un bot la haga (null si no hay límite). */
  jugadaRestante?: number | null;
  /** Cuentas que juegan la partida en curso, por raza (para los hitos y las solicitudes de amistad). */
  perfiles?: Partial<Record<RazaId, PerfilBreve>>;
  /** Si la partida se juega con habilidades (lo decide el anfitrión; por defecto, sí). */
  conHabilidades?: boolean;
}

/** `de` propone a `a` intercambiar sus razas (si `de` no tiene, le pide la suya). */
export interface PropuestaCambio {
  de: string;
  a: string;
}

/** Segundos de la cuenta regresiva cuando todos están listos. */
export const SEGUNDOS_CUENTA = 3;
/** Segundos de espera cuando alguien está listo (con más de un jugador en la sala). */
export const SEGUNDOS_ESPERA = 30;
/** Personas en una sala: 4 juegan (una por raza) y el resto mira la partida. */
export const MAX_SALA = 8;

/** Acciones de juego (las mismas del modo local). */
export type AccionJuego =
  | { tipo: "tirar" }
  | { tipo: "sacar" }
  | { tipo: "mover"; fichaId: string; opcion: OpcionDado }
  /** Usa la habilidad activa (antes de tirar): sobre `fichaId` y, en las de dos pasos, `otraId`. */
  | { tipo: "habilidad"; fichaId: string; otraId?: string }
  | { tipo: "cerrarEvento" };

/** Del jugador al servidor. */
export type MensajeCliente =
  /**
   * `token`: sesión de la cuenta, si la hay (para el podio).
   * `vincular`: si su cuenta ya está en la sala desde otro dispositivo, entra como ese jugador
   *   (el servidor responde con "identidad" y el id con el que juega).
   * `espectar`: entra aunque haya una partida en curso, para mirarla (sin él, el servidor responde "ya-empezo").
   */
  | { t: "hola"; jugadorId: string; nombre: string; token?: string; espectar?: boolean; vincular?: boolean }
  | { t: "elegirRaza"; raza: RazaId }
  | { t: "soltarRaza" }
  /** Antes de empezar: la habilidad de su raza (o, el anfitrión, la de un bot). */
  | { t: "elegirHabilidad"; raza: RazaId; habilidad: HabilidadId | null } // null: bot al azar
  /** Solo el anfitrión, antes de empezar: jugar con o sin habilidades. */
  | { t: "conHabilidades"; activo: boolean }
  /**
   * Solo el anfitrión: cambia un asiento sin jugador a `a` (libre, bot o cerrado).
   * Sin `a` (versiones anteriores de la app) va al siguiente: libre → bot → cerrado → libre.
   */
  | { t: "cambiarAsiento"; raza: RazaId; a?: "libre" | "ia" | "nadie" }
  | { t: "empezar" }
  /** Marca o desmarca "Listo" (solo quien tiene raza). Si todos lo están, empieza la cuenta regresiva. */
  | { t: "listo"; valor: boolean }
  /** Propone intercambiar razas con quien ocupa ese asiento. */
  | { t: "proponerCambio"; raza: RazaId }
  | { t: "responderCambio"; de: string; aceptar: boolean }
  | { t: "cancelarCambio" }
  /** Solo el anfitrión, antes de empezar: saca a un jugador de la sala (no puede volver a entrar en ella). */
  | { t: "expulsar"; jugadorId: string }
  /** Tras la victoria: la sala vuelve a la selección de razas. */
  | { t: "volverASala" }
  | { t: "accion"; accion: AccionJuego }
  /** Un emote (básico o del Altar) que ven todos sobre su tarjeta unos segundos. */
  | { t: "emote"; id: string }
  | { t: "salir" }
  /** Cerró la página o el juego: sigue en la sala, pero un bot juega por él sin esperar. */
  | { t: "meVoy" };

/** Del servidor al jugador. */
export type MensajeServidor =
  | { t: "sala"; sala: VistaSala }
  | { t: "error"; codigo: CodigoError; mensaje: string }
  /** Con qué id juega en esta sala (otro si su cuenta ya estaba en ella desde otro dispositivo). */
  | { t: "identidad"; jugadorId: string }
  /** Solo a quien la ganó: esquirlas y logros de la partida que terminó. */
  | { t: "recompensa"; recompensa: Recompensa }
  /** Alguien de la sala mandó un emote. */
  | { t: "emote"; jugadorId: string; id: string };

/**
 * "ya-empezo": hay una partida en curso (se puede volver a entrar como espectador).
 * "castigo": abandonó demasiadas partidas seguidas y no puede entrar a salas por un rato.
 */
export type CodigoError = "no-existe" | "llena" | "ya-empezo" | "invalido" | "no-permitido" | "castigo" | "expulsado" | "salio";

/** Letras sin las que se confunden (sin I, O, 0, 1). */
export const ALFABETO_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const LARGO_CODIGO = 4;

export function codigoValido(c: string): boolean {
  return c.length === LARGO_CODIGO && [...c].every((l) => ALFABETO_CODIGO.includes(l));
}

/* ---------------- Cuentas, grupos y podio (API HTTP) ---------------- */

/** Lo que todos pueden ver de una cuenta. `foto`: URL completa, o "/api/fotos/…" (del servidor en línea). */
export interface PerfilBreve {
  id: string;
  nombre: string;
  foto: string | null;
  /** Objetos del Altar que lleva equipados (ids del catálogo de objetos.ts). */
  icono?: string | null;
  marco?: string | null;
  dado?: string | null;
  /** Borde de su tarjeta en la sala de espera. */
  tarjeta?: string | null;
  /** Aspecto de fichas: lo ven todos, en la raza con la que juega. */
  fichas?: string | null;
}

/** La cuenta propia. */
export interface Usuario extends PerfilBreve {
  lema: string | null;
  raza: RazaId | null;
  /** Nombre de usuario con el que entra (solo las cuentas con contraseña). */
  usuario: string | null;
  /** Siempre false: ya no se suben fotos desde la app (queda por compatibilidad). */
  fotoPropia: boolean;
  /** Esquirlas Lunares. */
  esquirlas: number;
}

/** Perfil de otro jugador, con sus números en línea y la relación con quien lo mira. */
export interface PerfilPublico extends PerfilBreve {
  lema: string | null;
  raza: RazaId | null;
  partidas: number;
  victorias: number;
  relacion: RelacionAmistad;
  /** Los logros que eligió mostrar (hasta 3) y cuántos tiene en total. */
  vitrina: LogroMostrado[];
  logros: number;
}

export type RelacionAmistad = "yo" | "amigo" | "enviada" | "recibida" | null;

export interface ListaAmigos {
  amigos: PerfilBreve[];
  /** Solicitudes que te hicieron (pendientes de aceptar o rechazar). */
  recibidas: PerfilBreve[];
  /** Solicitudes que hiciste y aún no responden. */
  enviadas: PerfilBreve[];
}

export interface GrupoResumen {
  id: string;
  nombre: string;
  /** Código para invitar a otros al grupo. */
  codigo: string;
  miembros: number;
}

export interface FilaPodio extends PerfilBreve {
  /** Partidas en línea jugadas contra al menos otro miembro del grupo. */
  partidas: number;
  victorias: number;
}

export interface PodioGrupo {
  grupo: GrupoResumen;
  filas: FilaPodio[];
}

/** Letras del código de un grupo (las mismas que las salas) y su largo. */
export const LARGO_CODIGO_GRUPO = 6;
export const MAX_NOMBRE_GRUPO = 30;
export const MAX_GRUPOS_POR_USUARIO = 20;

/** Cuentas con usuario y contraseña. */
export const USUARIO_VALIDO = /^[a-z0-9_.]{3,20}$/;
export const MIN_CLAVE = 8;
export const MAX_CLAVE = 128;
export const MAX_LEMA = 60;
export const MAX_AMIGOS = 200;
/** Texto que hay que escribir para borrar la cuenta. */
export const FRASE_BORRAR = "BORRAR MI CUENTA";
