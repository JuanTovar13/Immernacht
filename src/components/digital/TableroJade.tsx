import { memo } from "react";
import type { RazaId } from "../../game/types";
import {
  BASE_CUARTO0,
  BASE_RECT0,
  CELDAS_CUARTO0,
  CENTRO,
  META_CUARTO0,
  PORTAL,
  PUERTA0,
  RAZA_DE_CUARTO,
  rotar,
  TAM,
  type Punto,
} from "../../game/digital/board";

/*
 * Santuario de Jade: el tablero pintado con tinta y acuarela sobre papel de arroz.
 * Se dibuja con la geometría real del juego, así las casillas quedan exactas; los
 * anillos de pincel, el enso del centro y los símbolos de las bases son recortes
 * del arte original (public/altar/tableros/jade).
 */

const pts = (ps: Punto[]) => ps.map((p) => `${p.x},${p.y}`).join(" ");
const RUTA = "/altar/tableros/jade";

const PAPEL = "#f3e8d3";
const TINTA = "#3b3631";

/** Tinta (rótulos) y aguada (manchas de acuarela) de cada raza. */
const COLOR: Record<RazaId, { tinta: string; aguada: string }> = {
  elfos: { tinta: "#1f6b52", aguada: "#6fbf9e" },
  nomuertos: { tinta: "#9c2630", aguada: "#e58a8a" },
  humanos: { tinta: "#24306b", aguada: "#8f9fd8" },
  enanos: { tinta: "#94601a", aguada: "#e8b86a" },
};

/** Símbolo de cada casilla de la base (los elfos alternan bonsái y bambú). */
const simbolo = (raza: RazaId, i: number) => `${RUTA}/${raza === "elfos" ? `elfos-${(i % 2) + 1}` : raza}.png`;

/** Manchas de olas en los brazos (x, y, radio en el cuarto 0), como los rincones del arte. */
const OLAS: [number, number, number][] = [
  [318, 70, 46],
  [300, 455, 0],
  [60, 318, 44],
  [215, 330, 34],
];

const KANJI = { salida: "出口", refugio: "避難" };

