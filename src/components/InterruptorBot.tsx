import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { RAZAS, type RazaId } from "../game/types";
import { COLOR_TABLERO } from "../game/digital/board";
import { audioManager } from "../audio/audioManager";

/** Interruptor de encendido y apagado, con un icono en la perilla. */
export function Interruptor({
  activo,
  onCambiar,
  etiqueta,
  title,
  claro,
  base,
  icono,
  className = "",
  deshabilitado = false,
}: {
  activo: boolean;
  onCambiar: (activo: boolean) => void;
  etiqueta: string;
  title?: string;
  claro: string;
  base: string;
  icono?: ReactNode;
  className?: string;
  /** Se ve, pero no se puede tocar (p. ej. un ajuste que solo cambia el anfitrión). */
  deshabilitado?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      title={title}
      disabled={deshabilitado}
      onClick={() => {
        audioManager.playSfxBoton();
        onCambiar(!activo);
      }}
      className={`flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors disabled:cursor-default disabled:opacity-60 ${className}`}
      style={{
        borderColor: activo ? claro : "rgba(255,255,255,0.2)",
        background: activo ? `color-mix(in srgb, ${base} 55%, rgba(0,0,0,0.4))` : "rgba(0,0,0,0.45)",
      }}
    >
      <motion.span
        className="flex h-[22px] w-[22px] items-center justify-center rounded-full"
        style={{ background: activo ? "#f5efe0" : "rgba(255,255,255,0.18)", color: activo ? "#1a1626" : "rgba(255,255,255,0.6)" }}
        animate={{ x: activo ? 20 : 0 }}
        transition={{ type: "spring", stiffness: 600, damping: 32 }}
      >
        {icono}
      </motion.span>
    </button>
  );
}

/** Interruptor de la esquina superior de una raza (derecha por defecto): pone o quita un bot en ese asiento. */
export function InterruptorBot({
  raza,
  activo,
  onCambiar,
  izquierda = false,
}: {
  raza: RazaId;
  activo: boolean;
  onCambiar: (bot: boolean) => void;
  /** En la esquina superior izquierda (las tarjetas de la columna izquierda, para dejar libre el centro). */
  izquierda?: boolean;
}) {
  const color = COLOR_TABLERO[raza];
  return (
    <Interruptor
      activo={activo}
      onCambiar={onCambiar}
      etiqueta={`Bot en ${RAZAS[raza].nombre}`}
      title={activo ? "Quitar el bot" : "Poner un bot"}
      claro={color.claro}
      base={color.base}
      icono={<IconoBot />}
      className={`absolute top-2 z-10 ${izquierda ? "left-2" : "right-2"}`}
    />
  );
}

/** Interruptor dorado de "Jugar con habilidades" (preparación sin conexión y salas). */
export function InterruptorHabilidades({
  activo,
  onCambiar,
  deshabilitado,
  title,
}: {
  activo: boolean;
  onCambiar: (activo: boolean) => void;
  deshabilitado?: boolean;
  title?: string;
}) {
  return (
    <div className="flex items-center justify-center gap-3">
      <span className="text-sm text-[color:var(--color-parchment-dim)]">Jugar con habilidades</span>
      <Interruptor
        activo={activo}
        onCambiar={onCambiar}
        etiqueta="Jugar con habilidades"
        title={title}
        claro="var(--color-eclipse-gold)"
        base="#b8892e"
        icono={<IconoChispa />}
        deshabilitado={deshabilitado}
      />
    </div>
  );
}

function IconoChispa() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
      <path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z" />
    </svg>
  );
}

function IconoBot() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 8V4M12 4h.01" />
      <circle cx="9" cy="14" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="14" r="1.2" fill="currentColor" stroke="none" />
      <path d="M2 13v3M22 13v3" />
    </svg>
  );
}
