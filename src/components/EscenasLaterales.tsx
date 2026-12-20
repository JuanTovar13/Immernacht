import { useEffect, useRef, useState, type RefObject } from "react";
import { usePortalAltar } from "../game/panelMenu";
import { soportaWebGL } from "./PanoramaValle";
import type { Portal } from "../escena/portal";
import { motion } from "framer-motion";
import { StarField } from "./StarField";
import { ParticleField } from "./ParticleField";

/**
 * Los dos lados del valle del Santuario, para los paneles que se deslizan junto al menú:
 * a la izquierda el Altar del Eclipse y a la derecha la Bóveda de las Hazañas (logros).
 *
 * Usan las mismas capas que SanctuaryScene (cordillera lejana, montañas, suelo de losas y
 * montículos del primer plano) y sus bordes coinciden con los de la escena del inicio, así
 * que al deslizar se ve un solo paisaje que sigue: el borde derecho del Altar empalma con el
 * izquierdo del inicio, y el izquierdo de la Bóveda con el derecho del inicio.
 */
export type Escena = "altar" | "logros";

/**
 * Oscurece los bordes de la pantalla para enmarcarla. Los lados `unidos` (los que tocan otro
 * panel del menú deslizable) se oscurecen muy poco, para que al deslizar no aparezca una franja
 * negra en la unión de los dos paneles.
 */
export function Vineta({ unidos = [] }: { unidos?: ("izquierda" | "derecha")[] }) {
  if (unidos.length === 0) {
    return <div className="pointer-events-none absolute inset-0" style={{ boxShadow: "inset 0 0 140px 40px rgba(0,0,0,0.75)" }} />;
  }
  const lado = (l: "izquierda" | "derecha") => (unidos.includes(l) ? 0.14 : 0.72);
  return (
    <div
      className="pointer-events-none absolute inset-0"
      style={{
        background: `linear-gradient(180deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.28) 9%, transparent 22%, transparent 76%, rgba(0,0,0,0.3) 90%, rgba(0,0,0,0.75) 100%),
          linear-gradient(90deg, rgba(0,0,0,${lado("izquierda")}) 0%, rgba(0,0,0,${lado("izquierda") * 0.4}) 10%, transparent 24%, transparent 76%, rgba(0,0,0,${lado("derecha") * 0.4}) 90%, rgba(0,0,0,${lado("derecha")}) 100%)`,
      }}
    />
  );
}

/** Cielo, estrellas y paisaje de uno de los lados. Va detrás del contenido. */
export function FondoEscena({ escena }: { escena: Escena }) {
  const altar = escena === "altar";
  return (
    <>
      {/* El cielo del inicio sigue tal cual: es el mismo degradado, con su centro en el panel del
          medio (un ancho a la derecha del Altar, uno a la izquierda de los Logros). Así el color
          de cada borde coincide con el del inicio. */}
      <div
        className="absolute inset-0"
        style={{ background: `radial-gradient(140% 90% at ${altar ? "150%" : "-50%"} 15%, #171c38 0%, var(--color-void) 55%, var(--color-void-deep) 100%)` }}
      />
      {/* El tinte de cada lugar, que se apaga antes de llegar a la unión con el inicio. */}
      <div
        className="absolute inset-0"
        style={{
          background: altar
            ? "radial-gradient(75% 60% at 40% 32%, rgba(74,48,132,0.55) 0%, rgba(44,30,90,0.3) 40%, transparent 72%)"
            : "radial-gradient(75% 60% at 60% 20%, rgba(22,70,112,0.55) 0%, rgba(18,44,84,0.3) 40%, transparent 72%)",
        }}
      />
      {altar ? <AuroraAltar /> : <Constelaciones />}
      <StarField count={altar ? 55 : 70} />
      <ParticleField color={altar ? "var(--arcano-glow)" : "var(--celestial-glow)"} count={altar ? 16 : 10} />
      <Valle escena={escena} />
      <Guardian escena={escena} />
      <Guardian escena={escena} derecha />
    </>
  );
}

