/* ============================================================
   Aviso de versión nueva: la app compara su versión con la que
   está publicada (/version.json, que crea vite.config.ts).
   ============================================================ */
import { create } from "zustand";

interface Actualizacion {
  version: string;
  novedades: string[];
}

interface NovedadesState {
  /** Versión publicada más nueva que la que corre (o null si está al día). */
  nueva: Actualizacion | null;
  /** Recarga la app para usar la versión nueva. */
  actualizar: () => void;
}

export const useNovedades = create<NovedadesState>(() => ({
  nueva: null,
  actualizar: () => window.location.reload(),
}));

async function revisar() {
  if (document.visibilityState !== "visible" || !navigator.onLine) return;
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return;
    const v = (await r.json()) as Actualizacion;
    if (typeof v.version === "string" && v.version !== __VERSION__) {
      useNovedades.setState({ nueva: { version: v.version, novedades: Array.isArray(v.novedades) ? v.novedades.slice(0, 8) : [] } });
    }
  } catch {
    /* sin conexión: se vuelve a mirar más tarde */
  }
}

/** Solo en la versión publicada (en desarrollo no hay version.json). */
export function vigilarActualizaciones() {
  if (!import.meta.env.PROD) return;
  setTimeout(revisar, 5_000);
  setInterval(revisar, 10 * 60_000);
  document.addEventListener("visibilitychange", () => void revisar());
}
