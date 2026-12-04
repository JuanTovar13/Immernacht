/* ============================================================
   Mensajes entre el juego y el servidor de salas en línea.
   Lo usan tanto la app (src/) como el servidor (server/).
   ============================================================ */
import type { RazaId } from "../types";
import type { OpcionDado, Partida } from "../digital/engine";
import type { LogroMostrado, Recompensa } from "../logros";

/** Quién ocupa cada asiento (raza) de la sala. */
export type Asiento =
  | { tipo: "libre" } // nadie lo eligió: no juega si se empieza así
  | { tipo: "humano"; jugadorId: string }
  | { tipo: "ia" }
  | { tipo: "nadie" }; // el anfitrión lo cerró

export interface JugadorSala {
  id: string;
  nombre: string;
  conectado: boolean;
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
  /** Cuentas que juegan la partida en curso, por raza (para los hitos y las solicitudes de amistad). */
  perfiles?: Partial<Record<RazaId, PerfilBreve>>;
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

/** Acciones de juego (las mismas del modo local). */
export type AccionJuego =
  | { tipo: "tirar" }
  | { tipo: "sacar" }
  | { tipo: "mover"; fichaId: string; opcion: OpcionDado }
  | { tipo: "cerrarEvento" };

/** Del jugador al servidor. */
export type MensajeCliente =
  /** `token`: sesión de la cuenta de Google, si la hay (para el podio). */
  | { t: "hola"; jugadorId: string; nombre: string; token?: string }
  | { t: "elegirRaza"; raza: RazaId }
  | { t: "soltarRaza" }
  /** Solo el anfitrión: cambia un asiento sin jugador (libre → máquina → cerrado). */
  | { t: "cambiarAsiento"; raza: RazaId }
  | { t: "empezar" }
  /** Marca o desmarca "Listo". Si todos lo están, empieza la cuenta regresiva. */
  | { t: "listo"; valor: boolean }
  /** Propone intercambiar razas con quien ocupa ese asiento. */
  | { t: "proponerCambio"; raza: RazaId }
  | { t: "responderCambio"; de: string; aceptar: boolean }
  | { t: "cancelarCambio" }
  /** Tras la victoria: la sala vuelve a la selección de razas. */
  | { t: "volverASala" }
  | { t: "accion"; accion: AccionJuego }
  | { t: "salir" };

/** Del servidor al jugador. */
export type MensajeServidor =
  | { t: "sala"; sala: VistaSala }
  | { t: "error"; codigo: CodigoError; mensaje: string }
  /** Solo a quien la ganó: esquirlas y logros de la partida que terminó. */
  | { t: "recompensa"; recompensa: Recompensa };

/** "castigo": abandonó demasiadas partidas seguidas y no puede entrar a salas por un rato. */
export type CodigoError = "no-existe" | "llena" | "ya-empezo" | "invalido" | "no-permitido" | "castigo";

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
}

/** La cuenta propia. */
export interface Usuario extends PerfilBreve {
  lema: string | null;
  raza: RazaId | null;
  /** Nombre de usuario con el que entra (solo las cuentas con contraseña). */
  usuario: string | null;
  /** La foto es una subida desde la app (se puede quitar). */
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

export interface FilaPodio {
  id: string;
  nombre: string;
  foto: string | null;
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
/** Tamaño máximo de una foto de perfil ya reducida (bytes). */
export const MAX_FOTO = 200_000;
/** Texto que hay que escribir para borrar la cuenta. */
export const FRASE_BORRAR = "BORRAR MI CUENTA";
