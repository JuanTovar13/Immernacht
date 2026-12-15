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
 * Fundición de Vapor: placas de acero remachadas, marco de cobre, engranajes en los
 * carriles y un Portal de latón. Simplificado a partir del arte original; los
 * medallones de las bases son recortes suyos (public/altar/tableros/vapor).
 */

const pts = (ps: Punto[]) => ps.map((p) => `${p.x},${p.y}`).join(" ");
const RUTA = "/altar/tableros/vapor";

const ACERO_OSCURO = "#5d6268";
const LINEA = "#2a2c30";
const COBRE = "#a8643a";
const COBRE_OSCURO = "#6b3a1f";
const LATON = "#c99a3e";

/** Placa de la base, su relleno, el rótulo y el metal de los engranajes de cada raza. */
const COLOR: Record<RazaId, { placa: string; fondo: string; rotulo: string; engranaje: string }> = {
  elfos: { placa: "#4f7f55", fondo: "#2f4f35", rotulo: "#6fae73", engranaje: "#6b8a6e" },
  nomuertos: { placa: "#b5352f", fondo: "#6e1c1a", rotulo: "#d04a42", engranaje: "#8e4a3c" },
  humanos: { placa: "#4a80b2", fondo: "#25476a", rotulo: "#68a0d4", engranaje: "#5f7894" },
  enanos: { placa: "#d6a526", fondo: "#a9801a", rotulo: "#f0c040", engranaje: "#a8843f" },
};

/** Engranaje de `dientes` dientes centrado en (cx, cy). */
function engranaje(cx: number, cy: number, rExt: number, rInt: number, dientes: number): string {
  const paso = (Math.PI * 2) / dientes;
  const p: string[] = [];
  for (let i = 0; i < dientes; i++) {
    const a = i * paso;
    const ang = [a - paso * 0.3, a - paso * 0.18, a + paso * 0.18, a + paso * 0.3];
    const r = [rInt, rExt, rExt, rInt];
    ang.forEach((t, k) => p.push(`${(cx + Math.cos(t) * r[k]).toFixed(2)} ${(cy + Math.sin(t) * r[k]).toFixed(2)}`));
  }
  return `M ${p.join(" L ")} Z`;
}

function Remache({ x, y, r = 2.6 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#7b8087" stroke={LINEA} strokeWidth={0.7} />
      <circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.35} fill="#e4e6ea" opacity={0.8} />
    </g>
  );
}

/** Rejilla de ventilación dentro de una casilla rectangular. */
function Rejilla({ x, y, w, h, vertical }: { x: number; y: number; w: number; h: number; vertical: boolean }) {
  const n = 9;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={2} fill="#3b3e43" stroke={LINEA} strokeWidth={0.8} />
      {Array.from({ length: n }, (_, i) =>
        vertical ? (
          <rect key={i} x={x + 2} y={y + 2 + (i * (h - 4)) / n} width={w - 4} height={(h - 4) / n - 1.4} fill="#8c9197" />
        ) : (
          <rect key={i} x={x + 2 + (i * (w - 4)) / n} y={y + 2} width={(w - 4) / n - 1.4} height={h - 4} fill="#8c9197" />
        ),
      )}
    </g>
  );
}

export const TableroVapor = memo(function TableroVapor({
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
  const remachesMarco = Array.from({ length: 21 }, (_, i) => -4 + (i * (TAM + 8)) / 20);
  return (
    <svg viewBox={`-10 -10 ${TAM + 20} ${TAM + 20}`} className="absolute inset-0 h-full w-full" style={{ pointerEvents: "none" }} aria-hidden>
      <defs>
        <linearGradient id="vapor-acero" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c3c7cc" />
          <stop offset="100%" stopColor="#959aa0" />
        </linearGradient>
        <linearGradient id="vapor-cobre" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c07a48" />
          <stop offset="100%" stopColor={COBRE_OSCURO} />
        </linearGradient>
        <radialGradient id="vapor-portal" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#3a2257" />
          <stop offset="100%" stopColor="#0f0a18" />
        </radialGradient>
      </defs>

      <g transform={`rotate(${giro} ${TAM / 2} ${TAM / 2})`}>
        {/* Marco de cobre remachado */}
        <rect x={-8} y={-8} width={TAM + 16} height={TAM + 16} rx={10} fill="url(#vapor-cobre)" stroke={LINEA} strokeWidth={1.5} />
        {remachesMarco.map((v, i) => (
          <g key={i}>
            <Remache x={v} y={-4} r={2.2} />
            <Remache x={v} y={TAM + 4} r={2.2} />
            <Remache x={-4} y={v} r={2.2} />
            <Remache x={TAM + 4} y={v} r={2.2} />
          </g>
        ))}
        {/* Fondo: placa clara bajo el abanico central */}
        <rect x={0} y={0} width={TAM} height={TAM} fill="#d8d2c2" stroke={LINEA} strokeWidth={1.2} />

        {[0, 1, 2, 3].map((q) => (
          <CuartoVapor key={q} q={q} activo={enJuego.includes(RAZA_DE_CUARTO[q])} especiales={especiales} />
        ))}

        {/* Rótulos (fuera del grupo rotado para que se lean derechos) */}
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
            return (
              <text
                key={`${q}-${k}`}
                x={c.x}
                y={c.y}
                transform={`rotate(${ang} ${c.x} ${c.y})`}
                textAnchor="middle"
                dominantBaseline="central"
                fontFamily="Cinzel, serif"
                fontWeight={700}
                fontSize={k === 0 ? 14 : 15}
                fill="#1a1a1c"
                opacity={enJuego.includes(raza) ? 1 : 0.5}
              >
                {k === 5 ? "Salida" : "Refugio"}
              </text>
            );
          }),
        )}

        {/* Medallones de las bases, siempre derechos */}
        {[0, 1, 2, 3].map((q) => {
          const raza = RAZA_DE_CUARTO[q];
          return BASE_CUARTO0.map((p, i) => {
            const c = rotar(p, q);
            return (
              <image
                key={`${q}-${i}`}
                href={`${RUTA}/${raza}.png`}
                x={c.x - 30}
                y={c.y - 30}
                width={60}
                height={60}
                transform={`rotate(${-giro} ${c.x} ${c.y})`}
                opacity={enJuego.includes(raza) ? 0.85 : 0.35}
              />
            );
          });
        })}

        <PortalVapor />
      </g>
    </svg>
  );
});

