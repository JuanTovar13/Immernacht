/* Botones de la esquina superior derecha: notificaciones y foto de perfil. */
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useCuenta } from "../../game/cuenta";
import { useNovedades } from "../../game/novedades";
import { useGameStore } from "../../game/store";
import { audioManager } from "../../audio/audioManager";
import { Avatar, IconoNo, IconoSi } from "./piezas";

const estiloBoton =
  "relative flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-sm border border-white/15 bg-black/55 sm:bg-black/30 text-[color:var(--color-parchment-dim)] sm:backdrop-blur-sm transition-colors hover:text-[color:var(--color-parchment)]";

function IconoCampana() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" fill="currentColor" fillOpacity={0.2} />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </svg>
  );
}

function IconoEstrella() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
      <path d="M12 2l2.6 6.6L21.5 9l-5.3 4.5 1.7 7-5.9-3.8L6.1 20.5l1.7-7L2.5 9l6.9-.4z" />
    </svg>
  );
}

/** Campana con el número de avisos pendientes; al tocarla abre la lista. */
export function BotonNotificaciones() {
  const nueva = useNovedades((s) => s.nueva);
  const actualizar = useNovedades((s) => s.actualizar);
  const recibidas = useCuenta((s) => s.amigos.recibidas);
  const responder = useCuenta((s) => s.responderSolicitud);
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const total = recibidas.length + (nueva ? 1 : 0);
  /** Cuánto correr la lista a la derecha para que su borde quede pegado al de la pantalla (la campana no es el último botón). */
  const [corrimiento, setCorrimiento] = useState(0);

  useLayoutEffect(() => {
    if (!abierto) return;
    const medir = () => {
      const r = ref.current?.getBoundingClientRect();
      if (r) setCorrimiento(Math.max(0, window.innerWidth - 12 - r.right));
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [abierto]);

  // Se cierra al tocar fuera.
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, [abierto]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => {
          audioManager.playSfxBoton();
          setAbierto((a) => !a);
        }}
        className={estiloBoton}
        style={total ? { color: "var(--color-eclipse-gold)", borderColor: "color-mix(in srgb, var(--color-eclipse-gold) 50%, transparent)" } : undefined}
        aria-label={total ? `Notificaciones (${total} nuevas)` : "Notificaciones"}
        title="Notificaciones"
      >
        <IconoCampana />
        {total > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d9566e] px-1 text-[10px] font-bold leading-none text-white">
            {total}
          </span>
        )}
      </button>

      <AnimatePresence>
        {abierto && (
          <motion.div
            role="dialog"
            aria-label="Notificaciones"
            className="absolute top-full mt-2 flex w-[min(20rem,calc(100vw-1.5rem))] flex-col gap-2 rounded-md border p-3 shadow-2xl"
            style={{ right: -corrimiento, background: "rgba(9,11,22,0.97)", borderColor: "color-mix(in srgb, var(--color-eclipse-gold) 35%, transparent)" }}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <p className="px-1 text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-muted)]">Notificaciones</p>

            {nueva && (
              <div className="flex items-start gap-3 rounded-sm border border-[color:var(--color-eclipse-gold)]/30 bg-[rgba(232,196,104,0.06)] px-3 py-2.5">
                <span className="mt-0.5 text-[color:var(--color-eclipse-gold)]">
                  <IconoEstrella />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm text-[color:var(--color-parchment)]">Nueva versión disponible</p>
                  {nueva.novedades.length > 0 && (
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] leading-snug text-[color:var(--color-parchment-dim)]">
                      {nueva.novedades.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  )}
                  <button
                    onClick={() => {
                      audioManager.playSfxBoton();
                      actualizar();
                    }}
                    className="mt-2 flex items-center gap-1.5 rounded-sm border border-[color:var(--color-eclipse-gold)]/60 px-3 py-1.5 font-display text-[11px] tracking-wide text-[color:var(--color-eclipse-gold)]"
                  >
                    <IconoSi className="h-3.5 w-3.5" />
                    Aceptar y reiniciar
                  </button>
                </div>
              </div>
            )}

            {recibidas.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-sm border border-white/10 bg-black/30 px-3 py-2">
                <Avatar foto={s.foto} marco={s.marco} icono={s.icono} nombre={s.nombre} tam={34} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-[color:var(--color-parchment)]">{s.nombre}</p>
                  <p className="text-[11px] text-[color:var(--color-muted)]">quiere ser tu amigo</p>
                </div>
                <button
                  onClick={() => {
                    audioManager.playSfxBoton();
                    void responder(s.id, true);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-emerald-400/60 text-emerald-300"
                  aria-label={`Aceptar a ${s.nombre}`}
                  title="Aceptar"
                >
                  <IconoSi />
                </button>
                <button
                  onClick={() => {
                    audioManager.playSfxBoton();
                    void responder(s.id, false);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-red-400/50 text-red-300"
                  aria-label={`Rechazar a ${s.nombre}`}
                  title="Rechazar"
                >
                  <IconoNo />
                </button>
              </div>
            ))}

            {total === 0 && <p className="px-1 py-3 text-center text-xs text-[color:var(--color-muted)]">No tienes notificaciones.</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** La foto de perfil: abre la pantalla de perfil. Solo con sesión. */
export function BotonPerfil() {
  const usuario = useCuenta((s) => s.usuario);
  const irA = useGameStore((s) => s.irA);
  if (!usuario) return null;
  return (
    <button
      onClick={() => {
        audioManager.playSfxBoton();
        irA("perfil");
      }}
      className="flex h-9 w-9 items-center justify-center rounded-full sm:h-11 sm:w-11"
      aria-label="Tu perfil"
      title="Tu perfil"
    >
      <span className="sm:hidden">
        <Avatar foto={usuario.foto} marco={usuario.marco} icono={usuario.icono} nombre={usuario.nombre} tam={36} borde="color-mix(in srgb, var(--color-eclipse-gold) 70%, transparent)" />
      </span>
      <span className="hidden sm:block">
        <Avatar foto={usuario.foto} marco={usuario.marco} icono={usuario.icono} nombre={usuario.nombre} tam={44} borde="color-mix(in srgb, var(--color-eclipse-gold) 70%, transparent)" />
      </span>
    </button>
  );
}
