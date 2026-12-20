import { motion } from "framer-motion";
import { useDados3D } from "../../game/dados3d";
import { COLOR_DEBILITADO, IconoDebilitado } from "./IconoDebilitado";
import type { EstiloDado } from "../../game/objetos";

/** Color de la fortuna (Runa de la Fortuna o Bendición Estelar: dados que cuentan más de lo que salió). */
export const COLOR_FORTUNA = "#ffd86b";

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]],
};

export function Dado({
  valor,
  efectivo,
  usado,
  tirada,
  color,
  compacto = false,
  estilo,
}: {
  valor: number | null;
  efectivo: number | null;
  usado: boolean;
  tirada: number;
  color: string;
  /** Sobre el tablero: ocupa el ancho que le den y el valor ralentizado va encima del dado. */
  compacto?: boolean;
  /** Dados del Altar que lleva equipados quien tiró (sin ellos, los de siempre). */
  estilo?: EstiloDado | null;
}) {
  const borde = estilo?.borde ?? color;
  const punto = estilo?.punto ?? "#1b1426";
  // Mientras los dados 3D de esta tirada ruedan, aquí aún no se sabe qué salió.
  const rodando = useDados3D((s) => s.rodando !== null && s.rodando === tirada);
  if (rodando) {
    valor = null;
    efectivo = null;
  }
  return (
    <div className="relative flex flex-col items-center">
      <motion.svg
        key={tirada}
        viewBox="0 0 100 100"
        className={compacto ? "block h-auto w-full" : "h-12 w-12 sm:h-14 sm:w-14"}
        initial={{ rotate: -200, scale: 0.4, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: usado ? 0.3 : 1 }}
        transition={{ type: "spring", stiffness: 180, damping: 14 }}
        style={estilo?.brillo ? { filter: `drop-shadow(0 0 5px ${borde})` } : undefined}
      >
        <rect x={5} y={5} width={90} height={90} rx={18} fill={estilo?.cara ?? "#f1ead8"} stroke={borde} strokeWidth={6} />
        {estilo?.vetas && (
          <g fill="none" stroke={borde} strokeLinecap="round" opacity={0.7}>
            <path d="M14 30 Q30 24 40 33 T62 30" strokeWidth={1.6} />
            <path d="M70 62 L78 70 L76 82" strokeWidth={1.8} />
            <path d="M18 72 Q28 78 36 74" strokeWidth={1.3} />
          </g>
        )}
        {valor !== null ? (
          PIPS[valor].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={8.5} fill={punto} />)
        ) : (
          <text x={50} y={54} textAnchor="middle" dominantBaseline="middle" fontSize={40} fill={punto} opacity={0.25}>
            ?
          </text>
        )}
      </motion.svg>
      {valor !== null && efectivo !== null && efectivo !== valor && (
        <span
          className={
            compacto
              ? "absolute -right-1 -top-1 flex items-center gap-0.5 rounded-full bg-black/80 px-1 text-[9px] leading-tight"
              : "mt-0.5 flex items-center gap-0.5 text-[10px]"
          }
          // Más que lo que salió: fortuna. Menos: ralentizado.
          style={{ color: efectivo > valor ? COLOR_FORTUNA : COLOR_DEBILITADO }}
          title={efectivo > valor ? "Fortuna: cuenta como 3" : "ralentizado: dados a la mitad"}
        >
          {efectivo > valor ? <span aria-hidden>✦</span> : <IconoDebilitado className="h-2.5 w-2.5" titulo="ralentizado" />} {efectivo}
        </span>
      )}
    </div>
  );
}
