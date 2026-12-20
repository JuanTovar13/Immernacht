/*
 * Menú principal con el Altar del Eclipse a su izquierda y la lista de logros a su
 * derecha: la pantalla entera se desliza hacia un lado (con las flechas de los bordes
 * o arrastrando) y deja ver el panel de ese lado.
 */
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type MotionValue, type PanInfo } from "framer-motion";
import { usePanelMenu } from "../game/panelMenu";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { audioManager } from "../audio/audioManager";
import { FondoCuenta } from "./cuenta/piezas";
import { ContenidoLogros } from "../screens/LogrosScreen";
import { ContenidoAltar } from "../screens/AltarScreen";
import { PanoramaValle, soportaWebGL } from "./PanoramaValle";
import { PanoramaActivo } from "../escena/contexto";
import { PilarTemplo } from "./PilarTemplo";
import { TutorialEntrada, tutorialVisto } from "./TutorialEntrada";

/** Parte del ancho (o velocidad, px/s) que hay que arrastrar para cambiar de panel. */
const UMBRAL = 0.22;
const VELOCIDAD = 450;
const RESORTE = { type: "spring", stiffness: 320, damping: 36 } as const;

/** -1: el Altar (izquierda) · 0: el menú · 1: los logros (derecha). */
type Lado = -1 | 0 | 1;

