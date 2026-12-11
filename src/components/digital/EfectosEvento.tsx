import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { centroLoop, poligonoLoop } from "../../game/digital/board";
import type { EfectoTablero, Ficha } from "../../game/digital/engine";

/* ============================================================
   Lo que dejan los eventos nuevos sobre el tablero: la muralla,
   los estados de cada ficha y la animación breve de cada efecto.
   Todo en coordenadas del tablero (dentro del <svg> de la capa viva).
   ============================================================ */

const pts = (ps: { x: number; y: number }[]) => ps.map((p) => `${p.x},${p.y}`).join(" ");

/** Medida de cada ladrillo de la muralla (en unidades del tablero). */
const ALTO_LADRILLO = 8;
const ANCHO_LADRILLO = 16;

/** Muralla de Piedra: la casilla tapiada con ladrillos y los turnos que le quedan. */
export function MuroPiedra({ idx, turnos }: { idx: number; turnos: number }) {
  const poly = poligonoLoop(idx);
  const c = centroLoop(idx);
  // Hileras de ladrillos por toda la casilla, sea horizontal (ancha) o vertical (alta).
  const xs = poly.map((p) => p.x);
  const ys = poly.map((p) => p.y);
  const caja = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  const hileras: { y: number; juntas: number[] }[] = [];
  for (let y = caja.y0, i = 0; y < caja.y1; y += ALTO_LADRILLO, i++) {
    const juntas: number[] = [];
    for (let x = caja.x0 + (i % 2 ? ANCHO_LADRILLO / 2 : ANCHO_LADRILLO); x < caja.x1; x += ANCHO_LADRILLO) juntas.push(x);
    hileras.push({ y, juntas });
  }
  // El contador, arriba a la derecha y sin salirse de la casilla.
  const contador = { x: Math.min(c.x + 15, caja.x1 - 10), y: Math.max(c.y - 15, caja.y0 + 10) };
  return (
    <motion.g
      initial={{ opacity: 0, scaleY: 0.2 }}
      animate={{ opacity: 1, scaleY: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
      transition={{ duration: 0.45, ease: "backOut" }}
      style={{ pointerEvents: "none", transformOrigin: `${c.x}px ${caja.y1}px` }}
    >
      <defs>
        <clipPath id={`muro-${idx}`}>
          <polygon points={pts(poly)} />
        </clipPath>
      </defs>
      <polygon points={pts(poly)} fill="#5d5348" fillOpacity={0.75} stroke="#c9b89a" strokeWidth={2.2} strokeLinejoin="round" />
      <g clipPath={`url(#muro-${idx})`} stroke="#2c2620" strokeWidth={1.3} opacity={0.85}>
        {hileras.map((h, i) => (
          <g key={i}>
            {i > 0 && <line x1={caja.x0} y1={h.y} x2={caja.x1} y2={h.y} />}
            {h.juntas.map((x) => (
              <line key={x} x1={x} y1={h.y} x2={x} y2={h.y + ALTO_LADRILLO} />
            ))}
          </g>
        ))}
      </g>
      <g transform={`translate(${contador.x} ${contador.y})`}>
        <circle r={8} fill="#3b332b" stroke="#e8d9bd" strokeWidth={1.5} />
        <text textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={700} fill="#fff">
          {Math.max(1, turnos)}
        </text>
      </g>
    </motion.g>
  );
}

/** Estados de una ficha que dejan los eventos nuevos (se dibujan sobre la ficha, sin girar). */
/** Aro de raíz ondulado (radio 21 ± 2) para las fichas atrapadas por Raíces Atrapantes. */
const RAIZ_ARO = (() => {
  const puntos = Array.from({ length: 49 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    const r = 21 + 2 * Math.sin(a * 7);
    return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  });
  return `M ${puntos.join(" L ")} Z`;
})();

export function EstadosFicha({ ficha }: { ficha: Ficha }) {
  if (ficha.rel === null) return null;
  const invisible = (ficha.invisible ?? 0) > 0;
  const congelada = (ficha.congelada ?? 0) > 0 && !invisible;
  return (
    <g style={{ pointerEvents: "none" }}>
    {/* Espinas: un anillo de púas de hierro alrededor de la ficha */}
      {ficha.espinas && (
        <g>
          <title>{`coraza de hierro: quien la coma retrocede ${ficha.espinas.n} y no gana premio`}</title>
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * Math.PI) / 6;
            const r1 = 19;
            const r2 = 26;
            const b = 0.16;
            return (
              <path
                key={i}
                d={`M ${Math.cos(a - b) * r1} ${Math.sin(a - b) * r1} L ${Math.cos(a) * r2} ${Math.sin(a) * r2} L ${Math.cos(a + b) * r1} ${Math.sin(a + b) * r1} Z`}
                fill="#9aa3ad"
                stroke="#2a3038"
                strokeWidth={0.8}
              />
            );
          })}
        </g>
      )}
      {/* Invisible (Agilidad Élfica): un halo de bruma verde que respira */}
      {invisible && (
        <motion.g animate={{ opacity: [0.55, 1, 0.55] }} transition={{ duration: 2.2, repeat: Infinity }}>
          <title>invisible: no se mueve y nadie puede comerla hasta el próximo turno de su dueño</title>
          <circle r={23} fill="#cfeedd" fillOpacity={0.28} stroke="#a6e0b8" strokeWidth={1.6} strokeDasharray="1 4" strokeLinecap="round" />
          <g transform="translate(13 11)">
            <circle r={8} fill="#1d3a2a" stroke="#a6e0b8" strokeWidth={1.3} />
            <path d="M -5 0 Q 0 -4 5 0 Q 0 4 -5 0 Z" fill="none" stroke="#e6fff0" strokeWidth={1.2} />
            <line x1={-5} y1={4} x2={5} y2={-4} stroke="#e6fff0" strokeWidth={1.3} strokeLinecap="round" />
          </g>
        </motion.g>
      )}
      {/* Congelada: aura de hielo y un copo de nieve */}
      {congelada && (
        <g>
          <title>congelada: no se mueve y nadie puede comerla</title>
          <circle r={22} fill="#bfe6ff" fillOpacity={0.22} stroke="#bfe6ff" strokeWidth={1.6} strokeDasharray="3 3" />
          <g transform="translate(13 11)">
            <circle r={8} fill="#1e3a52" stroke="#bfe6ff" strokeWidth={1.4} />
            {[0, 60, 120].map((g) => (
              <line key={g} x1={-5} y1={0} x2={5} y2={0} stroke="#e6f6ff" strokeWidth={1.4} strokeLinecap="round" transform={`rotate(${g})`} />
            ))}
          </g>
        </g>
      )}
      {/* Raíces Atrapantes: raíces que envuelven la ficha y los turnos que le quedan */}
      {(ficha.raices ?? 0) > 0 && (
        <g>
          <title>{`atrapada por raíces: no se mueve durante ${ficha.raices === 1 ? "1 turno más" : `${ficha.raices} turnos más`}`}</title>
          <motion.g animate={{ rotate: [0, 4, 0, -4, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}>
            {/* Una raíz ondulada alrededor y dos que cruzan por delante de la ficha */}
            <path d={RAIZ_ARO} fill="none" stroke="#2f5a22" strokeWidth={4.6} strokeLinejoin="round" />
            <path d={RAIZ_ARO} fill="none" stroke="#5c9a40" strokeWidth={2.8} strokeLinejoin="round" />
            {["M -20 3 C -10 -4 -2 12 8 4 S 18 0 21 6", "M -18 13 C -8 7 2 19 11 11 S 18 10 19 15"].map((d) => (
              <g key={d}>
                <path d={d} fill="none" stroke="#2f5a22" strokeWidth={4.2} strokeLinecap="round" />
                <path d={d} fill="none" stroke="#6aab48" strokeWidth={2.4} strokeLinecap="round" />
              </g>
            ))}
            {[0, 120, 240].map((g) => (
              <g key={`h${g}`} transform={`rotate(${g + 55}) translate(21 0)`}>
                <path d="M 0 0 C 3 -4 7 -4 8 -1 C 6 2 2 2 0 0 Z" fill="#7cc35a" stroke="#2f5a22" strokeWidth={0.6} />
              </g>
            ))}
          </motion.g>
          <g transform="translate(-13 11)">
            <circle r={8} fill="#24401b" stroke="#7cc35a" strokeWidth={1.4} />
            <text y={3.5} textAnchor="middle" fontSize={10} fontWeight={700} fill="#e4f7d8">{ficha.raices}</text>
          </g>
        </g>
      )}
      {/* Marcada: una diana roja que late */}
      {ficha.marca && (
        <motion.g animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 1.4, repeat: Infinity }}>
          <title>{`marcada: quien la coma gana ${20 + ficha.marca.extra} casillas`}</title>
          <circle r={23} fill="none" stroke="#e0473a" strokeWidth={1.8} />
          {[0, 90, 180, 270].map((g) => (
            <line key={g} x1={18} y1={0} x2={28} y2={0} stroke="#e0473a" strokeWidth={2} strokeLinecap="round" transform={`rotate(${g})`} />
          ))}
        </motion.g>
      )}
      {/* Exiliada: un refugio tachado */}
      {(ficha.exilio ?? 0) > 0 && (
        <g transform="translate(-21 6)">
          <title>exiliada: no puede entrar en un Refugio</title>
          <rect x={0} y={0} width={14} height={14} rx={4} fill="#2a1f3a" stroke="#c49cf0" strokeWidth={1.3} />
          <path d="M3 8 L7 4 L11 8 V11.5 H3 Z" fill="none" stroke="#c49cf0" strokeWidth={1.2} strokeLinejoin="round" />
          <line x1={2} y1={12.5} x2={12} y2={1.5} stroke="#ff8a8a" strokeWidth={1.6} strokeLinecap="round" />
        </g>
      )}
    </g>
  );
}

