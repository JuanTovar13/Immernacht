import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { COLOR_TABLERO } from "../../game/digital/board";
import { HABILIDADES, etiquetaTipo, type HabilidadId } from "../../game/habilidades";

/**
 * Arte propio de cada habilidad: public/habilidades/<id>.webp, de 256×256 y ya
 * recortado al centro del dibujo original (que está en los SVG de esa carpeta).
 * Las que no tienen arte usan un símbolo provisional dibujado aquí.
 */
const CON_ARTE = new Set<HabilidadId>([
  "paso-firme",
  "formacion-de-escudos",
  "agilidad-elfica",
  "raices-atrapantes",
  "murallas-de-granito",
  "tunel",
  "regreso-de-la-tumba",
  "guadana-espectral",
]);

/** Símbolos provisionales (trazos en una caja de 24×24). */
const SIMBOLO: Record<HabilidadId, ReactNode> = {
  "paso-firme": (
    <>
      <path d="M5 6 L11 12 L5 18" />
      <path d="M12 6 L18 12 L12 18" />
    </>
  ),
  "formacion-de-escudos": (
    <>
      <path d="M12 3 L19 5.5 V11 C19 15.5 16 18.8 12 21 C8 18.8 5 15.5 5 11 V5.5 Z" />
      <path d="M12 7 V17 M8.5 10.5 H15.5" />
    </>
  ),
  "agilidad-elfica": (
    <>
      <path d="M5 19 C5 11 10 5 19 5 C19 14 13 19 5 19 Z" />
      <path d="M5 19 L13 11" />
    </>
  ),
  "raices-atrapantes": (
    <>
      <path d="M12 3 V12" />
      <path d="M12 12 C9 13 7 16 5 20 M12 12 C15 13 17 16 19 20 M12 12 V20" />
      <path d="M8 6 C9 7 10.5 7.5 12 7.5 C13.5 7.5 15 7 16 6" />
    </>
  ),
  "murallas-de-granito": (
    <>
      <path d="M6 21 V8 H8 V5 H10.5 V8 H13.5 V5 H16 V8 H18 V21 Z" />
      <path d="M10 21 V16 A2 2 0 0 1 14 16 V21" />
    </>
  ),
  tunel: (
    <>
      <path d="M4 20 V12 A8 8 0 0 1 20 12 V20" />
      <path d="M8 13 H16 M14 11 L16 13 L14 15" />
      <path d="M16 17 H8 M10 15 L8 17 L10 19" />
    </>
  ),
  "regreso-de-la-tumba": (
    <>
      <path d="M6 21 V10 A6 6 0 0 1 18 10 V21" />
      <path d="M4 21 H20" />
      <path d="M12 8 V16 M9 11 H15" />
    </>
  ),
  "guadana-espectral": (
    <>
      <path d="M7 21 L15 4" />
      <path d="M13.5 7 C9 4 5 5 3 8 C6 7.5 9 8 12.5 10" />
    </>
  ),
};

/**
 * Icono circular de una habilidad: marco del color de su raza y su arte (o símbolo).
 * `apagado`: en enfriamiento o sin poder usarse; `contador`: turnos que faltan.
 */
export function IconoHabilidad({
  id,
  tam = 44,
  apagado = false,
  contador,
  brillo = false,
  className,
  style,
  explicar = true,
}: {
  id: HabilidadId;
  tam?: number;
  apagado?: boolean;
  contador?: number;
  brillo?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Al pasar el ratón encima, muestra el nombre y qué hace la habilidad. */
  explicar?: boolean;
}) {
  const h = HABILIDADES[id];
  const ref = useRef<HTMLSpanElement>(null);
  const [caja, setCaja] = useState<DOMRect | null>(null);
  const c = COLOR_TABLERO[h.raza];
  const arte = CON_ARTE.has(id) ? `/habilidades/${id}.webp` : undefined;
  return (
    <span
      ref={ref}
      onMouseEnter={explicar ? () => setCaja(ref.current?.getBoundingClientRect() ?? null) : undefined}
      onMouseLeave={explicar ? () => setCaja(null) : undefined}
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${className ?? ""}`}
      style={{
        width: tam,
        height: tam,
        border: `2px solid ${c.claro}`,
        background: `radial-gradient(circle at 50% 35%, ${c.base} 0%, ${c.oscuro} 70%, #0b0a16 100%)`,
        boxShadow: brillo ? `0 0 12px ${c.base}, inset 0 0 6px rgba(0,0,0,0.6)` : "inset 0 0 6px rgba(0,0,0,0.6)",
        filter: apagado ? "grayscale(0.85) brightness(0.6)" : undefined,
        ...style,
      }}
      aria-hidden
    >
      <span className="absolute inset-0 overflow-hidden rounded-full">
        {arte ? (
          // El arte es cuadrado con su propio marco: se agranda un poco para que el círculo lo recorte.
          <img src={arte} alt="" draggable={false} className="h-full w-full object-cover" />
        ) : (
          <svg
            viewBox="0 0 24 24"
            className="h-full w-full p-[22%]"
            fill="none"
            stroke="#fff6e6"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {SIMBOLO[id]}
          </svg>
        )}
      </span>
      {contador !== undefined && contador > 0 && (
        <span
          className="absolute inset-0 flex items-center justify-center rounded-full font-display font-bold text-white"
          style={{ background: "rgba(5,5,12,0.55)", fontSize: tam * 0.42, textShadow: "0 1px 3px #000" }}
        >
          {contador}
        </span>
      )}
      {caja && createPortal(<Explicacion id={id} caja={caja} />, document.body)}
    </span>
  );
}

const ANCHO_EXPLICACION = 240;

/** Recuadro con el nombre, el tipo y el efecto, junto al icono (arriba si cabe; si no, abajo). */
function Explicacion({ id, caja }: { id: HabilidadId; caja: DOMRect }) {
  const h = HABILIDADES[id];
  const c = COLOR_TABLERO[h.raza];
  const left = Math.max(8, Math.min(window.innerWidth - ANCHO_EXPLICACION - 8, caja.left + caja.width / 2 - ANCHO_EXPLICACION / 2));
  const arriba = caja.top > 150;
  return (
    <div
      role="tooltip"
      className="pointer-events-none fixed z-[1000] rounded-md border px-3 py-2 text-left shadow-xl"
      style={{
        left,
        width: ANCHO_EXPLICACION,
        ...(arriba ? { bottom: window.innerHeight - caja.top + 8 } : { top: caja.bottom + 8 }),
        borderColor: `color-mix(in srgb, ${c.claro} 60%, transparent)`,
        background: "rgba(12,10,24,0.96)",
      }}
    >
      <p className="font-display text-sm leading-tight tracking-wide" style={{ color: c.claro }}>
        {h.nombre}
      </p>
      <p className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
        {etiquetaTipo(id)}
      </p>
      <ListaEfecto puntos={h.efecto} className="mt-1" />
    </div>
  );
}

/** Lo que hace una habilidad, como lista de puntos. */
export function ListaEfecto({ puntos, className }: { puntos: string[]; className?: string }) {
  return (
    <ul className={`list-disc space-y-0.5 pl-4 text-xs leading-snug text-[color:var(--color-parchment-dim)] marker:text-[color:var(--color-muted)] ${className ?? ""}`}>
      {puntos.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}
