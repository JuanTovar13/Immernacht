import { create } from "zustand";

/**
 * Tirada que los dados 3D están mostrando ahora (su número `n`), o null.
 * Mientras ruedan, los dados dibujados de esa tirada esperan con "?" para no adelantar el resultado,
 * y los bots y la jugada automática esperan a que caigan.
 */
interface Dados3DState {
  rodando: number | null;
  empezar: (n: number) => void;
  terminar: (n: number) => void;
}

export const useDados3D = create<Dados3DState>((set) => ({
  rodando: null,
  empezar: (n) => set({ rodando: n }),
  // Solo termina la tirada que sigue en pantalla (otra pudo empezar mientras tanto).
  terminar: (n) => set((s) => (s.rodando === n ? { rodando: null } : s)),
}));

/** Hace `fn` cuando los dados 3D terminen de rodar (o ya, si no ruedan). Devuelve cómo cancelarlo. */
export function trasLosDados(fn: () => void): () => void {
  if (useDados3D.getState().rodando === null) {
    fn();
    return () => {};
  }
  const off = useDados3D.subscribe((s) => {
    if (s.rodando !== null) return;
    off();
    fn();
  });
  return off;
}