/** Animación breve (≈1,5 s) del efecto de un evento en su casilla. */
export function AnimacionEfecto({ efecto }: { efecto: EfectoTablero }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setVisible(false), 1700);
    return () => clearTimeout(t);
  }, []);
  if (!visible) return null;
  const c = centroLoop(efecto.idx);
  const base = { style: { pointerEvents: "none" as const } };

  switch (efecto.clase) {
    case "congelar":
      return (
        <g {...base} transform={`translate(${c.x} ${c.y})`}>
          <motion.circle fill="#bfe6ff" initial={{ r: 6, opacity: 0.8 }} animate={{ r: 40, opacity: 0 }} transition={{ duration: 0.9 }} />
          {[0, 60, 120, 180, 240, 300].map((g) => (
            <motion.line
              key={g}
              x1={0}
              y1={0}
              stroke="#e6f6ff"
              strokeWidth={2.4}
              strokeLinecap="round"
              transform={`rotate(${g})`}
              initial={{ x2: 0, opacity: 1 }}
              animate={{ x2: 34, opacity: 0 }}
              transition={{ duration: 1, ease: "easeOut" }}
            />
          ))}
        </g>
      );
    case "marcar":
      // Una diana que cae desde lejos sobre la ficha.
      return (
        <motion.g
          {...base}
          initial={{ opacity: 0, scale: 3 }}
          animate={{ opacity: [0, 1, 0], scale: 1 }}
          transition={{ duration: 1.1, ease: "easeOut" }}
          style={{ pointerEvents: "none", transformOrigin: `${c.x}px ${c.y}px` }}
        >
          <circle cx={c.x} cy={c.y} r={24} fill="none" stroke="#ff5a4a" strokeWidth={3} />
          <circle cx={c.x} cy={c.y} r={6} fill="#ff5a4a" />
        </motion.g>
      );
    case "espinas":
      return (
        <g {...base} transform={`translate(${c.x} ${c.y})`}>
          {Array.from({ length: 10 }, (_, i) => (
            <motion.path
              key={i}
              d="M 0 -3 L 12 0 L 0 3 Z"
              fill="#b9c2cc"
              transform={`rotate(${i * 36})`}
              initial={{ x: 6, opacity: 1 }}
              animate={{ x: 34, opacity: 0 }}
              transition={{ duration: 0.9, ease: "easeOut" }}
            />
          ))}
        </g>
      );
    case "exilio":
      return (
        <motion.g
          {...base}
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: [0, 1, 0], scale: 1.2 }}
          transition={{ duration: 1.1 }}
          style={{ pointerEvents: "none", transformOrigin: `${c.x}px ${c.y}px` }}
        >
          <circle cx={c.x} cy={c.y} r={22} fill="#c49cf0" fillOpacity={0.25} stroke="#c49cf0" strokeWidth={2.5} />
          <line x1={c.x - 14} y1={c.y + 14} x2={c.x + 14} y2={c.y - 14} stroke="#ff8a8a" strokeWidth={4} strokeLinecap="round" />
        </motion.g>
      );
    case "muro":
      // Polvo que levanta el muro al brotar.
      return (
        <g {...base} transform={`translate(${c.x} ${c.y})`}>
          {[-1, 1].map((s) => (
            <motion.circle
              key={s}
              fill="#b8a585"
              initial={{ cx: 0, cy: 10, r: 6, opacity: 0.7 }}
              animate={{ cx: s * 34, cy: 4, r: 14, opacity: 0 }}
              transition={{ duration: 1, ease: "easeOut" }}
            />
          ))}
        </g>
      );
    case "brote":
      return (
        <g {...base} transform={`translate(${c.x} ${c.y})`}>
          <motion.circle fill="#a6e07a" initial={{ r: 4, opacity: 0.7 }} animate={{ r: 36, opacity: 0 }} transition={{ duration: 1 }} />
          {Array.from({ length: 8 }, (_, i) => (
            <motion.circle
              key={i}
              r={3}
              fill="#fff6c8"
              initial={{ cx: 0, cy: 0, opacity: 1 }}
              animate={{ cx: Math.cos((i * Math.PI) / 4) * 30, cy: Math.sin((i * Math.PI) / 4) * 30 - 10, opacity: 0 }}
              transition={{ duration: 1.1, ease: "easeOut" }}
            />
          ))}
        </g>
      );
    case "fortuna":
      return (
        <g {...base} transform={`translate(${c.x} ${c.y})`}>
          {Array.from({ length: 6 }, (_, i) => (
            <motion.text
              key={i}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={14}
              fill="#ffe08a"
              initial={{ x: 0, y: 0, opacity: 1 }}
              animate={{ x: Math.cos((i * Math.PI) / 3) * 32, y: Math.sin((i * Math.PI) / 3) * 32, opacity: 0 }}
              transition={{ duration: 1.2, ease: "easeOut" }}
            >
              ✦
            </motion.text>
          ))}
        </g>
      );
    case "escudos": {
      // Un pulso dorado desde la ficha elegida y un escudo que se alza sobre cada ficha cubierta.
      const cubiertas = efecto.otras?.length ? efecto.otras : [efecto.idx];
      return (
        <g {...base}>
          <motion.circle
            cx={c.x}
            cy={c.y}
            fill="none"
            stroke="#ffe08a"
            strokeWidth={3}
            initial={{ r: 8, opacity: 0.9 }}
            animate={{ r: 70, opacity: 0 }}
            transition={{ duration: 1, ease: "easeOut" }}
          />
          {cubiertas.map((idx, i) => {
            const p = centroLoop(idx);
            return (
              <motion.g
                key={`${idx}-${i}`}
                initial={{ opacity: 0, y: 14, scale: 0.4 }}
                animate={{ opacity: [0, 1, 1, 0], y: [14, -4, -4, -10], scale: [0.4, 1.1, 1, 1] }}
                transition={{ duration: 1.5, times: [0, 0.3, 0.75, 1], delay: 0.12 * i }}
                style={{ transformOrigin: `${p.x}px ${p.y}px` }}
              >
                <path
                  d={`M ${p.x} ${p.y - 17} L ${p.x + 13} ${p.y - 12} V ${p.y - 2} C ${p.x + 13} ${p.y + 8} ${p.x + 6} ${p.y + 14} ${p.x} ${p.y + 17} C ${p.x - 6} ${p.y + 14} ${p.x - 13} ${p.y + 8} ${p.x - 13} ${p.y - 2} V ${p.y - 12} Z`}
                  fill="#5aa9ff"
                  fillOpacity={0.35}
                  stroke="#ffe08a"
                  strokeWidth={2.2}
                  strokeLinejoin="round"
                />
              </motion.g>
            );
          })}
        </g>
      );
    }
    case "raices":
      // Raíces que brotan del suelo y se cierran sobre la ficha.
      return (
        <g {...base} transform={`translate(${c.x} ${c.y})`}>
          <motion.circle fill="#3f8f4a" initial={{ r: 4, opacity: 0.55 }} animate={{ r: 30, opacity: 0 }} transition={{ duration: 0.9 }} />
          {Array.from({ length: 6 }, (_, i) => {
            const g = i * 60 + 30;
            return (
              <motion.path
                key={i}
                d="M 0 26 C 10 18 -8 8 2 -2"
                fill="none"
                stroke="#7fd67a"
                strokeWidth={3.2}
                strokeLinecap="round"
                transform={`rotate(${g})`}
                initial={{ pathLength: 0, opacity: 1 }}
                animate={{ pathLength: [0, 1, 1], opacity: [1, 1, 0] }}
                transition={{ duration: 1.5, times: [0, 0.45, 1], delay: 0.05 * i }}
              />
            );
          })}
        </g>
      );
    case "tunel": {
      // Un agujero de tierra en cada extremo y un rastro subterráneo que los une.
      const otro = centroLoop(efecto.otras?.[0] ?? efecto.idx);
      return (
        <g {...base}>
          <motion.line
            x1={c.x}
            y1={c.y}
            x2={otro.x}
            y2={otro.y}
            stroke="#d9a35b"
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray="2 9"
            initial={{ pathLength: 0, opacity: 0.9 }}
            animate={{ pathLength: 1, opacity: [0.9, 0.9, 0] }}
            transition={{ duration: 1.4, times: [0, 0.6, 1] }}
          />
          {[c, otro].map((p, i) => (
            <g key={i} transform={`translate(${p.x} ${p.y})`}>
              <motion.ellipse
                fill="#3a2a1a"
                stroke="#d9a35b"
                strokeWidth={2}
                initial={{ rx: 2, ry: 1, opacity: 1 }}
                animate={{ rx: [2, 18, 18, 4], ry: [1, 8, 8, 2], opacity: [1, 1, 1, 0] }}
                transition={{ duration: 1.5, times: [0, 0.25, 0.75, 1] }}
              />
              {[-1, 1].map((s) => (
                <motion.circle
                  key={s}
                  fill="#b8a585"
                  initial={{ cx: 0, cy: 0, r: 4, opacity: 0.7 }}
                  animate={{ cx: s * 26, cy: -8, r: 9, opacity: 0 }}
                  transition={{ duration: 0.9, ease: "easeOut", delay: 0.1 }}
                />
              ))}
            </g>
          ))}
        </g>
      );
    }
    case "guadana": {
      // El arco de la guadaña barre la casilla de la víctima y deja almas que suben.
      const desde = centroLoop(efecto.otras?.[0] ?? efecto.idx);
      const ang = (Math.atan2(c.y - desde.y, c.x - desde.x) * 180) / Math.PI;
      return (
        <g {...base}>
          <motion.line
            x1={desde.x}
            y1={desde.y}
            x2={c.x}
            y2={c.y}
            stroke="#ff6b6b"
            strokeWidth={2}
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0.7 }}
            animate={{ pathLength: 1, opacity: 0 }}
            transition={{ duration: 0.6 }}
          />
          <g transform={`translate(${c.x} ${c.y}) rotate(${ang})`}>
            <motion.path
              d="M -26 -18 A 30 30 0 0 1 26 -18 A 24 24 0 0 0 -26 -18 Z"
              fill="#e8e3f2"
              stroke="#ff6b6b"
              strokeWidth={1.5}
              initial={{ rotate: -80, opacity: 0 }}
              animate={{ rotate: [-80, 60, 70], opacity: [0, 1, 0] }}
              transition={{ duration: 0.8, ease: "easeIn" }}
            />
          </g>
          <motion.circle cx={c.x} cy={c.y} fill="#ff4b4b" initial={{ r: 6, opacity: 0.7 }} animate={{ r: 34, opacity: 0 }} transition={{ duration: 0.8, delay: 0.45 }} />
          {[-12, 0, 12].map((dx, i) => (
            <motion.circle
              key={i}
              r={4}
              fill="#d6e4ff"
              initial={{ cx: c.x + dx, cy: c.y, opacity: 0 }}
              animate={{ cy: c.y - 46, opacity: [0, 0.9, 0] }}
              transition={{ duration: 1.1, delay: 0.5 + 0.12 * i, ease: "easeOut" }}
            />
          ))}
        </g>
      );
    }
  }
  return null;
}
