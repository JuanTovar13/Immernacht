import { motion } from "framer-motion";
import type { RazaId } from "../../game/types";
import { BASE_RECT0, COLOR_TABLERO, CUARTO, rotar, TAM } from "../../game/digital/board";
import { Dado } from "./Dice";

/** Lo que muestran los dados de una raza. */
export interface DadosRaza {
  orig: [number, number];
  ef: [number, number];
  usados: [boolean, boolean];
  /** Tirada en curso (si no, es la última que hizo esa raza y se ve apagada). */
  actual: boolean;
  /** Número de la tirada: al cambiar, los dados giran. */
  n: number;
}

/** Mismo marco que el viewBox del tablero (−10 … TAM+10). */
const pct = (v: number) => `${((v + 10) / (TAM + 20)) * 100}%`;

/**
 * Par de dados sobre la base de una raza (partida en un solo dispositivo).
 * Se tocan para lanzar, así cada jugador los tiene a mano desde su lado del
 * celular; los de las bases de arriba están girados hacia quien se sienta allí.
 */
export function DadosEnBase({
  raza,
  dados,
  activos,
  onTirar,
}: {
  raza: RazaId;
  dados: DadosRaza | null;
  activos: boolean;
  onTirar: () => void;
}) {
  const c = rotar({ x: BASE_RECT0.w / 2, y: BASE_RECT0.h / 2 }, CUARTO[raza]);
  const arriba = c.y < TAM / 2;
  const color = COLOR_TABLERO[raza];
  return (
    <div
      className="absolute"
      style={{
        left: pct(c.x),
        top: pct(c.y),
        width: "21%",
        transform: `translate(-50%, -50%) rotate(${arriba ? 180 : 0}deg)`,
        // Si no se pueden lanzar, los toques pasan al tablero (p. ej. a la base para sacar).
        pointerEvents: activos ? "auto" : "none",
      }}
    >
      <motion.button
        type="button"
        onClick={onTirar}
        disabled={!activos}
        aria-label={activos ? "Lanzar dados" : undefined}
        className="relative flex w-full items-center justify-center gap-[6%] rounded-lg p-[5%]"
        style={{ background: activos ? "rgba(10,12,24,0.55)" : "transparent", cursor: activos ? "pointer" : "default" }}
        whileTap={activos ? { scale: 0.9 } : undefined}
      >
        {activos && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-lg"
            style={{ boxShadow: `0 0 14px ${color.claro}, inset 0 0 0 2px ${color.claro}` }}
            animate={{ opacity: [0.25, 1, 0.25] }}
            transition={{ duration: 1.6, repeat: Infinity }}
          />
        )}
        {[0, 1].map((i) => (
          <div key={i} className="w-[47%]" style={{ opacity: dados && !dados.actual ? 0.55 : 1 }}>
            <Dado
              valor={dados?.orig[i] ?? null}
              efectivo={dados?.ef[i] ?? null}
              usado={!!dados?.actual && dados.usados[i]}
              tirada={dados?.n ?? 0}
              color={color.base}
              compacto
            />
          </div>
        ))}
      </motion.button>
    </div>
  );
}
