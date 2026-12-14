import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState, type CSSProperties } from "react";
import { OpenPortal } from "../components/OpenPortal";
import { VictoryBurst } from "../components/VictoryBurst";
import { FondoVictoria } from "../components/VictoriaRaza";
import { RevealWords } from "../components/RevealWords";
import { useGameStore } from "../game/store";
import { RAZAS, type Raza, type RazaId } from "../game/types";
import { audioManager } from "../audio/audioManager";
import { useOnline } from "../game/online/conexion";
import { useAjustes } from "../game/ajustes";
import type { HitoFinal } from "../game/digital/hitos";
import { Avatar, BotonAmistad } from "../components/cuenta/piezas";
import { ModalPerfil } from "../components/cuenta/ModalPerfil";
import { Esquirlas, Insignia } from "../components/cuenta/Insignias";
import { useCuenta } from "../game/cuenta";
import { LOGRO_POR_ID, type Recompensa } from "../game/logros";

/** Texto de la pantalla final según la raza que ganó (el impacto en los demás). */
const TEXTO_VICTORIA: Record<RazaId, string> = {
  humanos:
    "Los Humanos han obtenido la inmortalidad. Ya no temen al tiempo ni a la muerte, y su ambición, libre de todo límite, se extenderá sobre cada tierra, cada mina y cada sepulcro del reino. Se alza un imperio eterno, y el mundo entero será su recurso.",
  elfos:
    "La naturaleza ha despertado con toda su fuerza. Los Elfos han devuelto al mundo una vida que crece sin pausa ni medida: bosques sin fronteras y una energía vital que lo inunda todo. Lo que no pertenezca al bosque, el bosque lo reclamará.",
  enanos:
    "Los Enanos han conquistado la riqueza de las profundidades. Cada veta, cada gema y cada tesoro del reino les pertenece ahora, y su codicia ya no conoce límites. La montaña lo tiene todo; al resto del mundo solo le queda lo que ella deje.",
  nomuertos:
    "Los No-Muertos han cobrado al fin su venganza. La onda del Portal recorre el reino y apaga una a una las chispas que aún ardían, y con ellas termina la larga espera de las almas errantes. Ahora el mundo entero comparte su silencio, y por primera vez, los muertos descansan.",
};

/** En la derrota todo se ve apagado: colores sin vida y más oscuros. */
const FILTRO_DERROTA = "saturate(0.3) brightness(0.55)";
/** Dorado de la victoria → cobre apagado de la derrota. */
const COBRE = "#c98b5e";

/** Milisegundos de silencio, tras la canción y la narración, antes de que vuelva la música del menú. */
const PAUSA_ANTES_DE_MUSICA = 5000;

const TEXTO_VICTORIA_GENERICO =
  "Las cuatro voluntades resonaron como una sola. El umbral acepta a sus viajeros.";

