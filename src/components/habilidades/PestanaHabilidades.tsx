import { useState } from "react";
import { motion } from "framer-motion";
import { COLOR_TABLERO } from "../../game/digital/board";
import { etiquetaTipo, habilidadesDe } from "../../game/habilidades";
import { habilidadPreferida, useHabilidadesElegidas } from "../../game/habilidadesElegidas";
import { ORDEN_RAZAS, RAZAS, type RazaId } from "../../game/types";
import { audioManager } from "../../audio/audioManager";
import { IconoHabilidad } from "./IconoHabilidad";

/**
 * Las habilidades de cada raza, para leerlas con calma y elegir con cuál jugar.
 * La elegida viene marcada al preparar una partida y al tomar esa raza en una sala.
 */
export function PestanaHabilidades() {
  const [raza, setRaza] = useState<RazaId>(ORDEN_RAZAS[0]);
  const elegir = useHabilidadesElegidas((s) => s.elegir);
  // Se suscribe a las elegidas para repintar al cambiar.
  useHabilidadesElegidas((s) => s.elegidas);
  const elegida = habilidadPreferida(raza);
  const { pasiva, activa } = habilidadesDe(raza);
  const color = COLOR_TABLERO[raza];

  return (
    <div className="flex w-full flex-col gap-4">
      <p className="text-center text-[11px] leading-relaxed text-[color:var(--color-muted)]">
        Cada raza tiene una habilidad pasiva y una activa, y se juega con una sola. La activa se usa antes de lanzar los dados y luego
        tarda unos turnos (su CD) en volver a estar lista.
      </p>
      <div className="grid grid-cols-4 gap-2">
        {ORDEN_RAZAS.map((r) => {
          const sel = r === raza;
          return (
            <button
              key={r}
              type="button"
              onClick={() => {
                audioManager.playSfxBoton();
                setRaza(r);
              }}
              className="flex flex-col items-center gap-1 rounded-sm border px-1 py-2 text-[10px]"
              style={{
                borderColor: sel ? COLOR_TABLERO[r].claro : "rgba(255,255,255,0.12)",
                background: sel ? `color-mix(in srgb, ${COLOR_TABLERO[r].base} 18%, transparent)` : "transparent",
                color: sel ? COLOR_TABLERO[r].claro : "var(--color-parchment-dim)",
              }}
              aria-pressed={sel}
            >
              <img src={RAZAS[r].logo} alt="" className="h-8 w-8 object-contain" style={{ opacity: sel ? 1 : 0.6 }} />
              {RAZAS[r].nombre}
              <IconoHabilidad id={habilidadPreferida(r)} tam={20} />
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3">
        {[pasiva, activa].map((h) => {
          const sel = h.id === elegida;
          return (
            <motion.button
              key={h.id}
              type="button"
              onClick={() => {
                if (sel) return;
                audioManager.playSfxBoton();
                elegir(raza, h.id);
              }}
              className="flex items-start gap-3 rounded-md border px-3 py-3 text-left"
              style={{
                borderColor: sel ? color.claro : "rgba(255,255,255,0.12)",
                background: sel
                  ? `linear-gradient(180deg, color-mix(in srgb, ${color.base} 24%, transparent), rgba(5,7,15,0.4))`
                  : "rgba(0,0,0,0.25)",
                boxShadow: sel ? `0 0 16px color-mix(in srgb, ${color.base} 45%, transparent)` : "none",
              }}
              whileTap={{ scale: 0.98 }}
              aria-pressed={sel}
            >
              <IconoHabilidad id={h.id} tam={64} brillo={sel} apagado={!sel} explicar={false} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-display text-base leading-tight tracking-wide" style={{ color: sel ? color.claro : "var(--color-parchment)" }}>
                    {h.nombre}
                  </p>
                  {sel && <span className="shrink-0 text-[10px] uppercase tracking-[0.14em]" style={{ color: color.claro }}>✓ Elegida</span>}
                </div>
                <p className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
                  {etiquetaTipo(h.id)}
                </p>
                <p className="mt-1.5 text-xs leading-snug text-[color:var(--color-parchment-dim)]">{h.efecto}</p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
