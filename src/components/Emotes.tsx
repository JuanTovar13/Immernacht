import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { EMOTES_BASICOS, ESPERA_EMOTE, OBJETOS, OBJETO_POR_ID } from "../game/objetos";
import { useOnline } from "../game/online/conexion";
import { useCuenta } from "../game/cuenta";
import { audioManager } from "../audio/audioManager";
import { ImagenObjeto } from "./cuenta/ArteAltar";

/** Un emote dibujado: la imagen del Altar o, los básicos, una frase en un globo. */
function DibujoEmote({ id, tam }: { id: string; tam: number }) {
  const basico = EMOTES_BASICOS.find((e) => e.id === id);
  if (basico) {
    return (
      <span
        className="whitespace-nowrap rounded-full border px-2.5 py-1 font-display text-[11px] leading-none text-[color:var(--color-parchment)]"
        style={{ borderColor: "rgba(232,196,104,0.6)", background: "rgba(14,11,28,0.95)" }}
      >
        {basico.texto}
      </span>
    );
  }
  const o = OBJETO_POR_ID[id];
  if (o?.tipo !== "emote") return null;
  return <ImagenObjeto src={o.imagen} nombre={o.nombre} rareza={o.rareza} tipo="emote" tam={tam} />;
}

/**
 * El emote que acaba de mandar `jugadorId`, flotando unos segundos. Se coloca con `className`
 * (posición absoluta) dentro de la tarjeta o el panel de ese jugador.
 */
export function GloboEmote({ jugadorId, className = "", tam = 48 }: { jugadorId: string | null | undefined; className?: string; tam?: number }) {
  const emote = useOnline((s) => (jugadorId ? s.emotes[jugadorId] : undefined));
  return (
    <div className={`pointer-events-none z-30 ${className}`}>
      <AnimatePresence>
        {emote && (
          <motion.div
            key={emote.n}
            initial={{ opacity: 0, scale: 0.4, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: -6 }}
            transition={{ type: "spring", stiffness: 420, damping: 20 }}
            className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.6)]"
          >
            <DibujoEmote id={emote.id} tam={tam} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Botón que abre los emotes del jugador (los básicos y los que tiene del Altar) y manda el elegido. */
export function BotonEmotes({ className = "h-10 w-10 rounded-full" }: { className?: string }) {
  const enviar = useOnline((s) => s.enviar);
  const { usuario, altar, cargarAltar } = useCuenta();
  const [abierto, setAbierto] = useState(false);
  const [espera, setEspera] = useState(0);

  useEffect(() => {
    if (abierto && usuario && !altar) void cargarAltar();
  }, [abierto, usuario, altar, cargarAltar]);
  useEffect(() => {
    if (!espera) return;
    const t = setTimeout(() => setEspera(0), ESPERA_EMOTE * 1000);
    return () => clearTimeout(t);
  }, [espera]);

  const propios = OBJETOS.filter((o) => o.tipo === "emote" && altar?.objetos.includes(o.id));
  const mandar = (id: string) => {
    if (espera) return;
    audioManager.playSfxBoton();
    enviar({ t: "emote", id });
    setEspera(Date.now());
    setAbierto(false);
  };

  return (
    <>
      <button
        onClick={() => {
          audioManager.playSfxBoton();
          setAbierto(true);
        }}
        disabled={!!espera}
        className={`flex items-center justify-center border text-lg transition-opacity disabled:opacity-40 ${className}`}
        style={{ borderColor: "rgba(232,196,104,0.55)", background: "rgba(14,11,28,0.85)", color: "var(--color-eclipse-gold)" }}
        aria-label="Mandar un emote"
        title="Emotes"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
          <path d="M4 5h16v11H9l-4 4v-4H4z" strokeLinejoin="round" />
          <circle cx="9" cy="10.5" r="0.6" fill="currentColor" />
          <circle cx="15" cy="10.5" r="0.6" fill="currentColor" />
          <path d="M9.5 13c1.3 1 3.7 1 5 0" />
        </svg>
      </button>
      {createPortal(
        <AnimatePresence>
          {abierto && (
            <motion.div
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAbierto(false)}
            >
              <motion.div
                className="flex max-h-[70dvh] w-full max-w-sm flex-col gap-3 scroll-fino overflow-y-auto rounded-md border bg-[color:var(--color-panel)] p-4"
                style={{ borderColor: "rgba(232,196,104,0.35)" }}
                initial={{ y: 20 }}
                animate={{ y: 0 }}
                exit={{ y: 20 }}
                onClick={(e) => e.stopPropagation()}
              >
                <p className="font-display text-sm tracking-wide text-[color:var(--color-eclipse-gold)]">Emotes</p>
                <div className="flex flex-wrap gap-2">
                  {EMOTES_BASICOS.map((e) => (
                    <button key={e.id} onClick={() => mandar(e.id)} className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/50">
                      <DibujoEmote id={e.id} tam={0} />
                    </button>
                  ))}
                </div>
                {propios.length > 0 ? (
                  <div className="grid grid-cols-4 gap-2">
                    {propios.map((o) => (
                      <button
                        key={o.id}
                        onClick={() => mandar(o.id)}
                        className="flex flex-col items-center gap-1 rounded-md p-1 outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-white/50"
                        title={o.nombre}
                      >
                        <DibujoEmote id={o.id} tam={52} />
                        <span className="line-clamp-1 text-[9px] text-[color:var(--color-parchment-dim)]">{o.nombre}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[color:var(--color-muted)]">
                    {usuario ? "Consigue más emotes ofrendando en el Altar del Eclipse." : "Inicia sesión para usar los emotes del Altar del Eclipse."}
                  </p>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
