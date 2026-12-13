import { motion } from "framer-motion";
import { useId } from "react";
import { RAZAS, type RazaId } from "../game/types";

const ORDEN: RazaId[] = ["humanos", "elfos", "enanos", "nomuertos"];
const DURACION = 16; // segundos para cruzar la pantalla
const PASO = 0.65; // segundos por zancada

/**
 * Los 4 héroes caminando JUNTOS, como un mismo grupo cruzando el santuario, anclados a la
 * línea del suelo. Cada uno tiene la silueta de su raza (el caballero humano con escudo y
 * capa, la elfa con capucha y arco, el enano con barba, casco de cuernos y hacha, y el
 * no muerto encapuchado con su báculo) y un contorno de luz del color de su raza.
 */
export function WalkingFigures() {
  return (
    <div className="pointer-events-none absolute inset-x-0" style={{ bottom: "15%", height: 0 }}>
      <motion.div
        className="absolute bottom-0 flex items-end gap-0.5"
        initial={{ x: "-18vw" }}
        animate={{ x: "116vw" }}
        transition={{ duration: DURACION, repeat: Infinity, ease: "linear" }}
      >
        {ORDEN.map((raza, i) => (
          <Caminante key={raza} raza={raza} fase={i * 0.16} />
        ))}
      </motion.div>
    </div>
  );
}