export function FinalScreen() {
  const irA = useGameStore((s) => s.irA);
  const ganador = useGameStore((s) => s.ganador);
  const raza = ganador ? RAZAS[ganador] : null;
  /** En línea, los que no ganaron ven "Derrota" en lugar de "Victoria". */
  const derrota = useGameStore((s) => s.derrota);
  const bajoRendimiento = useAjustes((s) => s.bajoRendimiento);

  // El letrero de ¡VICTORIA! dura un momento y da paso a la tarjeta del ganador.
  const [mostrarLetrero, setMostrarLetrero] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setMostrarLetrero(false), 2300);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    // Detiene cualquier música que estuviera sonando al entrar
    // en la pantalla final.
    audioManager.detenerMusica();

    // Cuando terminan la canción y la narración, tras un respiro vuelve la música del menú.
    let vivo = true;
    let pendientes = 2;
    let tMusica: ReturnType<typeof setTimeout> | undefined;
    const unoMenos = () => {
      if (!vivo || --pendientes > 0) return;
      tMusica = setTimeout(() => audioManager.playMusicaAmbiental("/audio/musica/intro-loop.mp3"), PAUSA_ANTES_DE_MUSICA);
    };

    // La canción de victoria, o la de derrota para quien perdió en línea.
    if (derrota) audioManager.playSfxDerrota(undefined, unoMenos);
    else audioManager.playSfxVictoria(undefined, unoMenos);

    // La narración empieza cuando se va el letrero de ¡VICTORIA!: antes, el comienzo de la
    // canción suena solo (si no, casi toda la canción queda bajo la voz del narrador).
    const t = setTimeout(() => {
      // Con ganador conocido: narracion/victoria-<raza>.mp3
      // (ej. victoria-elfos.mp3). Sin ganador: narracion/victoria.mp3.
      audioManager.playNarracion(ganador ? `victoria-${ganador}` : "victoria", unoMenos);
    }, 2300);

    return () => {
      vivo = false;
      clearTimeout(t);
      clearTimeout(tMusica);
    };
  }, [ganador, derrota]);

  const origen = useGameStore((s) => s.origenFinal);
  const hitos = useGameStore((s) => s.hitosFinal);
  const recompensa = useCuenta((s) => s.recompensa);
  const [perfilAbierto, setPerfilAbierto] = useState<string | null>(null);

  /** Corta el sonido de victoria y la narración (si seguía sonando) y cambia de pantalla. */
  const irDesdeFinal = (destino: Parameters<typeof irA>[0]) => {
    audioManager.playSfxBoton();
    audioManager.detenerMusica();
    audioManager.detenerNarracion();
    irA(destino);
  };

  const volverAlInicio = () => {
    // En línea, salir al inicio también es dejar la sala.
    if (origen === "online") useOnline.getState().salir();
    irDesdeFinal("inicio");
  };

  /** En línea: de vuelta a la selección de razas de la misma sala. */
  const regresarASala = () => {
    const o = useOnline.getState();
    if (!o.sala && o.salaGuardada) o.unirse(o.salaGuardada);
    irDesdeFinal("online");
  };

  const otraPartida = origen === "online" ? { texto: "Regresar a la sala", accion: regresarASala } : origen === "digital" ? { texto: "Volver a jugar", accion: () => irDesdeFinal("configDigital") } : null;

  return (
    <div className="relative h-full w-full overflow-hidden bg-noise" style={{ background: "var(--color-void-deep)" }}>
      {/* Capa de fondo con su propio recorte: las ondas del sol nunca agrandan
          el área de scroll ni mueven la pantalla. */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Fondo de la raza ganadora (su ambiente y sus partículas, según su texto final) */}
        {ganador ? (
          <div className="absolute inset-0" style={derrota ? { filter: FILTRO_DERROTA } : undefined}>
            <FondoVictoria raza={ganador} sencillo={bajoRendimiento} />
          </div>
        ) : (
          <>
            <div
              className="absolute inset-0"
              style={{ background: "radial-gradient(140% 100% at 50% 30%, #3a2f16 0%, #1c1710 45%, var(--color-void-deep) 85%)" }}
            />
            {!bajoRendimiento && <VictoryBurst />}
          </>
        )}
        <div className="absolute inset-0" style={{ boxShadow: "inset 0 0 160px 50px rgba(0,0,0,0.75)" }} />
        {/* Derrota: un velo frío y una viñeta más cerrada */}
        {derrota && (
          <div
            className="absolute inset-0"
            style={{ background: "radial-gradient(120% 90% at 50% 35%, rgba(18,20,30,0.25) 0%, rgba(8,8,14,0.7) 70%, rgba(4,4,8,0.9) 100%)" }}
          />
        )}
      </div>

      <div className="absolute inset-0 overflow-y-auto overflow-x-hidden">
      <div className="relative flex min-h-full w-full flex-col items-center justify-center gap-8 px-6 py-10">
        <motion.div
          className="relative flex items-center justify-center"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
        >
          <div style={derrota ? { filter: FILTRO_DERROTA } : undefined}>
            <OpenPortal quieto={bajoRendimiento} />
          </div>

          {/* Primero el letrero de ¡VICTORIA!, que da paso a la tarjeta del ganador */}
          <AnimatePresence>
            {mostrarLetrero && (
              <motion.div
                key="letrero"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.6, filter: "blur(6px)" }}
                transition={{ duration: 0.6, ease: "backOut" }}
              >
                <span
                  className="whitespace-nowrap font-display text-5xl font-bold tracking-[0.08em] sm:text-6xl"
                  style={
                    derrota
                      ? {
                          color: "#efe3e3",
                          WebkitTextStroke: "1.5px #3d0c14",
                          textShadow: "0 0 18px rgba(190,40,60,0.9), 0 0 42px rgba(110,10,25,0.9), 0 4px 0 #4a0f18",
                        }
                      : {
                          color: "#fffaf0",
                          WebkitTextStroke: "1.5px #6b4a10",
                          textShadow: "0 0 18px rgba(255,236,170,0.95), 0 0 42px rgba(232,196,104,0.85), 0 4px 0 #8a5d12",
                        }
                  }
                >
                  {derrota ? "¡DERROTA!" : "¡VICTORIA!"}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {raza && !mostrarLetrero && <TarjetaGanador raza={raza} texto={TEXTO_VICTORIA[raza.id]} derrota={derrota} />}
        </motion.div>

        <div className="flex flex-col items-center gap-3">
          <h1
            className="text-center font-display text-3xl leading-tight sm:text-4xl"
            style={{ filter: derrota ? "drop-shadow(0 2px 10px rgba(0,0,0,0.8))" : "drop-shadow(0 2px 16px rgba(232,196,104,0.5))" }}
          >
            {/* El degradado va en cada palabra: cada una se anima en su propia capa y
                un degradado en el título no las pintaría (quedaban invisibles). */}
            <RevealWords
              texto="El Portal se ha Abierto"
              delayStart={3.1}
              stagger={0.12}
              estiloPalabra={{
                background: derrota
                  ? "linear-gradient(180deg, #f1cfae 0%, #c47f4f 58%, #8a5230 100%)"
                  : "linear-gradient(180deg, #fff3d1 0%, var(--color-eclipse-gold) 55%, var(--color-eclipse-gold-soft) 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }}
            />
          </h1>

          {/* Con ganador, su texto está al reverso de la tarjeta; sin ganador, va aquí. */}
          {!raza && (
            <p className="max-w-md text-center text-sm text-[color:var(--color-parchment-dim)] sm:text-base">
              <RevealWords texto={TEXTO_VICTORIA_GENERICO} delayStart={3.8} stagger={0.05} />
            </p>
          )}
        </div>

        {hitos.length > 0 && <Hitos hitos={hitos} onVerPerfil={setPerfilAbierto} derrota={derrota} />}

        {origen === "online" && recompensa && <PanelRecompensa r={recompensa} />}

        <div className={`grid w-full max-w-xs gap-3 ${otraPartida ? "sm:max-w-md sm:grid-cols-2" : ""}`}>
          {otraPartida && (
            <motion.button
              onClick={otraPartida.accion}
              className="w-full rounded-sm border px-6 py-3 font-display text-sm tracking-wide"
              style={
                derrota
                  ? { borderColor: "rgba(196,127,79,0.6)", color: "#1d1008", background: "linear-gradient(180deg, #e2ab83, #b06a3c)" }
                  : {
                      borderColor: "color-mix(in srgb, var(--color-eclipse-gold) 65%, transparent)",
                      color: "#1a1206",
                      background: "linear-gradient(180deg, #f3d98a, var(--color-eclipse-gold))",
                    }
              }
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ opacity: { duration: 0.6, delay: 5.6 } }}
              whileTap={{ scale: 0.95 }}
            >
              {otraPartida.texto}
            </motion.button>
          )}
          <motion.button
            onClick={volverAlInicio}
            className="w-full rounded-sm border px-6 py-3 font-display text-sm tracking-wide"
            style={{
              borderColor: derrota ? "rgba(196,127,79,0.6)" : "color-mix(in srgb, var(--color-eclipse-gold) 65%, transparent)",
              color: derrota ? COBRE : "var(--color-eclipse-gold)",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: otraPartida ? 1 : [0.6, 1, 0.6] }}
            transition={{
              opacity: otraPartida
                ? { duration: 0.6, delay: 5.6 }
                : {
                    duration: 2.2,
                    repeat: Infinity,
                    delay: 5.6,
                  },
            }}
            whileTap={{ scale: 0.95 }}
          >
            Salir
          </motion.button>
        </div>
      </div>
      </div>
      <ModalPerfil id={perfilAbierto} onCerrar={() => setPerfilAbierto(null)} />
    </div>
  );
}