/** Velo violeta que ondula sobre el Altar: la luz del Portal que se filtra al cielo. */
function AuroraAltar() {
  return (
    <motion.div
      className="pointer-events-none absolute inset-x-[-10%] top-[6%] h-[38%]"
      style={{
        background:
          "radial-gradient(55% 50% at 30% 60%, rgba(178,127,232,0.22), transparent 70%), radial-gradient(40% 45% at 52% 40%, rgba(232,196,104,0.10), transparent 70%)",
        filter: "blur(18px)",
      }}
      animate={{ x: ["-3%", "3%", "-3%"], opacity: [0.7, 1, 0.7] }}
      transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
    />
  );
}

/** Constelaciones de la Bóveda: cada hazaña es una estrella que el Reino recuerda. */
const FIGURAS: [number, number][][] = [
  [[40, 30], [62, 18], [88, 26], [104, 12], [126, 22]],
  [[250, 40], [272, 24], [298, 30], [292, 52], [268, 58], [250, 40]],
  [[320, 16], [342, 30], [366, 22], [384, 38]],
  [[150, 60], [176, 48], [200, 56], [214, 40]],
];
function Constelaciones() {
  return (
    <svg viewBox="0 0 400 100" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-x-0 top-[4%] h-[42%] w-full">
      {FIGURAS.map((f, i) => (
        <motion.g
          key={i}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.35, 0.7, 0.35] }}
          transition={{ duration: 6 + i * 1.5, repeat: Infinity, ease: "easeInOut", delay: i * 0.8 }}
        >
          <polyline points={f.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--celestial-glow)" strokeWidth="0.35" strokeDasharray="1.4 1.2" />
          {f.map(([x, y], j) => (
            <circle key={j} cx={x} cy={y} r={j % 2 ? 0.9 : 1.3} fill="#e6f0ff" />
          ))}
        </motion.g>
      ))}
    </svg>
  );
}

/**
 * Montañas, suelo y montículos. El tramo que toca el inicio es el reflejo exacto del tramo
 * vecino de SanctuaryScene (la cumbre redondeada de su borde derecho, el pico de su borde
 * izquierdo y los montículos), así que la silueta sigue sin saltos al deslizar.
 */
function Valle({ escena }: { escena: Escena }) {
  const altar = escena === "altar";
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[60%] sm:h-[55%]">
      <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-[18%] h-[70%] w-full opacity-70">
        <path
          d={
            altar
              ? "M0,120 L0,34 Q30,24 62,40 T130,48 Q180,60 232,56 Q280,52 320,60 Q360,40 400,70 L400,120 Z"
              : "M0,120 L0,60 Q40,-20 80,45 Q110,70 150,58 T230,50 Q280,44 320,58 T400,40 L400,120 Z"
          }
          fill="#232a4d"
        />
      </svg>
      <svg viewBox="0 0 400 100" preserveAspectRatio="none" className="absolute inset-x-0 bottom-[14%] h-[55%] w-full">
        <path
          d={
            altar
              ? // Acantilados altos hacia el borde del mundo y un paso hondo donde se alza el Altar.
                "M0,100 L0,12 L26,4 L48,30 L74,22 L104,50 L150,64 L250,64 L288,46 L325,58 L365,20 L400,55 L400,100 Z"
              : // Lomas suaves y, al fondo, la cúpula del observatorio de la Bóveda.
                "M0,100 L0,30 L55,52 L84,30 L118,50 L160,40 L182,40 L182,28 Q200,10 218,28 L218,40 L246,40 L290,24 L330,46 L370,30 L400,42 L400,100 Z"
          }
          fill="#181d38"
        />
        {!altar && <rect x="198" y="16" width="4" height="12" fill="rgba(143,184,232,0.35)" />}
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-[16%]" style={{ background: "linear-gradient(180deg, #0d1024 0%, var(--color-void-deep) 100%)" }} />
      <div
        className="absolute inset-x-0 bottom-0 h-[16%] opacity-40"
        style={{
          backgroundImage: `repeating-linear-gradient(90deg, ${altar ? "rgba(178,127,232,0.09)" : "rgba(143,184,232,0.09)"} 0 2px, transparent 2px 64px), repeating-linear-gradient(180deg, rgba(0,0,0,0.4) 0 1px, transparent 1px 18px)`,
        }}
      />
      <svg viewBox="0 0 400 100" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[42%] w-full">
        <g fill="#05070f">
          {altar ? (
            <>
              {/* Escalinata del Altar y el montículo que sigue en el inicio. */}
              <path d="M150,100 L150,92 L250,92 L250,100 Z" />
              <path d="M166,92 L166,86 L234,86 L234,92 Z" />
              <path d="M0,100 L0,70 Q12,62 26,74 L40,100 Z" />
              <path d="M378,100 L378,86 Q390,80 400,86 L400,100 Z" />
            </>
          ) : (
            <>
              <path d="M0,100 L0,84 Q10,78 22,84 L22,100 Z" />
              <path d="M372,100 L376,66 L388,58 L400,62 L400,100 Z" />
            </>
          )}
        </g>
      </svg>
    </div>
  );
}

