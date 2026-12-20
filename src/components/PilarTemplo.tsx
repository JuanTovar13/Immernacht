import { motion, useTransform, type MotionValue } from "framer-motion";

/**
 * Columna del templo del Altar, en primer plano: ocupa todo el alto a la derecha del panel y,
 * al deslizar hacia el inicio, se adelanta más rápido que el resto y pasa por delante del
 * Portal (parallax). Detrás de ella, en el borde del inicio, está la escalera que baja al césped.
 */
export function PilarTemplo({ desdeMenu, ancho }: { desdeMenu: MotionValue<number>; ancho: number }) {
  // desdeMenu = ancho en el Altar y 0 en el inicio; la columna se mueve un 60 % más que el panel.
  const x = useTransform(desdeMenu, (d) => (d - ancho) * 0.6);
  return (
    <motion.div
      className="pointer-events-none absolute inset-y-0 right-0 z-30 flex w-[clamp(44px,9vw,120px)] flex-col"
      style={{ x, filter: "drop-shadow(-10px 0 18px rgba(0,0,0,0.55))" }}
      aria-hidden
    >
      {/* Capitel */}
      <svg viewBox="0 0 120 90" preserveAspectRatio="none" className="h-[11%] min-h-14 w-[118%] -translate-x-[8%] shrink-0">
        <defs>
          <linearGradient id="pilar-piedra" x1="0" x2="1">
            <stop offset="0" stopColor="#3a3658" />
            <stop offset="0.35" stopColor="#2a2745" />
            <stop offset="0.8" stopColor="#14132a" />
            <stop offset="1" stopColor="#0b0b18" />
          </linearGradient>
          <linearGradient id="pilar-bronce" x1="0" x2="1">
            <stop offset="0" stopColor="#c89a58" />
            <stop offset="0.4" stopColor="#8a6430" />
            <stop offset="1" stopColor="#3a2610" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="120" height="34" fill="url(#pilar-piedra)" />
        <rect x="0" y="32" width="120" height="3" fill="#000" opacity="0.5" />
        {/* volutas */}
        <path d="M6 36 Q6 56 22 56 Q34 56 34 46 Q34 38 26 38 Q20 38 20 45 Q20 50 25 50" fill="none" stroke="#4a4570" strokeWidth="4" />
        <path d="M114 36 Q114 56 98 56 Q86 56 86 46 Q86 38 94 38 Q100 38 100 45 Q100 50 95 50" fill="none" stroke="#24223e" strokeWidth="4" />
        <path d="M14 36 L106 36 L100 60 L20 60 Z" fill="url(#pilar-piedra)" />
        {/* banda de bronce con runas */}
        <rect x="18" y="60" width="84" height="9" fill="url(#pilar-bronce)" />
        <rect x="18" y="60" width="84" height="1.4" fill="#ffe2a0" opacity="0.6" />
        {[30, 46, 62, 78, 94].map((rx) => (
          <path key={rx} d={`M${rx - 3} 66 L${rx} 62.5 L${rx + 3} 66 L${rx} 64.5 Z`} fill="#2a1a08" opacity="0.75" />
        ))}
        <path d="M22 69 L98 69 L96 90 L24 90 Z" fill="url(#pilar-piedra)" />
        <rect x="22" y="69" width="76" height="1.2" fill="#c9b0ff" opacity="0.35" />
      </svg>
      {/* Fuste estriado */}
      <div
        className="relative mx-auto w-[82%] flex-1"
        style={{
          background:
            "repeating-linear-gradient(90deg, rgba(0,0,0,0.45) 0 1.5px, transparent 1.5px 12.5%), linear-gradient(90deg, #393557 0%, #2c2948 30%, #1b1a33 65%, #0c0c1a 100%)",
        }}
      >
        {/* brillo de luna en el canto izquierdo y luz violeta del Portal */}
        <div className="absolute inset-y-0 left-0 w-[6%] bg-[#c9b0ff]/25" />
        <div className="absolute inset-0" style={{ background: "radial-gradient(120% 40% at 0% 55%, rgba(154,106,224,0.28), transparent 70%)" }} />
        {/* grietas y musgo */}
        <svg viewBox="0 0 100 1000" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <path d="M38 210 L52 260 L44 300 L58 360 L50 390" fill="none" stroke="#05050c" strokeWidth="1.6" opacity="0.8" vectorEffect="non-scaling-stroke" />
          <path d="M52 260 L68 280" fill="none" stroke="#05050c" strokeWidth="1.2" opacity="0.7" vectorEffect="non-scaling-stroke" />
          <path d="M60 640 L48 700 L62 760" fill="none" stroke="#05050c" strokeWidth="1.4" opacity="0.7" vectorEffect="non-scaling-stroke" />
          {[120, 480, 840].map((y) => (
            <rect key={y} x="0" y={y} width="100" height="3" fill="#000" opacity="0.45" />
          ))}
        </svg>
        <div className="absolute bottom-0 left-[4%] h-[9%] w-[30%] rounded-t-full bg-gradient-to-t from-[#2f5c4a]/80 to-transparent" />
        <div className="absolute bottom-[3%] left-[2%] h-[4%] w-[12%] rounded-full bg-[#3f7a5e]/70" />
      </div>
      {/* Basa */}
      <svg viewBox="0 0 120 60" preserveAspectRatio="none" className="h-[7%] min-h-10 w-[112%] -translate-x-[5%] shrink-0">
        <path d="M14 0 L106 0 L110 14 L10 14 Z" fill="url(#pilar-piedra)" />
        <rect x="10" y="14" width="100" height="6" fill="url(#pilar-bronce)" />
        <rect x="10" y="14" width="100" height="1.2" fill="#ffe2a0" opacity="0.55" />
        <path d="M6 20 L114 20 L116 38 L4 38 Z" fill="url(#pilar-piedra)" />
        <rect x="0" y="38" width="120" height="22" fill="#121124" />
        <rect x="0" y="38" width="120" height="1.4" fill="#c9b0ff" opacity="0.3" />
        <ellipse cx="22" cy="40" rx="16" ry="3" fill="#2f5c4a" opacity="0.7" />
      </svg>
    </motion.div>
  );
}