/** Esquirlas y logros que ganó este jugador en la partida (en línea, con cuenta). */
function PanelRecompensa({ r }: { r: Recompensa }) {
  const ganadas = r.detalle.reduce((s, d) => s + d.cantidad, 0);
  if (!ganadas && !r.logros.length) return null;
  return (
    <motion.div
      className="flex w-full max-w-sm flex-col items-center gap-3 rounded-md border px-4 py-4"
      style={{ borderColor: "rgba(159,194,255,0.4)", background: "linear-gradient(180deg, rgba(40,52,96,0.45), rgba(8,8,16,0.9))", boxShadow: "0 0 24px rgba(120,160,255,0.15)" }}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 5.2 }}
    >
      <p className="text-[10px] uppercase tracking-[0.3em] text-[#b9d1ff]">Tus recompensas</p>
      {r.logros.length > 0 && (
        <div className="flex flex-wrap justify-center gap-3">
          {r.logros.map((l) => (
            <div key={l.id} className="flex w-20 flex-col items-center gap-1 text-center">
              <Insignia id={l.id} nivel={l.nivel} tam={44} />
              <span className="text-[10px] leading-tight text-[color:var(--color-parchment)]">{LOGRO_POR_ID[l.id]?.nombre}</span>
            </div>
          ))}
        </div>
      )}
      <ul className="flex w-full flex-col gap-1 text-xs text-[color:var(--color-parchment-dim)]">
        {r.detalle.map((d, i) => (
          <li key={i} className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate">{d.motivo}</span>
            <Esquirlas n={d.cantidad} className="text-xs" />
          </li>
        ))}
      </ul>
      <p className="flex items-center gap-2 border-t border-white/10 pt-2 text-[11px] text-[color:var(--color-muted)]">
        Ahora tienes <Esquirlas n={r.total} className="text-sm" />
      </p>
    </motion.div>
  );
}