/**
 * Las dos piezas a los lados, en el mismo sitio que los braseros del inicio: obeliscos con
 * una esquirla flotando en el Altar, y pedestales con una estrella en la Bóveda.
 */
function Guardian({ escena, derecha = false }: { escena: Escena; derecha?: boolean }) {
  const altar = escena === "altar";
  const luz = altar ? "178,127,232" : "143,184,232";
  return (
    <div className={`pointer-events-none absolute bottom-[13%] scale-[1.9] sm:scale-[2.3] ${derecha ? "right-8 sm:right-16" : "left-8 sm:left-16"}`}>
      <svg width="34" height="70" viewBox="0 0 34 70">
        {altar ? (
          <>
            <path d="M11 68 L23 68 L21 62 L13 62 Z" fill="#05070f" />
            <path d="M13 62 L15 30 L17 26 L19 30 L21 62 Z" fill="#0d1024" stroke={`rgba(${luz},0.45)`} strokeWidth="0.8" />
            <path d="M16 40 L17 37 L18 40 L17 46 Z" fill={`rgba(${luz},0.6)`} />
          </>
        ) : (
          <>
            <path d="M9 68 L25 68 L23 62 L11 62 Z" fill="#05070f" />
            <path d="M12 62 L13 42 L21 42 L22 62 Z" fill="#0d1024" stroke={`rgba(${luz},0.4)`} strokeWidth="0.8" />
            <path d="M10 42 L24 42 L22 38 L12 38 Z" fill="#181d38" stroke={`rgba(${luz},0.3)`} strokeWidth="0.8" />
          </>
        )}
      </svg>
      <motion.div
        className="absolute left-1/2 -translate-x-1/2 rounded-full"
        style={{ top: altar ? 0 : 6, width: 56, height: 56, background: `radial-gradient(circle, rgba(${luz},0.5), transparent 70%)`, filter: "blur(2px)" }}
        animate={{ opacity: [0.45, 0.85, 0.45], scale: [1, 1.12, 1] }}
        transition={{ duration: altar ? 2.4 : 3.2, repeat: Infinity, ease: "easeInOut", delay: derecha ? 0.7 : 0 }}
      />
      <motion.svg
        viewBox="0 0 20 20"
        className="absolute left-1/2 -translate-x-1/2"
        style={{ top: altar ? 14 : 18, width: altar ? 14 : 16, height: altar ? 14 : 16, filter: `drop-shadow(0 0 4px rgba(${luz},0.9))` }}
        animate={altar ? { y: [0, -4, 0], rotate: [0, 8, 0] } : { rotate: 360 }}
        transition={altar ? { duration: 3, repeat: Infinity, ease: "easeInOut", delay: derecha ? 1 : 0 } : { duration: 24, repeat: Infinity, ease: "linear" }}
      >
        {altar ? (
          <path d="M10 1 L15 8 L10 19 L5 8 Z" fill="#e3ccff" />
        ) : (
          <path d="M10 1 L12.4 7.6 L19 10 L12.4 12.4 L10 19 L7.6 12.4 L1 10 L7.6 7.6 Z" fill="#e6f0ff" />
        )}
      </motion.svg>
    </div>
  );
}

/**
 * El Portal del Altar: un anillo de runas que gira alrededor de un remolino violeta con el
 * eclipse en el centro y esquirlas en órbita. Con `activo` (mientras se ofrenda) todo se
 * acelera y brilla.
 */
/**
 * El Portal del Altar. Con WebGL se dibuja con PixiJS (remolino, polvo de luz, relámpagos al
 * ofrendar…); sin WebGL, o si falla, con el dibujo SVG de siempre.
 */
