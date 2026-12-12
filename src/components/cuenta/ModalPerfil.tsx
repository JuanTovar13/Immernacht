/* Ventana con el perfil de otro jugador: foto, lema, raza favorita, victorias y amistad. */
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useCuenta } from "../../game/cuenta";
import type { PerfilPublico } from "../../game/online/protocolo";
import { RAZAS } from "../../game/types";
import { audioManager } from "../../audio/audioManager";
import { Avatar, TituloEquipado, BotonAmistad, useRelacion } from "./piezas";
import { Vitrina } from "./Insignias";

export function ModalPerfil({ id, onCerrar }: { id: string | null; onCerrar: () => void }) {
  return (
    <AnimatePresence>
      {id && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center px-6"
          style={{ background: "rgba(2,3,8,0.72)", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)" }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onCerrar}
        >
          <motion.div
            role="dialog"
            aria-label="Perfil del jugador"
            className="relative flex w-full max-w-xs flex-col items-center gap-3 rounded-md border px-6 py-6"
            style={{ background: "rgba(9,11,22,0.97)", borderColor: "color-mix(in srgb, var(--color-eclipse-gold) 40%, transparent)" }}
            initial={{ scale: 0.94, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96 }}
            onClick={(e) => e.stopPropagation()}
          >
            <Contenido id={id} onCerrar={onCerrar} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Contenido({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const cargarPerfil = useCuenta((s) => s.perfil);
  const quitarAmigo = useCuenta((s) => s.quitarAmigo);
  const relacion = useRelacion(id);
  const [p, setP] = useState<PerfilPublico | null>(null);
  const [confirmar, setConfirmar] = useState(false);

  useEffect(() => {
    let vivo = true;
    void cargarPerfil(id).then((d) => vivo && setP(d));
    return () => {
      vivo = false;
    };
  }, [id, cargarPerfil]);

  if (!p) return <p className="py-8 text-sm text-[color:var(--color-muted)]">Cargando…</p>;
  const raza = p.raza ? RAZAS[p.raza] : null;

  return (
    <>
      <Avatar foto={p.foto} marco={p.marco} nombre={p.nombre} tam={88} borde="color-mix(in srgb, var(--color-eclipse-gold) 70%, transparent)" />
      <div className="text-center">
        <p className="font-display text-lg text-[color:var(--color-parchment)]">{p.nombre}</p>
        <TituloEquipado id={p.titulo} />
        {p.lema && <p className="mt-1 text-xs italic text-[color:var(--color-parchment-dim)]">“{p.lema}”</p>}
      </div>
      {raza && (
        <p className="flex items-center gap-2 text-xs" style={{ color: `var(${raza.colorVar})` }}>
          <img src={raza.logo} alt="" className="h-5 w-5 object-contain" />
          Juega con los {raza.nombre}
        </p>
      )}
      <div className="grid w-full grid-cols-2 gap-2 text-center">
        <div className="rounded-sm border border-white/10 bg-black/30 py-2">
          <p className="font-display text-xl text-[color:var(--color-eclipse-gold)]">{p.victorias}</p>
          <p className="text-[10px] text-[color:var(--color-muted)]">victorias en línea</p>
        </div>
        <div className="rounded-sm border border-white/10 bg-black/30 py-2">
          <p className="font-display text-xl text-[color:var(--color-parchment)]">{p.partidas}</p>
          <p className="text-[10px] text-[color:var(--color-muted)]">partidas en línea</p>
        </div>
      </div>
      {p.vitrina?.length > 0 && <Vitrina logros={p.vitrina} tam={40} />}
      {p.logros > 0 && <p className="text-[10px] text-[color:var(--color-muted)]">{p.logros} {p.logros === 1 ? "logro desbloqueado" : "logros desbloqueados"}</p>}
      <BotonAmistad id={p.id} />
      {relacion === "amigo" &&
        (confirmar ? (
          <div className="flex items-center gap-2 text-xs text-[color:var(--color-parchment-dim)]">
            ¿Quitar de tus amigos?
            <button
              className="rounded-sm border border-red-400/50 px-3 py-1.5 text-red-200"
              onClick={async () => {
                audioManager.playSfxBoton();
                await quitarAmigo(p.id);
                onCerrar();
              }}
            >
              Sí
            </button>
            <button className="rounded-sm border border-white/15 px-3 py-1.5" onClick={() => setConfirmar(false)}>
              No
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirmar(true)} className="text-[11px] text-[color:var(--color-muted)] underline-offset-2 hover:underline">
            Quitar de amigos
          </button>
        ))}
      <button
        onClick={() => {
          audioManager.playSfxBoton();
          onCerrar();
        }}
        className="mt-1 w-full rounded-sm border border-white/15 px-4 py-2 font-display text-xs tracking-wide text-[color:var(--color-parchment-dim)]"
      >
        Cerrar
      </button>
    </>
  );
}
