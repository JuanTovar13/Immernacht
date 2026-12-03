import { AnimatePresence, motion } from "framer-motion";

/**
 * Atmósfera sobre el tablero mientras dura un evento global:
 * - Niebla Espesa: bancos de niebla que se arrastran despacio por el tablero.
 * - Luna Sangrienta: el tablero se tiñe de rojo, con un latido carmesí en los bordes.
 * Es solo decorativa: no tapa los toques (pointer-events: none) y deja ver las fichas.
 */
export function AtmosferaGlobal({ id }: { id: string | null }) {
  return (
    <>
    <style>{ESTILOS}</style>
    <AnimatePresence>
      {id === "niebla-espesa" && (
        <motion.div
          key="niebla"
          className="atm-capa"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.6 }}
          aria-hidden
        >
          <div className="atm-niebla-velo" />
          <div className="atm-niebla atm-niebla-1" />
          <div className="atm-niebla atm-niebla-2" />
          <div className="atm-niebla atm-niebla-3" />
        </motion.div>
      )}
      {id === "luna-sangrienta" && (
        <motion.div
          key="luna"
          className="atm-capa"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.6 }}
          aria-hidden
        >
          <div className="atm-luna-tinte" />
          <div className="atm-luna-borde" />
          <div className="atm-luna-reflejo" />
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}

const ESTILOS = `
.atm-capa {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  border-radius: 4%;
  z-index: 5;
}

/* ---------- Niebla Espesa ---------- */
.atm-niebla-velo {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 50%, rgba(205, 214, 230, 0.10) 0%, rgba(190, 200, 220, 0.22) 70%, rgba(180, 190, 210, 0.34) 100%);
}
.atm-niebla {
  position: absolute;
  top: -10%;
  left: -60%;
  width: 220%;
  height: 120%;
  will-change: transform;
}
.atm-niebla-1 {
  background:
    radial-gradient(ellipse 22% 14% at 18% 28%, rgba(225, 230, 240, 0.42), transparent 70%),
    radial-gradient(ellipse 26% 12% at 52% 70%, rgba(220, 226, 238, 0.36), transparent 70%),
    radial-gradient(ellipse 20% 16% at 82% 40%, rgba(225, 230, 240, 0.40), transparent 70%);
  animation: atm-deriva-a 38s ease-in-out infinite alternate;
}
.atm-niebla-2 {
  background:
    radial-gradient(ellipse 28% 12% at 30% 55%, rgba(210, 218, 232, 0.34), transparent 70%),
    radial-gradient(ellipse 18% 14% at 68% 18%, rgba(215, 222, 236, 0.32), transparent 70%),
    radial-gradient(ellipse 24% 10% at 90% 82%, rgba(210, 218, 232, 0.30), transparent 70%);
  animation: atm-deriva-b 52s ease-in-out infinite alternate;
}
.atm-niebla-3 {
  background:
    radial-gradient(ellipse 30% 18% at 10% 85%, rgba(200, 208, 224, 0.26), transparent 70%),
    radial-gradient(ellipse 34% 16% at 60% 45%, rgba(200, 208, 224, 0.22), transparent 70%);
  animation: atm-deriva-c 70s ease-in-out infinite alternate;
}
@keyframes atm-deriva-a { from { transform: translate3d(0, 0, 0); } to { transform: translate3d(22%, 3%, 0); } }
@keyframes atm-deriva-b { from { transform: translate3d(20%, -2%, 0); } to { transform: translate3d(-4%, 4%, 0); } }
@keyframes atm-deriva-c { from { transform: translate3d(5%, 2%, 0); } to { transform: translate3d(25%, -3%, 0); } }

/* ---------- Luna Sangrienta ---------- */
.atm-luna-tinte {
  position: absolute;
  inset: 0;
  background: rgba(150, 10, 25, 0.16);
  mix-blend-mode: multiply;
}
.atm-luna-borde {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 50%, transparent 45%, rgba(140, 0, 20, 0.30) 78%, rgba(110, 0, 15, 0.55) 100%);
  animation: atm-latido 4.5s ease-in-out infinite;
}
.atm-luna-reflejo {
  position: absolute;
  top: -30%;
  right: -30%;
  width: 90%;
  height: 90%;
  background: radial-gradient(circle, rgba(255, 70, 60, 0.22) 0%, rgba(200, 20, 30, 0.10) 35%, transparent 65%);
  animation: atm-reflejo 9s ease-in-out infinite alternate;
}
@keyframes atm-latido { 0%, 100% { opacity: 0.7; } 50% { opacity: 1; } }
@keyframes atm-reflejo { from { opacity: 0.6; transform: scale(1); } to { opacity: 1; transform: scale(1.08); } }

@media (prefers-reduced-motion: reduce) {
  .atm-niebla, .atm-luna-borde, .atm-luna-reflejo { animation: none; }
}
`;