function Caminante({ raza, fase }: { raza: RazaId; fase: number }) {
  const id = useId().replace(/:/g, "");
  const color = `var(${RAZAS[raza].colorVar})`;
  const cuerpo = `url(#cuerpo-${id})`;
  // Sin trazo por pieza: así se lee como una sola silueta, y la luz va en el contorno (filtro de abajo).
  const borde = { stroke: "none", strokeOpacity: 0, strokeWidth: 0 };
  const flota = raza === "nomuertos";
  const paso = { duration: PASO, repeat: Infinity, ease: "easeInOut" as const, delay: fase };

  return (
    <div className="relative">
      {/* Sombra en el suelo, estirada hacia atrás */}
      <motion.div
        className="absolute -bottom-0.5 left-1/2 h-1.5 w-8 -translate-x-[60%] rounded-full"
        style={{ background: "radial-gradient(ellipse, rgba(0,0,0,0.7), transparent 70%)" }}
        animate={flota ? { scaleX: [1, 0.85, 1], opacity: [0.6, 0.4, 0.6] } : { scaleX: [1, 0.92, 1, 0.92, 1] }}
        transition={flota ? { duration: 2.4, repeat: Infinity, ease: "easeInOut" } : { ...paso }}
      />
      <motion.svg
        width="30"
        height="50"
        viewBox="0 0 24 40"
        className="relative overflow-visible"
        // Contorno de luz del color de la raza: uno fino y nítido y otro amplio y suave.
        style={{ filter: `drop-shadow(0 0 0.8px color-mix(in srgb, ${color} 85%, transparent)) drop-shadow(0 0 4px color-mix(in srgb, ${color} 35%, transparent))` }}
        // Al caminar el cuerpo sube un poco en cada zancada; el no muerto flota y se mece.
        animate={flota ? { y: [0, -1.6, 0] } : { y: [0, -0.9, 0, -0.9, 0] }}
        transition={flota ? { duration: 2.4, repeat: Infinity, ease: "easeInOut" } : { ...paso }}
      >
        <defs>
          <linearGradient id={`cuerpo-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#151a33" />
            <stop offset="1" stopColor="#03040a" />
          </linearGradient>
        </defs>
        {raza === "humanos" && <Humano cuerpo={cuerpo} borde={borde} paso={paso} color={color} />}
        {raza === "elfos" && <Elfo cuerpo={cuerpo} borde={borde} paso={paso} color={color} />}
        {raza === "enanos" && <Enano cuerpo={cuerpo} borde={borde} paso={paso} color={color} />}
        {raza === "nomuertos" && <NoMuerto cuerpo={cuerpo} borde={borde} color={color} />}
      </motion.svg>
    </div>
  );
}

type Borde = { stroke: string; strokeOpacity: number; strokeWidth: number };
type Paso = { duration: number; repeat: number; ease: "easeInOut"; delay: number };
interface Partes {
  cuerpo: string;
  borde: Borde;
  color: string;
}

/** Dos piernas que se alternan, desde la cadera (y) hasta el suelo. */
function Piernas({ x1, x2, cadera, ancho, cuerpo, paso, giro = 24 }: { x1: number; x2: number; cadera: number; ancho: number; cuerpo: string; paso: Paso; giro?: number }) {
  const largo = 40 - cadera;
  return (
    <>
      {[x1, x2].map((x, i) => (
        <motion.rect
          key={i}
          x={x - ancho / 2}
          y={cadera - 0.5}
          width={ancho}
          height={largo}
          rx={ancho / 2}
          fill={cuerpo}
          style={{ transformOrigin: `${x}px ${cadera}px` }}
          animate={{ rotate: i === 0 ? [-giro, giro, -giro] : [giro, -giro, giro] }}
          transition={paso}
        />
      ))}
    </>
  );
}

/** Un brazo que se balancea desde el hombro, al revés que la pierna del mismo lado. */
function Brazo({ x, hombro, largo, cuerpo, paso, giro = 20 }: { x: number; hombro: number; largo: number; cuerpo: string; paso: Paso; giro?: number }) {
  return (
    <motion.rect
      x={x - 1.1}
      y={hombro}
      width={2.2}
      height={largo}
      rx={1.1}
      fill={cuerpo}
      style={{ transformOrigin: `${x}px ${hombro + 0.5}px` }}
      animate={{ rotate: [giro, -giro, giro] }}
      transition={paso}
    />
  );
}

/** Caballero: yelmo con penacho, capa que ondea, escudo a la espalda y espada al cinto. */
function Humano({ cuerpo, borde, paso, color }: Partes & { paso: Paso }) {
  return (
    <>
      <motion.path
        d="M9 11 Q4 19 4.5 28 L9.5 26 Z"
        fill={cuerpo}
        style={{ transformOrigin: "9px 11px" }}
        animate={{ rotate: [0, 6, 0], scaleX: [1, 1.15, 1] }}
        transition={{ ...paso, duration: PASO * 2 }}
      />
      <Piernas x1={10.2} x2={13.8} cadera={25} ancho={2.8} cuerpo={cuerpo} paso={paso} />
      <circle cx="8.6" cy="18" r="3.6" fill={cuerpo} {...borde} />
      <circle cx="8.6" cy="18" r="1" fill={color} opacity="0.7" />
      <path d="M8.5 10.5 L15.5 10.5 L16.5 25.5 L7.5 25.5 Z" fill={cuerpo} {...borde} />
      <path d="M15.5 21 L19 29" stroke="#9aa3c7" strokeWidth="0.9" strokeLinecap="round" />
      <Brazo x={15} hombro={11} largo={10} cuerpo={cuerpo} paso={paso} />
      <circle cx="12" cy="7" r="3.3" fill={cuerpo} {...borde} />
      <path d="M8.6 7.2 Q12 2 15.4 7.2 L15 8.6 L9 8.6 Z" fill={cuerpo} {...borde} />
      <path d="M12 3.6 Q9 0.5 6.5 2.5" stroke={color} strokeWidth="1.1" fill="none" strokeLinecap="round" opacity="0.85" />
    </>
  );
}

/** Elfa: alta y esbelta, capucha en punta, oreja larga, manto y arco a la espalda. */
function Elfo({ cuerpo, borde, paso, color }: Partes & { paso: Paso }) {
  return (
    <>
      <path d="M7 6 Q2.5 16 7.5 28" stroke="#5c4a30" strokeWidth="0.9" fill="none" />
      <path d="M7 6 L7.5 28" stroke={color} strokeWidth="0.3" strokeOpacity="0.7" />
      <motion.path
        d="M9.5 9.5 Q5.5 20 6.5 30 L10 28 Z"
        fill={cuerpo}
        style={{ transformOrigin: "9.5px 9.5px" }}
        animate={{ rotate: [0, 5, 0] }}
        transition={{ ...paso, duration: PASO * 2 }}
      />
      <Piernas x1={10.6} x2={13.4} cadera={26} ancho={2.3} cuerpo={cuerpo} paso={paso} giro={26} />
      <path d="M9.6 9.5 L14.4 9.5 L15.6 26.5 L8.4 26.5 Z" fill={cuerpo} {...borde} />
      <Brazo x={14} hombro={10} largo={10.5} cuerpo={cuerpo} paso={paso} />
      <circle cx="12" cy="6" r="2.8" fill={cuerpo} {...borde} />
      <path d="M9.2 6.5 Q10 0 16.5 2.5 Q14 3.5 14.8 7 Z" fill={cuerpo} {...borde} />
      <path d="M14.4 6 L17.6 4.6 L14.8 7.4 Z" fill={cuerpo} {...borde} />
    </>
  );
}

/** Enano: bajo y ancho, casco con cuernos, barba larga y hacha al hombro. */
function Enano({ cuerpo, borde, paso, color }: Partes & { paso: Paso }) {
  return (
    <>
      <path d="M16.5 22 L9 9" stroke="#4a3520" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M9.6 10 Q6 6.5 7.5 3.5 Q10.5 6 11.6 8.8 Z" fill="#8c93b0" opacity="0.85" />
      <Piernas x1={9.6} x2={14.4} cadera={31} ancho={3.2} cuerpo={cuerpo} paso={paso} giro={20} />
      <path d="M6.5 17.5 L17.5 17.5 L18.5 31.5 L5.5 31.5 Z" fill={cuerpo} {...borde} />
      <path d="M5.8 26 L18.2 26" stroke={color} strokeWidth="1" opacity="0.55" />
      <Brazo x={17.2} hombro={18} largo={8} cuerpo={cuerpo} paso={paso} giro={8} />
      <circle cx="12" cy="14.5" r="3.5" fill={cuerpo} {...borde} />
      <path d="M8.6 15 Q12 25 15.4 15 Z" fill="#1f2440" {...borde} strokeOpacity={0.35} />
      <path d="M8.3 14 Q12 9.2 15.7 14 Z" fill={cuerpo} {...borde} />
      <path d="M8.6 12.6 Q5.2 11.5 5.6 8.2 Q7.2 10.6 9.4 11.4 Z" fill="#c9bfa4" opacity="0.85" />
      <path d="M15.4 12.6 Q18.8 11.5 18.4 8.2 Q16.8 10.6 14.6 11.4 Z" fill="#c9bfa4" opacity="0.85" />
    </>
  );
}

/** No muerto: encapuchado, sin pies (flota), manto deshilachado, ojos encendidos y báculo con orbe. */
function NoMuerto({ cuerpo, borde, color }: Partes) {
  return (
    <>
      <path d="M18 7 L17 39" stroke="#3a3048" strokeWidth="0.9" strokeLinecap="round" />
      <motion.circle
        cx="18"
        cy="6"
        r="1.7"
        fill={color}
        style={{ filter: `drop-shadow(0 0 3px ${color})` }}
        animate={{ opacity: [0.6, 1, 0.6], r: [1.5, 1.9, 1.5] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.path
        d="M8.6 9.5 L15.4 9.5 L17.4 33 L15.8 31 L14.2 35 L12.4 31.5 L10.6 35 L8.8 31 L6.8 33.5 Z"
        fill={cuerpo}
        {...borde}
        style={{ transformOrigin: "12px 10px" }}
        animate={{ skewX: [0, -3, 0, 3, 0] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
      />
      <path d="M15.2 12 Q17.5 15 17.6 18" stroke={cuerpo} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M8.2 10 Q12 -1 15.8 10 L14.6 11.5 L9.4 11.5 Z" fill={cuerpo} {...borde} />
      <circle cx="11" cy="7.6" r="0.55" fill={color} />
      <circle cx="13.2" cy="7.6" r="0.55" fill={color} />
    </>
  );
}