export function DeslizadorMenu({ children }: { children: ReactNode }) {
  const [tutorial, setTutorial] = useState(() => !tutorialVisto());
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  // Si se llegó pidiendo el Altar o los logros (desde el perfil, la cuenta…), se abre ya en ese panel.
  const [lado, setLado] = useState<Lado>(() => usePanelMenu.getState().pedido ?? 0);
  /** Sin WebGL (o si falla al crearse) cada panel vuelve a pintar su propio fondo. */
  const [sinValle, setSinValle] = useState(() => !soportaWebGL());
  /** Posición de la tira de tres paneles: 0 muestra el Altar, -ancho el menú y -2·ancho los logros. */
  const x = useMotionValue(0);
  /** Cuánto se ha movido desde el menú: positivo hacia el Altar, negativo hacia los logros. */
  const desdeMenu = useTransform(x, (v) => v + ancho);
  // Las flechas del menú se desvanecen al arrastrar; la de volver de cada panel aparece al llegar.
  const opacidadMenu = useTransform(desdeMenu, (d) => (ancho ? 1 - Math.min(1, Math.abs(d) / (ancho * 0.3)) : 1));
  const opacidadVolverLogros = useTransform(desdeMenu, (d) => (ancho ? Math.max(0, (-d - ancho * 0.7) / (ancho * 0.3)) : 0));
  const opacidadVolverAltar = useTransform(desdeMenu, (d) => (ancho ? Math.max(0, (d - ancho * 0.7) / (ancho * 0.3)) : 0));

  const posicion = useCallback((l: Lado) => -(l + 1) * ancho, [ancho]);

  useLayoutEffect(() => {
    const medir = () => setAncho(caja.current?.clientWidth ?? window.innerWidth);
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);

  // Al medir (y si cambia el tamaño de la ventana), se queda en el panel en que estaba.
  useLayoutEffect(() => {
    x.set(posicion(lado));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ancho]);

  // Los controles flotantes cambian según el panel (en el Altar no van las reglas ni las notificaciones).
  const ponerPanel = usePanelMenu((s) => s.poner);
  useEffect(() => {
    ponerPanel(lado);
    return () => ponerPanel(0);
  }, [lado, ponerPanel]);

  const ir = useCallback(
    (l: Lado) => {
      setLado(l);
      void animate(x, posicion(l), RESORTE);
    },
    [posicion, x],
  );

  // El pedido se consume al montarse (ya abrió en ese panel) o, si el menú seguía montado, desliza hasta él.
  const pedido = usePanelMenu((s) => s.pedido);
  useEffect(() => {
    if (pedido === null) return;
    usePanelMenu.setState({ pedido: null });
    if (pedido !== lado) ir(pedido);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedido]);

  useEffect(() => {
    if (lado === 0) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && ir(0);
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [lado, ir]);

  const soltar = (_: unknown, info: PanInfo) => {
    const dx = info.offset.x;
    const v = info.velocity.x;
    // Hacia la izquierda se pasa al panel de la derecha, y al revés.
    const paso = dx < -ancho * UMBRAL || v < -VELOCIDAD ? 1 : dx > ancho * UMBRAL || v > VELOCIDAD ? -1 : 0;
    const nuevo = Math.max(-1, Math.min(1, lado + paso)) as Lado;
    if (nuevo !== lado) audioManager.playSfxBoton();
    ir(nuevo);
  };

  const panel = (l: Lado, contenido: ReactNode) => (
    <div className="relative h-full" data-panel-menu={l} style={{ width: ancho || "33.334%" }} aria-hidden={lado !== l} inert={lado !== l || undefined}>
      {contenido}
    </div>
  );

  return (
    <PanoramaActivo.Provider value={!sinValle}>
    <div ref={caja} className="relative h-full w-full overflow-hidden" style={{ background: "var(--color-void-deep)" }}>
      {!sinValle && <PanoramaValle desplazamiento={desdeMenu} onFalla={() => setSinValle(true)} />}
      <motion.div
        className="absolute inset-y-0 left-0 flex"
        style={{ x, width: ancho ? ancho * 3 : "300%" }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -2 * ancho, right: 0 }}
        dragElastic={0.06}
        dragMomentum={false}
        onDragEnd={soltar}
      >
        {panel(
          -1,
          <>
            <FondoCuenta ancho fijo escena="altar" unido="derecha">
              <ContenidoAltar activo={lado === -1} />
            </FondoCuenta>
            {!sinValle && ancho > 0 && <PilarTemplo desdeMenu={desdeMenu} ancho={ancho} />}
            <FlechaVolver lado="derecha" opacidad={opacidadVolverAltar} onClick={() => ir(0)} />
          </>,
        )}
        {panel(0, children)}
        {panel(
          1,
          <>
            <FondoCuenta ancho escena="logros" unido="izquierda">
              <ContenidoLogros activo={lado === 1} />
            </FondoCuenta>
            <FlechaVolver lado="izquierda" opacidad={opacidadVolverLogros} onClick={() => ir(0)} />
          </>,
        )}
      </motion.div>

      {/* Las flechas del menú quedan fijas en los bordes (no se mueven con él) y se apagan al deslizar. */}
      <FlechaIr lado="izquierda" opacidad={opacidadMenu} activa={lado === 0} onClick={() => ir(-1)} etiqueta="Ver el Altar del Eclipse" titulo="Altar del Eclipse" />
      <FlechaIr lado="derecha" opacidad={opacidadMenu} activa={lado === 0} onClick={() => ir(1)} etiqueta="Ver los logros" titulo="Logros" />

      {/* Tutorial de bienvenida: una sola vez, sobre el menú. */}
      <AnimatePresence>{tutorial && lado === 0 && <TutorialEntrada onFin={() => setTutorial(false)} />}</AnimatePresence>
    </div>
    </PanoramaActivo.Provider>
  );
}

/** Flecha del borde del menú que abre el panel de ese lado. */
function FlechaIr({
  lado,
  opacidad,
  activa,
  onClick,
  etiqueta,
  titulo,
}: {
  lado: "izquierda" | "derecha";
  opacidad: MotionValue<number>;
  activa: boolean;
  onClick: () => void;
  etiqueta: string;
  titulo: string;
}) {
  const izq = lado === "izquierda";
  return (
    <motion.button
      data-tutorial={izq ? "altar" : "logros"}
      onClick={() => {
        audioManager.playSfxBoton();
        onClick();
      }}
      className={`absolute top-1/2 z-30 flex h-20 w-5 -translate-y-1/2 flex-col items-center justify-center gap-1 border-white/15 bg-black/20 text-white/60 backdrop-blur-[2px] transition-colors hover:text-white/90 sm:w-9 ${
        izq ? "left-0 rounded-r-md border border-l-0" : "right-0 rounded-l-md border border-r-0"
      }`}
      style={{ opacity: opacidad, pointerEvents: activa ? "auto" : "none" }}
      aria-label={etiqueta}
      title={titulo}
    >
      <motion.span animate={{ x: izq ? [0, 3, 0] : [0, -3, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}>
        <Chevron izquierda={izq} />
      </motion.span>
    </motion.button>
  );
}

/** Flecha de un panel lateral para volver al menú (en el borde que da hacia él). */
function FlechaVolver({ lado, opacidad, onClick }: { lado: "izquierda" | "derecha"; opacidad: MotionValue<number>; onClick: () => void }) {
  const izq = lado === "izquierda";
  return (
    <motion.button
      onClick={() => {
        audioManager.playSfxBoton();
        onClick();
      }}
      className={`absolute top-1/2 z-40 flex h-24 w-7 -translate-y-1/2 items-center justify-center border-white/15 bg-black/25 text-white/60 backdrop-blur-[2px] transition-colors hover:text-white/90 sm:w-9 ${
        izq ? "left-0 rounded-r-md border border-l-0" : "right-0 rounded-l-md border border-r-0"
      }`}
      style={{ opacity: opacidad }}
      aria-label="Volver al menú"
    >
      <Chevron izquierda={izq} />
    </motion.button>
  );
}

function Chevron({ izquierda = false }: { izquierda?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={izquierda ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
    </svg>
  );
}
