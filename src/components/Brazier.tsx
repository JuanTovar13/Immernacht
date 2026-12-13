import { motion } from "framer-motion";
import { useId, useMemo } from "react";

/**
 * Brasero del Santuario: pedestal de piedra, columna, cuenco de bronce y un fuego en capas
 * (exterior anaranjado, centro dorado y núcleo blanco) que ilumina el borde del cuenco y el
 * suelo, con brasas que suben y se apagan.
 */
export function Brazier({ flip = false }: { flip?: boolean }) {
  const id = useId().replace(/:/g, "");
  const brasas = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        x: (Math.random() - 0.5) * 10,
        deriva: (Math.random() - 0.5) * 18,
        alto: 34 + Math.random() * 26,
        duracion: 1.8 + Math.random() * 1.6,
        retraso: i * 0.45 + Math.random() * 0.4,
        tam: 1.2 + Math.random() * 1.3,
      })),
    [],
  );

  return (
    <div className={`pointer-events-none absolute bottom-[13%] scale-[1.65] sm:scale-[2] ${flip ? "right-8 sm:right-16" : "left-8 sm:left-16"}`}>
      {/* Halo amplio que tiñe lo que rodea al brasero */}
      <motion.div
        className="absolute left-1/2 -translate-x-1/2 rounded-full"
        style={{ top: -42, width: 130, height: 130, background: "radial-gradient(circle, rgba(232,160,72,0.32), rgba(232,196,104,0.08) 45%, transparent 70%)" }}
        animate={{ opacity: [0.75, 1, 0.8, 0.95, 0.75], scale: [1, 1.06, 0.98, 1.04, 1] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut", delay: flip ? 0.9 : 0 }}
      />

      <svg width="40" height="80" viewBox="0 0 40 80" className="relative">
        <defs>
          <linearGradient id={`piedra-${id}`} x1="0" x2="1">
            <stop offset="0" stopColor="#070912" />
            <stop offset="0.45" stopColor="#1d2240" />
            <stop offset="1" stopColor="#05070f" />
          </linearGradient>
          <linearGradient id={`bronce-${id}`} x1="0" x2="1">
            <stop offset="0" stopColor="#1a1108" />
            <stop offset="0.38" stopColor="#6e4b22" />
            <stop offset="0.55" stopColor="#8a6230" />
            <stop offset="1" stopColor="#130c06" />
          </linearGradient>
          <radialGradient id={`brasas-${id}`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffe2a0" />
            <stop offset="0.5" stopColor="#e8823a" />
            <stop offset="1" stopColor="#5a1f0c" />
          </radialGradient>
          <radialGradient id={`suelo-${id}`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="rgba(232,170,80,0.55)" />
            <stop offset="1" stopColor="rgba(232,170,80,0)" />
          </radialGradient>
        </defs>

        {/* Luz en el suelo */}
        <ellipse cx="20" cy="78.5" rx="19" ry="2.6" fill={`url(#suelo-${id})`} />
        {/* Pedestal */}
        <path d="M9 79 L31 79 L29 72 L11 72 Z" fill={`url(#piedra-${id})`} />
        <path d="M11 72 L29 72" stroke="rgba(232,196,104,0.35)" strokeWidth="0.6" />
        {/* Columna con dos anillos */}
        <rect x="16" y="47" width="8" height="25" fill={`url(#piedra-${id})`} />
        <rect x="15" y="50" width="10" height="2" rx="0.6" fill={`url(#bronce-${id})`} />
        <rect x="15" y="66" width="10" height="2" rx="0.6" fill={`url(#bronce-${id})`} />
        <path d="M16.6 47 L16.6 72" stroke="rgba(255,200,120,0.18)" strokeWidth="0.5" />
        {/* Cuenco */}
        <path d="M6 37 Q8 47 20 48 Q32 47 34 37 Z" fill={`url(#bronce-${id})`} />
        <path d="M8 41 Q20 45 32 41" stroke="rgba(0,0,0,0.35)" strokeWidth="0.6" fill="none" />
        {/* Brasas y borde encendido */}
        <ellipse cx="20" cy="37" rx="14" ry="2.6" fill={`url(#brasas-${id})`} />
        <path d="M6 37 Q20 34 34 37" stroke="#ffd58a" strokeWidth="0.7" fill="none" opacity="0.85" />
        <path d="M6 37 Q20 40 34 37" stroke="#b8792e" strokeWidth="0.6" fill="none" />
      </svg>

      {/* Fuego en tres capas que se mueven a destiempo */}
      <Llama ancho={22} alto={30} top={10} color="radial-gradient(ellipse at 50% 78%, rgba(255,140,60,0.95) 0%, rgba(214,72,30,0.75) 45%, transparent 75%)" duracion={1.3} />
      <Llama ancho={15} alto={23} top={15} color="radial-gradient(ellipse at 50% 75%, #ffe9a8 0%, var(--color-eclipse-gold) 45%, transparent 78%)" duracion={1.05} retraso={0.2} />
      <Llama ancho={7} alto={12} top={24} color="radial-gradient(ellipse at 50% 70%, #fffbe8 0%, #fff0c0 50%, transparent 80%)" duracion={0.8} retraso={0.1} />

      {/* Brasas que suben */}
      {brasas.map((b, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{
            left: `calc(50% + ${b.x}px)`,
            top: 28,
            width: b.tam,
            height: b.tam,
            background: "#ffd58a",
            boxShadow: "0 0 3px 1px rgba(255,170,80,0.8)",
          }}
          animate={{ y: [0, -b.alto], x: [0, b.deriva], opacity: [0, 1, 0] }}
          transition={{ duration: b.duracion, repeat: Infinity, ease: "easeOut", delay: b.retraso }}
        />
      ))}
    </div>
  );
}

function Llama({ ancho, alto, top, color, duracion, retraso = 0 }: { ancho: number; alto: number; top: number; color: string; duracion: number; retraso?: number }) {
  return (
    <motion.div
      className="absolute left-1/2"
      style={{
        top,
        width: ancho,
        height: alto,
        marginLeft: -ancho / 2,
        background: color,
        borderRadius: "50% 50% 45% 45% / 65% 65% 35% 35%",
        transformOrigin: "50% 100%",
        filter: "blur(0.6px)",
      }}
      animate={{
        scaleY: [1, 1.18, 0.9, 1.12, 1],
        scaleX: [1, 0.88, 1.08, 0.92, 1],
        skewX: [0, -5, 4, -3, 0],
        opacity: [0.9, 1, 0.85, 1, 0.9],
      }}
      transition={{ duration: duracion, repeat: Infinity, ease: "easeInOut", delay: retraso }}
    />
  );
}
