import { motion } from "framer-motion";
import { useState } from "react";
import { StarField } from "../components/StarField";
import { RAZAS, ORDEN_RAZAS, type RazaId } from "../game/types";
import { useGameStore } from "../game/store";
import { useDigitalStore } from "../game/digital/store";
import { COLOR_TABLERO } from "../game/digital/board";
import type { TipoJugador } from "../game/digital/engine";
import { audioManager } from "../audio/audioManager";
import { BotonVolverEsquina } from "../components/cuenta/piezas";
import { SelectorHabilidad } from "../components/habilidades/SelectorHabilidad";
import { habilidadesDe, habilidadValida, type HabilidadId } from "../game/habilidades";
import { habilidadPreferida, useHabilidadesElegidas } from "../game/habilidadesElegidas";
import { InterruptorBot, InterruptorHabilidades } from "../components/InterruptorBot";
import { IcBot, IcJugador } from "../components/Iconos";

type Asiento = TipoJugador | "nadie";

const ETIQUETA: Record<Asiento, string> = { humano: "Jugador", ia: "Bot", nadie: "No juega" };

export function DigitalSetupScreen() {
  const irA = useGameStore((s) => s.irA);
  const iniciar = useDigitalStore((s) => s.iniciar);
  // Al volver a jugar se parte de la mesa de la partida anterior.
  const [asientos, setAsientos] = useState<Record<RazaId, Asiento>>(() => {
    const { partida, modo } = useDigitalStore.getState();
    if (partida && modo === "local") {
      const previa = Object.fromEntries(ORDEN_RAZAS.map((r) => [r, "nadie"])) as Record<RazaId, Asiento>;
      for (const j of partida.jugadores) previa[j.raza] = j.tipo;
      return previa;
    }
    return { humanos: "humano", elfos: "humano", enanos: "ia", nomuertos: "ia" };
  });

  // La habilidad de cada raza: la de la partida anterior, o la preferida (perfil).
  // Un bot sin habilidad (undefined) la sortea al empezar.
  const [habs, setHabs] = useState<Record<RazaId, HabilidadId | undefined>>(() => {
    const { partida, modo } = useDigitalStore.getState();
    const previa = modo === "local" ? partida?.jugadores : undefined;
    return Object.fromEntries(
      ORDEN_RAZAS.map((r) => {
        const h = previa?.find((j) => j.raza === r)?.habilidad;
        return [r, habilidadValida(r, h) ? h : habilidadPreferida(r)];
      })
    ) as Record<RazaId, HabilidadId | undefined>;
  });
  const guardarPreferida = useHabilidadesElegidas((s) => s.elegir);
  // Con o sin habilidades: como en la partida anterior; la primera vez, con.
  const [conHabilidades, setConHabilidades] = useState(() => {
    const { partida, modo } = useDigitalStore.getState();
    return partida && modo === "local" ? partida.jugadores.some((j) => j.habilidad) : true;
  });

  const activos = ORDEN_RAZAS.filter((r) => asientos[r] !== "nadie");
  const valido = activos.length >= 2;

  // Al quitar una facción se recuerda si era bot, para devolverla igual al volver a tocarla.
  const [eraBot, setEraBot] = useState<Record<RazaId, boolean>>(
    () => Object.fromEntries(ORDEN_RAZAS.map((r) => [r, asientos[r] === "ia"])) as Record<RazaId, boolean>
  );

  /** Tocar la facción la mete o la saca de la partida. */
  const cambiar = (r: RazaId) => {
    audioManager.playSfxBoton();
    setAsientos((a) => ({ ...a, [r]: a[r] === "nadie" ? (eraBot[r] ? "ia" : "humano") : "nadie" }));
  };

  /** El interruptor de la esquina: bot o jugador (una facción fuera de la partida entra como bot). */
  const ponerBot = (r: RazaId, bot: boolean) => {
    setEraBot((b) => ({ ...b, [r]: bot }));
    setAsientos((a) => ({ ...a, [r]: bot ? "ia" : "humano" }));
  };

  const comenzar = () => {
    if (!valido) return;
    audioManager.playSfxBoton();
    const habilidadDe = (r: RazaId): HabilidadId => {
      const h = habs[r];
      if (h) return h;
      if (asientos[r] !== "ia") return habilidadPreferida(r);
      const { pasiva, activa } = habilidadesDe(r);
      return Math.random() < 0.5 ? activa.id : pasiva.id;
    };
    iniciar(activos.map((r) => ({ raza: r, tipo: asientos[r] as TipoJugador, habilidad: conHabilidades ? habilidadDe(r) : undefined })));
    irA("digital");
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-noise" style={{ background: "var(--color-void-deep)" }}>
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(130% 90% at 50% 20%, #241a3c 0%, var(--color-void) 55%, var(--color-void-deep) 100%)" }}
      />
      <StarField count={40} />
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: "inset 0 0 140px 40px rgba(0,0,0,0.75)" }} />

      <div className="absolute inset-0 overflow-y-auto overflow-x-hidden overscroll-none">
        <div className="relative mx-auto flex min-h-full w-full max-w-lg flex-col items-center justify-center gap-7 px-5 pb-10 pt-20">
          <div className="text-center">
            <h2 className="font-display text-xl tracking-wide text-[color:var(--color-parchment)]">Sin conexión</h2>
            <div className="mt-3">
              <InterruptorHabilidades activo={conHabilidades} onCambiar={setConHabilidades} />
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-3">
            {ORDEN_RAZAS.map((r, i) => {
              const a = asientos[r];
              const color = COLOR_TABLERO[r].base;
              return (
                <motion.div
                  key={r}
                  className="relative flex flex-col items-center gap-2 rounded-md border px-3 pb-3 pt-4"
                  style={{
                    borderColor: a === "nadie" ? "rgba(255,255,255,0.1)" : `color-mix(in srgb, ${color} 70%, transparent)`,
                    background:
                      a === "nadie"
                        ? "rgba(255,255,255,0.02)"
                        : `linear-gradient(180deg, color-mix(in srgb, ${color} 22%, transparent), rgba(5,7,15,0.4))`,
                    opacity: a === "nadie" ? 0.45 : 1,
                  }}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: a === "nadie" ? 0.45 : 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                >
                  <InterruptorBot raza={r} activo={a === "ia"} onCambiar={(bot) => ponerBot(r, bot)} />
                  <button type="button" onClick={() => cambiar(r)} className="flex w-full flex-col items-center gap-2">
                  <img src={RAZAS[r].logo} alt="" className="h-14 w-14 object-contain" />
                  <span className="font-display text-sm tracking-wide" style={{ color }}>
                    {RAZAS[r].nombre}
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px]"
                    style={{ borderColor: "rgba(255,255,255,0.18)", color: "var(--color-parchment-dim)" }}
                  >
                    {a === "ia" ? <IcBot /> : a === "humano" ? <IcJugador /> : null}
                    {ETIQUETA[a]}
                  </span>
                  </button>
                  {a !== "nadie" && conHabilidades && (
                    <SelectorHabilidad
                      raza={r}
                      valor={habs[r] ?? (a === "humano" ? habilidadPreferida(r) : undefined)}
                      compacto
                      permitirAzar={a === "ia"}
                      onCambiar={(id) => {
                        audioManager.playSfxBoton();
                        setHabs((h) => ({ ...h, [r]: id }));
                        if (a === "humano" && id) guardarPreferida(r, id);
                      }}
                    />
                  )}
                </motion.div>
              );
            })}
          </div>

          <p className="max-w-sm text-center text-[11px] leading-relaxed text-[color:var(--color-muted)]">
            Quién empieza se elige al azar.
          </p>

          <div className="flex w-full max-w-xs flex-col gap-3">
            <motion.button
              onClick={comenzar}
              disabled={!valido}
              className="rounded-sm border px-6 py-3 font-display text-sm tracking-wide disabled:opacity-40"
              style={{
                borderColor: "color-mix(in srgb, var(--color-eclipse-gold) 70%, transparent)",
                color: "var(--color-eclipse-gold)",
                background: "linear-gradient(180deg, rgba(232,196,104,0.12) 0%, rgba(232,196,104,0.03) 100%)",
              }}
              whileTap={{ scale: 0.95 }}
            >
              Abrir el Portal
            </motion.button>
          </div>
        </div>
      </div>

      <BotonVolverEsquina
        onClick={() => {
          audioManager.playSfxBoton();
          irA("preparacion");
        }}
      />
    </div>
  );
}

