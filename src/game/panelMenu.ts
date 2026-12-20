import { create } from "zustand";

/** Panel del menú deslizable a la vista: -1 el Altar · 0 el menú · 1 los logros. */
export const usePanelMenu = create<{ lado: -1 | 0 | 1; poner: (lado: -1 | 0 | 1) => void }>((set) => ({
  lado: 0,
  poner: (lado) => set({ lado }),
}));

/** Centro y radio del Portal del Altar dentro de su panel, para dibujarle el marco de piedra detrás. */
export const usePortalAltar = create<{ marco: { x: number; y: number; r: number } | null; poner: (m: { x: number; y: number; r: number } | null) => void }>((set) => ({
  marco: null,
  poner: (marco) => set({ marco }),
}));
