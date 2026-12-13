import { motion } from "framer-motion";
import { useContext, useState } from "react";
import { PanoramaActivo } from "../escena/contexto";
import { StarField } from "../components/StarField";
import { SanctuaryScene } from "../components/SanctuaryScene";
import { RuneCircle } from "../components/RuneCircle";
import { Vineta } from "../components/EscenasLaterales";
import { RaceTotem } from "../components/RaceTotem";
import { Brazier } from "../components/Brazier";
import { InfoModal } from "../components/InfoModal";
import { RAZAS, ORDEN_RAZAS, MATRIZ_EFECTOS, TIPOS_EVENTO, type RazaId } from "../game/types";
import { HISTORIA_JUEGO, RAZA_DESCRIPCION, EFECTO_INFO } from "../game/lore";
import { useGameStore } from "../game/store";
import { audioManager } from "../audio/audioManager";
import { useCuenta } from "../game/cuenta";
import { IconoEvento } from "../components/Iconos";

/**
 * La versión con tablero físico está en pausa mientras se arma un tablero en condiciones;
 * por ahora solo se juega la versión digital. Para volver a mostrarla, cambia esto a true.
 */
const MODO_TABLERO_DISPONIBLE = false;

/** Estilo dorado del botón principal. */
const ESTILO_PRINCIPAL = {
  background: "linear-gradient(180deg, rgba(232,196,104,0.12) 0%, rgba(232,196,104,0.03) 100%)",
  boxShadow: "0 0 24px rgba(232,196,104,0.15)",
};
const CLASE_PRINCIPAL =
  "relative overflow-hidden rounded-sm border border-[color:var(--color-eclipse-gold)]/70 px-6 py-3 font-display text-sm tracking-wide text-[color:var(--color-eclipse-gold)]";

