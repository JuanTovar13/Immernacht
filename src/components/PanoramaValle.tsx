import { useEffect, useRef } from "react";
import type { MotionValue } from "framer-motion";
import type { Valle } from "../escena/valle";
import { usePortalAltar } from "../game/panelMenu";

/** Si el navegador puede dibujar con WebGL (si no, el menú usa los fondos de siempre). */
export function soportaWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * El valle del Santuario en WebGL, detrás de los tres paneles del menú deslizable. Sigue el
 * desplazamiento del menú (`desplazamiento`: 0 en el inicio, +ancho en el Altar y -ancho en
 * los Logros) para mover cada capa a su ritmo. Si algo falla al crearlo, avisa con `onFalla`.
 * Con "reducir movimiento" activado en el sistema se dibuja quieto.
 */
export function PanoramaValle({
  desplazamiento,
  deriva = false,
  onFalla,
}: {
  /** Sin él (en la portada) se muestra el Santuario y, con `deriva`, la cámara se mece sola. */
  desplazamiento?: MotionValue<number>;
  deriva?: boolean;
  onFalla: () => void;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const falla = useRef(onFalla);
  falla.current = onFalla;

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    let valle: Valle | null = null;
    let vivo = true;
    let medida = `${el.clientWidth}x${el.clientHeight}`;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // PixiJS se descarga aparte (no retrasa la primera carga de la página) y el valle aparece
    // con un fundido cuando está listo.
    import("../escena/valle")
      .then(({ crearValle }) => crearValle(el, el.clientWidth, el.clientHeight, { quieto, deriva }))
      .then((v) => {
        if (!vivo) return v.destruir();
        valle = v;
        if (desplazamiento) {
          v.camara(desplazamiento.get());
          v.marcoPortal(usePortalAltar.getState().marco);
        }
        el.style.opacity = "1";
      })
      .catch(() => vivo && falla.current());

    const dejar = desplazamiento?.on("change", (c) => valle?.camara(c));
    // El marco de piedra del Portal del Altar sigue al Portal (solo dentro del menú deslizable).
    const dejarMarco = desplazamiento ? usePortalAltar.subscribe((s) => valle?.marcoPortal(s.marco)) : undefined;
    const vigia = new ResizeObserver(() => {
      const nueva = `${el.clientWidth}x${el.clientHeight}`;
      if (nueva === medida || !el.clientWidth || !el.clientHeight) return;
      medida = nueva;
      valle?.redimensionar(el.clientWidth, el.clientHeight);
    });
    vigia.observe(el);

    return () => {
      vivo = false;
      dejar?.();
      dejarMarco?.();
      vigia.disconnect();
      valle?.destruir();
    };
  }, [desplazamiento, deriva]);

  return <div ref={caja} className="pointer-events-none absolute inset-0 transition-opacity duration-700" style={{ opacity: 0 }} aria-hidden />;
}
