import { create } from "zustand";

/**
 * Panel del menú deslizable a la vista: -1 el Altar · 0 el menú · 1 los logros.
 * `pedido` es el panel con el que debe abrirse el menú la próxima vez (al ir al Altar
 * o a los logros desde otra pantalla); el deslizador lo consume al montarse.
 */
export const usePanelMenu = create<{ lado: -1 | 0 | 1; pedido: -1 | 0 | 1 | null; poner: (lado: -1 | 0 | 1) => void }>((set) => ({
  lado: 0,
  pedido: null,
  poner: (lado) => set({ lado }),
}));

/** Centro y radio del Portal del Altar dentro de su panel, para dibujarle el marco de piedra detrás. */
export const usePortalAltar = create<{ marco: { x: number; y: number; r: number } | null; poner: (m: { x: number; y: number; r: number } | null) => void }>((set) => ({
  marco: null,
  poner: (marco) => set({ marco }),
}));
