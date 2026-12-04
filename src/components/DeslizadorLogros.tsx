/*
 * Menú principal con la lista de logros a su derecha: la pantalla entera se
 * desliza hacia un lado (con la flecha del borde o arrastrando) y deja ver los logros.
 */
import { animate, motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { audioManager } from "../audio/audioManager";
import { FondoCuenta } from "./cuenta/piezas";
import { ContenidoLogros } from "../screens/LogrosScreen";

/** Parte del ancho (o velocidad, px/s) que hay que arrastrar para cambiar de lado. */
const UMBRAL = 0.22;
const VELOCIDAD = 450;
const RESORTE = { type: "spring", stiffness: 320, damping: 36 } as const;

export function DeslizadorLogros({ children }: { children: ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  const [abierto, setAbierto] = useState(false);
  const x = useMotionValue(0);
  // La flecha se desvanece al arrastrar; la del lado de los logros aparece.
  const opacidadIr = useTransform(x, (v) => (ancho ? 1 - Math.min(1, -v / (ancho * 0.3)) : 1));
  const opacidadVolver = useTransform(x, (v) => (ancho ? Math.max(0, (-v - ancho * 0.7) / (ancho * 0.3)) : 0));

  useLayoutEffect(() => {
    const medir = () => setAncho(caja.current?.clientWidth ?? window.innerWidth);
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);

  // Si cambia el tamaño de la ventana, se queda en el lado en que estaba.
  useEffect(() => {
    x.set(abierto ? -ancho : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ancho]);

  const ir = useCallback(
    (abrir: boolean) => {
      setAbierto(abrir);
      void animate(x, abrir ? -ancho : 0, RESORTE);
    },
    [ancho, x],
  );

  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && ir(false);
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abierto, ir]);

  const soltar = (_: unknown, info: PanInfo) => {
    const dx = info.offset.x;
    const v = info.velocity.x;
    const cambia = abierto ? dx > ancho * UMBRAL || v > VELOCIDAD : dx < -ancho * UMBRAL || v < -VELOCIDAD;
    if (cambia) audioManager.playSfxBoton();
    ir(cambia ? !abierto : abierto);
  };

  return (
    <div ref={caja} className="relative h-full w-full overflow-hidden">
      <motion.div
        className="absolute inset-y-0 left-0 flex"
        style={{ x, width: ancho ? ancho * 2 : "200%" }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -ancho, right: 0 }}
        dragElastic={0.06}
        dragMomentum={false}
        onDragEnd={soltar}
      >
        <div className="relative h-full" style={{ width: ancho || "50%" }} aria-hidden={abierto} inert={abierto || undefined}>
          {children}
        </div>
        <div className="relative h-full" style={{ width: ancho || "50%" }} aria-hidden={!abierto} inert={!abierto || undefined}>
          <FondoCuenta ancho>
            <ContenidoLogros activo={abierto} />
          </FondoCuenta>
          <motion.button
            onClick={() => {
              audioManager.playSfxBoton();
              ir(false);
            }}
            className="absolute left-0 top-1/2 z-40 flex h-24 w-7 -translate-y-1/2 items-center justify-center rounded-r-md border border-l-0 border-white/15 bg-black/25 text-white/60 backdrop-blur-[2px] transition-colors hover:text-white/90 sm:w-9"
            style={{ opacity: opacidadVolver }}
            aria-label="Volver al menú"
          >
            <Chevron izquierda />
          </motion.button>
        </div>
      </motion.div>

      {/* La flecha queda fija en el borde (no se mueve con el menú) y se apaga al deslizar. */}
      <motion.button
        onClick={() => {
          audioManager.playSfxBoton();
          ir(true);
        }}
        className="absolute right-0 top-1/2 z-30 flex h-20 w-5 -translate-y-1/2 flex-col items-center justify-center gap-1 rounded-l-md border border-r-0 border-white/15 bg-black/20 text-white/60 backdrop-blur-[2px] transition-colors hover:text-white/90 sm:w-9"
        style={{ opacity: opacidadIr, pointerEvents: abierto ? "none" : "auto" }}
        aria-label="Ver los logros"
        title="Logros"
      >
        <motion.span animate={{ x: [0, -3, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}>
          <Chevron />
        </motion.span>
      </motion.button>
    </div>
  );
}

function Chevron({ izquierda = false }: { izquierda?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={izquierda ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
    </svg>
  );
}
