import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useLayoutEffect, useState } from "react";
import { audioManager } from "../audio/audioManager";
import { BOTON_PRINCIPAL, ESTILO_PRINCIPAL } from "./cuenta/piezas";

/** Se guarda en este navegador: el tutorial sale una sola vez. */
const CLAVE = "immernacht-tutorial-entrada";

export const tutorialVisto = () => {
  try {
    return localStorage.getItem(CLAVE) === "1";
  } catch {
    return true;
  }
};
const marcarVisto = () => {
  try {
    localStorage.setItem(CLAVE, "1");
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
};

interface Paso {
  titulo: string;
  texto: string[];
  /** Elemento a señalar (`data-tutorial`); sin él, la tarjeta va al centro. */
  objetivo?: "altar" | "logros";
}

const PASOS: Paso[] = [
  {
    titulo: "Bienvenido a Immernacht",
    texto: [
      "En el Reino de la Noche Eterna, Humanos, Elfos, Enanos y No muertos compiten por cruzar el Portal del Eclipse.",
      "Lanza los dados, saca tus fichas de la base y recorre el tablero hasta el Portal del centro. Captura a los rivales, refúgiate en las casillas seguras y aprovecha los eventos del Eclipse. Gana quien lleve primero todas sus fichas al Portal.",
    ],
  },
  {
    titulo: "El Altar del Eclipse",
    objetivo: "altar",
    texto: [
      "Por esta flecha llegas al Altar. Ofrece tus Esquirlas Lunares al Portal y recibe objetos: fotos y bordes de perfil, emotes, dados, tableros y fichas.",
      "Si te sale uno que ya tienes, se convierte en Ecos, y con Ecos canjeas el objeto que elijas.",
    ],
  },
  {
    titulo: "Los Logros",
    objetivo: "logros",
    texto: [
      "Por esta flecha llegas a tus Logros: retos que cumples jugando en línea.",
      "Cada logro te da Esquirlas. Junto con lo que ganas en tus partidas del día, son tu forma de conseguir Esquirlas para el Altar.",
    ],
  },
];

/** Tutorial de bienvenida sobre el menú: qué es el juego y las flechas del Altar y los Logros. */
export function TutorialEntrada({ onFin }: { onFin: () => void }) {
  const [i, setI] = useState(0);
  const [caja, setCaja] = useState<DOMRect | null>(null);
  const paso = PASOS[i];
  const ultimo = i === PASOS.length - 1;

  // Sigue al elemento señalado (puede moverse al cambiar el tamaño de la ventana).
  useLayoutEffect(() => {
    if (!paso.objetivo) {
      setCaja(null);
      return;
    }
    const medir = () => setCaja(document.querySelector(`[data-tutorial="${paso.objetivo}"]`)?.getBoundingClientRect() ?? null);
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [paso.objetivo]);

  const terminar = () => {
    marcarVisto();
    onFin();
  };
  const siguiente = () => {
    audioManager.playSfxBoton();
    if (ultimo) terminar();
    else setI(i + 1);
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") terminar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  const M = 8;
  const hueco = caja && { left: caja.left - M, top: caja.top - M, width: caja.width + 2 * M, height: caja.height + 2 * M };
  const izquierda = paso.objetivo === "altar";

  return (
    <motion.div
      className="fixed inset-0 z-[60]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label="Tutorial de bienvenida"
    >
      {/* Velo oscuro, con un hueco iluminado sobre lo que se señala. */}
      {hueco ? (
        <motion.div
          className="pointer-events-none absolute rounded-lg"
          initial={false}
          animate={hueco}
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
          style={{
            boxShadow: "0 0 0 9999px rgba(4,4,12,0.78), 0 0 22px 4px rgba(232,196,104,0.55)",
            border: "1.5px solid rgba(232,196,104,0.85)",
          }}
        >
          <motion.span
            className="absolute inset-0 rounded-lg"
            animate={{ opacity: [0.2, 0.7, 0.2] }}
            transition={{ duration: 1.8, repeat: Infinity }}
            style={{ boxShadow: "inset 0 0 14px rgba(232,196,104,0.6)" }}
          />
        </motion.div>
      ) : (
        <div className="absolute inset-0" style={{ background: "rgba(4,4,12,0.78)" }} />
      )}

      <div className={`absolute inset-0 flex items-center p-4 ${!hueco ? "justify-center" : izquierda ? "justify-start pl-14 sm:pl-24" : "justify-end pr-14 sm:pr-24"}`}>
        <AnimatePresence mode="wait">
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="relative w-full max-w-sm rounded-md border px-5 py-5"
            style={{
              borderColor: "color-mix(in srgb, var(--color-eclipse-gold) 45%, transparent)",
              background: "linear-gradient(180deg, rgba(20,18,38,0.97), rgba(10,10,22,0.97))",
              boxShadow: "0 12px 40px rgba(0,0,0,0.6)",
            }}
          >
            {hueco && (
              <span
                aria-hidden
                className="absolute top-1/2 -translate-y-1/2 font-display text-2xl text-[color:var(--color-eclipse-gold)]"
                style={izquierda ? { left: -26 } : { right: -26 }}
              >
                <motion.span className="inline-block" animate={{ x: izquierda ? [0, -5, 0] : [0, 5, 0] }} transition={{ duration: 1.2, repeat: Infinity }}>
                  {izquierda ? "◂" : "▸"}
                </motion.span>
              </span>
            )}
            <p className="mb-1 text-[10px] tracking-[0.2em] text-[color:var(--color-muted)]">
              {i + 1} / {PASOS.length}
            </p>
            <h2 className="mb-3 font-display text-lg tracking-wide text-[color:var(--color-eclipse-gold)]">{paso.titulo}</h2>
            <div className="flex flex-col gap-2 text-[13px] leading-relaxed text-[color:var(--color-parchment)]">
              {paso.texto.map((t) => (
                <p key={t}>{t}</p>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  audioManager.playSfxBoton();
                  terminar();
                }}
                className="px-1 py-2 text-[11px] tracking-wide text-[color:var(--color-muted)] hover:text-[color:var(--color-parchment)]"
              >
                {ultimo ? "" : "Saltar"}
              </button>
              <button type="button" onClick={siguiente} className={`${BOTON_PRINCIPAL} px-6`} style={ESTILO_PRINCIPAL} autoFocus>
                {ultimo ? "¡A jugar!" : "Siguiente"}
              </button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