/** Portal: placa de latón remachada con un remolino violeta. */
function PortalVapor() {
  const { x, y } = CENTRO;
  const r = 40;
  return (
    <g>
      <rect x={PORTAL.x} y={PORTAL.y} width={PORTAL.w} height={PORTAL.w} fill="#4a3527" />
      <circle cx={x} cy={y} r={r + 4} fill="url(#vapor-cobre)" stroke={LINEA} strokeWidth={1.2} />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        return <Remache key={i} x={x + Math.cos(a) * (r + 0.5)} y={y + Math.sin(a) * (r + 0.5)} r={1.9} />;
      })}
      <circle cx={x} cy={y} r={r - 5} fill="url(#vapor-portal)" stroke={LATON} strokeWidth={1.5} />
      {[0, 120, 240].map((g) => (
        <path
          key={g}
          d={`M ${x + 2} ${y - 3} C ${x + 14} ${y - 10}, ${x + 30} ${y - 4}, ${x + 31} ${y + 9} C ${x + 24} ${y + 2}, ${x + 14} ${y + 1}, ${x + 2} ${y + 3} Z`}
          fill="#9a62da"
          opacity={0.9}
          transform={`rotate(${g} ${x} ${y})`}
        />
      ))}
    </g>
  );
}

const CuartoVapor = memo(function CuartoVapor({ q, activo, especiales }: { q: number; activo: boolean; especiales: number[] }) {
  const raza = RAZA_DE_CUARTO[q];
  const col = COLOR[raza];
  const B = BASE_RECT0;
  const borde = 22;
  const meta0 = META_CUARTO0[0].puntos[0];
  const metaFin = META_CUARTO0[3].puntos[2];
  const remachesBase = Array.from({ length: 9 }, (_, i) => 10 + (i * (B.w - 20)) / 8);
  const [a, b, c, d] = BASE_CUARTO0;

  return (
    <g transform={`rotate(${-90 * q} ${TAM / 2} ${TAM / 2})`} opacity={1}>
      {/* Base: placa de color con bisel, remaches y tuberías entre los medallones */}
      <g opacity={activo ? 1 : 0.5}>
        <rect x={B.x} y={B.y} width={B.w} height={B.h} fill={col.placa} stroke={LINEA} strokeWidth={1.4} />
        <rect x={borde} y={borde} width={B.w - 2 * borde} height={B.h - 2 * borde} fill={col.fondo} stroke={LINEA} strokeWidth={1.4} />
        <g stroke={LINEA} strokeWidth={1.2}>
          <line x1={0} y1={0} x2={borde} y2={borde} />
          <line x1={B.w} y1={0} x2={B.w - borde} y2={borde} />
          <line x1={0} y1={B.h} x2={borde} y2={B.h - borde} />
          <line x1={B.w} y1={B.h} x2={B.w - borde} y2={B.h - borde} />
        </g>
        {remachesBase.map((v, i) => (
          <g key={i}>
            <Remache x={v} y={11} />
            <Remache x={v} y={B.h - 11} />
            <Remache x={11} y={v} />
            <Remache x={B.w - 11} y={v} />
          </g>
        ))}
        {/* Tuberías */}
        <g>
          {[
            [a, b],
            [c, d],
            [a, c],
            [b, d],
          ].map(([p1, p2], i) => {
            const horizontal = p1.y === p2.y;
            return horizontal ? (
              <rect key={i} x={p1.x} y={p1.y - 5} width={p2.x - p1.x} height={10} fill={ACERO_OSCURO} stroke={LINEA} strokeWidth={0.9} />
            ) : (
              <rect key={i} x={p1.x - 5} y={p1.y} width={10} height={p2.y - p1.y} fill={ACERO_OSCURO} stroke={LINEA} strokeWidth={0.9} />
            );
          })}
          {[
            { x: (a.x + b.x) / 2, y: a.y, h: true },
            { x: (c.x + d.x) / 2, y: c.y, h: true },
            { x: a.x, y: (a.y + c.y) / 2, h: false },
            { x: b.x, y: (b.y + d.y) / 2, h: false },
          ].map((p, i) =>
            p.h ? (
              <rect key={i} x={p.x - 4} y={p.y - 7} width={8} height={14} rx={1.5} fill={COBRE} stroke={LINEA} strokeWidth={0.8} />
            ) : (
              <rect key={i} x={p.x - 7} y={p.y - 4} width={14} height={8} rx={1.5} fill={COBRE} stroke={LINEA} strokeWidth={0.8} />
            ),
          )}
        </g>
        {/* Aro de latón bajo cada medallón */}
        {BASE_CUARTO0.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={32.5} fill="#1d1f22" stroke={LATON} strokeWidth={2.2} />
        ))}
        {/* Escotilla hacia la Salida */}
        <path
          d={`M ${PUERTA0.x + 10} ${PUERTA0.y - 18} L ${PUERTA0.x - 4} ${PUERTA0.y - 18} Q ${PUERTA0.x - 14} ${PUERTA0.y} ${PUERTA0.x - 4} ${PUERTA0.y + 18} L ${PUERTA0.x + 10} ${PUERTA0.y + 18} Z`}
          fill="#1f2124"
          stroke={LATON}
          strokeWidth={1.2}
        />
      </g>

      {/* Casillas del recorrido: placas de acero remachadas (el abanico queda en la placa clara) */}
      {CELDAS_CUARTO0.map((cel, k) => {
        if (cel.puntos.length !== 4) return <polygon key={k} points={pts(cel.puntos)} fill="none" stroke={LINEA} strokeWidth={1} />;
        const especial = especiales.includes(k);
        const xs = cel.puntos.map((p) => p.x);
        const ys = cel.puntos.map((p) => p.y);
        const x0 = Math.min(...xs);
        const y0 = Math.min(...ys);
        const x1 = Math.max(...xs);
        const y1 = Math.max(...ys);
        const vertical = x1 - x0 < y1 - y0;
        return (
          <g key={k}>
            <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill={especial ? col.rotulo : "url(#vapor-acero)"} stroke={LINEA} strokeWidth={1.1} opacity={especial && !activo ? 0.55 : 1} />
            {!especial && (k === 2 || k === 16) && (
              <Rejilla x={x0 + (vertical ? 9 : 14)} y={y0 + (vertical ? 14 : 9)} w={x1 - x0 - (vertical ? 18 : 28)} h={y1 - y0 - (vertical ? 28 : 18)} vertical={!vertical} />
            )}
            {!especial && (
              <>
                <Remache x={x0 + 5} y={y0 + 5} r={1.7} />
                <Remache x={x1 - 5} y={y1 - 5} r={1.7} />
              </>
            )}
          </g>
        );
      })}

      {/* Carril final: canal de bronce con un engranaje en cada casilla */}
      <rect x={meta0.x} y={meta0.y} width={META_CUARTO0[0].puntos[1].x - meta0.x} height={metaFin.y - meta0.y} fill="#4a3527" stroke={LINEA} strokeWidth={1.2} />
      <rect x={meta0.x + 4} y={meta0.y} width={META_CUARTO0[0].puntos[1].x - meta0.x - 8} height={metaFin.y - meta0.y} fill="none" stroke={COBRE} strokeWidth={2} />
      {META_CUARTO0.map((m, j) => (
        <g key={j} opacity={activo ? 1 : 0.45}>
          <path d={engranaje(m.centro.x, m.centro.y, 32, 26, 10)} fill={col.engranaje} stroke={LINEA} strokeWidth={1.2} strokeLinejoin="round" />
          <circle cx={m.centro.x} cy={m.centro.y} r={22} fill="none" stroke={LINEA} strokeWidth={1} opacity={0.6} />
          <circle cx={m.centro.x} cy={m.centro.y} r={8} fill={col.engranaje} stroke={LINEA} strokeWidth={1.2} />
          <circle cx={m.centro.x} cy={m.centro.y} r={3} fill={LINEA} />
          {[0, 1, 2, 3].map((r) => (
            <rect
              key={r}
              x={m.centro.x - 2.5}
              y={m.centro.y - 22}
              width={5}
              height={14}
              fill={col.engranaje}
              stroke={LINEA}
              strokeWidth={0.8}
              transform={`rotate(${r * 90} ${m.centro.x} ${m.centro.y})`}
            />
          ))}
        </g>
      ))}
    </g>
  );
});
