import { COLOR_TABLERO } from "../../game/digital/board";
import { habilidadesDe, HABILIDADES, type HabilidadId } from "../../game/habilidades";
import type { RazaId } from "../../game/types";
import { IconoHabilidad } from "./IconoHabilidad";

/**
 * Las dos habilidades de una raza, para elegir una (la otra queda apagada).
 * `compacto`: solo los iconos y el nombre de la elegida (para tarjetas pequeñas).
 */
export function SelectorHabilidad({
  raza,
  valor,
  onCambiar,
  compacto = false,
  deshabilitado = false,
  permitirAzar = false,
}: {
  raza: RazaId;
  /** Sin valor: todavía no se eligió (un bot la sortea al empezar). */
  valor?: HabilidadId;
  /** Con `permitirAzar`, tocar la elegida la desmarca (undefined = al azar). */
  onCambiar: (id: HabilidadId | undefined) => void;
  compacto?: boolean;
  deshabilitado?: boolean;
  /** Para bots: tocar otra vez la elegida vuelve a "Al azar". */
  permitirAzar?: boolean;
}) {
  const { pasiva, activa } = habilidadesDe(raza);
  const color = COLOR_TABLERO[raza];
  const elegida = valor ? HABILIDADES[valor] : null;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative z-10 flex items-center gap-2" role="radiogroup" aria-label="Habilidad">
        {[pasiva, activa].map((h) => {
          const sel = h.id === valor;
          return (
            <button
              key={h.id}
              type="button"
              role="radio"
              aria-checked={sel}
              aria-label={`${h.nombre} (${h.tipo})`}
              disabled={deshabilitado}
              onClick={(e) => {
                e.stopPropagation();
                if (!sel) onCambiar(h.id);
                else if (permitirAzar) onCambiar(undefined);
              }}
              className="flex flex-col items-center gap-0.5 rounded-full disabled:cursor-default"
              style={{ opacity: sel || !valor ? 1 : 0.5 }}
            >
              <IconoHabilidad id={h.id} tam={compacto ? 32 : 40} brillo={sel} apagado={!!valor && !sel} />
              {!compacto && (
                <span className="text-[9px] uppercase tracking-[0.14em]" style={{ color: sel ? color.claro : "var(--color-muted)" }}>
                  {h.tipo}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <span className="text-center text-[11px] leading-tight" style={{ color: color.claro }}>
        {elegida ? elegida.nombre : "Al azar"}
      </span>
    </div>
  );
}