export function PortalAltar({ activo, visible = true, agitado = false }: { activo: boolean; visible?: boolean; agitado?: boolean }) {
  const [sinWebGL, setSinWebGL] = useState(() => !soportaWebGL());
  const caja = useRef<HTMLDivElement>(null);
  useMarcoPortal(caja);
  return (
    <div ref={caja} className="relative flex h-full items-center justify-center">
      {sinWebGL ? <PortalAltarSVG activo={activo} /> : <PortalVivo activo={activo} visible={visible} agitado={agitado} onFalla={() => setSinWebGL(true)} />}
    </div>
  );
}

/**
 * Dentro del menú deslizable, avisa dónde está el Portal en su panel para que el valle le
 * dibuje detrás el marco de piedra. Mide el cuadro del Portal (sin la animación de escala).
 */
function useMarcoPortal(caja: RefObject<HTMLDivElement | null>) {
  const poner = usePortalAltar((s) => s.poner);
  useEffect(() => {
    const el = caja.current;
    const panel = el?.closest<HTMLElement>('[data-panel-menu="-1"]');
    if (!el || !panel) return;
    const medir = () => {
      const cuadro = el.firstElementChild as HTMLElement | null;
      if (!cuadro || !cuadro.offsetWidth) return;
      // Posición sin transformaciones: se suman los desplazamientos hasta el panel.
      let x = cuadro.offsetWidth / 2;
      let y = cuadro.offsetHeight / 2;
      let n: HTMLElement | null = cuadro;
      while (n && n !== panel) {
        x += n.offsetLeft;
        y += n.offsetTop;
        n = n.offsetParent as HTMLElement | null;
        if (n && !panel.contains(n) && n !== panel) return;
      }
      poner({ x, y, r: cuadro.offsetWidth / 2 });
    };
    medir();
    const vigia = new ResizeObserver(medir);
    vigia.observe(el);
    vigia.observe(panel);
    return () => {
      vigia.disconnect();
      poner(null);
    };
  }, [caja, poner]);
}

function PortalVivo({ activo, visible, agitado, onFalla }: { activo: boolean; visible: boolean; agitado: boolean; onFalla: () => void }) {
  const caja = useRef<HTMLDivElement>(null);
  const portal = useRef<Portal | null>(null);
  const estado = useRef({ activo, visible, agitado });
  estado.current = { activo, visible, agitado };
  const falla = useRef(onFalla);
  falla.current = onFalla;

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    let vivo = true;
    let lado = el.clientWidth;
    import("../escena/portal")
      .then(({ crearPortal }) => crearPortal(el, el.clientWidth || 200))
      .then((p) => {
        if (!vivo) return p.destruir();
        portal.current = p;
        p.activo(estado.current.activo);
        p.agitado(estado.current.agitado);
        p.visible(estado.current.visible);
        el.style.opacity = "1";
      })
      .catch(() => vivo && falla.current());
    const vigia = new ResizeObserver(() => {
      if (!el.clientWidth || el.clientWidth === lado) return;
      lado = el.clientWidth;
      portal.current?.redimensionar(lado);
    });
    vigia.observe(el);
    return () => {
      vivo = false;
      vigia.disconnect();
      portal.current?.destruir();
      portal.current = null;
    };
  }, []);

  useEffect(() => portal.current?.activo(activo), [activo]);
  useEffect(() => portal.current?.agitado(agitado), [agitado]);
  useEffect(() => portal.current?.visible(visible), [visible]);

  return (
    <motion.div
      className="relative aspect-square h-full max-h-72 min-h-20"
      animate={activo ? { scale: [1, 1.04, 1] } : { scale: 1 }}
      transition={activo ? { duration: 0.9, repeat: Infinity } : { duration: 0.4 }}
    >
      {/* El lienzo es 1,7 veces el Portal para que el resplandor no quede cortado. */}
      <div ref={caja} className="pointer-events-none absolute -inset-[35%] transition-opacity duration-500" style={{ opacity: 0 }} aria-hidden />
    </motion.div>
  );
}