export const TableroJade = memo(function TableroJade({
  activas,
  giro,
  sinRefugios,
  alLado,
}: {
  activas: string;
  giro: number;
  sinRefugios: boolean;
  alLado: boolean;
}) {
  const especiales = sinRefugios ? [5] : [0, 5, 14];
  const enJuego = activas.split(",");
  return (
    <svg viewBox={`-10 -10 ${TAM + 20} ${TAM + 20}`} className="absolute inset-0 h-full w-full" style={{ pointerEvents: "none" }} aria-hidden>
      <defs>
        {/* Borde irregular de pincel para las manchas de acuarela */}
        <filter id="jade-acuarela" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={3} seed={7} />
          <feDisplacementMap in="SourceGraphic" scale={14} />
          <feGaussianBlur stdDeviation={1.6} />
        </filter>
        <filter id="jade-papel">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={3} result="ruido" />
          <feColorMatrix in="ruido" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.38  0 0 0 0 0.28  0 0 0 0.09 0" />
        </filter>
        {/* Olas seigaiha, como en los márgenes del arte */}
        <pattern id="jade-olas" width={24} height={12} patternUnits="userSpaceOnUse" patternTransform="scale(1.5)">
          {[0, 12].map((dx) => (
            <g key={dx} fill="none" stroke={TINTA} strokeWidth={0.6}>
              {[11, 8, 5].map((r) => (
                <path key={r} d={`M ${dx - r} ${12} A ${r} ${r} 0 0 1 ${dx + r} ${12}`} />
              ))}
            </g>
          ))}
          {[6, 18].map((dx) => (
            <g key={dx} fill="none" stroke={TINTA} strokeWidth={0.6}>
              {[11, 8, 5].map((r) => (
                <path key={r} d={`M ${dx - r} ${6} A ${r} ${r} 0 0 1 ${dx + r} ${6}`} />
              ))}
            </g>
          ))}
        </pattern>
        <radialGradient id="jade-olas-mascara-g">
          <stop offset="0%" stopColor="#fff" stopOpacity={1} />
          <stop offset="100%" stopColor="#fff" stopOpacity={0} />
        </radialGradient>
        <mask id="jade-olas-mascara" maskContentUnits="objectBoundingBox">
          <rect x={0} y={0} width={1} height={1} fill="url(#jade-olas-mascara-g)" />
        </mask>
      </defs>

      <g transform={`rotate(${giro} ${TAM / 2} ${TAM / 2})`}>
        {/* Marco dorado fino y papel */}
        <rect x={-8} y={-8} width={TAM + 16} height={TAM + 16} rx={14} fill="#2a2118" />
        <rect x={-5} y={-5} width={TAM + 10} height={TAM + 10} rx={11} fill="none" stroke="#c9a45c" strokeWidth={2} />
        <rect x={0} y={0} width={TAM} height={TAM} rx={6} fill={PAPEL} />
        <rect x={0} y={0} width={TAM} height={TAM} rx={6} filter="url(#jade-papel)" />

        {[0, 1, 2, 3].map((q) => (
          <CuartoJade key={q} q={q} activo={enJuego.includes(RAZA_DE_CUARTO[q])} especiales={especiales} />
        ))}

        {/* Rótulos con su kanji (fuera del grupo rotado para que se lean derechos) */}
        {[0, 1, 2, 3].map((q) =>
          especiales.map((k) => {
            const raza = RAZA_DE_CUARTO[q];
            const c = rotar(CELDAS_CUARTO0[k].centro, q);
            let ang = CELDAS_CUARTO0[k].anguloTexto - 90 * q + giro;
            ang = ((ang % 360) + 360) % 360;
            if (alLado) {
              const horizontal = ang % 180 === 0;
              ang = horizontal ? (c.y >= TAM / 2 ? 0 : 180) : c.x >= TAM / 2 ? 270 : 90;
            } else if (ang > 90 && ang <= 270) ang -= 180;
            ang -= giro;
            const salida = k === 5;
            return (
              <g key={`${q}-${k}`} transform={`rotate(${ang} ${c.x} ${c.y})`} opacity={enJuego.includes(raza) ? 1 : 0.5}>
                <text x={c.x} y={c.y - 5} textAnchor="middle" dominantBaseline="central" fontFamily="Cinzel, serif" fontWeight={700} fontSize={13} fill={COLOR[raza].tinta}>
                  {salida ? "Salida" : "Refugio"}
                </text>
                <text x={c.x} y={c.y + 10} textAnchor="middle" dominantBaseline="central" fontSize={9.5} fontWeight={600} letterSpacing={2} fill={COLOR[raza].tinta} opacity={0.85}>
                  {salida ? KANJI.salida : KANJI.refugio}
                </text>
              </g>
            );
          })
        )}

        {/* Símbolos de las bases, siempre derechos */}
        {[0, 1, 2, 3].map((q) => {
          const raza = RAZA_DE_CUARTO[q];
          return BASE_CUARTO0.map((p, i) => {
            const c = rotar(p, q);
            return (
              <image
                key={`${q}-${i}`}
                href={simbolo(raza, i)}
                x={c.x - 30}
                y={c.y - 30}
                width={60}
                height={60}
                transform={`rotate(${-giro} ${c.x} ${c.y})`}
                opacity={enJuego.includes(raza) ? 1 : 0.4}
              />
            );
          });
        })}

        {/* Centro: el enso de tinta con el Portal */}
        <rect x={PORTAL.x} y={PORTAL.y} width={PORTAL.w} height={PORTAL.w} fill={PAPEL} />
        <image href={`${RUTA}/enso.png`} x={CENTRO.x - 56} y={CENTRO.y - 56} width={112} height={112} />
      </g>
    </svg>
  );
});

