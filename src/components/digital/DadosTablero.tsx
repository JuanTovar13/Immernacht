import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { RAZAS, type RazaId } from "../../game/types";
import { BASE_RECT0, COLOR_TABLERO, CUARTO, rotar, TAM } from "../../game/digital/board";
import { COLOR_FORTUNA, Dado } from "./Dice";

/** Lo que muestran los dados de una raza. */
export interface DadosRaza {
  orig: [number, number];
  ef: [number, number];
  usados: [boolean, boolean];
  /** Tirada en curso (si no, es la última que hizo esa raza y se ve apagada). */
  actual: boolean;
  /** Número de la tirada: al cambiar, los dados giran. */
  n: number;
  /** Paso Firme: el dado extra (1 a 3) y si ya se jugó. */
  extra?: number | null;
  usadoExtra?: boolean;
}

/** Alto de cada franja de dados, como fracción del lado del tablero. */
export const ALTO_FRANJA = 0.17;

/** Esquina del tablero (sin girar) donde queda la base de una raza. */
function esquina(raza: RazaId) {
  const c = rotar({ x: BASE_RECT0.w / 2, y: BASE_RECT0.h / 2 }, CUARTO[raza]);
  return { arriba: c.y < TAM / 2, izquierda: c.x < TAM / 2 };
}

export interface JugadorDados {
  raza: RazaId;
  dados: DadosRaza | null;
  /** Le toca y puede lanzar (humano en fase de tirar). */
  activos: boolean;
  /** Es su turno (aunque sea un bot): sus dados se resaltan. */
  turno: boolean;
  /** Runa de la Fortuna / Bendición Estelar: turnos que le quedan. */
  fortuna?: number;
  /** Su habilidad activa lista para usar, junto a los dados (para que no se olvide antes de lanzar). */
  habilidad?: ReactNode;
}

/**
 * Franja encima o debajo del tablero (partida en un solo dispositivo) con los
 * dados de las dos razas de ese lado, cada par junto a la esquina de su base.
 * Se tocan para lanzar; los de arriba están girados hacia quien se sienta allí.
 */
export function FranjaDados({
  lado,
  jugadores,
  onTirar,
}: {
  lado: "arriba" | "abajo";
  jugadores: JugadorDados[];
  onTirar: () => void;
}) {
  const deEsteLado = jugadores.filter((j) => esquina(j.raza).arriba === (lado === "arriba"));
  const en = (izquierda: boolean) => deEsteLado.find((j) => esquina(j.raza).izquierda === izquierda);
  return (
    <div className="flex w-full items-center justify-between px-[1%]" style={{ height: `calc(var(--lado) * ${ALTO_FRANJA})` }}>
      {[true, false].map((izq) => {
        const j = en(izq);
        return (
          <div key={String(izq)} className={`flex h-full w-[48%] items-center ${izq ? "justify-start" : "justify-end"}`}>
            {j && <ParDados j={j} izquierda={izq} girado={lado === "arriba"} onTirar={onTirar} />}
          </div>
        );
      })}
    </div>
  );
}

function ParDados({ j, izquierda, girado, onTirar }: { j: JugadorDados; izquierda: boolean; girado: boolean; onTirar: () => void }) {
  const color = COLOR_TABLERO[j.raza];
  const { dados, activos, turno } = j;
  const escudo = (
    <span className="relative flex h-[70%] shrink-0 items-center">
    <img
      src={RAZAS[j.raza].logo}
      alt={RAZAS[j.raza].nombre}
      className="h-full w-auto shrink-0 object-contain"
      style={{ filter: turno ? `drop-shadow(0 0 6px ${color.base})` : "grayscale(0.4) brightness(0.75)" }}
    />
    {(j.fortuna ?? 0) > 0 && (
      <span
        className="absolute -right-1 -top-1 rounded-full bg-black/80 px-1 text-[10px] leading-tight"
        style={{ color: COLOR_FORTUNA, transform: girado ? "rotate(180deg)" : undefined }}
        title="Fortuna: los dados que saquen 1 o 2 cuentan como 3"
      >
        ✦
      </span>
    )}
    </span>
  );
  const par = (
    <motion.button
      type="button"
      onClick={onTirar}
      disabled={!activos}
      aria-label={activos ? "Lanzar dados" : `Dados de ${RAZAS[j.raza].nombre}`}
      className="relative flex h-[86%] items-center justify-center rounded-lg border-2 px-[3%]"
      style={{
        borderColor: turno ? color.claro : `color-mix(in srgb, ${color.base} 45%, transparent)`,
        background: turno ? `color-mix(in srgb, ${color.oscuro} 70%, #0a0c18)` : "rgba(10,12,24,0.55)",
        cursor: activos ? "pointer" : "default",
        opacity: dados || turno ? 1 : 0.45,
      }}
      whileTap={activos ? { scale: 0.9 } : undefined}
    >
      {activos && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute -inset-[3px] rounded-lg"
          style={{ boxShadow: `0 0 16px ${color.claro}, inset 0 0 0 2px ${color.claro}` }}
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 1.4, repeat: Infinity }}
        />
      )}
      {[0, 1].map((i) => (
        <div key={i} className="flex aspect-square h-full items-center justify-center p-[1%]" style={{ opacity: dados && !dados.actual ? 0.5 : 1 }}>
          <div className="w-full">
          <Dado
            valor={dados?.orig[i] ?? null}
            efectivo={dados?.ef[i] ?? null}
            usado={!!dados?.actual && dados.usados[i]}
            tirada={dados?.n ?? 0}
            color={color.base}
            compacto
          />
          </div>
        </div>
      ))}
      {dados?.extra ? (
        <div
          className="ml-[2%] flex aspect-square h-[62%] items-center justify-center rounded-md p-[1%]"
          style={{ boxShadow: `0 0 0 1.5px ${color.claro}`, opacity: !dados.actual ? 0.5 : 1 }}
          title="Dado extra de Paso Firme (1 a 3): solo para avanzar una ficha en el recorrido"
        >
          <div className="w-full">
            <Dado valor={dados.extra} efectivo={dados.extra} usado={!!dados.actual && !!dados.usadoExtra} tirada={dados.n} color={color.base} compacto />
          </div>
        </div>
      ) : null}
    </motion.button>
  );
  return (
    <div
      className="flex h-full items-center gap-[4%]"
      style={{ transform: girado ? "rotate(180deg)" : undefined, flexDirection: izquierda !== girado ? "row" : "row-reverse" }}
    >
      {escudo}
      <span className="relative flex h-full items-center">
        {par}
        {/* La activa lista: insignia en la esquina de los dados que da al centro */}
        {j.habilidad && (
          <span className="absolute -top-[18%] z-10" style={izquierda !== girado ? { right: -14 } : { left: -14 }}>
            {j.habilidad}
          </span>
        )}
      </span>
    </div>
  );
}
