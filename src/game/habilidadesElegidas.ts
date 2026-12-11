/* La habilidad que el jugador prefiere para cada raza (se guarda en el dispositivo).
   Viene marcada por defecto al preparar una partida y al tomar una raza en una sala. */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { RazaId } from "./types";
import { habilidadesDe, habilidadValida, type HabilidadId } from "./habilidades";

interface HabilidadesElegidasState {
  elegidas: Partial<Record<RazaId, HabilidadId>>;
  elegir: (raza: RazaId, id: HabilidadId) => void;
}

export const useHabilidadesElegidas = create<HabilidadesElegidasState>()(
  persist(
    (set) => ({
      elegidas: {},
      elegir: (raza, id) => set((s) => (habilidadValida(raza, id) ? { elegidas: { ...s.elegidas, [raza]: id } } : s)),
    }),
    { name: "immernacht-habilidades" }
  )
);

/** La habilidad preferida para una raza (la pasiva si nunca se eligió). */
export function habilidadPreferida(raza: RazaId): HabilidadId {
  const id = useHabilidadesElegidas.getState().elegidas[raza];
  return habilidadValida(raza, id) ? id : habilidadesDe(raza).pasiva.id;
}

/** Para los bots: una de las dos al azar. */
export function habilidadAlAzar(raza: RazaId): HabilidadId {
  const { pasiva, activa } = habilidadesDe(raza);
  return Math.random() < 0.5 ? pasiva.id : activa.id;
}
