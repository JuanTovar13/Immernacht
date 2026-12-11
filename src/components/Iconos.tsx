import type { ReactNode } from "react";
import type { TipoEvento } from "../game/types";

/**
 * Iconos de línea del juego (sustituyen a los emojis). Heredan el color del texto (`currentColor`)
 * y por defecto miden 1em, así que se alinean con el texto que acompañan.
 */
interface PropsIcono {
  tam?: number | string;
  className?: string;
  titulo?: string;
}

function Base({ tam = "1em", className = "", titulo, children }: PropsIcono & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={tam}
      height={tam}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`inline-block shrink-0 align-[-0.125em] ${className}`}
      role={titulo ? "img" : undefined}
      aria-label={titulo}
      aria-hidden={titulo ? undefined : true}
    >
      {titulo && <title>{titulo}</title>}
      {children}
    </svg>
  );
}

/* ---------------- Personas y estados ---------------- */

export const IcBot = (p: PropsIcono) => (
  <Base {...p}>
    <rect x="4" y="8" width="16" height="11" rx="3" />
    <path d="M12 8V4.5" />
    <circle cx="12" cy="3.5" r="1" />
    <circle cx="9" cy="13" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="15" cy="13" r="1.2" fill="currentColor" stroke="none" />
    <path d="M9.5 16.2h5M2 12.5v2.5M22 12.5v2.5" />
  </Base>
);

export const IcJugador = (p: PropsIcono) => (
  <Base {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" />
  </Base>
);

export const IcCorona = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M3.5 8l4 3.5L12 5l4.5 6.5 4-3.5-1.8 10.5H5.3z" />
    <path d="M5.5 21h13" />
  </Base>
);

export const IcOjo = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </Base>
);

export const IcTrofeo = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
    <path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 4.4M17 6h2.5a2.5 2.5 0 0 1-2.6 4.4" />
    <path d="M12 14v3.5M8.5 21h7M9.5 17.5h5l.5 3.5h-6z" />
  </Base>
);

export const IcEspadas = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M14.5 17.5L3 6V3h3l11.5 11.5" />
    <path d="M13 19l6-6M16 16l4 4M19 21l2-2" />
    <path d="M9.5 17.5L21 6V3h-3L6.5 14.5" />
    <path d="M11 19l-6-6M8 16l-4 4M5 21l-2-2" />
  </Base>
);

export const IcLuna = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />
  </Base>
);

/* ---------------- Tipos de evento ---------------- */

export const IcSol = (p: PropsIcono) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </Base>
);

export const IcHoja = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M5 19c0-9 5.5-14 15-14 0 9.5-5 15-14 15" />
    <path d="M4 20l9-9" />
  </Base>
);

export const IcArcano = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
    <path d="M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7zM5.5 16.5l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z" />
  </Base>
);

export const IcMontana = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M2.5 20L9 8l4 7 2.5-4 6 9z" />
    <path d="M7.4 11l1.6 1.2 1.5-1" />
  </Base>
);

const POR_TIPO: Record<TipoEvento | "global", (p: PropsIcono) => ReactNode> = {
  celestial: IcSol,
  natural: IcHoja,
  arcano: IcArcano,
  terrenal: IcMontana,
  global: IcLuna,
};

/** Icono de un tipo de evento (o de los eventos globales). */
export function IconoEvento({ id, ...p }: PropsIcono & { id: TipoEvento | "global" }) {
  const C = POR_TIPO[id];
  return <C {...p} />;
}

/* ---------------- Reglas ---------------- */

export const IcPergamino = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M8 3h10a2 2 0 0 1 2 2v1h-4" />
    <path d="M16 5v13a3 3 0 0 1-3 3H6a3 3 0 0 0 3-3V5a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2h4" />
    <path d="M10.5 9H13M10.5 12.5H13" />
  </Base>
);

export const IcPortal = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M12 12a1.5 1.5 0 1 1 1.5 1.5A3.5 3.5 0 0 1 10 10a5 5 0 0 1 5-5 7 7 0 0 1 7 7" />
    <path d="M2 12a7 7 0 0 0 7 7 9 9 0 0 0 9-9" opacity={0.85} />
  </Base>
);

export const IcDado = (p: PropsIcono) => (
  <Base {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
    <circle cx="8.5" cy="8.5" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="15.5" cy="8.5" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="8.5" cy="15.5" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="15.5" cy="15.5" r="1.1" fill="currentColor" stroke="none" />
  </Base>
);

export const IcPuerta = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16" />
    <path d="M3 21h18" />
    <circle cx="15" cy="12.5" r="0.9" fill="currentColor" stroke="none" />
  </Base>
);

export const IcBandera = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M5 21V4" />
    <path d="M5 4h13l-2.5 4.5L18 13H5" />
  </Base>
);

export const IcDiana = (p: PropsIcono) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
  </Base>
);

export const IcFlechas = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M3 8h17M16 4l4 4-4 4" />
    <path d="M21 16H4M8 12l-4 4 4 4" />
  </Base>
);

export const IcEscudo = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6z" />
    <path d="M8.5 12l2.5 2.5 4.5-5" />
  </Base>
);

export const IcCastillo = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M3 21V6h3v2.5h3V6h6v2.5h3V6h3v15z" />
    <path d="M10 21v-4.5a2 2 0 0 1 4 0V21" />
  </Base>
);

export const IcMuro = (p: PropsIcono) => (
  <Base {...p}>
    <rect x="3" y="5" width="18" height="14" rx="1" />
    <path d="M3 9.7h18M3 14.3h18M9 5v4.7M15 5v4.7M6 9.7v4.6M12 9.7v4.6M18 9.7v4.6M9 14.3V19M15 14.3V19" />
  </Base>
);

export const IcCadena = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M9.5 14.5l5-5" />
    <path d="M11 6.5l1.5-1.5a4 4 0 0 1 6.5 6.5L17.5 13" />
    <path d="M13 17.5L11.5 19a4 4 0 0 1-6.5-6.5L6.5 11" />
  </Base>
);

export const IcCiclo = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M20 11a8 8 0 0 0-14.3-4.3L4 8.5" />
    <path d="M4 4v4.5h4.5" />
    <path d="M4 13a8 8 0 0 0 14.3 4.3L20 15.5" />
    <path d="M20 20v-4.5h-4.5" />
  </Base>
);

export const IcCasa = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M3.5 11L12 4l8.5 7" />
    <path d="M5.5 9.5V20h13V9.5" />
    <path d="M10 20v-5.5h4V20" />
  </Base>
);

export const IcEstrella = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />
  </Base>
);

export const IcFlechaAbajo = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M6 9l6 6 6-6" />
  </Base>
);