export function PreparationScreen() {
  const irA = useGameStore((s) => s.irA);
  const iniciarPartida = useGameStore((s) => s.iniciarPartida);
  const conSesion = useCuenta((s) => !!s.token);
  const [historiaAbierta, setHistoriaAbierta] = useState(false);
  /** Detrás del menú deslizable ya está el valle de WebGL: entonces no se pinta el fondo aquí. */
  const valle = useContext(PanoramaActivo);
  const [razaAbierta, setRazaAbierta] = useState<RazaId | null>(null);

  const comenzarPartida = () => {
    audioManager.playSfxBoton();
    iniciarPartida();
    irA("partida");
  };

  const jugarDigital = () => {
    audioManager.playSfxBoton();
    irA("configDigital");
  };

  const abrirCuenta = () => {
    audioManager.playSfxBoton();
    irA("cuenta");
  };

  const jugarEnLinea = () => {
    audioManager.playSfxBoton();
    irA("online");
  };

  const abrirHistoria = () => {
    audioManager.playSfxBoton();
    setHistoriaAbierta(true);
    audioManager.playNarracion("historia");
  };

  const cerrarHistoria = () => {
    audioManager.playSfxBoton();
    audioManager.detenerNarracion();
    setHistoriaAbierta(false);
  };

  const abrirRaza = (id: RazaId) => {
    audioManager.playSfxBoton();
    setRazaAbierta(id);
    audioManager.playNarracion(`raza-${id}`);
  };

  const cerrarRaza = () => {
    audioManager.playSfxBoton();
    audioManager.detenerNarracion();
    setRazaAbierta(null);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-noise" style={{ background: valle ? "transparent" : "var(--color-void-deep)" }}>
      {!valle && (
        <>
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(140% 90% at 50% 15%, #171c38 0%, var(--color-void) 55%, var(--color-void-deep) 100%)",
            }}
          />
          <StarField count={40} />
          <SanctuaryScene />
        </>
      )}
      <RuneCircle size={380} />
      {!valle && (
        <>
          <Brazier />
          <Brazier flip />
        </>
      )}

      {/* Siempre va en el menú deslizable, con el Altar y los Logros a los lados: bordes suaves. */}
      <Vineta unidos={["izquierda", "derecha"]} />

      <div className="absolute inset-0 overflow-y-auto overflow-x-hidden overscroll-none">
      {/* Todo agrupado al centro con huecos fijos (antes se repartía hasta los bordes en celulares altos).
          Arriba deja sitio a los botones de la esquina. */}
      <div className="relative flex min-h-full w-full flex-col items-center justify-center gap-8 px-6 pb-8 pt-16 sm:gap-10">
        <motion.div
          className="text-center"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9 }}
        >
          <h2 className="font-display text-lg tracking-wide text-[color:var(--color-parchment)] sm:text-xl">
            Cuatro pueblos ante el Portal
          </h2>
          <p className="mx-auto mt-2 max-w-xs text-xs text-[color:var(--color-muted)] sm:text-sm">
            Cada uno arde por un deseo que es la ruina de los demás.
          </p>
          <motion.button
            onClick={abrirHistoria}
            className="mt-3 rounded-sm border px-4 py-1.5 font-display text-[11px] tracking-wide"
            style={{ borderColor: "color-mix(in srgb, var(--color-eclipse-gold) 45%, transparent)", color: "var(--color-eclipse-gold)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.5 }}
            whileTap={{ scale: 0.95 }}
          >
            Historia
          </motion.button>
        </motion.div>

        <div className="grid grid-cols-4 gap-3 sm:flex sm:gap-12">
          {ORDEN_RAZAS.map((id, i) => (
            <RaceTotem key={id} raza={RAZAS[id]} index={i} onClick={() => abrirRaza(id)} />
          ))}
        </div>

        <motion.div
          className="flex w-full max-w-xs flex-col items-stretch gap-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 1.3 }}
        >
          {MODO_TABLERO_DISPONIBLE ? (
            <>
              <motion.button onClick={comenzarPartida} className={CLASE_PRINCIPAL} style={ESTILO_PRINCIPAL} whileTap={{ scale: 0.95 }}>
                Jugar con el tablero físico
              </motion.button>
              <motion.button
                onClick={jugarDigital}
                className="relative overflow-hidden rounded-sm border px-6 py-3 font-display text-sm tracking-wide"
                style={{
                  borderColor: "color-mix(in srgb, var(--arcano-bright) 70%, transparent)",
                  color: "var(--arcano-glow)",
                  background: "linear-gradient(180deg, rgba(178,127,232,0.14) 0%, rgba(178,127,232,0.03) 100%)",
                  boxShadow: "0 0 24px rgba(178,127,232,0.15)",
                }}
                whileTap={{ scale: 0.95 }}
              >
                Versión digital
              </motion.button>
            </>
          ) : (
            <motion.button onClick={jugarDigital} className={CLASE_PRINCIPAL} style={ESTILO_PRINCIPAL} whileTap={{ scale: 0.95 }}>
              Jugar Sin Conexión
            </motion.button>
          )}
          <motion.button
            onClick={jugarEnLinea}
            className="relative overflow-hidden rounded-sm border px-6 py-3 font-display text-sm tracking-wide"
            style={{
              borderColor: "color-mix(in srgb, var(--arcano-bright) 70%, transparent)",
              color: "var(--arcano-glow)",
              background: "linear-gradient(180deg, rgba(178,127,232,0.14) 0%, rgba(178,127,232,0.03) 100%)",
            }}
            whileTap={{ scale: 0.95 }}
          >
            Crear Sala Online
          </motion.button>
          <motion.button
            onClick={abrirCuenta}
            className="relative flex items-center justify-center gap-2 overflow-hidden rounded-sm border px-6 py-3 font-display text-sm tracking-wide"
            style={{
              borderColor: "color-mix(in srgb, var(--celestial-glow) 75%, transparent)",
              color: "#d6e8ff",
              background: "linear-gradient(180deg, rgba(143,184,232,0.22) 0%, rgba(44,58,107,0.55) 100%)",
              boxShadow: "0 0 22px rgba(143,184,232,0.2), inset 0 1px 0 rgba(255,255,255,0.12)",
            }}
            whileTap={{ scale: 0.95 }}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="9" cy="8" r="3.2" />
              <path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
              <circle cx="17" cy="9" r="2.6" />
              <path d="M16 13.6c2.9.1 5 2.1 5 5" />
            </svg>
            {conSesion ? "Grupos y Amigos" : "Iniciar sesión"}
          </motion.button>
        </motion.div>
      </div>
      </div>

      {/* Modal: Historia del juego */}
      <InfoModal open={historiaAbierta} onClose={cerrarHistoria}>
        <h3 className="mb-4 text-center font-display text-lg tracking-wide text-[color:var(--color-eclipse-gold)]">
          El Reino de la Noche Eterna
        </h3>
        <div className="space-y-3 text-sm leading-relaxed text-[color:var(--color-parchment)]">
          {HISTORIA_JUEGO.split("\n\n").map((parrafo, i) => (
            <p key={i}>{parrafo}</p>
          ))}
        </div>
      </InfoModal>

      {/* Modal: descripción de una raza + qué le afecta */}
      <InfoModal open={razaAbierta !== null} onClose={cerrarRaza}>
        {razaAbierta && (
          <>
            <div className="mb-3 flex flex-col items-center gap-2">
              <img src={RAZAS[razaAbierta].logo} alt={RAZAS[razaAbierta].nombre} className="h-16 w-16 object-contain" />
              <h3 className="font-display text-lg tracking-wide" style={{ color: `var(${RAZAS[razaAbierta].colorVar})` }}>
                {RAZAS[razaAbierta].nombre}
              </h3>
            </div>
            <p className="mb-5 text-sm leading-relaxed text-[color:var(--color-parchment)]">
              {RAZA_DESCRIPCION[razaAbierta]}
            </p>
            <p className="mb-2 text-xs tracking-wide text-[color:var(--color-muted)]">
              Cómo le afecta cada tipo de evento
            </p>
            <div className="space-y-2">
              {(Object.keys(TIPOS_EVENTO) as (keyof typeof TIPOS_EVENTO)[]).map((tipo) => {
                const efecto = MATRIZ_EFECTOS[razaAbierta][tipo];
                const info = EFECTO_INFO[efecto];
                return (
                  <div key={tipo} className="flex items-center justify-between border-b border-white/10 pb-2 text-sm">
                    <span className="flex items-center gap-2 text-[color:var(--color-parchment)]">
                      <span style={{ color: `var(${TIPOS_EVENTO[tipo].brightVar})` }}><IconoEvento id={tipo} /></span>
                      {TIPOS_EVENTO[tipo].nombre}
                    </span>
                    <span className="text-xs font-medium" style={{ color: info.color }}>
                      {info.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </InfoModal>
    </div>
  );
}