function PortalAltarSVG({ activo }: { activo: boolean }) {
  const giro = activo ? 3 : 40;
  return (
    <motion.div
      className="relative aspect-square h-full max-h-72 min-h-20"
      animate={activo ? { scale: [1, 1.05, 1] } : { scale: 1 }}
      transition={activo ? { duration: 0.9, repeat: Infinity } : { duration: 0.4 }}
    >
      {/* Resplandor */}
      <div
        className="absolute inset-[8%] rounded-full"
        style={{
          background: "radial-gradient(circle, rgba(178,127,232,0.45) 0%, rgba(178,127,232,0.12) 55%, transparent 72%)",
          filter: "blur(8px)",
          boxShadow: activo ? "0 0 90px 30px rgba(178,127,232,0.45)" : "none",
          transition: "box-shadow 0.4s",
        }}
      />
      {/* Remolino */}
      <motion.div
        key={activo ? "rapido" : "lento"}
        className="absolute inset-[17%] rounded-full"
        style={{
          background:
            "conic-gradient(from 0deg, #1c1236, #8a5cc7, #24174a, rgba(232,196,104,0.55), #1c1236, #6d47a8, #24174a, rgba(232,196,104,0.35), #1c1236)",
          maskImage: "radial-gradient(circle, transparent 22%, #000 46%, #000 66%, transparent 71%)",
          WebkitMaskImage: "radial-gradient(circle, transparent 22%, #000 46%, #000 66%, transparent 71%)",
          filter: "blur(1.5px)",
        }}
        animate={{ rotate: 360 }}
        transition={{ duration: activo ? 1.6 : 14, repeat: Infinity, ease: "linear" }}
      />
      {/* Eclipse del centro: luna oscura con una corona fina */}
      <div
        className="absolute inset-[38%] rounded-full"
        style={{
          background: "radial-gradient(circle at 40% 35%, #1c2140 0%, #05070f 100%)",
          boxShadow: "0 0 0 1.5px rgba(232,196,104,0.75), 0 0 18px 4px rgba(232,196,104,0.45)",
        }}
      />
      {/* Anillo de runas */}
      <motion.svg
        key={`runas-${giro}`}
        viewBox="0 0 200 200"
        className="absolute inset-0"
        animate={{ rotate: -360 }}
        transition={{ duration: giro * 2, repeat: Infinity, ease: "linear" }}
      >
        <circle cx="100" cy="100" r="96" fill="none" stroke="rgba(232,196,104,0.45)" strokeWidth="0.8" />
        <circle cx="100" cy="100" r="84" fill="none" stroke="rgba(178,127,232,0.5)" strokeWidth="0.6" strokeDasharray="1.5 5" />
        <g stroke="rgba(232,196,104,0.8)" strokeWidth="1.2" fill="none" strokeLinecap="round">
          {RUNAS.map((d, i) => (
            <path key={i} d={d} transform={`rotate(${i * 45} 100 100)`} />
          ))}
        </g>
      </motion.svg>
      {/* Esquirlas en órbita */}
      <motion.div
        key={`orbita-${giro}`}
        className="absolute inset-[6%]"
        animate={{ rotate: 360 }}
        transition={{ duration: giro, repeat: Infinity, ease: "linear" }}
      >
        {[0, 120, 240].map((a) => (
          <svg
            key={a}
            viewBox="0 0 20 20"
            className="absolute left-1/2 top-1/2 h-[9%] w-[9%]"
            style={{ transform: `translate(-50%, -50%) rotate(${a}deg) translateY(-500%)`, filter: "drop-shadow(0 0 4px rgba(178,127,232,0.95))" }}
          >
            <path d="M10 1 L15 8 L10 19 L5 8 Z" fill="#e3ccff" />
          </svg>
        ))}
      </motion.div>
    </motion.div>
  );
}

/** Ocho runas en lo alto del anillo (cada una se gira 45° alrededor del centro). */
const RUNAS = [
  "M100 8 L100 20 M95 11 L105 17",
  "M96 9 L100 19 L104 9",
  "M100 8 L100 20 M100 13 L105 9",
  "M95 9 L105 9 L95 19 L105 19",
  "M100 8 L100 20 M96 14 L104 14",
  "M96 19 L100 9 L104 19 M97 15 L103 15",
  "M100 8 L100 20 M100 8 L105 12 L100 15",
  "M96 9 L104 19 M104 9 L96 19",
];
