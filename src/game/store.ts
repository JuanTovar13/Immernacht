import { create } from "zustand";
import { usePanelMenu } from "./panelMenu";
import { EVENTOS, ORDEN_RAZAS, type EventoDef, type RazaId } from "./types";
import type { HitoFinal } from "./digital/hitos";
 
/** "configDigital" y "digital" son la versión puramente digital (sin tablero físico). */
/** fisico: tablero físico con Arduino; digital: partida en este dispositivo; online: sala privada. */
export type OrigenFinal = "fisico" | "digital" | "online";

export type EstadoApp ="inicio" | "preparacion" | "partida" | "evento" | "final" | "configDigital" | "digital" | "online" | "cuenta" | "perfil" | "logros" | "altar";
 
interface GameState {
  estado: EstadoApp;
  razasActivas: RazaId[];
 
  eventoActual: EventoDef | null;
  /** true cuando le tocó a este turno el 65% de "no pasa nada" */
  eventoNulo: boolean;
 
  /** Raza que ganó (la reporta el Arduino). null si no se sabe (ej. botón de simulación). */
  ganador: RazaId | null;
  /** De qué modo viene la victoria (decide los botones de la pantalla final). */
  origenFinal: OrigenFinal;
  /** En línea: este dispositivo no ganó (la pantalla final dice Derrota). */
  derrota: boolean;
  /** Hitos de cada jugador en la partida digital que acaba de terminar. */
  hitosFinal: HitoFinal[];

  /** Turno: la secuencia es siempre humanos → elfos → enanos → no-muertos → (repite).
   *  Lo único aleatorio es quién empieza (turnoIndice inicial). */
  turnoIndice: number;
  turnoActual: RazaId;
 
  audioActivo: boolean;
 
  irA: (estado: EstadoApp) => void;
  /** Se llama una sola vez, al comenzar la partida: elige al azar quién inicia. */
  iniciarPartida: () => void;
  /** 35% de probabilidad de que ocurra un evento real; 65% de que no pase nada. */
  activarEvento: () => void;
  /** Cierra el evento, vuelve a la partida y avanza el turno según la secuencia fija. */
  cerrarEvento: () => void;
  /** Se llamará cuando el Arduino confirme que las 4 fichas llegaron a la meta. */
  partidaTerminada: (ganador?: RazaId, origen?: OrigenFinal, derrota?: boolean, hitos?: HitoFinal[]) => void;
  toggleAudio: () => void;
}
 
export const useGameStore = create<GameState>((set) => ({
  estado: "inicio",
  razasActivas: [],
  eventoActual: null,
  eventoNulo: false,
  ganador: null,
  origenFinal: "fisico",
  derrota: false,
  hitosFinal: [],
  turnoIndice: 0,
  turnoActual: "humanos",
  audioActivo: true,
 
  // El Altar y los logros viven en los paneles laterales del menú: se abre el menú ya deslizado hacia ellos.
  irA: (estado) => {
    if (estado === "altar" || estado === "logros") {
      usePanelMenu.setState({ pedido: estado === "altar" ? -1 : 1 });
      set({ estado: "preparacion" });
      return;
    }
    set({ estado });
  },
 
  iniciarPartida: () => {
    const inicio = Math.floor(Math.random() * ORDEN_RAZAS.length);
    set({ turnoIndice: inicio, turnoActual: ORDEN_RAZAS[inicio], ganador: null });
  },
 
  activarEvento: () => {
    const ocurre = Math.random() < 0.35; // 35% de probabilidad de evento real
    if (ocurre) {
      const evento = EVENTOS[Math.floor(Math.random() * EVENTOS.length)];
      set({ estado: "evento", eventoActual: evento, eventoNulo: false });
    } else {
      set({ estado: "evento", eventoActual: null, eventoNulo: true });
    }
  },
 
  cerrarEvento: () =>
    set((s) => {
      const turnoIndice = (s.turnoIndice + 1) % ORDEN_RAZAS.length;
      return {
        estado: "partida",
        eventoActual: null,
        eventoNulo: false,
        turnoIndice,
        turnoActual: ORDEN_RAZAS[turnoIndice],
      };
    }),
 
  partidaTerminada: (ganador, origen = "fisico", derrota = false, hitos = []) =>
    set({ estado: "final", ganador: ganador ?? null, origenFinal: origen, derrota, hitosFinal: hitos }),
  toggleAudio: () => set((s) => ({ audioActivo: !s.audioActivo })),
}));
 