/** Lo que más destacó de cada jugador: una tarjeta por jugador. */
function Hitos({ hitos, onVerPerfil, derrota }: { hitos: HitoFinal[]; onVerPerfil: (id: string) => void; derrota: boolean }) {
  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-3">
      <motion.p
        className="text-[10px] uppercase tracking-[0.3em]"
        style={{ color: derrota ? COBRE : "var(--color-eclipse-gold)" }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 4.2 }}
      >
        Hitos de la noche
      </motion.p>
      <div className={`grid w-full gap-2.5 sm:gap-3 ${hitos.length >= 3 ? "grid-cols-2 sm:grid-cols-4" : "max-w-md grid-cols-2"}`}>
        {hitos.map((h, i) => (
          <TarjetaHito key={h.raza} hito={h} indice={i} onVerPerfil={onVerPerfil} />
        ))}
      </div>
    </div>
  );
}

function TarjetaHito({ hito, indice, onVerPerfil }: { hito: HitoFinal; indice: number; onVerPerfil: (id: string) => void }) {
  const raza = RAZAS[hito.raza];
  const color = `var(${raza.colorVar})`;
  const cara = (
    <>
      {hito.cuentaId ? (
        <Avatar foto={hito.foto} marco={hito.marco} icono={hito.icono} nombre={hito.nombre} tam={44} borde={color} />
      ) : (
        <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 bg-black/40" style={{ borderColor: color }}>
          <img src={raza.logo} alt="" className="h-7 w-7 object-contain" />
        </span>
      )}
      <span className="max-w-full truncate text-xs text-[color:var(--color-parchment)]">{hito.nombre}</span>
    </>
  );
  return (
    <motion.div
      className="flex flex-col items-center gap-1.5 rounded-md border px-2.5 py-3 text-center"
      style={{
        borderColor: `color-mix(in srgb, ${color} 55%, transparent)`,
        background: `linear-gradient(180deg, color-mix(in srgb, ${color} 14%, rgba(10,10,18,0.9)) 0%, rgba(8,8,16,0.92) 100%)`,
        boxShadow: `0 0 18px color-mix(in srgb, ${color} 18%, transparent)`,
      }}
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, delay: 4.4 + indice * 0.18, ease: "easeOut" }}
    >
      {hito.cuentaId ? (
        <button
          type="button"
          onClick={() => {
            audioManager.playSfxBoton();
            onVerPerfil(hito.cuentaId!);
          }}
          className="flex max-w-full flex-col items-center gap-1"
          aria-label={`Ver el perfil de ${hito.nombre}`}
        >
          {cara}
        </button>
      ) : (
        <div className="flex max-w-full flex-col items-center gap-1">{cara}</div>
      )}
      <p className="font-display text-[13px] leading-tight tracking-wide sm:text-sm" style={{ color: "var(--color-eclipse-gold)" }}>
        {hito.titulo}
      </p>
      <p className="text-[10.5px] leading-snug text-[color:var(--color-parchment-dim)] sm:text-[11px]">{hito.descripcion}</p>
      {hito.cuentaId && (
        <div className="mt-auto pt-1">
          <BotonAmistad id={hito.cuentaId} compacto />
        </div>
      )}
    </motion.div>
  );
}

