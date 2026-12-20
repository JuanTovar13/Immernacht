import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EMOTES_BASICOS, ESPERA_EMOTE, OBJETOS, OBJETO_POR_ID } from "../game/objetos";
import { useOnline } from "../game/online/conexion";
import { useCuenta } from "../game/cuenta";
import { audioManager } from "../audio/audioManager";
import { ImagenObjeto } from "./cuenta/ArteAltar";

/** Un emote dibujado: la imagen del Altar o la de uno gratuito. */
function DibujoEmote({ id, tam }: { id: string; tam: number }) {
  const gratis = EMOTES_BASICOS.find((e) => e.id === id);
  if (gratis) return <ImagenObjeto src={gratis.imagen} nombre={gratis.nombre} rareza="comun" tipo="emote" tam={tam} />;
  const o = OBJETO_POR_ID[id];
  if (o?.tipo !== "emote") return null;
  return <ImagenObjeto src={o.imagen} nombre={o.nombre} rareza={o.rareza} tipo="emote" tam={tam} />;
}

/** Margen del globo con los bordes de la pantalla. */
const MARGEN = 8;
/** Globos que quedaron sueltos arriba de la pantalla, en orden de llegada: se apilan sin encimarse. */
const sueltos: object[] = [];

/**
 * El emote que acaba de mandar `jugadorId`, unos segundos, en un globo de texto del color de ese jugador.
 * `className` coloca (en posición absoluta) el punto de la tarjeta o el panel del que sale el globo;
 * el globo se dibuja sobre toda la pantalla y nunca se sale de ella. Si ese punto quedó fuera de la vista
 * (p. ej. la tarjeta está más abajo en el scroll), aparece arriba de la pantalla con el nombre del jugador.
 */
export function GloboEmote({
  jugadorId,
  className = "",
  tam = 48,
  color = "#e8c468",
  nombre,
}: {
  jugadorId: string | null | undefined;
  className?: string;
  tam?: number;
  /** Color de quien lo mandó (el de su raza): el globo se tiñe con él. */
  color?: string;
  nombre?: string;
}) {
  const emote = useOnline((s) => (jugadorId ? s.emotes[jugadorId] : undefined));
  const ancla = useRef<HTMLSpanElement>(null);
  const globo = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; suelto: boolean; abajo: boolean } | null>(null);
  const yo = useRef({});

  // Mientras se ve, sigue al punto de anclaje (scroll, cambio de tamaño) y se ajusta a la pantalla.
  useLayoutEffect(() => {
    if (!emote) return;
    let raf = 0;
    const medir = () => {
      const a = ancla.current?.getBoundingClientRect();
      const g = globo.current?.getBoundingClientRect();
      if (!a) return;
      const ancho = g?.width ?? tam + 24;
      const alto = g?.height ?? tam + 24;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const suelto = a.bottom < 0 || a.top > vh;
      const x = Math.min(vw - MARGEN - ancho / 2, Math.max(MARGEN + ancho / 2, a.left + a.width / 2));
      let y: number;
      let abajo = false;
      const i = sueltos.indexOf(yo.current);
      if (suelto && i < 0) sueltos.push(yo.current);
      if (!suelto && i >= 0) sueltos.splice(i, 1);
      if (suelto) y = MARGEN + Math.max(0, sueltos.indexOf(yo.current)) * (alto + 6);
      else {
        y = a.top - alto - 10;
        // Sin sitio arriba: debajo del punto, con la cola hacia arriba.
        if (y < MARGEN) {
          y = Math.min(vh - alto - MARGEN, a.bottom + 10);
          abajo = true;
        }
      }
      setPos((p) => (p && p.x === x && p.y === y && p.suelto === suelto && p.abajo === abajo ? p : { x, y, suelto, abajo }));
    };
    const bucle = () => {
      medir();
      raf = requestAnimationFrame(bucle);
    };
    bucle();
    const propio = yo.current;
    return () => {
      cancelAnimationFrame(raf);
      const i = sueltos.indexOf(propio);
      if (i >= 0) sueltos.splice(i, 1);
    };
  }, [emote, tam]);

  return (
    <>
      <span ref={ancla} className={`pointer-events-none ${className}`} aria-hidden />
      {createPortal(
        <AnimatePresence>
          {emote && (
            <motion.div
              key={emote.n}
              ref={globo}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: pos ? 1 : 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ type: "spring", stiffness: 420, damping: 22 }}
              className="pointer-events-none fixed z-[60] flex flex-col items-center gap-0.5 rounded-xl border-2 px-2.5 pb-1.5 pt-2"
              style={{
                left: pos?.x ?? -999,
                top: pos?.y ?? -999,
                translateX: "-50%",
                borderColor: color,
                background: `linear-gradient(180deg, color-mix(in srgb, ${color} 34%, #120e22), color-mix(in srgb, ${color} 14%, #0b0916))`,
                boxShadow: `0 6px 18px rgba(0,0,0,0.55), 0 0 16px color-mix(in srgb, ${color} 45%, transparent)`,
              }}
            >
              <DibujoEmote id={emote.id} tam={tam} />
              {pos?.suelto && nombre && (
                <span className="max-w-[9rem] truncate text-[10px] font-semibold" style={{ color }}>
                  {nombre}
                </span>
              )}
              {/* Cola del globo hacia quien lo mandó (no si quedó suelto arriba de la pantalla). */}
              {pos && !pos.suelto && (
                <span
                  className="absolute left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-2"
                  style={{
                    borderColor: color,
                    background: pos.abajo ? `color-mix(in srgb, ${color} 34%, #120e22)` : `color-mix(in srgb, ${color} 14%, #0b0916)`,
                    ...(pos.abajo
                      ? { top: -7, borderRight: "none", borderBottom: "none" }
                      : { bottom: -7, borderLeft: "none", borderTop: "none" }),
                  }}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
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
                <div className="grid grid-cols-4 gap-2">
                  {[...EMOTES_BASICOS, ...propios].map((o) => (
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
                {propios.length === 0 && (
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