const CuartoJade = memo(function CuartoJade({ q, activo, especiales }: { q: number; activo: boolean; especiales: number[] }) {
  const raza = RAZA_DE_CUARTO[q];
  const col = COLOR[raza];
  const B = BASE_RECT0;
  const inset = 30;
  const lineas = Array.from({ length: 9 }, (_, i) => inset + (i * (B.w - 2 * inset)) / 8);
  const meta0 = META_CUARTO0[0].puntos[0];
  const metaFin = META_CUARTO0[3].puntos[2];

  return (
    <g transform={`rotate(${-90 * q} ${TAM / 2} ${TAM / 2})`}>
      {/* Olas en el brazo, desvanecidas hacia los bordes */}
      <g opacity={0.2}>
        {OLAS.map(([cx, cy, r], i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill="url(#jade-olas)" mask="url(#jade-olas-mascara)" />
        ))}
      </g>

      {/* Base: aguada de color en el borde, cuadrícula de tinta y bisel */}
      <rect x={B.x + 12} y={B.y + 12} width={B.w - 24} height={B.h - 24} fill="none" stroke={col.aguada} strokeWidth={26} opacity={activo ? 0.45 : 0.18} filter="url(#jade-acuarela)" />
      <rect x={B.x + 4} y={B.y + 4} width={B.w - 8} height={B.h - 8} fill="none" stroke={col.tinta} strokeWidth={3} opacity={activo ? 0.75 : 0.3} />
      <g stroke={TINTA} strokeWidth={0.8} opacity={0.55}>
        {lineas.map((v, i) => (
          <line key={`h${i}`} x1={inset} x2={B.w - inset} y1={v} y2={v} />
        ))}
        {lineas.map((v, i) => (
          <line key={`v${i}`} y1={inset} y2={B.h - inset} x1={v} x2={v} />
        ))}
      </g>
      <g stroke={TINTA} strokeWidth={1.3} fill="none">
        <line x1={4} y1={4} x2={inset} y2={inset} />
        <line x1={B.w - 4} y1={4} x2={B.w - inset} y2={inset} />
        <line x1={4} y1={B.h - 4} x2={inset} y2={B.h - inset} />
        <line x1={B.w - 4} y1={B.h - 4} x2={B.w - inset} y2={B.h - inset} />
        <rect x={inset} y={inset} width={B.w - 2 * inset} height={B.h - 2 * inset} />
      </g>
      {/* Mancha de acuarela bajo cada símbolo */}
      {BASE_CUARTO0.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={29} fill={col.aguada} opacity={activo ? 0.38 : 0.14} filter="url(#jade-acuarela)" />
      ))}
      {/* Puerta hacia la Salida */}
      <path
        d={`M ${PUERTA0.x + 10} ${PUERTA0.y - 18} L ${PUERTA0.x - 4} ${PUERTA0.y - 18} Q ${PUERTA0.x - 14} ${PUERTA0.y} ${PUERTA0.x - 4} ${PUERTA0.y + 18} L ${PUERTA0.x + 10} ${PUERTA0.y + 18} Z`}
        fill="#2b2622"
      />

      {/* Casillas del recorrido: trazo de tinta sobre el papel */}
      {CELDAS_CUARTO0.map((c, k) => (
        <polygon key={k} points={pts(c.puntos)} fill="none" stroke={TINTA} strokeWidth={0.9} strokeLinejoin="round" opacity={0.7} />
      ))}
      {/* Aguada de color en Salida y Refugios */}
      {especiales.map((k) => {
        const p = CELDAS_CUARTO0[k].puntos;
        const x = Math.min(...p.map((v) => v.x));
        const y = Math.min(...p.map((v) => v.y));
        const w = Math.max(...p.map((v) => v.x)) - x;
        const h = Math.max(...p.map((v) => v.y)) - y;
        return <rect key={k} x={x + 6} y={y + 5} width={w - 12} height={h - 10} rx={Math.min(w, h) / 2} fill={col.aguada} opacity={activo ? 0.6 : 0.25} filter="url(#jade-acuarela)" />;
      })}

      {/* Carril final: marco redondeado de tinta y anillos de pincel */}
      <rect x={meta0.x + 6} y={meta0.y + 4} width={78} height={metaFin.y - meta0.y - 8} rx={12} fill={PAPEL} stroke={TINTA} strokeWidth={1.2} />
      {META_CUARTO0.map((m, j) => (
        <image
          key={j}
          href={`${RUTA}/anillo-${raza}.png`}
          x={m.centro.x - 34}
          y={m.centro.y - 34}
          width={68}
          height={68}
          transform={`rotate(${90 * q} ${m.centro.x} ${m.centro.y})`}
          opacity={activo ? 1 : 0.4}
        />
      ))}
    </g>
  );
});
