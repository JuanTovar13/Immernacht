import { motion, useReducedMotion } from "framer-motion";
import { useId } from "react";

/** Centro, radio del sol y de la luna (algo mayor: en la totalidad tapa el disco entero), en un lienzo de 200. */
const C = 100;
const R_SOL = 58;
const R_LUNA = 60;

/** Cuándo se detiene la luna (s) y cuánto queda desplazada (deja ver una media luna del sol). */
const LLEGA = 3.1;
const QUEDA = 15;

/** Rayos de la corona: largo y ancho de cada uno (más largos hacia los lados, como en un eclipse real). */
const RAYOS = Array.from({ length: 22 }, (_, i) => {
  const ang = (i / 22) * 360 + ((i * 37) % 11);
  const lado = Math.abs(Math.cos((ang * Math.PI) / 180));
  return { ang, largo: 12 + lado * 14 + ((i * 53) % 7), ancho: 4 + ((i * 29) % 5) };
});


/**
 * El eclipse de la portada: un sol blanco y cegador con corona de rayos cortos, que la luna tapa
 * casi entero (deja una media luna de luz). `className` cambia su tamaño (por defecto, el de la portada).
 */
export function EclipseEmblem({ className = "h-44 w-44 sm:h-56 sm:w-56" }: { className?: string }) {
  const quieto = useReducedMotion();
  const id = useId().replace(/:/g, "");
  const ref = (n: string) => `url(#${id}-${n})`;
  /** Tiempo de cada fase (sin animaciones, todo empieza ya en la totalidad). */
  const t = (s: number) => (quieto ? 0 : s);
  const dur = (s: number) => (quieto ? 0 : s);

  return (
    <div className={`relative ${className}`}>
      {/* Resplandor amplio detrás: crece en la totalidad. */}
      <motion.div
        className="absolute -inset-6 rounded-full"
        style={{ background: "radial-gradient(circle, rgba(255,252,235,0.6) 0%, rgba(255,240,180,0.22) 38%, transparent 68%)" }}
        initial={{ opacity: 0.5, scale: 0.85 }}
        animate={{ opacity: [0.5, 0.65, 1], scale: [0.85, 0.95, 1.05] }}
        transition={{ duration: dur(LLEGA + 0.4), times: [0, 0.7, 1], ease: "easeInOut" }}
      />

      <svg viewBox="0 0 200 200" className="absolute inset-0 overflow-visible" aria-hidden>
        <defs>
          {/* Disco del sol: blanco en el centro, naranja y más oscuro hacia el borde. */}
          <radialGradient id={`${id}-sol`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="50%" stopColor="#fffbe6" />
            <stop offset="82%" stopColor="#fff8d6" />
            <stop offset="100%" stopColor="#fff0a6" />
          </radialGradient>
          {/* Granulado de la superficie. */}
          <filter id={`${id}-grano`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.22" numOctaves="2" seed="7" result="ruido" />
            <feColorMatrix in="ruido" type="matrix" values="0 0 0 0 1  0 0 0 0 0.85  0 0 0 0 0.45  0 0 0 0.35 0" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
          <filter id={`${id}-difuso`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3.2" />
          </filter>
          <filter id={`${id}-difuso-fino`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="1.2" />
          </filter>
          {/* Rayo de la corona: blanco en la base y transparente en la punta. */}
          <linearGradient id={`${id}-rayo`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#fff6dc" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#fff2c4" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#fff2c4" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${id}-corona`} cx="50%" cy="50%" r="50%">
            <stop offset={`${(R_SOL / (R_SOL + 16)) * 100 - 3}%`} stopColor="#fff8e6" stopOpacity="1" />
            <stop offset={`${(R_SOL / (R_SOL + 16)) * 100 + 4}%`} stopColor="#fff4cc" stopOpacity="0.75" />
            <stop offset="88%" stopColor="#ffe9a0" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#ffe9a0" stopOpacity="0" />
          </radialGradient>
          {/* Superficie de la luna y la ventana al espacio. */}
          <radialGradient id={`${id}-luna`} cx="38%" cy="34%" r="75%">
            <stop offset="0%" stopColor="#262b4d" />
            <stop offset="100%" stopColor="#05070f" />
          </radialGradient>
        </defs>

        {/* Corona: rayos difusos que giran muy despacio y se encienden al taparse el sol. */}
        <motion.g
          filter={ref("difuso")}
          style={{ transformBox: "view-box", transformOrigin: "100px 100px" }}
          initial={{ opacity: 0.35, rotate: 0 }}
          animate={{ opacity: [0.35, 0.45, 1], rotate: quieto ? 0 : 360 }}
          transition={{
            opacity: { duration: dur(LLEGA + 0.2), times: [0, 0.75, 1] },
            rotate: { duration: 240, repeat: Infinity, ease: "linear" },
          }}
        >
          <circle cx={C} cy={C} r={R_SOL + 16} fill={ref("corona")} />
          {RAYOS.map((r, i) => (
            <path
              key={i}
              d={`M ${C - r.ancho} ${C - R_SOL + 4} Q ${C} ${C - R_SOL - r.largo * 0.55} ${C} ${C - R_SOL - r.largo} Q ${C} ${C - R_SOL - r.largo * 0.55} ${C + r.ancho} ${C - R_SOL + 4} Z`}
              fill={ref("rayo")}
              transform={`rotate(${r.ang} ${C} ${C})`}
            />
          ))}
        </motion.g>
        {/* Una segunda capa de rayos finos, girando al revés: la corona parece moverse. */}
        <motion.g
          filter={ref("difuso-fino")}
          style={{ transformBox: "view-box", transformOrigin: "100px 100px" }}
          initial={{ opacity: 0, rotate: 0 }}
          animate={{ opacity: [0, 0.2, 0.85], rotate: quieto ? 0 : -360 }}
          transition={{
            opacity: { duration: dur(LLEGA + 0.3), times: [0, 0.75, 1] },
            rotate: { duration: 320, repeat: Infinity, ease: "linear" },
          }}
        >
          {RAYOS.filter((_, i) => i % 2 === 0).map((r, i) => (
            <path
              key={i}
              d={`M ${C - 1.6} ${C - R_SOL + 2} L ${C} ${C - R_SOL - r.largo * 1.15} L ${C + 1.6} ${C - R_SOL + 2} Z`}
              fill={ref("rayo")}
              transform={`rotate(${r.ang + 8} ${C} ${C})`}
            />
          ))}
        </motion.g>

        {/* El disco del sol, con su granulado. */}
        <motion.g initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: dur(1.3), ease: "easeOut" }} style={{ transformBox: "view-box", transformOrigin: "100px 100px" }}>
          <circle cx={C} cy={C} r={R_SOL + 7} fill="#fffbe8" opacity="0.8" filter={ref("difuso")} />
          <circle cx={C} cy={C} r={R_SOL} fill={ref("sol")} />
          <circle cx={C} cy={C} r={R_SOL} fill="#000" filter={ref("grano")} opacity="0.35" />
        </motion.g>

        {/* La luna: llega desde la derecha hasta tapar el sol del todo. */}
        <motion.g initial={{ x: quieto ? QUEDA : 84 }} animate={{ x: QUEDA }} transition={{ duration: dur(LLEGA - 0.6), delay: t(0.6), ease: [0.33, 0, 0.2, 1] }}>
          {/* Superficie con cráteres. */}
          <g>
            <circle cx={C} cy={C} r={R_LUNA} fill={ref("luna")} />
            <circle cx={C - 22} cy={C - 24} r={8} fill="#0a0d1c" opacity="0.5" />
            <circle cx={C + 16} cy={C + 22} r={12} fill="#0a0d1c" opacity="0.42" />
            <circle cx={C + 26} cy={C - 30} r={5} fill="#0a0d1c" opacity="0.5" />
            <circle cx={C - 30} cy={C + 18} r={4} fill="#0a0d1c" opacity="0.45" />
          </g>

          {/* Filo de luz en el borde de la luna (la corona interior que la rodea). */}
          <motion.circle
            cx={C}
            cy={C}
            r={R_LUNA}
            fill="none"
            stroke="#fff3d1"
            strokeWidth="1.2"
            initial={{ opacity: 0.25 }}
            animate={{ opacity: [0.25, 0.25, 0.9] }}
            transition={{ duration: dur(LLEGA + 0.2), times: [0, 0.8, 1] }}
          />
        </motion.g>

      </svg>

      {/* Anillo exterior grabado */}
      <motion.div
        className="absolute -inset-3 rounded-full"
        style={{ border: "1px solid rgba(232,196,104,0.3)" }}
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: dur(1.5), delay: t(1.6) }}
      />
    </div>
  );
}