/** Tarjeta del ganador: al tocarla se da la vuelta y muestra el texto de su victoria. */
function TarjetaGanador({ raza, texto, derrota }: { raza: Raza; texto: string; derrota: boolean }) {
  const [volteada, setVolteada] = useState(false);
  const cara = {
    background: "linear-gradient(180deg, rgba(20,16,10,0.94), rgba(8,8,16,0.96))",
    // Solo el borde del color de la raza (sin aro alrededor); en la derrota, su brillo más débil.
    borderColor: `var(${raza.colorVar})`,
    boxShadow: derrota
      ? `0 0 28px color-mix(in srgb, var(${raza.colorVar}) 35%, transparent), 0 12px 30px rgba(0,0,0,0.7)`
      : `0 0 38px color-mix(in srgb, var(${raza.colorVar}) 65%, transparent), 0 12px 30px rgba(0,0,0,0.6)`,
    backfaceVisibility: "hidden" as const,
    WebkitBackfaceVisibility: "hidden" as const,
  };

  return (
    <motion.div
      className="absolute w-56 sm:w-64"
      style={{ perspective: 900 }}
      initial={{ opacity: 0, scale: 0.6, rotateX: 50 }}
      animate={{ opacity: 1, scale: 1, rotateX: 0 }}
      transition={{ duration: 0.7, ease: "backOut" }}
    >
      <motion.button
        type="button"
        onClick={() => {
          audioManager.playSfxBoton();
          setVolteada((v) => !v);
        }}
        aria-label={volteada ? "Ver el emblema" : "Leer lo que significa esta victoria"}
        className="relative block w-full cursor-pointer text-left"
        style={{ transformStyle: "preserve-3d" }}
        animate={{ rotateY: volteada ? 180 : 0 }}
        transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
        whileTap={{ scale: 0.97 }}
      >
        {/* Anverso: emblema y nombre (define el tamaño de la tarjeta) */}
        <div className="flex min-h-[17rem] flex-col items-center justify-center gap-1.5 rounded-lg border-2 px-5 py-5" style={cara}>
          <span className="text-[10px] uppercase tracking-[0.3em]" style={{ color: derrota ? "#e0707f" : "var(--color-eclipse-gold)" }}>
            {derrota ? "Derrota" : "Victoria"}
          </span>
          {/* El brillo va en un degradado detrás (un drop-shadow que late se vuelve a pintar en cada fotograma) */}
          <div className="vic-p vic-pulso relative h-24 w-24 sm:h-28 sm:w-28" style={{ position: "relative", "--dur": "2.4s" } as CSSProperties}>
            <div
              className="absolute -inset-4 rounded-full"
              style={{ background: `radial-gradient(circle, color-mix(in srgb, var(${raza.colorVar}) 45%, transparent) 0%, transparent 68%)` }}
            />
            <img
              src={raza.logo}
              alt={`Emblema de ${raza.nombre}`}
              className="relative h-full w-full object-contain"
              style={derrota ? { filter: "saturate(0.85)" } : undefined}
            />
          </div>
          <p className="text-center font-display text-2xl leading-tight tracking-wide" style={{ color: `var(${raza.colorVar})` }}>
            {raza.nombre}
          </p>
          <p className="text-center text-xs text-[color:var(--color-parchment-dim)]">han abierto el Portal</p>
          <span
            className="vic-p vic-latir mt-1 text-[10px] uppercase tracking-[0.2em]"
            style={{ position: "relative", "--dur": "2.2s", color: derrota ? COBRE : "var(--color-eclipse-gold)" } as CSSProperties}
          >
            Toca para leer ↻
          </span>
        </div>

        {/* Reverso: el texto de la victoria */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 overflow-y-auto rounded-lg border-2 px-4 py-4"
          style={{ ...cara, transform: "rotateY(180deg)" }}
        >
          <img src={raza.logo} alt="" className="h-8 w-8 shrink-0 object-contain opacity-80" />
          <p className="text-center text-[12px] leading-snug text-[color:var(--color-parchment)] sm:text-[13px]">{texto}</p>
        </div>
      </motion.button>
    </motion.div>
  );
}
